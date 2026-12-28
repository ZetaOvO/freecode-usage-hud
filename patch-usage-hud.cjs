#!/usr/bin/env node
"use strict";

// FreeCode Usage HUD — patch/restore script.
// Injects a small, read-only IPC bridge into FreeCode's desktop main/preload
// and loads the HUD scripts (themes, core, UI) from dist/local.html. Fully reversible via --restore.
//
// Works with both client layouts:
//   - resources/app.asar  (client 0.1.0-rc.2043+, the archive is rebuilt and the
//     ASAR header hash embedded in freecode.exe is updated at the same time)
//   - resources/app       (older unpacked clients)
// client-store.cjs does the archive work; this file only knows about anchors and blocks.

const fs = require("fs");
const path = require("path");
const { openStore } = require("./client-store.cjs");

const MARK_START = "freecode-usage-hud:start";
const MARK_END = "freecode-usage-hud:end";

const args = process.argv.slice(2);
const restore = args.includes("--restore");
const installDir = args.find(a => !a.startsWith("--")) || path.join(process.env.LOCALAPPDATA || "", "Programs", "freecode");
const scriptDir = __dirname;
const HUD_FILES = ["fcuh-themes.js", "fcuh-core.js", "fcuh-ui.js"];

// Injection anchors inside desktop/main.cjs. Each entry matches one build style and
// captures the minified/local names of the IPC handler registrar, the runtime and the
// signed-in account wrapper, so the injected handlers keep working across rebuilds.
const MAIN_ANCHORS = [
  {
    label: "minified",
    // h("usage",e=>S(t=>r.accountUsage(t.id,e===!0)))
    re: /(\w+)\("usage",(\w+)=>(\w+)\((\w+)=>(\w+)\.accountUsage\(\4\.id,\2===!0\)\)\)/g,
    capture: m => ({ anchor: m[0], handle: m[1], account: m[3], runtime: m[5] })
  },
  {
    label: "readable",
    re: /^[ \t]*handle\('usage', todayOnly => accountData\(user => runtime\.accountUsage\(user\.id, todayOnly === true\)\)\)/gm,
    capture: m => ({ anchor: m[0], handle: "handle", account: "accountData", runtime: "runtime" })
  }
];

// Injection anchors inside desktop/preload.cjs, exposing usageHud / usageHudAccount on window.localFreecode.
const PRELOAD_ANCHORS = [
  {
    label: "minified",
    // usage:e=>n.invoke("local:usage",e===!0),
    re: /usage:(\w+)=>(\w+)\.invoke\("local:usage",\1===!0\),/g,
    capture: m => ({ anchor: m[0], request: m[1], invoke: m[2] })
  },
  {
    label: "readable",
    re: /^[ \t]*usage: todayOnly => ipcRenderer\.invoke\('local:usage', todayOnly === true\),/gm,
    capture: m => ({ anchor: m[0], request: "todayOnly", invoke: "ipcRenderer" })
  }
];

const HTML_BLOCK = [
  '      <script src="./hud/fcuh-themes.js"></script>',
  '      <script src="./hud/fcuh-core.js"></script>',
  '      <script src="./hud/fcuh-ui.js"></script>'
];

