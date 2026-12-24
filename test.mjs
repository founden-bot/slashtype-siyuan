#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import Module from "node:module";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const require = Module.createRequire(import.meta.url);
const core = require(path.join(DIR, "src/core.js"));

// 1. Core normalization & placeholder expansion
assert.equal(core.normalizeKeyword("sig"), "/sig");
assert.equal(core.normalizeKeyword(" /addr "), "/addr");
assert.equal(core.normalizeKeyword(""), "");

const fixedNow = new Date(2026, 11, 24, 9, 5, 0);
assert.equal(
  core.expandPlaceholders("Date: {date} Time: {time} Full: {datetime} Clip: {clipboard}", {
    now: fixedNow,
    clipboard: "hello",
  }),
  "Date: 2026-12-24 Time: 09:05 Full: 2026-12-24 09:05 Clip: hello"
);
assert.equal(core.needsClipboard("hi {clipboard}"), true);
assert.equal(core.needsClipboard("hi {date}"), false);

// 2. Filtering & starter pack
assert.ok(core.STARTER_SNIPPETS.length >= 8);
assert.equal(core.filterSnippets(core.STARTER_SNIPPETS, "meet")[0].keyword, "/meeting");

// 3. Cloud API contract (/api/v1/snippets)
let lastPostBody = null;
const mockFetch = async (url, opts) => {
  assert.equal(url, "https://slashtype.co/api/v1/snippets");
  assert.equal(opts.headers.Authorization, "Bearer sla_test_token");
  if (opts.method === "GET") {
    return {
      ok: true,
      status: 200,
      async json() {
        return {
          snippets: [
            { keyword: "/sig", name: "Signature", text: "Best,\nAlex" },
            { keyword: "/cal", name: "Booking", text: "https://cal.example/alex" },
          ],
        };
      },
    };
  }
  if (opts.method === "POST") {
    lastPostBody = JSON.parse(opts.body);
    return {
      ok: true,
      status: 201,
      async json() {
        return { ok: true };
      },
    };
  }
  throw new Error("Unexpected method");
};

const cloud = await core.fetchCloudSnippets("https://slashtype.co/", "sla_test_token", mockFetch);
assert.equal(cloud.length, 2);
assert.equal(cloud[0].keyword, "/cal");

await core.addCloudSnippet("https://slashtype.co", "sla_test_token", {
  keyword: "intro",
  name: "Intro",
  text: "Nice to meet you!",
}, mockFetch);
assert.deepEqual(lastPostBody, {
  keyword: "/intro",
  name: "Intro",
  text: "Nice to meet you!",
});

// 4. Test bundled index.js against mocked `siyuan` module
const origResolve = Module._resolveFilename;
const messages = [];
class MockPlugin {
  constructor() {
    this.i18n = JSON.parse(fs.readFileSync(path.join(DIR, "i18n/en_US.json"), "utf8"));
    this._store = {};
    this._commands = [];
    this._topBars = [];
    this._icons = [];
  }
  addIcons(svg) { this._icons.push(svg); }
  addTopBar(cfg) { this._topBars.push(cfg); }
  addCommand(cfg) { this._commands.push(cfg); }
  async loadData(name) { return this._store[name] ?? null; }
  async saveData(name, val) { this._store[name] = val; }
  openSetting() {}
}
const mockSiyuan = {
  Plugin: MockPlugin,
  showMessage(msg) { messages.push(msg); },
};

const origLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === "siyuan") return mockSiyuan;
  return origLoad.apply(this, arguments);
};
try {
  const BundledPlugin = require(path.join(DIR, "index.js"));
  const instance = new BundledPlugin();
  await instance.onload();
  assert.equal(instance._icons.length, 1);
  assert.equal(instance._topBars.length, 1);
  assert.equal(instance._commands.length, 3);
  assert.ok(instance.protyleSlash.length >= 8, "Should register starter snippets in protyleSlash");

  const meetingSlash = instance.protyleSlash.find((item) => item.id === "slashtype:meeting");
  assert.ok(meetingSlash, "Should register /meeting slash item");
  let insertedText = "";
  await meetingSlash.callback({ insert(txt) { insertedText = txt; } });
  assert.ok(insertedText.startsWith("## Meeting — "), `Unexpected insert: ${insertedText}`);
  instance.onunload();
} finally {
  Module._load = origLoad;
  Module._resolveFilename = origResolve;
}

// 5. Verify Bazaar manifest & required files
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, "plugin.json"), "utf8"));
assert.equal(manifest.name, "slashtype-siyuan");
assert.equal(manifest.url, "https://github.com/founden-bot/slashtype-siyuan");
for (const f of ["plugin.json", "index.js", "index.css", "README.md", "LICENSE", "icon.png", "preview.png", "package.zip", "i18n/en_US.json", "i18n/zh_CN.json"]) {
  assert.ok(fs.existsSync(path.join(DIR, f)), `Missing required file: ${f}`);
}

console.log("All Slashtype for SiYuan tests passed!");
