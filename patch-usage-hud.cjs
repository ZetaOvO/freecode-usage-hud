#!/usr/bin/env node
"use strict";

// FreeCode Usage HUD — patch/restore script.
// Injects a small, read-only IPC bridge into FreeCode's desktop main/preload
// and loads the HUD scripts from dist/local.html. Fully reversible via --restore.

const fs = require("fs");
const path = require("path");

const MARK_START = "freecode-usage-hud:start";
const MARK_END = "freecode-usage-hud:end";

const args = process.argv.slice(2);
const restore = args.includes("--restore");
const installDir = args.find(a => !a.startsWith("--")) || path.join(process.env.LOCALAPPDATA || "", "Programs", "freecode");

const appDir = path.join(installDir, "resources", "app");
const desktopDir = path.join(appDir, "desktop");
const distDir = path.join(appDir, "dist");

const targets = {
  main: {
    file: path.join(desktopDir, "main.cjs"),
    backup: path.join(desktopDir, ".hud-backup", "main.cjs"),
    html: false
  },
  preload: {
    file: path.join(desktopDir, "preload.cjs"),
    backup: path.join(desktopDir, ".hud-backup", "preload.cjs"),
    html: false
  },
  html: {
    file: path.join(distDir, "local.html"),
    backup: path.join(distDir, ".hud-backup", "local.html"),
    html: true
  }
};

const MAIN_ANCHOR = "    handle('usage', todayOnly => accountData(user => runtime.accountUsage(user.id, todayOnly === true)))";
const PRELOAD_ANCHOR = "  usage: todayOnly => ipcRenderer.invoke('local:usage', todayOnly === true),";

// Snippets are stored as line arrays so the injected code stays easy to read here.
const MAIN_BLOCK = [
  "    const usageHudShape = (value, depth = 2) => {",
  "      if (value === null || value === undefined) return String(value)",
  "      if (Array.isArray(value)) return 'array(' + value.length + ')' + (depth > 0 && value.length ? '[' + usageHudShape(value[0], depth - 1) + ']' : '')",
  "      if (typeof value === 'string') return 'str(' + value.length + ')'",
  "      if (typeof value !== 'object') return typeof value",
  "      if (depth <= 0) return '{...}'",
  "      const keys = Object.keys(value)",
  "      return '{' + keys.slice(0, 20).map(key => key + ':' + usageHudShape(value[key], depth - 1)).join(',') + (keys.length > 20 ? ',...' : '') + '}'",
  "    }",
  "    const usageHudLog = line => {",
  "      try {",
  "        const fs = require('node:fs')",
  "        const path = require('node:path')",
  "        const os = require('node:os')",
  "        const file = path.join(os.tmpdir(), 'freecode-usage-hud.log')",
  "        let lines = []",
  "        try { lines = fs.readFileSync(file, 'utf8').split(/\\r?\\n/).filter(Boolean) } catch {}",
  "        lines.push(new Date().toISOString() + ' ' + line)",
  "        fs.writeFileSync(file, lines.slice(-40).join('\\n') + '\\n', 'utf8')",
  "      } catch {}",
  "    }",
  "    handle('usage-hud', async request => {",
  "      const raw = request && typeof request.path === 'string' ? request.path : ''",
  "      const mark = raw.indexOf('?')",
  "      const pathname = mark < 0 ? raw : raw.slice(0, mark)",
  "      const query = mark < 0 ? '' : raw.slice(mark + 1)",
  "      const parts = pathname.startsWith('/api/') ? pathname.slice(5).split('/') : []",
  "      let valid = parts.length > 0 && raw.length <= 2048 && !/[\\\\#\\u0000-\\u001f\\u007f\\s]/.test(pathname)",
  "      valid = valid && parts.every(part => {",
  "        if (!part) return false",
  "        let decoded",
  "        try { decoded = decodeURIComponent(part) } catch { return false }",
  "        return decoded !== '.' && decoded !== '..' && !/[\\/\\\\\\u0000-\\u001f\\u007f]/.test(decoded)",
  "      })",
  "      valid = valid && /^[A-Za-z0-9_%=&.+\\-!~*'()]*$/.test(query)",
  "      valid = valid && (pathname === '/api/session' || pathname === '/api/session/active' || pathname === '/api/experimental/usage/limits' || pathname === '/api/experimental/session/stats' || /^\\/api\\/session\\/[^/]+$/.test(pathname) || /^\\/api\\/session\\/[^/]+\\/message$/.test(pathname))",
  "      if (!valid) {",
  "        usageHudLog('reject path=' + JSON.stringify(raw.slice(0, 160)))",
  "        return { ok: false, status: 0, error: 'invalid_request' }",
  "      }",
  "      const target = pathname + (query ? '?' + query : '')",
  "      const key = pathname.replace(/^\\/api\\/session\\/[^/]+(\\/message)?$/, (_, tail) => '/api/session/{id}' + (tail || ''))",
  "      const started = Date.now()",
  "      try {",
  "        const json = await runtime.api('GET', target)",
  "        const seen = globalThis.__freecodeUsageHudSeen || (globalThis.__freecodeUsageHudSeen = new Set())",
  "        if (!seen.has(key)) {",
  "          seen.add(key)",
  "          usageHudLog('ok ' + key + (query ? '?' + query.slice(0, 160) : '') + ' ' + (Date.now() - started) + 'ms shape=' + usageHudShape(json).slice(0, 700))",
  "        }",
  "        return { ok: true, status: 200, json: json === undefined ? null : json }",
  "      } catch (error) {",
  "        const chain = [error, error && error.cause, error && error.cause && error.cause.cause, error && error.cause && error.cause.error]",
  "        let status = 0, message = '', body = ''",
  "        for (const item of chain) {",
  "          if (!item || typeof item !== 'object') continue",
  "          if (!status && Number(item.status) >= 100 && Number(item.status) <= 599) status = Number(item.status)",
  "          if (!message && typeof item.message === 'string' && item.message) message = item.message",
  "          if (!body && typeof item.stdout === 'string' && item.stdout) body = item.stdout",
  "        }",
  "        if (!status) {",
  "          const found = /\\((\\d{3})\\)/.exec(message)",
  "          if (found) status = Number(found[1])",
  "        }",
  "        if (!message) message = String(error || 'engine_error')",
  "        usageHudLog('fail ' + key + (query ? '?' + query.slice(0, 160) : '') + ' status=' + status + ' ' + (Date.now() - started) + 'ms error=' + JSON.stringify(message.slice(0, 200)) + (body ? ' body=' + JSON.stringify(body.slice(0, 240)) : ''))",
  "        return { ok: false, status, error: status ? 'HTTP ' + status : message.slice(0, 200) }",
  "      }",
  "    })"
];

