#!/usr/bin/env node
/**
 * Zero-dependency bundler for Slashtype for SiYuan (`slashtype-siyuan`).
 * Bundles src/core.js + src/index.js into a single CommonJS `index.js` matching
 * SiYuan's `commonjs2` plugin contract (`require("siyuan")`), packages `package.zip`
 * for the SiYuan Community Bazaar, and records sha256/size in apps/shared/data/siyuan-release.json.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, "../..");
const manifest = JSON.parse(fs.readFileSync(path.join(DIR, "plugin.json"), "utf8"));
const coreSource = fs.readFileSync(path.join(DIR, "src/core.js"), "utf8");
const indexSource = fs.readFileSync(path.join(DIR, "src/index.js"), "utf8");

const bundle = `/* Slashtype for SiYuan v${manifest.version} — MIT License — https://slashtype.co/siyuan */
"use strict";
const __slashtype_core = (() => {
  const module = { exports: {} };
  const exports = module.exports;
${coreSource}
  return module.exports;
})();

const __slashtype_entry = (() => {
  const module = { exports: {} };
  const exports = module.exports;
  const __origRequire = require;
  function __localRequire(id) {
    if (id === "./core") return __slashtype_core;
    return __origRequire(id);
  }
${indexSource.replace(/require\((["'][^"']+["'])\)/g, "__localRequire($1)")}
  return module.exports;
})();

module.exports = __slashtype_entry;
module.exports.default = __slashtype_entry.default || __slashtype_entry;
`;

fs.writeFileSync(path.join(DIR, "index.js"), bundle, "utf8");

// Package package.zip with exact Bazaar files at archive root.
const distDir = path.join(DIR, "dist");
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(path.join(distDir, "i18n"), { recursive: true });

for (const file of ["plugin.json", "index.js", "index.css", "README.md", "LICENSE", "icon.png", "preview.png"]) {
  const src = path.join(DIR, file);
  if (!fs.existsSync(src)) {
    throw new Error(`Missing required Bazaar file: ${file}`);
  }
  fs.copyFileSync(src, path.join(distDir, file));
}
for (const lang of fs.readdirSync(path.join(DIR, "i18n"))) {
  fs.copyFileSync(path.join(DIR, "i18n", lang), path.join(distDir, "i18n", lang));
}

const zipPath = path.join(DIR, "package.zip");
fs.rmSync(zipPath, { force: true });
execFileSync("zip", ["-rq", zipPath, "."], { cwd: distDir });

const zipBuf = fs.readFileSync(zipPath);
const sha256 = crypto.createHash("sha256").update(zipBuf).digest("hex");

// Mirror downloadable zip into apps/app/public/download/siyuan/ and update release metadata when inside workspace.
const publicDir = path.join(ROOT, "apps/app/public/download/siyuan");
const releaseJsonPath = path.join(ROOT, "apps/shared/data/siyuan-release.json");
if (fs.existsSync(path.join(ROOT, "apps/shared/data"))) {
  fs.mkdirSync(publicDir, { recursive: true });
  const versionedFile = `Slashtype-SiYuan-${manifest.version}.zip`;
  fs.copyFileSync(zipPath, path.join(publicDir, versionedFile));
  fs.writeFileSync(
    releaseJsonPath,
    JSON.stringify(
      {
        version: manifest.version,
        file: versionedFile,
        bytes: zipBuf.length,
        sha256,
      },
      null,
      2
    ) + "\n",
    "utf8"
  );
}

console.log(`Built slashtype-siyuan v${manifest.version}: index.js (${Buffer.byteLength(bundle)} B), package.zip (${zipBuf.length} B), sha256=${sha256}`);