const MAIN_BLOCK = [
  "    const usageHudShape = (value, depth = 2) => {",
  "      if (value === null || value === undefined) return String(value)",
  "      if (Array.isArray(value)) return 'array(' + value.length + ')' + (depth > 0 && value.length ? '[' + usageHudShape(value[0], depth - 1) + ']' : '')",
  "      if (typeof value === 'string') return 'str(' + value.length + ')'",
  "      if (typeof value !== 'object') return typeof value",
  "      if (depth <= 0) return '{...}'",
  "      const keys = Object.keys(value)",
  "      return '{' + keys.slice(0, 24).map(key => key + ':' + usageHudShape(value[key], depth - 1)).join(',') + (keys.length > 24 ? ',...' : '') + '}'",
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
  "    const usageHudIdKind = id => !id ? '' : id.indexOf('ses_') === 0 ? 'ses' : id.indexOf('local_') === 0 ? 'local' : id.indexOf('msg_') === 0 ? 'msg' : 'other'",
  "    // runtime.api wraps engine failures in nested Effect/FiberFailure objects; walk own data properties to recover the real status/body.",
  "    const usageHudFailure = error => {",
  "      let status = 0, message = '', body = '', visited = 0",
  "      const queue = [{ value: error, depth: 0 }]",
  "      const seen = new Set()",
  "      const generic = /^engine_(unavailable|timeout|cancelled|stopped|invalid_response)$/i",
  "      while (queue.length && visited < 200) {",
  "        const item = queue.shift()",
  "        const value = item.value",
  "        if (value === null || value === undefined || item.depth > 8) continue",
  "        if (typeof value !== 'object') continue",
  "        if (seen.has(value)) continue",
  "        seen.add(value)",
  "        visited += 1",
  "        const code = Number(value.status)",
  "        if (!status && code >= 100 && code <= 599) status = code",
  "        if (!body && typeof value.stdout === 'string' && value.stdout) body = value.stdout",
  "        const text = typeof value.message === 'string' ? value.message : ''",
  "        if (text && (!message || (item.depth > 0 && !generic.test(text) && /fail|error|invalid|cursor|not found|forbidden|unauthorized/i.test(text)))) message = text",
  "        let keys = []",
  "        try { keys = Object.getOwnPropertyNames(value) } catch {}",
  "        for (const key of keys) {",
  "          if (key === 'stack' || key === 'stdout' || key === 'body' || key === 'headers' || key === 'request' || key === 'response' || key === 'message') continue",
  "          let desc",
  "          try { desc = Object.getOwnPropertyDescriptor(value, key) } catch { continue }",
  "          if (!desc || !('value' in desc)) continue",
  "          const child = desc.value",
  "          if (child && typeof child === 'object') queue.push({ value: child, depth: item.depth + 1 })",
  "        }",
  "      }",
  "      if (!status && message) {",
  "        const found = /\\((\\d{3})\\)/.exec(message)",
  "        if (found) status = Number(found[1])",
  "      }",
  "      if (!message) message = String(error || 'engine_error')",
  "      return { status, message, body }",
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
  "      valid = valid && (pathname === '/api/session' || pathname === '/api/session/active' || pathname === '/api/experimental/session/stats' || /^\\/api\\/session\\/[^/]+$/.test(pathname) || /^\\/api\\/session\\/[^/]+\\/message$/.test(pathname))",
  "      if (!valid) {",
  "        usageHudLog('reject path=' + JSON.stringify(raw.slice(0, 160)))",
  "        return { ok: false, status: 0, error: 'invalid_request' }",
  "      }",
  "      const target = pathname + (query ? '?' + query : '')",
  "      const key = pathname.replace(/^\\/api\\/session\\/[^/]+(\\/message)?$/, (_, tail) => '/api/session/{id}' + (tail || ''))",
  "      const idRaw = parts[0] === 'session' && parts.length >= 2 && parts[1] !== 'active' ? parts[1] : ''",
  "      const seenKey = key + (idRaw ? '[' + usageHudIdKind(idRaw) + ']' : '')",
  "      const started = Date.now()",
  "      try {",
  "        const json = await runtime.api('GET', target)",
  "        const seen = globalThis.__freecodeUsageHudSeen || (globalThis.__freecodeUsageHudSeen = new Set())",
  "        if (!seen.has(seenKey)) {",
  "          seen.add(seenKey)",
  "          usageHudLog('ok ' + seenKey + (query ? '?' + query.slice(0, 160) : '') + ' ' + (Date.now() - started) + 'ms shape=' + usageHudShape(json).slice(0, 700))",
  "          if (pathname === '/api/experimental/session/stats' && json && json.data && typeof json.data === 'object') {",
  "            const d = json.data",
  "            const m = Array.isArray(d.models) && d.models[0] && typeof d.models[0] === 'object' ? d.models[0] : null",
  "            usageHudLog('stats tokens=' + JSON.stringify(d.tokens === undefined ? null : d.tokens) + ' models[0]=' + JSON.stringify(m ? { model: m.model, steps: m.steps, tokens: m.tokens, cost: m.cost } : null).slice(0, 420) + ' range=' + JSON.stringify(d.range === undefined ? null : d.range))",
  "          }",
  "          if (key === '/api/session/{id}/message' && json && Array.isArray(json.data) && json.data[0] && typeof json.data[0] === 'object') {",
  "            const first = json.data[0]",
  "            const sub = name => first[name] && typeof first[name] === 'object' ? Object.keys(first[name]).join(',') : '-'",
  "            usageHudLog('message[0] keys=' + Object.keys(first).join(',') + ' infoKeys=' + sub('info') + ' dataKeys=' + sub('data') + ' parts=' + (Array.isArray(first.parts) ? first.parts.length : Array.isArray(first.content) ? first.content.length : 0))",
  "            // Numeric-only token summary of the first assistant row, to confirm whether the engine records cache tokens at all.",
  "            const sample = json.data.find(row => row && typeof row === 'object' && [row.type, row.role, row.data && row.data.role, row.data && row.data.type, row.info && row.info.role].indexOf('assistant') >= 0)",
  "            if (sample) {",
  "              const src = sample.data && typeof sample.data === 'object' ? sample.data : sample.info && typeof sample.info === 'object' ? sample.info : sample",
  "              const tk = src.tokens && typeof src.tokens === 'object' ? src.tokens : null",
  "              const cache = tk && tk.cache && typeof tk.cache === 'object' ? tk.cache : {}",
  "              const field = v => typeof v === 'number' && Number.isFinite(v) ? v : v === undefined || v === null ? null : typeof v",
  "              usageHudLog('message assistant tokens=' + JSON.stringify(tk ? { input: field(tk.input), output: field(tk.output), reasoning: field(tk.reasoning), cache: { read: field(cache.read), write: field(cache.write) } } : null))",
  "            }",
  "          }",
  "        }",
  "        return { ok: true, status: 200, json: json === undefined ? null : json }",
  "      } catch (error) {",
  "        const failure = usageHudFailure(error)",
  "        usageHudLog('fail ' + seenKey + (query ? '?' + query.slice(0, 160) : '') + ' status=' + failure.status + ' ' + (Date.now() - started) + 'ms error=' + JSON.stringify(failure.message.slice(0, 200)) + (failure.body ? ' body=' + JSON.stringify(failure.body.slice(0, 240)) : ''))",
  "        return { ok: false, status: failure.status, error: failure.status ? 'HTTP ' + failure.status : failure.message.slice(0, 200) }",
  "      }",
  "    })",
  "    handle('usage-hud-account', async () => {",
  "      try {",
  "        const result = await accountData(async user => {",
  "          const outcomes = await Promise.allSettled([",
  "            runtime.accountUsage(user.id, false),",
  "            runtime.fundedPickerModels(user.id, false)",
  "          ])",
  "          const reason = outcome => outcome.status === 'rejected' ? String((outcome.reason && (outcome.reason.code || outcome.reason.message)) || 'unavailable').slice(0, 160) : null",
  "          return {",
  "            usage: outcomes[0].status === 'fulfilled' ? outcomes[0].value : null,",
  "            funded: outcomes[1].status === 'fulfilled' ? outcomes[1].value : null,",
  "            errors: { usage: reason(outcomes[0]), funded: reason(outcomes[1]) }",
  "          }",
  "        })",
  "        const seen = globalThis.__freecodeUsageHudSeen || (globalThis.__freecodeUsageHudSeen = new Set())",
  "        if (!seen.has('account')) {",
  "          seen.add('account')",
  "          usageHudLog('ok account shape=' + usageHudShape(result, 3).slice(0, 900))",
  "        }",
  "        return result",
  "      } catch (error) {",
  "        const code = String((error && (error.code || error.message)) || error || 'account_unavailable').slice(0, 160)",
  "        usageHudLog('fail account error=' + JSON.stringify(code))",
  "        return { usage: null, funded: null, errors: { account: code } }",
  "      }",
  "    })"
];