const PRELOAD_BLOCK = [
  "  usageHud: request => ipcRenderer.invoke('local:usage-hud', request),"
];

const HTML_BLOCK = [
  '      <script src="./hud/fcuh-core.js"></script>',
  '      <script src="./hud/fcuh-ui.js"></script>'
];

function fail(message) {
  console.error("[freecode-usage-hud] " + message);
  process.exit(1);
}

function eolOf(text) {
  return text.includes("\r\n") ? "\r\n" : "\n";
}

// Returns the full block, including start/end marker lines, joined with eol and ending with eol.
function renderBlock(bodyLines, eol, html) {
  const lines = html
    ? ["      <!-- " + MARK_START + " -->", ...bodyLines, "      <!-- " + MARK_END + " -->"]
    : ["    // " + MARK_START, ...bodyLines, "    // " + MARK_END];
  return lines.join(eol) + eol;
}

// Removes a managed block. Returns { text, found }.
function stripBlock(text, html, label) {
  const startToken = html ? "<!-- " + MARK_START + " -->" : "// " + MARK_START;
  const endToken = html ? "<!-- " + MARK_END + " -->" : "// " + MARK_END;
  const startIdx = text.indexOf(startToken);
  const endIdx = text.indexOf(endToken);

  if (startIdx < 0 && endIdx < 0) return { text, found: false };
  if (startIdx < 0 || endIdx < 0 || endIdx < startIdx) {
    fail(label + " 中的 freecode-usage-hud 标记不完整，请检查该文件（或重新安装 FreeCode）后再试。");
  }
  if (text.indexOf(startToken, startIdx + startToken.length) >= 0 || text.indexOf(endToken, endIdx + endToken.length) >= 0) {
    fail(label + " 中存在重复的 freecode-usage-hud 标记，请手动清理后再试。");
  }

  // Start of the line that contains the start marker.
  const from = text.lastIndexOf("\n", startIdx) + 1;
  const leading = text.slice(from, startIdx);
  if (leading.trim() !== "") {
    fail(label + " 中的 freecode-usage-hud 起始标记不在独立行上，已停止以免破坏文件。");
  }

  // End of the line that contains the end marker, including its line break.
  let to = text.indexOf("\n", endIdx + endToken.length);
  if (to < 0) to = text.length;
  else to += 1;

  const next = text.slice(0, from) + text.slice(to);
  return { text: next, found: true };
}

