/* Slashtype for SiYuan v1.0.0 — MIT License — https://slashtype.co/siyuan */
"use strict";
const __slashtype_core = (() => {
  const module = { exports: {} };
  const exports = module.exports;
"use strict";

const DEFAULT_API_BASE = "https://slashtype.co";
const FREE_LOCAL_LIMIT = 20;

const STARTER_SNIPPETS = [
  {
    keyword: "/meeting",
    name: "Meeting notes",
    text: "## Meeting — {date}\n- Attendees: \n- Agenda:\n  - \n- Action items:\n  - [ ] ",
  },
  {
    keyword: "/daily",
    name: "Daily log",
    text: "## {date}\n### Focus\n- \n### Notes\n- \n### Done\n- ",
  },
  {
    keyword: "/standup",
    name: "Daily standup",
    text: "**Yesterday:** \n**Today:** \n**Blockers:** None",
  },
  {
    keyword: "/todo",
    name: "Task checklist",
    text: "- [ ] \n- [ ] \n- [ ] ",
  },
  {
    keyword: "/summary",
    name: "TL;DR summary",
    text: "**TL;DR ({date}):** \n\n**Key takeaways:**\n- \n- ",
  },
  {
    keyword: "/review",
    name: "Weekly review",
    text: "## Weekly review ({date})\n- Wins:\n  - \n- Carryover:\n  - \n- Next week:\n  - ",
  },
  {
    keyword: "/email",
    name: "Quick follow-up",
    text: "Hi,\n\nFollowing up on our note from {date}. Let me know what works best on your side.\n\nBest,",
  },
  {
    keyword: "/bug",
    name: "Bug report",
    text: "**Issue ({date} {time}):** \n**Steps to reproduce:**\n1. \n**Expected:** \n**Actual:** ",
  },
];

function pad2(n) {
  return String(n).padStart(2, "0");
}

function normalizeKeyword(raw) {
  const trimmed = String(raw || "").trim();
  if (!trimmed) return "";
  const cleaned = trimmed.replace(/\s+/g, "");
  return cleaned.startsWith("/") ? cleaned : "/" + cleaned;
}

function normalizeSnippet(item) {
  if (!item || typeof item !== "object") return null;
  const keyword = normalizeKeyword(item.keyword);
  const text = typeof item.text === "string"
    ? item.text
    : typeof item.body === "string"
      ? item.body
      : "";
  if (!keyword || keyword.length < 2 || !text) return null;
  const name = typeof item.name === "string" && item.name.trim()
    ? item.name.trim()
    : typeof item.title === "string" && item.title.trim()
      ? item.title.trim()
      : keyword.slice(1);
  return { keyword, name, text };
}

function dedupeSnippets(list) {
  const map = new Map();
  for (const raw of Array.isArray(list) ? list : []) {
    const item = normalizeSnippet(raw);
    if (!item) continue;
    map.set(item.keyword.toLowerCase(), item);
  }
  return Array.from(map.values()).sort((a, b) => a.keyword.localeCompare(b.keyword));
}

function expandPlaceholders(template, ctx) {
  const now = (ctx && ctx.now instanceof Date) ? ctx.now : new Date();
  const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
  const timeStr = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
  const datetimeStr = `${dateStr} ${timeStr}`;
  const clipboardStr = (ctx && typeof ctx.clipboard === "string") ? ctx.clipboard : "";
  return String(template || "")
    .replace(/\{datetime\}/gi, datetimeStr)
    .replace(/\{date\}/gi, dateStr)
    .replace(/\{time\}/gi, timeStr)
    .replace(/\{clipboard\}/gi, clipboardStr);
}

function needsClipboard(template) {
  return /\{clipboard\}/i.test(String(template || ""));
}

function filterSnippets(snippets, query) {
  const q = String(query || "").trim().toLowerCase();
  if (!q) return snippets;
  const bare = q.startsWith("/") ? q.slice(1) : q;
  return snippets.filter((s) =>
    s.keyword.toLowerCase().includes(q) ||
    s.keyword.slice(1).toLowerCase().includes(bare) ||
    s.name.toLowerCase().includes(q) ||
    s.text.toLowerCase().includes(q)
  );
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function previewLine(text, maxLen) {
  const oneLine = String(text || "").replace(/\s+/g, " ").trim();
  const limit = maxLen || 60;
  return oneLine.length > limit ? oneLine.slice(0, limit - 1) + "…" : oneLine;
}

function normalizeApiBase(raw) {
  const base = String(raw || DEFAULT_API_BASE).trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) return DEFAULT_API_BASE;
  return base;
}

async function fetchCloudSnippets(apiBase, apiKey, fetchImpl) {
  const fn = fetchImpl || globalThis.fetch;
  if (typeof fn !== "function") throw new Error("fetch is unavailable in this environment");
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Missing Slashtype app key");
  const url = `${normalizeApiBase(apiBase)}/api/v1/snippets`;
  const res = await fn(url, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${key}`,
      Accept: "application/json",
    },
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const msg = (payload && payload.error) ? payload.error : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  const rows = Array.isArray(payload)
    ? payload
    : Array.isArray(payload && payload.snippets)
      ? payload.snippets
      : [];
  return dedupeSnippets(rows);
}

async function addCloudSnippet(apiBase, apiKey, snippet, fetchImpl) {
  const fn = fetchImpl || globalThis.fetch;
  if (typeof fn !== "function") throw new Error("fetch is unavailable in this environment");
  const key = String(apiKey || "").trim();
  if (!key) throw new Error("Missing Slashtype app key");
  const norm = normalizeSnippet(snippet);
  if (!norm) throw new Error("Enter a /keyword and snippet text");
  const url = `${normalizeApiBase(apiBase)}/api/v1/snippets`;
  const res = await fn(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      keyword: norm.keyword,
      name: norm.name,
      text: norm.text,
    }),
  });
  let payload = null;
  try {
    payload = await res.json();
  } catch {
    payload = null;
  }
  if (!res.ok) {
    const msg = (payload && payload.error) ? payload.error : `HTTP ${res.status}`;
    throw new Error(msg);
  }
  return norm;
}

module.exports = {
  DEFAULT_API_BASE,
  FREE_LOCAL_LIMIT,
  STARTER_SNIPPETS,
  normalizeKeyword,
  normalizeSnippet,
  dedupeSnippets,
  expandPlaceholders,
  needsClipboard,
  filterSnippets,
  escapeHtml,
  previewLine,
  normalizeApiBase,
  fetchCloudSnippets,
  addCloudSnippet,
};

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
"use strict";

const siyuan = __localRequire("siyuan");
const core = __localRequire("./core");

const STORAGE_FILE = "slashtype-data.json";
const ICON_ID = "iconSlashtype";
const ICON_SVG = `<symbol id="${ICON_ID}" viewBox="0 0 24 24"><rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M14.5 6.5L9.5 17.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></symbol>`;

function formatMsg(template, vars) {
  let out = String(template || "");
  for (const [k, v] of Object.entries(vars || {})) {
    out = out.replace(new RegExp(`\\{${k}\\}`, "g"), String(v));
  }
  return out;
}

async function readClipboardSafely() {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.readText === "function") {
      return await navigator.clipboard.readText();
    }
  } catch {
    // Clipboard permission unavailable; return empty string safely.
  }
  return "";
}

async function writeClipboardSafely(text) {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Ignore clipboard write errors in restricted environments.
  }
  return false;
}

class SlashtypeSiYuanPlugin extends siyuan.Plugin {
  constructor(options) {
    super(options);
    this.state = {
      apiKey: "",
      apiBase: core.DEFAULT_API_BASE,
      localSnippets: core.STARTER_SNIPPETS.slice(),
      cloudSnippets: [],
      lastSyncAt: null,
    };
    this.protyleSlash = [];
    this.syncTimer = null;
  }

  t(key, fallback, vars) {
    const raw = (this.i18n && this.i18n[key]) ? this.i18n[key] : fallback;
    return formatMsg(raw, vars);
  }

  activeSnippets() {
    if (this.state.apiKey && this.state.cloudSnippets.length > 0) {
      return core.dedupeSnippets([...this.state.localSnippets, ...this.state.cloudSnippets]);
    }
    return core.dedupeSnippets(this.state.localSnippets);
  }

  async onload() {
    this.addIcons(ICON_SVG);
    await this.loadState();
    this.rebuildSlashItems();
    this.initSettings();

    this.addTopBar({
      icon: ICON_ID,
      title: this.t("topBarTip", "Slashtype snippets"),
      position: "right",
      callback: () => this.openPickerDialog(),
    });

    this.addCommand({
      langKey: "cmdOpenPicker",
      hotkey: "⌥⇧S",
      callback: () => this.openPickerDialog(),
    });

    this.addCommand({
      langKey: "cmdAddSnippet",
      hotkey: "",
      callback: () => this.openAddDialog(),
    });

    this.addCommand({
      langKey: "cmdSyncLibrary",
      hotkey: "",
      callback: () => {
        this.syncCloud(true);
      },
    });

    if (this.state.apiKey) {
      this.syncCloud(false);
      this.syncTimer = setInterval(() => {
        this.syncCloud(false);
      }, 15 * 60 * 1000);
    }
  }

  onunload() {
    if (this.syncTimer) {
      clearInterval(this.syncTimer);
      this.syncTimer = null;
    }
  }

  async loadState() {
    try {
      const saved = await this.loadData(STORAGE_FILE);
      if (saved && typeof saved === "object") {
        this.state.apiKey = typeof saved.apiKey === "string" ? saved.apiKey.trim() : "";
        this.state.apiBase = core.normalizeApiBase(saved.apiBase);
        if (Array.isArray(saved.localSnippets) && saved.localSnippets.length > 0) {
          this.state.localSnippets = core.dedupeSnippets(saved.localSnippets);
        }
        if (Array.isArray(saved.cloudSnippets)) {
          this.state.cloudSnippets = core.dedupeSnippets(saved.cloudSnippets);
        }
        this.state.lastSyncAt = saved.lastSyncAt || null;
      }
    } catch {
      // First run or unreadable storage; keep starter snippets.
    }
  }

  async persistState() {
    await this.saveData(STORAGE_FILE, {
      apiKey: this.state.apiKey,
      apiBase: this.state.apiBase,
      localSnippets: this.state.localSnippets,
      cloudSnippets: this.state.cloudSnippets,
      lastSyncAt: this.state.lastSyncAt,
    });
  }

  async expandSnippet(snippet) {
    const clipboard = core.needsClipboard(snippet.text) ? await readClipboardSafely() : "";
    return core.expandPlaceholders(snippet.text, { now: new Date(), clipboard });
  }

  rebuildSlashItems() {
    const snippets = this.activeSnippets();
    this.protyleSlash = snippets.map((snippet) => {
      const bare = snippet.keyword.slice(1).toLowerCase();
      return {
        filter: [
          snippet.keyword.toLowerCase(),
          bare,
          `slashtype ${bare}`,
          snippet.name.toLowerCase(),
        ],
        html: `<div class="b3-list-item__first"><span class="b3-list-item__text"><code>${core.escapeHtml(snippet.keyword)}</code> — ${core.escapeHtml(snippet.name)}</span><span class="b3-list-item__meta">${core.escapeHtml(core.previewLine(snippet.text, 44))}</span></div>`,
        id: `slashtype:${bare}`,
        callback: async (protyle) => {
          const expanded = await this.expandSnippet(snippet);
          if (protyle && typeof protyle.insert === "function") {
            protyle.insert(expanded);
          }
        },
      };
    });
  }

  initSettings() {
    if (typeof siyuan.Setting !== "function") return;
    const keyInput = document.createElement("input");
    keyInput.className = "b3-text-field fn__block";
    keyInput.type = "password";
    keyInput.autocomplete = "off";
    keyInput.placeholder = this.t("apiKeyPlaceholder", "sla_...");
    keyInput.value = this.state.apiKey;

    const baseInput = document.createElement("input");
    baseInput.className = "b3-text-field fn__block";
    baseInput.type = "url";
    baseInput.value = this.state.apiBase;

    const statusEl = document.createElement("div");
    statusEl.className = "b3-label__text";
    const updateStatus = () => {
      const count = this.activeSnippets().length;
      statusEl.textContent = this.state.apiKey
        ? this.t("syncedCount", "Synced {count} snippets from Slashtype.", { count })
        : this.t("offlineCount", "Offline mode: {count} local snippets (up to 20 without an account).", { count });
    };
    updateStatus();

    this.setting = new siyuan.Setting({
      confirmCallback: async () => {
        const prevKey = this.state.apiKey;
        this.state.apiKey = keyInput.value.trim();
        this.state.apiBase = core.normalizeApiBase(baseInput.value);
        if (!this.state.apiKey) {
          this.state.cloudSnippets = [];
        }
        await this.persistState();
        this.rebuildSlashItems();
        if (this.state.apiKey) {
          await this.syncCloud(true);
        } else if (prevKey) {
          siyuan.showMessage(this.t("offlineCount", "Offline mode: {count} local snippets.", { count: this.state.localSnippets.length }));
        }
        updateStatus();
      },
    });

    this.setting.addItem({
      title: this.t("apiKeyTitle", "Slashtype App Key (optional)"),
      description: this.t("apiKeyDesc", "Leave empty for up to 20 offline snippets. Create a scoped read-and-add key at https://slashtype.co/app/keys?app=siyuan."),
      createActionElement: () => keyInput,
    });

    this.setting.addItem({
      title: this.t("apiBaseTitle", "API Base URL"),
      description: this.t("apiBaseDesc", "Default: https://slashtype.co"),
      createActionElement: () => baseInput,
    });

    this.setting.addItem({
      title: this.t("syncStatus", "Library status"),
      createActionElement: () => statusEl,
    });
  }

  async syncCloud(notify) {
    if (!this.state.apiKey) {
      if (notify && typeof siyuan.showMessage === "function") {
        siyuan.showMessage(this.t("offlineCount", "Offline mode: {count} local snippets.", { count: this.state.localSnippets.length }));
      }
      return false;
    }
    try {
      const fetched = await core.fetchCloudSnippets(this.state.apiBase, this.state.apiKey);
      this.state.cloudSnippets = fetched;
      this.state.lastSyncAt = new Date().toISOString();
      await this.persistState();
      this.rebuildSlashItems();
      if (notify && typeof siyuan.showMessage === "function") {
        siyuan.showMessage(this.t("syncedCount", "Synced {count} snippets from Slashtype.", { count: fetched.length }));
      }
      return true;
    } catch (err) {
      if (notify && typeof siyuan.showMessage === "function") {
        siyuan.showMessage(this.t("syncFailed", "Slashtype sync failed: {error}", { error: err && err.message ? err.message : String(err) }), 6000, "error");
      }
      return false;
    }
  }

  activeProtyle() {
    try {
      if (typeof siyuan.getActiveEditor === "function") {
        const editor = siyuan.getActiveEditor(false);
        if (editor && editor.protyle) return editor.protyle;
      }
      if (typeof siyuan.getAllEditor === "function") {
        const editors = siyuan.getAllEditor() || [];
        if (editors.length > 0 && editors[0].protyle) return editors[0].protyle;
      }
    } catch {
      // Ignore if editor helpers differ across versions.
    }
    return null;
  }

  openPickerDialog() {
    const dialog = new siyuan.Dialog({
      title: this.t("pickerTitle", "Slashtype snippets"),
      content: `<div class="slashtype-dialog">
        <div class="slashtype-toolbar">
          <input class="b3-text-field slashtype-search" type="search" placeholder="${core.escapeHtml(this.t("pickerPlaceholder", "Filter by /keyword or text..."))}" />
          <button type="button" class="b3-button b3-button--outline" data-action="add">${core.escapeHtml(this.t("addNew", "New snippet"))}</button>
          <button type="button" class="b3-button b3-button--outline" data-action="sync">${core.escapeHtml(this.t("syncNow", "Sync now"))}</button>
          <button type="button" class="b3-button b3-button--outline" data-action="settings">${core.escapeHtml(this.t("openSettings", "Settings"))}</button>
        </div>
        <div class="slashtype-list"></div>
      </div>`,
      width: "560px",
    });

    const searchInput = dialog.element.querySelector(".slashtype-search");
    const listEl = dialog.element.querySelector(".slashtype-list");

    const renderList = () => {
      const items = core.filterSnippets(this.activeSnippets(), searchInput.value);
      listEl.innerHTML = "";
      if (items.length === 0) {
        const empty = document.createElement("div");
        empty.className = "slashtype-empty";
        empty.textContent = this.t("pickerEmpty", "No matching snippets.");
        listEl.appendChild(empty);
        return;
      }
      for (const snippet of items) {
        const row = document.createElement("button");
        row.type = "button";
        row.className = "slashtype-row";
        row.innerHTML = `<div class="slashtype-row__head">
          <span class="slashtype-row__kw">${core.escapeHtml(snippet.keyword)}</span>
          <span class="slashtype-row__name">${core.escapeHtml(snippet.name)}</span>
        </div>
        <div class="slashtype-row__body">${core.escapeHtml(snippet.text)}</div>`;
        row.addEventListener("click", async () => {
          const expanded = await this.expandSnippet(snippet);
          dialog.destroy();
          const protyle = this.activeProtyle();
          if (protyle && typeof protyle.insert === "function") {
            protyle.insert(expanded);
            if (typeof siyuan.showMessage === "function") {
              siyuan.showMessage(this.t("insertedSnippet", "Inserted {keyword}.", { keyword: snippet.keyword }));
            }
          } else {
            await writeClipboardSafely(expanded);
            if (typeof siyuan.showMessage === "function") {
              siyuan.showMessage(this.t("copiedSnippet", "Copied {keyword} to clipboard.", { keyword: snippet.keyword }));
            }
          }
        });
        listEl.appendChild(row);
      }
    };

    searchInput.addEventListener("input", renderList);
    dialog.element.querySelector('[data-action="add"]').addEventListener("click", () => {
      dialog.destroy();
      this.openAddDialog();
    });
    dialog.element.querySelector('[data-action="sync"]').addEventListener("click", async () => {
      await this.syncCloud(true);
      renderList();
    });
    dialog.element.querySelector('[data-action="settings"]').addEventListener("click", () => {
      dialog.destroy();
      this.openSetting();
    });

    renderList();
    setTimeout(() => searchInput.focus(), 20);
  }

  openAddDialog() {
    const dialog = new siyuan.Dialog({
      title: this.t("addTitle", "Add Slashtype snippet"),
      content: `<div class="slashtype-form">
        <div class="slashtype-field">
          <label>${core.escapeHtml(this.t("keywordLabel", "Keyword (starts with /)"))}</label>
          <input class="b3-text-field" data-field="keyword" placeholder="/sig" />
        </div>
        <div class="slashtype-field">
          <label>${core.escapeHtml(this.t("nameLabel", "Label (optional)"))}</label>
          <input class="b3-text-field" data-field="name" placeholder="Email signature" />
        </div>
        <div class="slashtype-field">
          <label>${core.escapeHtml(this.t("bodyLabel", "Snippet text ({date}, {time}, {datetime}, {clipboard})"))}</label>
          <textarea class="b3-text-field" data-field="text" rows="5" placeholder="Best regards,\nAlex"></textarea>
        </div>
        <div class="slashtype-actions">
          <button type="button" class="b3-button b3-button--cancel" data-action="cancel">${core.escapeHtml(this.t("cancelButton", "Cancel"))}</button>
          <button type="button" class="b3-button b3-button--text" data-action="save">${core.escapeHtml(this.t("saveButton", "Save snippet"))}</button>
        </div>
      </div>`,
      width: "480px",
    });

    const kwEl = dialog.element.querySelector('[data-field="keyword"]');
    const nameEl = dialog.element.querySelector('[data-field="name"]');
    const textEl = dialog.element.querySelector('[data-field="text"]');

    dialog.element.querySelector('[data-action="cancel"]').addEventListener("click", () => dialog.destroy());
    dialog.element.querySelector('[data-action="save"]').addEventListener("click", async () => {
      const normalized = core.normalizeSnippet({
        keyword: kwEl.value,
        name: nameEl.value,
        text: textEl.value,
      });
      if (!normalized) {
        if (typeof siyuan.showMessage === "function") {
          siyuan.showMessage("Enter a /keyword and snippet text.", 4000, "error");
        }
        return;
      }

      if (this.state.apiKey) {
        try {
          await core.addCloudSnippet(this.state.apiBase, this.state.apiKey, normalized);
          this.state.cloudSnippets = core.dedupeSnippets([...this.state.cloudSnippets, normalized]);
          await this.persistState();
          this.rebuildSlashItems();
          dialog.destroy();
          if (typeof siyuan.showMessage === "function") {
            siyuan.showMessage(this.t("savedCloud", "Saved {keyword} to your Slashtype library.", { keyword: normalized.keyword }));
          }
          return;
        } catch (err) {
          if (typeof siyuan.showMessage === "function") {
            siyuan.showMessage(this.t("syncFailed", "Slashtype sync failed: {error}", { error: err && err.message ? err.message : String(err) }), 6000, "error");
          }
          return;
        }
      }

      const existing = this.state.localSnippets.filter(
        (s) => s.keyword.toLowerCase() !== normalized.keyword.toLowerCase()
      );
      if (existing.length >= core.FREE_LOCAL_LIMIT) {
        if (typeof siyuan.showMessage === "function") {
          siyuan.showMessage(`Offline mode supports up to ${core.FREE_LOCAL_LIMIT} snippets. Connect a Slashtype library in Settings for unlimited synced snippets.`, 6000, "error");
        }
        return;
      }
      this.state.localSnippets = core.dedupeSnippets([...existing, normalized]);
      await this.persistState();
      this.rebuildSlashItems();
      dialog.destroy();
      if (typeof siyuan.showMessage === "function") {
        siyuan.showMessage(this.t("savedLocal", "Saved {keyword} locally.", { keyword: normalized.keyword }));
      }
    });

    setTimeout(() => kwEl.focus(), 20);
  }
}

module.exports = SlashtypeSiYuanPlugin;
module.exports.default = SlashtypeSiYuanPlugin;

  return module.exports;
})();

module.exports = __slashtype_entry;
module.exports.default = __slashtype_entry.default || __slashtype_entry;
