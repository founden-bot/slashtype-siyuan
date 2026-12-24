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