function countOccurrences(text, needle) {
  let count = 0;
  let idx = text.indexOf(needle);
  while (idx >= 0) {
    count += 1;
    idx = text.indexOf(needle, idx + needle.length);
  }
  return count;
}

function insertAfterLine(text, anchor, block, label) {
  const count = countOccurrences(text, anchor);
  if (count !== 1) {
    fail(label + " 中未找到唯一的注入锚点（找到 " + count + " 处），可能 FreeCode 版本已变化，已停止。");
  }
  const anchorIdx = text.indexOf(anchor);
  const lineEnd = text.indexOf("\n", anchorIdx);
  if (lineEnd < 0) return text + eolOf(text) + block;
  return text.slice(0, lineEnd + 1) + block + text.slice(lineEnd + 1);
}

function insertBeforeBodyEnd(text, block, label) {
  const closeIdx = text.lastIndexOf("</body>");
  if (closeIdx < 0 || countOccurrences(text, "</body>") !== 1) {
    fail(label + " 中未找到唯一的 </body>，无法注入 HUD 脚本，已停止。");
  }
  const eol = eolOf(text);
  const lineStart = text.lastIndexOf("\n", closeIdx) + 1;
  const prefix = text.slice(lineStart, closeIdx);
  if (prefix.trim() === "") {
    return text.slice(0, lineStart) + block + text.slice(lineStart);
  }
  return text.slice(0, closeIdx) + eol + block + text.slice(closeIdx);
}

function ensureBackup(target, currentText, label, allowRefresh) {
  fs.mkdirSync(path.dirname(target.backup), { recursive: true });
  const exists = fs.existsSync(target.backup);
  if (!exists || allowRefresh) {
    fs.writeFileSync(target.backup, currentText, "utf8");
    return true;
  }
  return false;
}

if (!fs.existsSync(path.join(appDir, "desktop", "main.cjs"))) {
  fail("未找到 FreeCode 安装目录：" + appDir + "。请用 -InstallDir 指定实际安装路径。");
}
for (const target of Object.values(targets)) {
  if (!fs.existsSync(target.file)) fail("未找到目标文件：" + target.file);
}

let changed = 0;
let alreadyClean = 0;

if (restore) {
  for (const [name, target] of Object.entries(targets)) {
    const original = fs.readFileSync(target.file, "utf8");
    const result = stripBlock(original, target.html, target.file);
    if (!result.found) {
      alreadyClean += 1;
      continue;
    }
    fs.writeFileSync(target.file, result.text, "utf8");
    changed += 1;
    console.log("[restore] " + name + ": removed freecode-usage-hud block");
  }
  if (changed === 0) console.log("[restore] no freecode-usage-hud block found; nothing to do");
  else console.log("[restore] restored " + changed + " file(s)");
  process.exit(0);
}

function applyOne(name, target, anchor, blockLines, isHtml) {
  const original = fs.readFileSync(target.file, "utf8");
  const stripped = stripBlock(original, isHtml, target.file);
  const eol = eolOf(original);
  const block = renderBlock(blockLines, eol, isHtml);

  // Only refresh the backup when the file was not already carrying a HUD block;
  // this keeps the backup a copy of the unpatched file even across uninstall/reinstall cycles.
  const backedUp = ensureBackup(target, original, target.file, !stripped.found);

  let next;
  if (isHtml) next = insertBeforeBodyEnd(stripped.text, block, target.file);
  else next = insertAfterLine(stripped.text, anchor, block, target.file);

  if (next !== original) {
    fs.writeFileSync(target.file, next, "utf8");
    changed += 1;
    console.log("[apply] " + name + ": " + (stripped.found ? "refreshed" : "injected") + " freecode-usage-hud block" + (backedUp ? " (backup saved)" : ""));
  } else {
    alreadyClean += 1;
    console.log("[apply] " + name + ": already up to date");
  }
}

applyOne("main", targets.main, MAIN_ANCHOR, MAIN_BLOCK, false);
applyOne("preload", targets.preload, PRELOAD_ANCHOR, PRELOAD_BLOCK, false);
applyOne("html", targets.html, null, HTML_BLOCK, true);

console.log("[apply] done; changed=" + changed + ", unchanged=" + alreadyClean);