function fail(message) {
  console.error("[freecode-usage-hud] " + message);
  process.exit(1);
}

function eolOf(text) {
  return text.includes("\r\n") ? "\r\n" : "\n";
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

  return { text: text.slice(0, from) + text.slice(to), found: true };
}

// Finds the single injection anchor among the known build styles.
function findAnchor(text, defs, label) {
  for (const def of defs) {
    const re = new RegExp(def.re.source, def.re.flags);
    const matches = [];
    let m;
    while ((m = re.exec(text))) matches.push(m);
    if (matches.length > 1) fail(label + " 中找到多处（" + matches.length + "）注入锚点，无法确定注入位置，已停止。");
    if (matches.length === 1) return { ...def.capture(matches[0]), label: def.label };
  }
  fail(label + " 中未找到注入锚点，可能 FreeCode 版本已变化，已停止（未修改任何文件）。请更新 freecode-usage-hud 后重试。");
}

function insertAfterAnchor(text, anchor, block, label) {
  const idx = text.indexOf(anchor);
  if (idx < 0 || countOccurrences(text, anchor) !== 1) fail(label + " 中的注入锚点不唯一，已停止。");
  const end = idx + anchor.length;
  return text.slice(0, end) + eolOf(text) + block + text.slice(end);
}

function insertBeforeBodyEnd(text, block, label) {
  const closeIdx = text.lastIndexOf("</body>");
  if (closeIdx < 0 || countOccurrences(text, "</body>") !== 1) {
    fail(label + " 中未找到唯一的 </body>，无法注入 HUD 脚本，已停止。");
  }
  const eol = eolOf(text);
  const lineStart = text.lastIndexOf("\n", closeIdx) + 1;
  const prefix = text.slice(lineStart, closeIdx);
  if (prefix.trim() === "") return text.slice(0, lineStart) + block + text.slice(lineStart);
  return text.slice(0, closeIdx) + eol + block + text.slice(closeIdx);
}

// Rewrites the stored main-process block for the identifiers captured from the anchor.
function renderMainBlock(info, eol) {
  const body = MAIN_BLOCK.map(line => line
    .replace(/^    handle\(/gm, "    hudHandle(")
    .replace(/runtime\.api\(/g, "hudRuntime.api(")
    .replace(/accountData\(/g, "hudAccount(")
    .replace(/runtime\.accountUsage\(/g, "hudRuntime.accountUsage(")
    .replace(/runtime\.fundedPickerModels\(/g, "hudRuntime.fundedPickerModels("));
  const alias = "    const hudHandle = " + info.handle + ", hudRuntime = " + info.runtime + ", hudAccount = " + info.account + ";";
  return renderBlock([alias, ...body], eol, false);
}

function renderPreloadBlock(info, eol) {
  const body = [
    "  usageHud: " + info.request + " => " + info.invoke + ".invoke('local:usage-hud', " + info.request + "),",
    "  usageHudAccount: () => " + info.invoke + ".invoke('local:usage-hud-account'),"
  ];
  return renderBlock(body, eol, false);
}

function readHudFiles() {
  return HUD_FILES.map(name => {
    const file = path.join(scriptDir, "hud", name);
    if (!fs.existsSync(file)) fail("未找到 HUD 脚本：" + file);
    return { name, content: fs.readFileSync(file, "utf8") };
  });
}

function removeLegacyBackups(store) {
  if (store.mode !== "dir") return;
  for (const rel of ["dist/.hud-backup", "desktop/.hud-backup", "dist/.zh-backup", "desktop/.zh-backup"]) {
    const dir = path.join(store.appDir, ...rel.split("/"));
    if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
  }
}

function main() {
  let store;
  try { store = openStore(installDir); } catch (error) { fail(error.message); }
  const layout = store.mode === "asar" ? "resources/app.asar" : "resources/app";
  console.log("[freecode-usage-hud] 客户端 " + store.version + "（build " + store.buildNumber + "），布局：" + layout);

  const targets = [
    { rel: "desktop/main.cjs", html: false },
    { rel: "desktop/preload.cjs", html: false },
    { rel: "dist/local.html", html: true }
  ];
  for (const target of targets) {
    if (store.read(target.rel) === null) fail("客户端中未找到 " + target.rel + "，可能 FreeCode 版本结构已变化，已停止（未修改任何文件）。");
  }

  if (restore) {
    let removed = 0;
    for (const target of targets) {
      const before = store.read(target.rel);
      const result = stripBlock(before, target.html, target.rel);
      if (!result.found) continue;
      store.write(target.rel, result.text);
      removed += 1;
      console.log("[restore] " + target.rel + "：已移除 freecode-usage-hud 代码块");
    }
    let filesRemoved = 0;
    for (const name of HUD_FILES) {
      const rel = "dist/hud/" + name;
      if (store.exists(rel)) { store.remove(rel); filesRemoved += 1; }
    }
    try {
      const result = store.commit({ backup: false });
      if (removed === 0 && filesRemoved === 0) console.log("[restore] 未发现 HUD 注入，无需处理");
      else console.log("[restore] 完成：清理 " + result.changed.length + " 处（app.asar 已重建并同步完整性校验）");
    } catch (error) { fail(error.message); }
    removeLegacyBackups(store);
    return;
  }

  // ---- apply ----
  const hudFiles = readHudFiles();

  const mainText = store.read("desktop/main.cjs");
  const mainStripped = stripBlock(mainText, false, "desktop/main.cjs");
  const mainInfo = findAnchor(mainStripped.text, MAIN_ANCHORS, "desktop/main.cjs");
  const mainNext = insertAfterAnchor(mainStripped.text, mainInfo.anchor, renderMainBlock(mainInfo, eolOf(mainStripped.text)), "desktop/main.cjs");
  store.write("desktop/main.cjs", mainNext);

  const preloadText = store.read("desktop/preload.cjs");
  const preloadStripped = stripBlock(preloadText, false, "desktop/preload.cjs");
  const preloadInfo = findAnchor(preloadStripped.text, PRELOAD_ANCHORS, "desktop/preload.cjs");
  const preloadNext = insertAfterAnchor(preloadStripped.text, preloadInfo.anchor, renderPreloadBlock(preloadInfo, eolOf(preloadStripped.text)), "desktop/preload.cjs");
  store.write("desktop/preload.cjs", preloadNext);

  const htmlText = store.read("dist/local.html");
  const htmlStripped = stripBlock(htmlText, true, "dist/local.html");
  const htmlNext = insertBeforeBodyEnd(htmlStripped.text, renderBlock(HTML_BLOCK, eolOf(htmlStripped.text), true), "dist/local.html");
  store.write("dist/local.html", htmlNext);

  for (const file of hudFiles) store.write("dist/hud/" + file.name, file.content);

  let result;
  try { result = store.commit(); } catch (error) { fail(error.message); }
  const state = [mainStripped.found, preloadStripped.found, htmlStripped.found].some(Boolean) ? "refreshed" : "injected";
  console.log("[apply] main.cjs / preload.cjs / local.html：" + state + " freecode-usage-hud（锚点：" + mainInfo.label + " / " + preloadInfo.label + "）");
  console.log("[apply] HUD 脚本：" + HUD_FILES.join(", ") + " -> dist/hud/");
  if (result.changed.length === 0) console.log("[apply] 已是最新，无需改动客户端文件");
  else console.log("[apply] 完成：写入 " + result.changed.length + " 个文件" + (store.mode === "asar" ? "（app.asar 已重建，freecode.exe 内的完整性校验值已同步）" : ""));
}

main();
