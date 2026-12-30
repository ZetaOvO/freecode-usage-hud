// FreeCode Usage HUD — floating overlay UI (injected into FreeCode's local window).
// Talks to the FreeCode engine only through window.localFreecode.usageHud -> IPC -> runtime.api.
(function () {
    "use strict";
    if (window.__freecodeUsageHudBooted) return;
    window.__freecodeUsageHudBooted = true;

    var C = window.FCUH;
    if (!C) return;

    var t = C.t, num = C.num;
    var STORE_KEY = "freecode-usage-hud:v1";
    var SPEED_KEY = "freecode-usage-hud:speed:v1";
    var TABS = [
        ["session", "tabSession"],
        ["today", "tabToday"],
        ["month", "tabMonth"],
        ["all", "tabAll"]
    ];
    var TOKEN_COLORS = { input: "c-input", output: "c-output", reasoning: "c-reasoning", cacheRead: "c-cread", cacheWrite: "c-cwrite" };

    var state = {
        collapsed: false,
        style: "",          // style id from window.FCUH_THEMES; resolved (with fallback) by themeDef()
        styleOpen: false,   // style picker under the header
        heat: { weeks: HEAT_WEEKS, startTs: 0, todayKey: "", byKey: {}, loading: false, error: null, fetchedAt: 0 },
        tab: "session",
        x: null,
        y: null,
        chats: [],
        sessionId: null,
        session: null,
        sessionLoadedAt: 0,
        data: null,
        account: null,
        accountAt: 0,
        accountLoading: false,
        speed: { store: null, rounds: [], loading: false, error: null, fetchedAt: 0, scannedCount: 0 },
        reset: { from: 0, fetchedAt: 0, loading: false, data: null, error: null, run: null, tries: 0 },
        loading: false,
        pendingRefresh: false,
        retryCount: 0,
        retryTimer: null,
        error: null
    };

    var RETRY_DELAYS = [2000, 5000, 10000, 20000];
    // Daily usage heatmap (month tab): trailing 16 weeks, one stats request per calendar day.
    var HEAT_WEEKS = 16;
    var HEAT_TTL_MS = 20000;
    var HEAT_RETRY_MS = 30000;
    var HEAT_CONCURRENCY = 6;
    var HEAT_OPACITY = [0, 0.28, 0.5, 0.72, 1];
    var EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    // `YYYY-MM-DD` -> { key, stats, fetchedAt, error }. Past days stay cached for the session; today refreshes on the TTL.
    var dayCache = Object.create(null);
    var heatRun = null, heatAgain = false;
    var speedRun = null, speedRescanAll = false, speedSaved = "";
    // "Since last reset" auto-retry: a launch can race the engine (engine_unavailable), so a failed summary
    // request backs off on its own timer a limited number of times instead of waiting for the next refresh.
    var resetRetryTimer = null;
    var RESET_RETRY_DELAY = 4000;
    var RESET_RETRY_MAX = 5;

    function modelLabels() {
        var funded = state.account && state.account.funded;
        return funded && funded.labels ? funded.labels : null;
    }

    function sessionById(id) {
        for (var i = 0; i < state.chats.length; i++) if (state.chats[i].id === id) return state.chats[i];
        return null;
    }

    var host = null, shadow = null, ticks = 0, drag = null;

    // ---- styles (swappable HUD looks) ---------------------------------------------------

    // Style definitions live in fcuh-themes.js (window.FCUH_THEMES) as plain CSS variable data. This file only
    // applies them to the HUD root and renders the picker; without that file the stylesheet defaults (the
    // Classic look) apply and the picker is hidden.

    function themeList() {
        var list = window.FCUH_THEMES;
        if (!Array.isArray(list)) return [];
        return list.filter(function (x) { return x && typeof x.id === "string" && x.vars && typeof x.vars === "object"; });
    }

    function themeDef(id) {
        var list = themeList();
        for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
        return list.length ? list[0] : null;
    }

    function hasTheme(id) {
        return themeList().some(function (x) { return x.id === id; });
    }

    function themeName(def) {
        var n = def.name;
        if (n && typeof n === "object") return String(n[C.lang()] || n.zh || n.en || def.id);
        return String(n || def.id);
    }

    // "auto" follows the client window; a style may pin itself to "light" or "dark".
    function themeMode(def, hostTheme) {
        return def && (def.mode === "dark" || def.mode === "light") ? def.mode : hostTheme;
    }

    // Inline custom properties: vars.base first, then vars[mode] overrides.
    function themeStyleAttr(def, mode) {
        if (!def) return "";
        var out = [], vars = def.vars || {};
        ["base", mode].forEach(function (scope) {
            var bag = vars[scope];
            if (!bag || typeof bag !== "object") return;
            for (var k in bag) {
                if (!/^--[a-z0-9-]+$/i.test(k)) continue;
                var v = String(bag[k]).replace(/[;<>"]/g, "").trim();
                if (v) out.push(k + ":" + v);
            }
        });
        return out.length ? ' style="' + esc(out.join(";")) + '"' : "";
    }

    // The FreeCode mark: a chromatic gradient plate (top-right) behind a dark plate with a white shell prompt.
    // Plate stops come from the style's swatch so a custom style recolors the mark with it.
    function platesSvg(def) {
        var stops = def.swatch && def.swatch.length >= 2 ? def.swatch : ["#F04C78", "#F2AB43", "#9FD348", "#27C0D4", "#6955ED"];
        var gid = "fcuh-plate-grad";
        var defs = '<defs><linearGradient id="' + gid + '" x1="0" y1="0" x2="1" y2="1">' + stops.map(function (c, i) {
            return '<stop offset="' + Math.round((i / (stops.length - 1)) * 100) + '%" stop-color="' + esc(c) + '"/>';
        }).join("") + '</linearGradient></defs>';
        return '<svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true" focusable="false">' + defs +
            '<rect x="8.5" y="1.5" width="22" height="22" rx="6" fill="url(#' + gid + ')"/>' +
            '<rect x="1.5" y="8.5" width="22" height="22" rx="6" fill="#090D0F" stroke="rgba(255,255,255,.16)" stroke-width=".75"/>' +
            '<text x="12.5" y="24.4" text-anchor="middle" font-size="15.5" font-weight="700" fill="#fff" font-family="\'Public Sans\',\'Segoe UI\',Arial,sans-serif">$</text>' +
        '</svg>';
    }

    function logoHtml(def) {
        if (def && def.logo === "plates") return '<span class="logo has-svg" aria-hidden="true">' + platesSvg(def) + '</span>';
        var glyph = def && def.glyph ? String(def.glyph).slice(0, 2) : "▦";
        return '<span class="logo" aria-hidden="true">' + esc(glyph) + '</span>';
    }

    function stylePickerHtml() {
        var list = themeList();
        if (list.length < 2) return "";
        var active = themeDef(state.style);
        var opts = list.map(function (def) {
            var on = active && def.id === active.id;
            var sw = (def.swatch && def.swatch.length >= 2 ? def.swatch : ["#888888", "#cccccc"]).map(function (c) { return esc(c); }).join(",");
            return '<button type="button" class="style-opt' + (on ? " on" : "") + '" role="radio" aria-checked="' + (on ? "true" : "false") + '" data-act="style-set" data-style-id="' + esc(def.id) + '" title="' + esc(themeName(def)) + '">' +
                '<i class="style-chip" style="background:linear-gradient(135deg,' + sw + ')" aria-hidden="true"></i>' +
                '<span class="style-name">' + esc(themeName(def)) + '</span>' +
            '</button>';
        }).join("");
        return '<div class="styles" role="radiogroup" aria-label="' + esc(t("styleTitle")) + '">' +
            '<div class="styles-head"><span>' + esc(t("styleTitle")) + '</span><span>' + esc(t("styleHint")) + '</span></div>' +
            '<div class="styles-opts">' + opts + '</div>' +
        '</div>';
    }

    // ---- storage ------------------------------------------------------------------------

    function loadSettings() {
        try {
            var raw = window.localStorage.getItem(STORE_KEY);
            if (!raw) return;
            var saved = JSON.parse(raw);
            if (!saved || typeof saved !== "object") return;
            if (saved.collapsed === true) state.collapsed = true;
            if (typeof saved.tab === "string" && TABS.some(function (x) { return x[0] === saved.tab; })) state.tab = saved.tab;
            if (typeof saved.style === "string" && saved.style) state.style = saved.style;
            if (typeof saved.x === "number" && isFinite(saved.x)) state.x = saved.x;
            if (typeof saved.y === "number" && isFinite(saved.y)) state.y = saved.y;
        } catch (e) {}
    }

    function saveSettings() {
        try {
            window.localStorage.setItem(STORE_KEY, JSON.stringify({ collapsed: state.collapsed, tab: state.tab, style: state.style, x: state.x, y: state.y }));
        } catch (e) {}
    }

    // ---- bridge -------------------------------------------------------------------------

    function bridgeCall(name, args) {
        try {
            var bridge = window.localFreecode;
            if (!bridge || typeof bridge[name] !== "function") return Promise.resolve(null);
            return Promise.resolve(bridge[name].apply(bridge, args || [])).catch(function () { return null; });
        } catch (e) {
            return Promise.resolve(null);
        }
    }

    function request(path) {
        var bridge = window.localFreecode;
        if (!bridge || typeof bridge.usageHud !== "function") return Promise.resolve({ ok: false, status: 0, error: "usage-hud bridge is not available" });
        try {
            return Promise.resolve(bridge.usageHud({ path: path })).then(function (res) {
                if (!res || typeof res !== "object") return { ok: false, status: 0, error: "empty response" };
                return res;
            }, function (error) {
                return { ok: false, status: 0, error: String((error && error.message) || error) };
            });
        } catch (error) {
            return Promise.resolve({ ok: false, status: 0, error: String((error && error.message) || error) });
        }
    }

    // FreeCode's local IPC bridge (window.localFreecode.recent/runningChats/...) replies with an
    // Effect-style envelope: { _tag: "Success", value: ... } or { _tag: "Failure", error: {...} }.
    // Unwrap it so callers can work with the payload; a Failure becomes null.
    function unwrapIpc(res) {
        var cur = res, depth = 0;
        while (cur && typeof cur === "object" && !Array.isArray(cur) && depth < 4) {
            if (cur._tag === "Failure") return null;
            if (cur._tag === "Success" && Object.prototype.hasOwnProperty.call(cur, "value")) { cur = cur.value; depth++; continue; }
            break;
        }
        return cur;
    }

    function unwrapList(res) {
        res = unwrapIpc(res);
        if (!res || res.ok === false) return null;
        if (Array.isArray(res)) return res;
        var json = unwrapIpc(res && Object.prototype.hasOwnProperty.call(res, "json") ? res.json : res);
        if (!json || typeof json !== "object") return null;
        if (Array.isArray(json)) return json;
        if (Array.isArray(json.data)) return json.data;
        if (Array.isArray(json.projects)) return json.projects;
        return null;
    }

    // localFreecode.runningChats() spreads its IPC envelope: { _tag, value: [[projectId, chatId], ...],
    // openCode, waiting } (or { _tag: "Failure", error, openCode, waiting }). Accept that shape, the
    // older { "0": [projectId, chatId], ... } spread, plain arrays and failures.
    function extractRunIds(res) {
        var json = res && Object.prototype.hasOwnProperty.call(res, "json") && res.ok !== undefined ? res.json : res;
        var ids = [];
        if (!json || typeof json !== "object") return ids;
        function add(item) {
            var id = Array.isArray(item) ? item[1] : (item && (item.chatId || item.chat || item.id)) || (typeof item === "string" ? item : null);
            if (typeof id === "string" && id && ids.indexOf(id) < 0) ids.push(id);
        }
        function addList(list) { if (Array.isArray(list)) list.forEach(add); }
        if (Array.isArray(json)) { addList(json); return ids; }
        if (json._tag === "Success" || json._tag === "Failure") addList(json.value);
        addList(json.runs);
        addList(json.waiting);
        if (Array.isArray(json.data)) addList(json.data);
        Object.keys(json).filter(function (k) { return /^\d+$/.test(k); }).sort(function (a, b) { return Number(a) - Number(b); }).forEach(function (k) { add(json[k]); });
        return ids;
    }

    // ---- loading ------------------------------------------------------------------------

    function statsPath(from, to, withTools) {
        return "/api/experimental/session/stats?from=" + num(from) + "&to=" + num(to) + "&timezone=" + encodeURIComponent(C.TIMEZONE) + (withTools ? "&tools=detail" : "");
    }

    function readStats(res) {
        return res && res.ok && res.json && res.json.data ? C.normalizeStats(res.json.data) : null;
    }

    function speedCursorOf(res) {
        if (!res || !res.ok || !res.json) return null;
        var json = unwrapIpc(res.json);
        return json && json.cursor && typeof json.cursor.next === "string" && json.cursor.next ? json.cursor.next : null;
    }

    // Speed rounds live in their own localStorage key so the user's HUD settings stay untouched.
    function loadSpeedStore() {
        try {
            var raw = window.localStorage.getItem(SPEED_KEY);
            var store = C.normalizeSpeedStore(raw ? JSON.parse(raw) : null);
            speedSaved = JSON.stringify(store);
            return store;
        } catch (e) {
            speedSaved = "";
            return C.normalizeSpeedStore(null);
        }
    }

    function applySpeedStore(store) {
        state.speed.store = C.normalizeSpeedStore(store);
        state.speed.rounds = C.flattenSpeedRounds(state.speed.store);
    }

    function saveSpeedStore() {
        try {
            var text = JSON.stringify(state.speed.store);
            if (text === speedSaved) return;
            window.localStorage.setItem(SPEED_KEY, text);
            speedSaved = text;
        } catch (e) {}
    }

    // Background scan of assistant-message timings; it never holds up the regular refresh.
    function refreshSpeed(agg, forceAll) {
        if (!agg || !Array.isArray(agg.apiSessions)) return null;
        if (speedRun) {
            if (forceAll) speedRescanAll = true;
            return speedRun;
        }
        var base = C.normalizeSpeedStore(state.speed.store);
        var dirty = false;
        state.speed.loading = true;
        speedRescanAll = false;
        speedRun = C.scanSpeedStore(request, agg.apiSessions, {
            cursor: agg.apiSessionsCursor || null,
            store: base,
            forceAll: !!forceAll
        }).then(function (res) {
            if (res) {
                var candidate = C.mergeSpeedStores(base, res.store || base);
                if (JSON.stringify(candidate) !== JSON.stringify(C.normalizeSpeedStore(state.speed.store))) {
                    applySpeedStore(candidate);
                    dirty = true;
                }
                state.speed.error = res.failed && res.failed.length ? t("speedPartial", { count: res.failed.length }) : null;
                state.speed.fetchedAt = Date.now();
                state.speed.scannedCount = res.scannedCount || 0;
            }
        }, function (error) {
            state.speed.error = String((error && error.message) || error);
        }).then(function () {
            state.speed.loading = false;
            speedRun = null;
            if (dirty) saveSpeedStore();
            if (state.data) render();
            // A manual refresh arrived while this scan was in flight: rescan right away.
            if (speedRescanAll) {
                speedRescanAll = false;
                refreshSpeed(state.data, true);
            }
        });
        return speedRun;
    }

    function scheduleResetRetry() {
        if (resetRetryTimer) return;
        if ((state.reset.tries || 0) > RESET_RETRY_MAX) return;
        resetRetryTimer = window.setTimeout(function () {
            resetRetryTimer = null;
            if (document.visibilityState !== "visible") return;
            ensureResetStats(false);
        }, RESET_RETRY_DELAY);
    }

    // Usage since the last allowance reset: stats from the reset boundary up to the aggregate snapshot.
    function ensureResetStats(force) {
        var data = state.data, acc = state.account;
        if (!data || !acc || !acc.usage || !acc.usage.resetsAt) return null;
        var from = C.lastResetAt(acc.usage.resetsAt, data.now);
        if (!(from > 0)) return null;
        var r = state.reset;
        var prevData = r.from === from ? r.data : null;
        if (r.loading) return r.run;
        if (!force && prevData && !r.error && Date.now() - r.fetchedAt < 20000) return null;
        var tries = r.from === from && !force ? (r.tries || 0) : 0;
        var run = request(statsPath(from, data.now, false)).then(function (res) {
            if (state.reset.run !== run) return;
            var stats = readStats(res);
            if (stats) {
                state.reset = { from: from, fetchedAt: Date.now(), loading: false, data: stats, error: null, run: null, tries: 0 };
            } else {
                state.reset = { from: from, fetchedAt: Date.now(), loading: false, data: prevData, error: C.httpError(res), run: null, tries: tries + 1 };
                scheduleResetRetry();
            }
            if (state.data) render();
        }, function (error) {
            if (state.reset.run !== run) return;
            state.reset = { from: from, fetchedAt: Date.now(), loading: false, data: prevData, error: String((error && error.message) || error), run: null, tries: tries + 1 };
            scheduleResetRetry();
            if (state.data) render();
        });
        state.reset = { from: from, fetchedAt: prevData ? r.fetchedAt : 0, loading: true, data: prevData, error: null, run: run, tries: tries };
        return run;
    }

    function buildChats(projectsRes, runningRes, listRes, activeRes) {
        var chats = [], seen = Object.create(null), runSet = Object.create(null);
        extractRunIds(runningRes).forEach(function (id) { runSet[id] = true; });
        (unwrapList(projectsRes) || []).forEach(function (p) {
            if (!p) return;
            var list = Array.isArray(p.chatSummaries) ? p.chatSummaries : [];
            list.forEach(function (c) {
                if (!c || !c.id || c.archived || seen[c.id]) return;
                seen[c.id] = true;
                chats.push({ id: c.id, title: c.title || "", lastActivityAt: num(c.lastActivityAt) || 0 });
            });
        });
        var activeMap = activeRes && activeRes.ok && activeRes.json && activeRes.json.data && typeof activeRes.json.data === "object" ? activeRes.json.data : {};
        (unwrapList(listRes) || []).forEach(function (s) {
            if (!s || !s.id || s.parentID) return;
            if (activeMap[s.id]) runSet[s.id] = true;
            if (seen[s.id]) return;
            seen[s.id] = true;
            chats.push({ id: s.id, title: s.title || "", lastActivityAt: num(s.time && s.time.updated) || num(s.time && s.time.created) || 0 });
        });
        Object.keys(runSet).forEach(function (id) {
            if (!seen[id]) {
                seen[id] = true;
                chats.push({ id: id, title: "", lastActivityAt: Date.now() });
            }
        });
        chats.forEach(function (c) { c.running = !!runSet[c.id]; });
        chats.sort(function (a, b) { return (Number(b.running) - Number(a.running)) || (b.lastActivityAt - a.lastActivityAt); });
        return chats;
    }

    function loadAggregates() {
        var now = Date.now();
        var dayStart = C.startOfZoneDay(now);
        var monthStart = C.startOfZoneMonth(now);
        return Promise.all([
            request(statsPath(dayStart, now, true)),
            request(statsPath(monthStart, now, true)),
            request(statsPath(0, now, true)),
            request("/api/session?limit=50&order=desc"),
            request("/api/session/active"),
            bridgeCall("recent"),
            bridgeCall("runningChats")
        ]).then(function (r) {
            var todayRes = r[0], monthRes = r[1], allRes = r[2];
            return {
                now: now,
                fetchedAt: Date.now(),
                dayStart: dayStart,
                monthStart: monthStart,
                today: readStats(todayRes),
                month: readStats(monthRes),
                all: readStats(allRes),
                chats: buildChats(r[5], r[6], r[3], r[4]),
                apiSessions: unwrapList(r[3]) || [],
                sessionsListed: !!unwrapList(r[3]),
                apiSessionsCursor: speedCursorOf(r[3]),
                errors: {
                    today: readStats(todayRes) ? null : C.httpError(todayRes),
                    month: readStats(monthRes) ? null : C.httpError(monthRes),
                    all: readStats(allRes) ? null : C.httpError(allRes)
                }
            };
        });
    }

    // FreeCode allowance + funded models come from the account bridge (same data as the profile menu).
    function refreshAccount(force) {
        if (state.accountLoading) return;
        if (!force && state.account && Date.now() - state.accountAt < 30000) return;
        var bridge = window.localFreecode;
        if (!bridge || typeof bridge.usageHudAccount !== "function") {
            if (!state.account) {
                state.account = { usage: null, funded: null, errors: { account: "bridge_unavailable" } };
                state.accountAt = Date.now();
            }
            return;
        }
        state.accountLoading = true;
        bridgeCall("usageHudAccount").then(function (raw) {
            state.accountLoading = false;
            state.accountAt = Date.now();
            if (!raw) state.account = { usage: null, funded: null, errors: { account: "unavailable" } };
            else state.account = C.normalizeAccount(raw) || { usage: null, funded: null, errors: { account: "unreadable" } };
            if (state.data) {
                ensureResetStats(force);
                render();
            }
        });
    }

    function loadSession(id, fallbackTitle) {
        if (!id) return Promise.resolve(null);
        var encoded = encodeURIComponent(id);
        // session.get is only a supplementary source of title/agent/time; message aggregation is authoritative.
        var infoReq = request("/api/session/" + encoded).then(function (res) {
            var data = res && res.ok && res.json && res.json.data && typeof res.json.data === "object" && !Array.isArray(res.json.data) ? res.json.data : null;
            return { ok: !!data, hasData: !!data && Object.keys(data).length > 0, data: data || {}, status: res ? res.status : 0 };
        }, function () { return { ok: false, hasData: false, data: {}, status: 0 }; });

        var all = [], firstError = null, partial = false, cursor = null, prev = null, pageCount = 0;
        function next() {
            if (pageCount >= 40) { partial = true; return Promise.resolve(); }
            // Cursor pages must not repeat order=asc: the cursor already encodes the order (otherwise 400 InvalidCursorError).
            var path = "/api/session/" + encoded + "/message?limit=200" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "&order=asc");
            return request(path).then(function (res) {
                if (!res || !res.ok || !res.json || !Array.isArray(res.json.data)) {
                    if (pageCount === 0) firstError = res || { ok: false, status: 0, error: "empty response" };
                    else partial = true;
                    return;
                }
                all = all.concat(res.json.data);
                var n = res.json.cursor && typeof res.json.cursor.next === "string" ? res.json.cursor.next : null;
                if (!n || n === prev || res.json.data.length === 0) return;
                prev = n;
                cursor = n;
                pageCount += 1;
                return next();
            }, function (error) {
                if (pageCount === 0) firstError = { ok: false, status: 0, error: String((error && error.message) || error) };
                else partial = true;
            });
        }

        return Promise.all([next(), infoReq]).then(function (out) {
            var meta = out[1];
            if (firstError && !meta.hasData) {
                var status = num(firstError.status);
                return {
                    id: id,
                    ok: false,
                    status: status,
                    notFound: status === 404,
                    error: status === 404 ? t("sessionNotFound") : C.httpError(firstError)
                };
            }
            var chat = sessionById(id);
            var info = {};
            if (meta.hasData) Object.keys(meta.data).forEach(function (k) { info[k] = meta.data[k]; });
            var agg = C.aggregateSession(all, { cutoff: state.data ? state.data.now : 0 });
            if (!info.title) info.title = fallbackTitle || (chat && chat.title) || "";
            if (!info.agent && agg.agent) info.agent = agg.agent;
            if (!info.model && agg.model) info.model = agg.model;
            if (agg.messages > 0) {
                info.tokens = agg.tokens;
                info.cost = agg.cost;
            }
            var infoTime = info.time && typeof info.time === "object" ? info.time : {};
            info.time = { created: num(infoTime.created) || agg.firstTime, updated: num(infoTime.updated) || agg.lastTime };
            return { id: id, ok: true, info: info, tools: agg.tools, partial: partial || !!firstError, loadedAt: Date.now() };
        });
    }
    function pickSessionId(chats) {
        // Keep the user's explicit picker choice; otherwise prefer a running chat, then the most recent one.
        if (state.sessionId) return state.sessionId;
        var i;
        for (i = 0; i < chats.length; i++) if (chats[i].running) return chats[i].id;
        if (chats.length) return chats[0].id;
        return null;
    }

    function clearRetry() {
        if (state.retryTimer) {
            window.clearTimeout(state.retryTimer);
            state.retryTimer = null;
        }
    }

    function scheduleRetry(data) {
        var need = !data || !data.today || !data.month || !data.all || !!(state.sessionId && state.session && !state.session.ok && !state.session.notFound);
        if (!need || state.retryTimer || state.retryCount >= RETRY_DELAYS.length) return;
        var delay = RETRY_DELAYS[state.retryCount];
        state.retryCount += 1;
        state.retryTimer = window.setTimeout(function () {
            state.retryTimer = null;
            if (document.visibilityState === "visible") refresh(false);
        }, delay);
    }

    function refresh(force) {
        if (state.loading) {
            if (force) state.pendingRefresh = true;
            return;
        }
        state.loading = true;
        state.error = null;
        if (force) clearRetry();
        render();
        refreshAccount(force);
        loadAggregates().then(function (data) {
            state.data = data;
            state.chats = data.chats;
            state.sessionId = pickSessionId(data.chats);
            ensureResetStats(!!force);
            refreshSpeed({ apiSessions: data.apiSessions || [], apiSessionsCursor: data.apiSessionsCursor || null }, !!force);
            if (data.today && data.month && data.all) {
                state.retryCount = 0;
                clearRetry();
            }
            if (!state.sessionId) {
                state.session = null;
                return null;
            }
            if (!force && state.session && state.session.id === state.sessionId && state.session.ok && Date.now() - state.sessionLoadedAt < 8000) return null;
            var chat = sessionById(state.sessionId);
            return loadSession(state.sessionId, chat && chat.title).then(function (s) {
                if (state.sessionId !== s?.id) return;
                state.session = s;
                state.sessionLoadedAt = Date.now();
            });
        }).catch(function (error) {
            state.error = String((error && error.message) || error);
        }).then(function () {
            state.loading = false;
            if (state.tab === "month" && state.data && !state.collapsed) ensureHeatmap(!!force);
            render();
            scheduleRetry(state.data);
            if (state.pendingRefresh) {
                state.pendingRefresh = false;
                refresh(false);
            }
        });
    }

    function selectSession(id) {
        if (!id || id === state.sessionId) return;
        state.sessionId = id;
        state.session = null;
        state.loading = true;
        render();
        var chat = sessionById(id);
        loadSession(id, chat && chat.title).then(function (s) {
            if (state.sessionId !== id) return;
            state.session = s;
            state.sessionLoadedAt = Date.now();
            state.loading = false;
            render();
            if (s && !s.ok && !s.notFound) scheduleRetry(state.data);
        });
    }

    // ---- HTML helpers -------------------------------------------------------------------

    function esc(value) {
        return String(value === undefined || value === null ? "" : value).replace(/[&<>"']/g, function (ch) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
        });
    }

    function exactTitle(n) {
        return t("exact", { n: C.fmtInt(n) });
    }

    function cacheTone(rate) {
        if (rate === null || rate === undefined) return "tone-weak";
        if (rate >= 0.6) return "tone-ok";
        if (rate >= 0.3) return "tone-warn";
        return "tone-low";
    }

    function cacheBadge(rate, tokens) {
        // A 0% hit rate and "the engine never recorded cache tokens" are different facts; don't show the former as a red 0.0%.
        if (tokens && tokens.cacheRead === 0 && tokens.cacheWrite === 0) {
            return '<span class="badge" title="' + esc(t("cacheHit") + " " + C.fmtPercent(rate, 1)) + '">' + esc(t("cacheNone")) + "</span>";
        }
        return '<span class="badge ' + cacheTone(rate) + '">' + esc(t("cacheHit")) + " " + esc(C.fmtPercent(rate, 1)) + "</span>";
    }

    function compositionHtml(tokens) {
        var parts = [
            ["input", tokens.input],
            ["output", tokens.output],
            ["reasoning", tokens.reasoning],
            ["cacheRead", tokens.cacheRead],
            ["cacheWrite", tokens.cacheWrite]
        ];
        var total = 0;
        parts.forEach(function (p) { total += p[1]; });
        var bar = '<div class="comp-bar">' + parts.map(function (p) {
            if (p[1] <= 0) return "";
            var pct = total > 0 ? (p[1] / total) * 100 : 0;
            return '<i class="' + TOKEN_COLORS[p[0]] + '" style="width:' + pct.toFixed(2) + '%" title="' + esc(t(p[0]) + " " + C.fmtInt(p[1])) + '"></i>';
        }).join("") + "</div>";
        var legend = '<div class="comp-legend">' + parts.map(function (p) {
            return '<span class="lg"><i class="' + TOKEN_COLORS[p[0]] + '"></i>' + esc(t(p[0])) + " <b>" + esc(C.fmtTokens(p[1])) + "</b></span>";
        }).join("") + "</div>";
        return bar + legend;
    }

    function heroHtml(o) {
        return '<section class="hero">' +
            '<div class="hero-top">' +
                '<div class="hero-titles"><div class="hero-title" title="' + esc(o.title) + '">' + esc(o.title) + '</div>' +
                (o.meta ? '<div class="hero-meta" title="' + esc(o.metaTitle || o.meta) + '">' + esc(o.meta) + '</div>' : "") + '</div>' +
                (o.badge || "") +
            '</div>' +
            '<div class="hero-row">' +
                '<div class="hero-main"><div class="hero-num" title="' + esc(exactTitle(o.total)) + '">' + esc(C.fmtTokens(o.total)) + '<span class="unit">tok</span></div>' +
                '<div class="hero-exact">' + esc(exactTitle(o.total)) + '</div></div>' +
                '<div class="hero-cost"><div class="k">' + esc(t("cost")) + '</div><div class="cost">' + esc(C.fmtCost(o.cost)) + '</div></div>' +
            '</div>' +
            compositionHtml(o.tokens) +
        '</section>';
    }

    function cardsHtml(items) {
        return '<div class="cards">' + items.map(function (it) {
            return '<div class="card"><div class="k">' + (it[2] ? '<i class="dot ' + it[2] + '"></i>' : "") + esc(it[0]) + '</div><div class="v" title="' + esc(it[3] || "") + '">' + esc(it[1]) + '</div></div>';
        }).join("") + '</div>';
    }

    function tokenCardsHtml(tokens) {
        return cardsHtml([
            [t("input"), C.fmtTokens(tokens.input), TOKEN_COLORS.input, exactTitle(tokens.input)],
            [t("output"), C.fmtTokens(tokens.output), TOKEN_COLORS.output, exactTitle(tokens.output)],
            [t("reasoning"), C.fmtTokens(tokens.reasoning), TOKEN_COLORS.reasoning, exactTitle(tokens.reasoning)],
            [t("cacheRead"), C.fmtTokens(tokens.cacheRead), TOKEN_COLORS.cacheRead, exactTitle(tokens.cacheRead)],
            [t("cacheWrite"), C.fmtTokens(tokens.cacheWrite), TOKEN_COLORS.cacheWrite, exactTitle(tokens.cacheWrite)]
        ]);
    }

    function emptyBox(title, hint) {
        return '<div class="empty"><div class="empty-title">' + esc(title) + '</div>' + (hint ? '<div class="empty-hint">' + esc(hint) + '</div>' : "") + '</div>';
    }

    function sectionTitle(left, right) {
        return '<div class="sec-title"><span>' + esc(left) + '</span>' + (right ? '<span>' + esc(right) + '</span>' : "") + '</div>';
    }

    function toolRowsHtml(entries, showRate) {
        if (!entries.length) return "";
        var max = entries[0].calls || 1;
        return '<div class="rows">' + entries.map(function (e) {
            var rate = e.rate === null || e.rate === undefined ? null : e.rate;
            var right = C.fmtInt(e.calls) + (showRate && rate !== null ? " · " + C.fmtPercent(rate, 0) : "");
            return '<div class="row">' +
                '<div class="row-main"><div class="row-name" title="' + esc(e.name) + '">' + esc(e.name) + '</div>' +
                '<div class="bar"><i style="width:' + Math.max(3, Math.round((e.calls / max) * 100)) + '%"></i></div></div>' +
                '<div class="row-val">' + esc(right) + '</div>' +
            '</div>';
        }).join("") + "</div>";
    }

    function toolsSection(title, right, totals, entries) {
        var meta = [];
        if (totals.succeeded) meta.push(t("toolsOk", { n: C.fmtInt(totals.succeeded) }));
        if (totals.failed) meta.push(t("toolsFail", { n: C.fmtInt(totals.failed) }));
        if (totals.unfinished) meta.push(t("toolsUnfinished", { n: C.fmtInt(totals.unfinished) }));
        var rate = totals.calls > 0 ? totals.succeeded / totals.calls : null;
        if (rate !== null) meta.push(t("successRate", { v: C.fmtPercent(rate, 0) }));
        return '<section class="block tool-block">' + sectionTitle(title, right) +
            (entries && entries.length ? toolRowsHtml(entries, true) : '<div class="muted-line">' + esc(t("toolsEmpty")) + '</div>') +
            (meta.length ? '<div class="meta-line">' + esc(meta.join(" · ")) + '</div>' : "") +
        '</section>';
    }

    // Conversation ranking (month tab): top conversations by cumulative tokens among the latest 50 sessions.
    function sessionsSection(data) {
        var listed = data.sessionsListed !== undefined ? !!data.sessionsListed : Array.isArray(data.apiSessions);
        var rows = listed ? C.rankSessions(data.apiSessions, data.monthStart, 8) : [];
        var right = rows.length ? t("sessionsRankCount", { n: C.fmtInt(rows.length) }) : "";
        var body;
        if (!rows.length) {
            body = '<div class="muted-line">' + esc(t(listed ? "sessionsEmpty" : "sessionsUnavailable")) + '</div>';
        } else {
            var labels = modelLabels();
            var max = rows[0].total || 1;
            body = '<div class="srows">' + rows.map(function (s, i) {
                var chat = sessionById(s.id);
                var title = realTitle(chat && chat.title, s.title);
                var hit = s.tokens.cacheRead === 0 && s.tokens.cacheWrite === 0
                    ? t("cacheNone")
                    : t("sessionsHit", { rate: C.fmtPercent(s.hit) });
                var when = s.updated || s.created;
                var sub = C.modelLabel(s.model, labels) + " · " + hit + (when ? " · " + C.fmtWhen(when, data.now) : "");
                return '<div class="srow">' +
                    '<span class="srow-rank">' + (i + 1) + '</span>' +
                    '<div class="row-main"><div class="row-name" title="' + esc(title) + '">' + esc(title) + '</div>' +
                    '<div class="srow-sub" title="' + esc(sub) + '">' + esc(sub) + '</div>' +
                    '<div class="bar"><i style="width:' + Math.max(3, Math.round((s.total / max) * 100)) + '%"></i></div></div>' +
                    '<div class="srow-val"><span class="srow-tok" title="' + esc(t("sessionsTokensTip", { n: C.fmtInt(s.total) })) + '">' + esc(C.fmtTokens(s.total)) + '</span>' +
                    '<span class="srow-cost' + (s.cost > 0 ? "" : " zero") + '">' + esc(C.fmtCost(s.cost)) + '</span></div>' +
                '</div>';
            }).join("") + '</div>';
        }
        return '<section class="block">' + sectionTitle(t("sessionsRankTitle"), right) + body +
            '<div class="meta-line">' + esc(t("sessionsRankSource")) + '</div>' +
        '</section>';
    }

    function modelsSection(models, byModel) {
        if (!models || !models.length) {
            return '<section class="block">' + sectionTitle(t("modelsTitle"), "") + '<div class="muted-line">' + esc(t("modelsEmpty")) + '</div></section>';
        }
        var labels = modelLabels();
        var top = models.slice(0, 6);
        var max = top[0].total || 1;
        var totalAll = 0;
        models.forEach(function (m) { totalAll += m.total; });
        var rows = top.map(function (m) {
            var label = C.modelLabel(m.model, labels);
            var ref = C.modelRef(m.model);
            var sub = (ref ? ref + " · " : "") + t("speedValue", { speed: C.fmtSpeed(C.speedForModel(byModel, m.model)) });
            return '<div class="row">' +
                '<div class="row-main"><div class="row-name" title="' + esc(label + (ref ? " (" + ref + ")" : "")) + '">' + esc(label) + ' <span class="row-sub">' + esc(sub) + '</span></div>' +
                '<div class="bar"><i style="width:' + Math.max(3, Math.round((m.total / max) * 100)) + '%"></i></div></div>' +
                '<div class="row-val">' + esc(C.fmtTokens(m.total)) + ' <span class="row-sub">' + esc(C.fmtCost(m.cost)) + '</span></div>' +
            '</div>';
        }).join("");
        return '<section class="block">' + sectionTitle(t("modelsTitle"), C.fmtTokens(totalAll) + " tok") + '<div class="rows">' + rows + '</div></section>';
    }

    // ---- daily usage heatmap (month tab) ------------------------------------------------

    function fmtMonthDay(month, day) {
        return C.lang() === "zh" ? month + "月" + day + "日" : EN_MONTHS[month - 1] + " " + day;
    }

    function fmtMonthNumDay(month, day) {
        return C.lang() === "zh" ? month + "/" + day : EN_MONTHS[month - 1] + " " + day;
    }

    function heatLevel(value, max) {
        if (!(value > 0) || !(max > 0)) return 0;
        var r = value / max;
        if (r <= 0.25) return 1;
        if (r <= 0.5) return 2;
        if (r <= 0.75) return 3;
        return 4;
    }

    function heatStartTs(now) {
        return C.startOfZoneDay(now) - (HEAT_WEEKS * 7 - 1) * C.DAY_MS;
    }

    function dayNeedsFetch(key, todayKey, now, force) {
        var entry = dayCache[key];
        if (!entry) return true;
        if (key === todayKey) return !!force || !entry.fetchedAt || now - entry.fetchedAt >= HEAT_TTL_MS;
        if (!entry.fetchedAt) return true;
        return !!entry.error && now - entry.fetchedAt >= HEAT_RETRY_MS;
    }

    function publishHeat(key, entry) {
        if (!entry || !entry.stats) return;
        state.heat.byKey[key] = { total: C.totalTokens(entry.stats.tokens), steps: entry.stats.steps, sessions: entry.stats.sessions };
    }

    // Full stats for one Asia/Shanghai calendar day (today is clamped to now; tools detail is not needed here).
    function loadDayStats(key, now) {
        var b = C.zoneDayBounds(key);
        if (!b) return Promise.resolve({ ok: false, status: 0, error: "invalid date" });
        var from = b.from, to = b.to;
        if (to > now) to = Math.max(from, now);
        return request(statsPath(from, to, false)).then(function (res) {
            var stats = readStats(res);
            return stats ? { ok: true, stats: stats } : { ok: false, status: num(res && res.status), error: C.httpError(res) };
        }, function (error) {
            return { ok: false, status: 0, error: String((error && error.message) || error) };
        });
    }

    // Loads (or retries) the trailing HEAT_WEEKS * 7 calendar days, a few requests at a time.
    function ensureHeatmap(force) {
        var now = Date.now();
        var todayKey = C.zoneDateKey(now);
        var startTs = heatStartTs(now);
        state.heat.weeks = HEAT_WEEKS;
        state.heat.startTs = startTs;
        state.heat.todayKey = todayKey;
        var stale = [];
        for (var i = 0; i < HEAT_WEEKS * 7; i++) {
            var key = C.zoneDateKey(startTs + i * C.DAY_MS);
            var entry = dayCache[key];
            if (entry && entry.stats) publishHeat(key, entry);
            if (dayNeedsFetch(key, todayKey, now, force)) stale.push(key);
        }
        if (heatRun) {
            if (force) heatAgain = true;
            return heatRun;
        }
        if (!stale.length) {
            state.heat.loading = false;
            state.heat.error = null;
            state.heat.fetchedAt = Date.now();
            return Promise.resolve();
        }
        state.heat.loading = true;
        state.heat.error = null;
        heatRun = (function () {
            var cursor = 0, failed = 0;
            function worker() {
                if (cursor >= stale.length) return Promise.resolve();
                var dayKey = stale[cursor++];
                return loadDayStats(dayKey, Date.now()).then(function (res) {
                    var at = Date.now();
                    if (res && res.ok && res.stats) {
                        var entry = { key: dayKey, stats: res.stats, fetchedAt: at, error: null };
                        dayCache[dayKey] = entry;
                        publishHeat(dayKey, entry);
                    } else {
                        failed += 1;
                        var prev = dayCache[dayKey] || { key: dayKey, stats: null };
                        // Keep earlier good data for the cell; only the refresh attempt failed.
                        dayCache[dayKey] = { key: dayKey, stats: prev.stats || null, fetchedAt: at, error: (res && res.error) || "error" };
                    }
                    return worker();
                });
            }
            var workers = [];
            for (var w = 0; w < Math.min(HEAT_CONCURRENCY, stale.length); w++) workers.push(worker());
            return Promise.all(workers).then(function () {
                state.heat.loading = false;
                state.heat.error = failed > 0 ? t("heatError", { count: failed }) : null;
                state.heat.fetchedAt = Date.now();
                heatRun = null;
                if (heatAgain) {
                    heatAgain = false;
                    ensureHeatmap(true);
                }
                if (state.data && state.tab === "month" && !state.collapsed) render();
            });
        })();
        return heatRun;
    }

    // GitHub-style daily usage board: 16 columns (weeks) x 7 rows (Mon..Sun), aligned so the last column ends today.
    function heatmapSection(data) {
        var heat = state.heat;
        var weeks = heat.weeks || HEAT_WEEKS;
        var now = data.now || Date.now();
        var todayKey = C.zoneDateKey(now);
        var startTs = heat.startTs || heatStartTs(now);
        var todayTotal = data.today ? C.totalTokens(data.today.tokens) : null;
        var infos = [], max = 0, sum = 0, peak = null;
        for (var i = 0; i < weeks * 7; i++) {
            var ts = startTs + i * C.DAY_MS;
            var key = C.zoneDateKey(ts);
            var parts = C.zoneParts(ts);
            var future = key > todayKey;
            var entry = heat.byKey[key];
            // Today's cell follows the header total so the same day never shows two different numbers.
            var value = key === todayKey && todayTotal !== null ? todayTotal : (entry ? num(entry.total) : 0);
            var info = { key: key, day: parts.day, month: parts.month, future: future, value: value };
            infos.push(info);
            if (!future) {
                if (value > max) max = value;
                sum += value;
                if (value > 0 && (!peak || value > peak.value)) peak = info;
            }
        }
        var weeksText = t("heatWeeks", { count: weeks });
        var note = sum > 0
            ? weeksText + t("heatTotal", { tokens: C.fmtTokens(sum) }) + (peak ? t("heatPeak", { tokens: C.fmtTokens(peak.value), date: fmtMonthNumDay(peak.month, peak.day) }) : "")
            : weeksText;
        var head = sectionTitle(t("heatTitle"), note);
        // fetchedAt stays 0 until the first batch (success or failure) completes; before that the board would be all-empty.
        if (!heat.fetchedAt) {
            return '<section class="block heat-block heat-loading">' + head + '<div class="muted-line">' + esc(t("heatLoading", { weeks: weeks })) + '</div></section>';
        }
        var labels = String(t("heatDays") || "").split("|");
        var cols = '<div class="heat-col heat-days" aria-hidden="true">' + labels.slice(0, 7).map(function (l) { return '<span>' + esc(l) + '</span>'; }).join("") + '</div>';
        for (var w = 0; w < weeks; w++) {
            var cells = "";
            for (var r = 0; r < 7; r++) {
                var cell = infos[w * 7 + r];
                if (!cell || cell.future) { cells += '<i class="hc off" aria-hidden="true"></i>'; continue; }
                var level = heatLevel(cell.value, max);
                var tip = t("heatTip", { date: fmtMonthDay(cell.month, cell.day), value: cell.value > 0 ? t("heatValue", { tokens: C.fmtTokens(cell.value) }) : t("heatNone") });
                cells += '<i class="hc lv' + level + (cell.key === todayKey ? " today" : "") + '" style="opacity:' + HEAT_OPACITY[level] + '" title="' + esc(tip) + '" aria-label="' + esc(tip) + '"></i>';
            }
            cols += '<div class="heat-col">' + cells + '</div>';
        }
        var legend = '<div class="heat-legend">' +
            '<span>' + esc(t("heatLess")) + '</span>' +
            '<i class="hc lv0"></i>' + HEAT_OPACITY.slice(1).map(function (op) { return '<i class="hc lv4" style="opacity:' + op + '"></i>'; }).join("") +
            '<span>' + esc(t("heatMore")) + '</span>' +
            '<span class="heat-hint">' + esc(t("heatLegendHint")) + '</span>' +
        '</div>';
        return '<section class="block heat-block">' + head +
            '<div class="heat-grid">' + cols + '</div>' +
            (heat.error ? '<div class="muted-line warn">' + esc(heat.error) + '</div>' : "") +
            legend +
        '</section>';
    }

    // Monthly bar chart: each bar is that day's output speed (tok/s); hovering shows speed and output tokens.
    function activitySection(stats, monthStart, now, speedByDay) {
        var series = C.buildDaySeries(stats.activity, monthStart, now, speedByDay);
        var maxSpeed = 0;
        series.forEach(function (d) { if (num(d.speed) > maxSpeed) maxSpeed = num(d.speed); });
        var head = sectionTitle(t("activityTitle"), t("activeDays") + " " + C.fmtInt(stats.activeDays) + " · " + t("streak") + " " + C.fmtInt(stats.streak));
        if (!series.length) return '<section class="block">' + head + '<div class="muted-line">' + esc(t("activityEmpty")) + '</div></section>';
        var bars = series.map(function (d) {
            var sp = num(d.speed);
            var h = sp > 0 ? Math.max(4, Math.round((sp / maxSpeed) * 100)) : 3;
            var tip = t("activityTip", { date: d.key, speed: C.fmtSpeed(sp > 0 ? sp : null), tokens: C.fmtTokens(d.out) });
            return '<i class="' + (sp > 0 ? "on" : "off") + '" style="height:' + h + '%" title="' + esc(tip) + '"></i>';
        }).join("");
        function dayStartTs(d) { return Date.UTC(d.year, d.month - 1, d.day) - 8 * 3600000; }
        var mid = maxSpeed > 0 ? t("activityPeak", { speed: C.fmtSpeed(maxSpeed) }) : t("activityPeakNone");
        var axis = '<div class="axis"><span>' + esc(series.length ? C.fmtDayLabel(dayStartTs(series[0])) : "") + '</span><span>' + esc(mid) + '</span><span>' + esc(series.length ? C.fmtDayLabel(dayStartTs(series[series.length - 1])) : "") + '</span></div>';
        return '<section class="block">' + head + '<div class="act-sub">' + esc(t("activitySubtitle")) + '</div><div class="activity">' + bars + '</div>' + axis + '</section>';
    }

    // A meter driven by usedRatio (0..1, the share already consumed). badges: [{ text, tone }].
    function quotaMeterHtml(o) {
        var ratio = o.usedRatio === undefined ? null : o.usedRatio;
        var pct = ratio === null ? null : Math.max(0, Math.min(100, ratio * 100));
        var danger = pct !== null && pct >= 100;
        var tone = danger ? "c-cwrite" : (o.tone || "c-input");
        var badges = (o.badges || []).map(function (b) {
            return '<span class="badge ' + (b.tone || "") + '">' + esc(b.text) + '</span>';
        }).join("");
        return '<div class="meter">' +
            '<div class="meter-top"><span class="meter-label"><i class="dot ' + tone + '"></i>' + esc(o.label) + '</span>' + badges +
            (pct === null ? "" : '<span class="meter-pct' + (danger ? " danger" : "") + '">' + esc(C.fmtPercent(pct / 100, 1)) + '</span>') + '</div>' +
            (pct === null ? "" : '<div class="meter-bar"><i class="' + tone + '" style="width:' + pct.toFixed(1) + '%"></i></div>') +
            (o.foot ? '<div class="meter-foot">' + esc(o.foot) + '</div>' : "") +
        '</div>';
    }

    // "Since last reset" summary shown at the right of the daily allowance title: cumulative usage
    // from the last reset boundary up to the aggregate snapshot time.
    function quotaSinceResetHtml(usage, now) {
        var from = C.lastResetAt(usage && usage.resetsAt, now);
        var reset = state.reset;
        function line(value, tip) {
            return '<span class="quota-reset"' + (tip ? ' title="' + esc(tip) + '"' : "") + '>' + esc(t("quotaSinceReset")) + ' <b>' + esc(value) + '</b></span>';
        }
        if (!(from > 0)) return line(t("none"), "");
        var data = reset && reset.from === from ? reset.data : null;
        if (!data) {
            var err = reset && reset.from === from ? reset.error : null;
            return line(t("none"), err ? t("error", { error: err }) : t("loading"));
        }
        var tokens = C.totalTokens(data.tokens);
        var cost = C.fmtCost(data.cost);
        var full = t("quotaSinceResetTip", { time: C.fmtWhen(from, now), tokens: C.fmtTokens(tokens), cost: cost, sessions: C.fmtInt(data.sessions) });
        return line(C.fmtTokens(tokens) + " tok · " + cost, full);
    }

    // FreeCode account allowance (daily / promo / Ergo) comes from the account bridge.
    function quotaSection(data) {
        var acc = state.account;
        var now = data.now;
        var accountInner = "";

        if (!acc) {
            accountInner = '<div class="muted-line">' + esc(t("loading")) + '</div>';
        } else {
            var usage = acc.usage;
            var funded = acc.funded;
            var errors = acc.errors || {};
            if (usage) {
                var ratio = usage.todayUsedRatio;
                if (ratio !== null) {
                    var pct = Math.max(0, Math.min(100, ratio * 100));
                    var danger = pct >= 100;
                    accountInner += '<div class="quota-big">' +
                        '<div class="quota-big-top"><span>' + esc(t("quotaDaily")) + '</span><span class="quota-big-right">' + (danger ? '<span class="badge tone-low">' + esc(t("quotaLimited")) + '</span>' : "") + quotaSinceResetHtml(usage, now) + '</span></div>' +
                        '<div class="quota-big-num' + (danger ? " danger" : "") + '">' + esc(t("quotaUsed", { pct: C.fmtPercent(ratio, 1) })) + '<span>' + esc(t("quotaLeft", { pct: C.fmtPercent(Math.max(0, 1 - ratio), 1) })) + '</span></div>' +
                        '<div class="meter-bar big"><i class="' + (danger ? "c-cwrite" : "c-input") + '" style="width:' + pct.toFixed(1) + '%"></i></div>' +
                        (usage.resetsAt ? '<div class="meter-foot">' + esc(t("quotaResets", { time: C.fmtWhen(usage.resetsAt, now) })) + '</div>' : "") +
                    '</div>';
                } else {
                    accountInner += '<div class="muted-line">' + esc(t("quotaNoDaily")) + '</div>';
                }
            }
            if (funded) {
                var promoIndex = 0;
                [funded.promotion, funded.astraPromotion].forEach(function (p) {
                    if (!p) return;
                    var label = p.label || (p.model ? C.modelLabel({ id: p.model }, modelLabels()) : t("quotaPromo"));
                    var badges = [];
                    var exhausted = p.usedRatio !== null && p.usedRatio >= 1;
                    if (p.available === false && !exhausted) badges.push({ text: t("quotaUnavailable"), tone: "tone-warn" });
                    if (exhausted) badges.push({ text: t("quotaLimited"), tone: "tone-low" });
                    accountInner += quotaMeterHtml({
                        label: label,
                        usedRatio: p.usedRatio,
                        tone: promoIndex === 0 ? "c-output" : "c-reasoning",
                        badges: badges,
                        foot: p.resetsAt ? t("quotaResets", { time: C.fmtWhen(p.resetsAt, now) }) : ""
                    });
                    promoIndex += 1;
                });
                var ev = funded.ergoVoucher;
                if (ev) {
                    if (ev.status === "claimable") {
                        accountInner += '<div class="muted-line">' + esc(t("quotaErgoClaimable")) + '</div>';
                    }
                    if (ev.activeVoucher && (ev.status === "active" || ev.status === "exhausted" || ev.status === "expired")) {
                        var av = ev.activeVoucher;
                        var exhaustedVoucher = av.exhausted || ev.status === "exhausted";
                        accountInner += quotaMeterHtml({
                            label: t("quotaErgo"),
                            usedRatio: av.usedRatio,
                            tone: "c-cread",
                            badges: exhaustedVoucher ? [{ text: t("quotaLimited"), tone: "tone-low" }] : [],
                            foot: av.expiresAt ? t("quotaExpires", { time: C.fmtWhen(av.expiresAt, now) }) : ""
                        });
                    }
                }
                if (usage && (usage.totals.messages > 0 || usage.totals.tokens > 0)) {
                    accountInner += '<div class="meter-foot">' + esc(t("quotaAccountTotals", { messages: C.fmtInt(usage.totals.messages), tokens: C.fmtTokens(usage.totals.tokens) })) + '</div>';
                }
            }
            var authLike = function (msg) { return /auth|login|sign[ -]?in|session_expired|unauthor/i.test(String(msg || "")); };
            if (!usage && !funded) {
                var accErr = errors.account || errors.usage || errors.funded;
                if (accErr && !authLike(accErr) && accErr !== "unavailable") {
                    accountInner += '<div class="muted-line warn">' + esc(t("quotaAccountError", { error: accErr })) + '</div>';
                } else {
                    accountInner += '<div class="muted-line">' + esc(t("quotaNone")) + '</div>';
                }
            } else if (errors.usage || errors.funded) {
                var partErr = errors.usage || errors.funded;
                if (!authLike(partErr)) accountInner += '<div class="muted-line warn">' + esc(t("quotaAccountError", { error: partErr })) + '</div>';
            }
        }

        // Only the FreeCode account group is rendered here; third-party subscription limits are never read or displayed.
        var head = sectionTitle(t("quotaTitle"), "");
        var html = '<div class="quota-group"><div class="quota-sub">' + esc(t("quotaAccount")) + '</div><div class="quota">' + accountInner + '</div></div>';
        return '<section class="block">' + head + html + '</section>';
    }
    // ---- tab renderers ------------------------------------------------------------------

    function sessionMeta(info, tools, speed) {
        var parts = [];
        if (info.model) parts.push(C.modelLabel(info.model, modelLabels()));
        if (info.agent) parts.push("Agent " + info.agent);
        if (info.time && (info.time.updated || info.time.created)) parts.push(t("updatedAt") + " " + C.fmtDateTime(info.time.updated || info.time.created));
        if (tools) parts.push(t("prompts") + " " + C.fmtInt(tools.prompts) + " · " + t("speedValue", { speed: C.fmtSpeed(speed) }));
        return parts.join("  ·  ");
    }

    // The client's own title (recent-projects index) is authoritative; the engine often still says
    // "New chat" for chats that FreeCode titled locally, so skip that placeholder and show untitled.
    function realTitle() {
        for (var i = 0; i < arguments.length; i++) {
            var text = typeof arguments[i] === "string" ? arguments[i].trim() : "";
            if (text && !/^new chat$/i.test(text)) return text;
        }
        return t("untitled");
    }

    function pickerHtml() {
        if (state.chats.length < 2) return "";
        var list = state.chats.slice(0, 40);
        if (state.sessionId && !list.some(function (c) { return c.id === state.sessionId; })) {
            var info = state.session && state.session.ok && state.session.info ? state.session.info : null;
            list = [{ id: state.sessionId, title: info && info.title ? info.title : "", running: false }].concat(list);
        }
        var options = list.map(function (c) {
            var label = realTitle(c.title) + (c.running ? " · " + t("sessionRunning") : "");
            return '<option value="' + esc(c.id) + '"' + (c.id === state.sessionId ? " selected" : "") + ">" + esc(label) + "</option>";
        }).join("");
        return '<label class="picker"><span>' + esc(t("sessionPicker")) + '</span><select data-role="session-select" aria-label="' + esc(t("sessionPicker")) + '">' + options + "</select></label>";
    }

    function sessionTabHtml(now) {
        var html = pickerHtml();
        var s = state.session;
        if (!s) {
            html += state.loading ? '<div class="muted-line">' + esc(t("loading")) + '</div>' : emptyBox(t("noSession"), t("noSessionHint"));
            return html;
        }
        if (!s.ok) return html + emptyBox(s.notFound ? t("sessionNotFound") : t("noSessionData"), s.notFound ? "" : String(s.error || ""));
        var info = s.info || {};
        var tokens = C.normalizeTokens(info.tokens);
        var total = C.totalTokens(tokens);
        var hit = C.cacheHitRate(tokens);
        var sessSpeed = C.sessionSpeed(state.speed.rounds, s.id || state.sessionId);
        var meta = sessionMeta(info, s.tools, sessSpeed);
        var modelRef = info.model ? C.modelRef(info.model) : "";
        var pickedChat = null;
        state.chats.forEach(function (c) { if (c && c.id === state.sessionId) pickedChat = c; });
        html += heroHtml({
            title: realTitle(pickedChat && pickedChat.title, info.title),
            meta: meta,
            metaTitle: modelRef ? modelRef + " · " + meta : meta,
            badge: cacheBadge(hit, tokens),
            total: total,
            cost: num(info.cost),
            tokens: tokens
        });
        if (s.partial) html += '<div class="muted-line warn">' + esc(t("sessionPartial")) + '</div>';
        html += tokenCardsHtml(tokens);
        html += quotaSection({ now: now });
        if (s.tools) {
            html += toolsSection(t("toolsTitle"), t("toolsCalls", { n: C.fmtInt(s.tools.calls) }), s.tools, C.topToolEntries(s.tools.byName, 10));
        }
        return html;
    }

    function statsTabHtml(kind, data) {
        var stats = data[kind];
        var now = data.now;
        if (!stats) {
            var err = data.errors && data.errors[kind];
            return emptyBox(t("statsEmpty"), err ? t("error", { error: err }) : "");
        }
        var tokens = stats.tokens;
        var total = C.totalTokens(tokens);
        var hit = C.cacheHitRate(tokens);
        var title, meta;
        if (kind === "today") { title = t("tabToday"); meta = t("todayRange"); }
        else if (kind === "month") { title = C.monthTitle(now); meta = "UTC+08:00"; }
        else { title = t("tabAll"); meta = t("allRange"); }
        var html = heroHtml({ title: title, meta: meta, badge: cacheBadge(hit, tokens), total: total, cost: stats.cost, tokens: tokens });
        var from = kind === "today" ? data.dayStart : kind === "month" ? data.monthStart : 0;
        var speedOv = C.speedOverview(state.speed.rounds, from, now);
        var sp = speedOv.summary;
        var hasSpeed = sp.n > 0 && sp.tokPerSec !== null && sp.tokPerSec > 0;
        var speedText = hasSpeed ? t("speedValue", { speed: C.fmtSpeed(sp) }) : C.fmtSpeed(null);
        var speedTitle = (hasSpeed
            ? t("speedHelp", { out: C.fmtInt(sp.out), n: C.fmtInt(sp.n) })
            : t("speedHelpNone")) + " " + t("speedMethod") + (state.speed.error ? " " + state.speed.error : "");
        html += cardsHtml([
            [t("input"), C.fmtTokens(tokens.input), TOKEN_COLORS.input, exactTitle(tokens.input)],
            [t("output"), C.fmtTokens(tokens.output), TOKEN_COLORS.output, exactTitle(tokens.output)],
            [t("reasoning"), C.fmtTokens(tokens.reasoning), TOKEN_COLORS.reasoning, exactTitle(tokens.reasoning)],
            [t("cacheRead"), C.fmtTokens(tokens.cacheRead), TOKEN_COLORS.cacheRead, exactTitle(tokens.cacheRead)],
            [t("cacheWrite"), C.fmtTokens(tokens.cacheWrite), TOKEN_COLORS.cacheWrite, exactTitle(tokens.cacheWrite)],
            [t("sessions"), C.fmtInt(stats.sessions), "", ""],
            [t("speed"), speedText, "", speedTitle],
            [t("prompts"), C.fmtInt(stats.prompts), "", ""],
            [t("steps"), C.fmtInt(stats.steps), "", ""]
        ]);
        if (state.speed.error) html += '<div class="muted-line warn">' + esc(state.speed.error) + '</div>';
        // The account allowance (daily allowance + "since last reset") belongs to the account, not to the
        // selected stats range: show it under the summary cards on every tab so the reset summary is never
        // hidden behind a tab switch or buried at the bottom of the month tab.
        html += quotaSection(data);
        var totals = stats.tools.totals;
        if (kind === "month") {
            // The Month tab trades the tool-call breakdown for a ranking of conversations by tokens used.
            html += sessionsSection(data);
        } else if (totals.calls > 0 || stats.tools.usage.length > 0) {
            var entries = stats.tools.usage.length
                ? stats.tools.usage.slice(0, 8)
                : [];
            html += toolsSection(t("toolsTitle"), t("toolsCalls", { n: C.fmtInt(totals.calls) }), totals, entries);
        }
        html += modelsSection(stats.models, speedOv.byModel);
        if (kind === "month") {
            html += heatmapSection(data);
            html += activitySection(stats, data.monthStart, now, speedOv.byDay);
        }
        return html;
    }

    // ---- render -------------------------------------------------------------------------

    function detectTheme() {
        function lum(color) {
            var m = /rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,\s/]+([\d.]+))?\s*\)/.exec(color || "");
            if (!m) return null;
            var a = m[4] === undefined ? 1 : parseFloat(m[4]);
            if (a < 0.1) return null;
            return (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]) / 255;
        }
        try {
            var root = document.documentElement;
            var l = lum(getComputedStyle(document.body).backgroundColor);
            if (l === null) l = lum(getComputedStyle(root).backgroundColor);
            if (l !== null) return l < 0.45 ? "dark" : "light";
            if (root.classList.contains("dark") || root.getAttribute("data-theme") === "dark" || root.getAttribute("data-appearance") === "dark") return "dark";
            if (root.classList.contains("light") || root.getAttribute("data-theme") === "light") return "light";
        } catch (e) {}
        try { if (window.matchMedia("(prefers-color-scheme: dark)").matches) return "dark"; } catch (e) {}
        return "light";
    }

    function render() {
        if (!host) return;
        var hostTheme = detectTheme();
        var def = themeDef(state.style);
        var theme = themeMode(def, hostTheme);
        var inner;
        if (state.collapsed) {
            var today = state.data && state.data.today;
            var value = today ? C.fmtTokens(C.totalTokens(today.tokens)) + " tok" : t("none");
            var running = state.chats.some(function (c) { return c.running; });
            inner = '<button class="pill" data-act="expand" title="' + esc(t("title")) + '" aria-label="' + esc(t("title")) + '">' +
                '<i class="spark' + (running ? " live" : "") + '"></i>' +
                '<span class="pill-k">' + esc(t("pill")) + '</span>' +
                '<span class="pill-v">' + esc(value) + '</span>' +
                '<span class="pill-caret">⌃</span>' +
            '</button>';
        } else {
            var data = state.data;
            var body;
            if (state.error && !data) body = emptyBox(t("error", { error: state.error }), "");
            else if (!data) body = '<div class="muted-line loading-line">' + esc(window.localFreecode && window.localFreecode.usageHud ? t("loading") : t("noEngine")) + '</div>';
            else if (state.tab === "session") body = sessionTabHtml(data.now);
            else body = statsTabHtml(state.tab, data);
            var tabs = TABS.map(function (x) {
                return '<button class="tab' + (state.tab === x[0] ? " on" : "") + '" role="tab" aria-selected="' + (state.tab === x[0]) + '" data-act="tab" data-tab="' + x[0] + '">' + esc(t(x[1])) + '</button>';
            }).join("");
            var foot = data ? t("updated", { time: C.fmtClock(data.fetchedAt) }) + " · " + t("source") : t("source");
            var styleBtn = themeList().length > 1
                ? '<button class="ibtn' + (state.styleOpen ? " on" : "") + '" data-act="style" title="' + esc(t("styleTitle")) + '" aria-label="' + esc(t("styleTitle")) + '" aria-expanded="' + (state.styleOpen ? "true" : "false") + '">◐</button>'
                : "";
            inner = '<section class="panel" role="dialog" aria-label="' + esc(t("title")) + '">' +
                '<header class="head" data-drag title="' + esc(t("drag")) + '">' +
                    '<div class="brand">' + logoHtml(def) + '<span class="brand-name">' + esc(t("title")) + '</span>' + (state.loading ? '<i class="spinner" aria-hidden="true"></i>' : "") + '</div>' +
                    '<div class="acts">' +
                        styleBtn +
                        '<button class="ibtn" data-act="refresh" title="' + esc(t("refresh")) + '" aria-label="' + esc(t("refresh")) + '">↻</button>' +
                        '<button class="ibtn" data-act="collapse" title="' + esc(t("collapse")) + '" aria-label="' + esc(t("collapse")) + '">—</button>' +
                    '</div>' +
                '</header>' +
                (state.styleOpen ? stylePickerHtml() : "") +
                '<nav class="tabs" role="tablist">' + tabs + '</nav>' +
                '<div class="body">' + body + '</div>' +
                '<footer class="foot" title="' + esc(foot) + '">' + esc(foot) + '</footer>' +
            '</section>';
        }
        shadow.innerHTML = "<style>" + CSS + "</style>" + '<div class="fcuh" data-theme="' + theme + '"' + (def ? ' data-style="' + esc(def.id) + '"' : "") + themeStyleAttr(def, theme) + ">" + inner + "</div>";
        applyPosition();
        // The heatmap fetches its own per-day stats lazily, only while the month tab is on screen.
        if (state.tab === "month" && data && !state.collapsed && !state.error) ensureHeatmap(false);
    }

    function applyPosition() {
        if (!host) return;
        var rect = host.getBoundingClientRect();
        var vw = window.innerWidth, vh = window.innerHeight;
        var w = rect.width || (state.collapsed ? 180 : 480);
        var h = rect.height || (state.collapsed ? 40 : 480);
        if (state.x === null || state.y === null) {
            state.x = Math.max(8, vw - w - 16);
            state.y = Math.max(8, vh - h - 16);
        }
        var maxX = Math.max(8, vw - w - 8), maxY = Math.max(8, vh - h - 8);
        state.x = Math.min(Math.max(8, state.x), maxX);
        state.y = Math.min(Math.max(8, state.y), maxY);
        host.style.left = Math.round(state.x) + "px";
        host.style.top = Math.round(state.y) + "px";
    }

    // ---- events -------------------------------------------------------------------------

    function onShadowClick(event) {
        var target = event.target && event.target.closest ? event.target.closest("[data-act]") : null;
        if (!target) return;
        var act = target.getAttribute("data-act");
        event.preventDefault();
        event.stopPropagation();
        if (act === "refresh") { refresh(true); return; }
        if (act === "style") {
            state.styleOpen = !state.styleOpen;
            render();
            return;
        }
        if (act === "style-set") {
            var styleId = target.getAttribute("data-style-id");
            if (styleId && hasTheme(styleId)) state.style = styleId;
            state.styleOpen = false;
            saveSettings();
            render();
            return;
        }
        if (act === "collapse") {
            state.collapsed = true; state.styleOpen = false; saveSettings();
            // keep the pill inside the viewport after shrinking
            state.x = null; state.y = null;
            render();
            return;
        }
        if (act === "expand") {
            state.collapsed = false; saveSettings();
            state.x = null; state.y = null;
            render();
            refresh(false);
            return;
        }
        if (act === "tab") {
            var tab = target.getAttribute("data-tab");
            if (!tab || tab === state.tab) return;
            state.tab = tab; saveSettings();
            render();
            var data = state.data;
            if (!data || Date.now() - data.fetchedAt > 20000 || (tab === "session" && state.sessionId && !state.session)) refresh(false);
            return;
        }
    }

    function onShadowChange(event) {
        var el = event.target;
        if (el && el.getAttribute && el.getAttribute("data-role") === "session-select") {
            selectSession(el.value);
        }
        if (el && el.blur) el.blur();
    }

    function onPointerDown(event) {
        var handle = event.target && event.target.closest ? event.target.closest("[data-drag]") : null;
        if (!handle || (event.target.closest && event.target.closest("button, select, a, input"))) return;
        if (event.button !== undefined && event.button !== 0) return;
        drag = { pointerId: event.pointerId, startX: event.clientX, startY: event.clientY, originX: state.x || 0, originY: state.y || 0 };
        try { handle.setPointerCapture(event.pointerId); } catch (e) {}
        event.preventDefault();
    }

    function onPointerMove(event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        state.x = drag.originX + (event.clientX - drag.startX);
        state.y = drag.originY + (event.clientY - drag.startY);
        applyPosition();
    }

    function onPointerUp(event) {
        if (!drag || event.pointerId !== drag.pointerId) return;
        drag = null;
        saveSettings();
    }

    function onKeyDown(event) {
        if (event.key === "Escape" && state.styleOpen) {
            state.styleOpen = false; render();
            return;
        }
        if (event.key === "Escape" && !state.collapsed) {
            state.collapsed = true; saveSettings();
            state.x = null; state.y = null;
            render();
        }
    }

    function tick() {
        ticks += 1;
        if (document.visibilityState !== "visible") return;
        if (!window.localFreecode || typeof window.localFreecode.usageHud !== "function") return;
        if (state.loading) return;
        var active = shadow && shadow.activeElement;
        if (active && active.tagName === "SELECT") return;
        if (!state.collapsed) { refresh(false); return; }
        if (ticks % 4 === 0) refresh(false);
    }

    // ---- styles -------------------------------------------------------------------------

    var CSS = [
        ":host{all:initial}",
        // Stylesheet defaults = the "classic" look. A style from window.FCUH_THEMES overrides these variables inline on .fcuh.
        ".fcuh{--bg:#ffffff;--bg-soft:#f5f6f8;--bg-hover:#eef0f3;--fg:#111827;--fg-2:#374151;--muted:#6b7280;--faint:#9ca3af;--line:rgba(17,24,39,.10);--track:rgba(17,24,39,.08);--accent:#2563eb;--ok:#16a34a;--warn:#d97706;--low:#dc2626;--c-input:#3b82f6;--c-output:#22c55e;--c-reasoning:#a855f7;--c-cread:#f59e0b;--c-cwrite:#f43f5e;--shadow:0 14px 40px rgba(15,23,42,.22),0 2px 6px rgba(15,23,42,.10);--logo-bg:var(--accent);--logo-fg:#ffffff;--font-ui:-apple-system,BlinkMacSystemFont,'Segoe UI','Microsoft YaHei UI','PingFang SC','Noto Sans SC',sans-serif;--font-display:var(--font-ui);--font-num:inherit;--display-weight:700;--sec-size:11px;--sec-tt:uppercase;--sec-ls:.04em;--r-panel:16px;--r-card:12px;--r-card-sm:10px;--r-ctl:8px;--r-cell:4px;--r-pill:999px;--r-bar:2px;--stripe-h:3px;--tab-tt:none;--tab-ls:normal;--tab-inset:0px;font-family:var(--font-ui);color:var(--fg);font-size:13px;line-height:1.45;font-weight:400;letter-spacing:normal;text-align:left}",
        ".fcuh[data-theme=dark]{--bg:#17191f;--bg-soft:#20232b;--bg-hover:#2a2e38;--fg:#f3f4f6;--fg-2:#d1d5db;--muted:#9ca3af;--faint:#6b7280;--line:rgba(255,255,255,.10);--track:rgba(255,255,255,.09);--accent:#60a5fa;--ok:#4ade80;--warn:#fbbf24;--low:#f87171;--c-input:#60a5fa;--c-output:#4ade80;--c-reasoning:#c084fc;--c-cread:#fbbf24;--c-cwrite:#fb7185;--shadow:0 16px 44px rgba(0,0,0,.55),0 2px 8px rgba(0,0,0,.35)}",
        ".fcuh *{box-sizing:border-box}",
        ".pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 12px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--fg);box-shadow:var(--shadow);cursor:pointer;font:inherit;font-size:13px;white-space:nowrap;transition:background .15s,transform .15s}",
        ".pill:hover{background:var(--bg-hover)}",
        ".pill .spark{width:8px;height:8px;border-radius:50%;background:var(--spark,var(--accent));box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent);flex:none}",
        ".pill .spark.live{animation:pulse 1.4s ease-in-out infinite}",
        ".pill-k{color:var(--muted);font-weight:500}",
        ".pill-v{font-family:var(--font-num);font-weight:700;font-variant-numeric:tabular-nums}",
        ".pill-caret{color:var(--faint);font-size:11px;line-height:1}",
        ".panel{position:relative;width:min(484px,calc(100vw - 16px));max-height:min(760px,calc(100vh - 16px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:var(--r-panel);box-shadow:var(--shadow);overflow:hidden}",
        // Chromatic top edge ("plate") — set --grad in a style; transparent when a style has none.
        ".panel::before{content:'';position:absolute;left:0;right:0;top:0;height:var(--stripe-h,3px);background:var(--grad,transparent);pointer-events:none}",
        ".head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 10px 16px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;flex:none}",
        ".head:active{cursor:grabbing}",
        ".brand{display:flex;align-items:center;gap:8px;min-width:0}",
        ".logo{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:7px;background:var(--logo-bg);color:var(--logo-fg);font-size:13px;line-height:1;flex:none}",
        ".logo.has-svg{width:26px;height:26px;border-radius:0;background:none}",
        ".logo svg{display:block;width:26px;height:26px}",
        ".brand-name{font-family:var(--font-display,var(--font-ui));font-weight:var(--display-weight,700);font-size:14px;letter-spacing:.01em;white-space:nowrap}",
        ".spinner{width:12px;height:12px;border-radius:50%;border:2px solid var(--track);border-top-color:var(--accent);animation:spin .8s linear infinite;flex:none}",
        ".acts{display:flex;gap:2px;flex:none}",
        ".ibtn{appearance:none;border:0;background:transparent;color:var(--muted);width:28px;height:28px;border-radius:var(--r-ctl);font-size:15px;line-height:1;cursor:pointer;display:grid;place-items:center;font-family:inherit;padding:0}",
        ".ibtn:hover{background:var(--bg-hover);color:var(--fg)}",
        ".ibtn.on{background:var(--bg-hover);color:var(--fg)}",
        // style picker (sits between the header and the tabs)
        ".styles{margin:0 12px 10px;padding:9px 10px 10px;border-radius:var(--r-card-sm);background:var(--bg-soft);display:flex;flex-direction:column;gap:8px;flex:none}",
        ".styles-head{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.04em;text-transform:uppercase}",
        ".styles-head span:last-child{font-weight:500;letter-spacing:0;text-transform:none;color:var(--faint);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".styles-opts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px}",
        ".style-opt{appearance:none;display:flex;align-items:center;gap:8px;min-width:0;padding:6px 9px 6px 7px;border-radius:var(--r-ctl);border:1px solid var(--line);background:var(--bg);color:var(--fg-2);font:inherit;font-size:12px;font-weight:600;letter-spacing:normal;text-transform:none;cursor:pointer;text-align:left;transition:border-color .12s,background .12s}",
        ".style-opt:hover{background:var(--bg-hover);color:var(--fg)}",
        ".style-opt.on,.style-opt.on:hover{border-color:var(--fg);color:var(--fg);box-shadow:inset 0 0 0 1px var(--fg);background:var(--bg)}",
        ".style-chip{width:18px;height:18px;border-radius:calc(var(--r-ctl) * .6);flex:none;box-shadow:inset 0 0 0 1px rgba(255,255,255,.18)}",
        ".style-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".tabs{display:flex;gap:4px;padding:0 12px;border-bottom:1px solid var(--line);flex:none}",
        ".tab{position:relative;appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:500;letter-spacing:var(--tab-ls);text-transform:var(--tab-tt);padding:8px 11px 9px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}",
        ".tab:hover{color:var(--fg)}",
        ".tab.on{color:var(--fg);font-weight:700;border-bottom-color:transparent}",
        // Active marker: solid accent by default, or --tab-ink (e.g. the chromatic gradient) inset by --tab-inset.
        ".tab.on::after{content:'';position:absolute;left:var(--tab-inset);right:var(--tab-inset);bottom:-1px;height:2px;border-radius:2px;background:var(--tab-ink,var(--accent));pointer-events:none}",
        ".body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;min-height:0;flex:1 1 auto}",
        ".body::-webkit-scrollbar{width:8px}",
        ".body::-webkit-scrollbar-track{background:transparent}",
        ".body::-webkit-scrollbar-thumb{background:var(--track);border-radius:999px}",
        ".foot{flex:none;padding:7px 14px 9px;border-top:1px solid var(--line);color:var(--faint);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".hero{background:var(--bg-soft);border-radius:var(--r-card);padding:12px 14px 12px;display:flex;flex-direction:column;gap:9px}",
        ".hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}",
        ".hero-titles{min-width:0;flex:1 1 auto}",
        ".hero-title{font-family:var(--font-display,var(--font-ui));font-weight:var(--display-weight,700);font-size:15px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".hero-meta{font-size:11px;color:var(--muted);line-height:1.45;margin-top:1px;overflow-wrap:anywhere}",
        ".badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:600;white-space:nowrap;flex:none;background:var(--track);color:var(--fg-2)}",
        ".badge.tone-ok{color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent)}",
        ".badge.tone-warn{color:var(--warn);background:color-mix(in srgb,var(--warn) 16%,transparent)}",
        ".badge.tone-low{color:var(--low);background:color-mix(in srgb,var(--low) 15%,transparent)}",
        ".hero-row{display:flex;align-items:flex-end;justify-content:space-between;gap:10px}",
        ".hero-main{min-width:0}",
        ".hero-num{font-family:var(--font-num);font-size:31px;font-weight:700;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".hero-num .unit{font-size:12px;font-weight:500;color:var(--muted);margin-left:5px;letter-spacing:0}",
        ".hero-exact{font-family:var(--font-num);font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".hero-cost{text-align:right;flex:none}",
        ".hero-cost .k{font-size:10.5px;color:var(--muted)}",
        ".hero-cost .cost{font-family:var(--font-num);font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}",
        ".comp-bar{display:flex;height:8px;border-radius:var(--r-pill);overflow:hidden;background:var(--track);gap:1px}",
        ".comp-bar i{display:block;height:100%;min-width:2px}",
        ".c-input{background:var(--c-input)}.c-output{background:var(--c-output)}.c-reasoning{background:var(--c-reasoning)}.c-cread{background:var(--c-cread)}.c-cwrite{background:var(--c-cwrite)}",
        ".comp-legend{display:flex;flex-wrap:wrap;gap:3px 12px;font-size:10.5px;color:var(--muted)}",
        ".comp-legend .lg{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}",
        ".comp-legend i{width:7px;height:7px;border-radius:2px;flex:none}",
        ".comp-legend b{font-weight:600;color:var(--fg-2);font-variant-numeric:tabular-nums}",
        ".cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
        ".card{background:var(--bg-soft);border-radius:var(--r-card-sm);padding:8px 10px;min-width:0}",
        ".card .k{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".card .v{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".dot{display:inline-block;width:7px;height:7px;border-radius:50%;flex:none}",
        ".block{display:flex;flex-direction:column;gap:7px}",
        ".sec-title{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-family:var(--font-display,var(--font-ui));font-size:var(--sec-size,11px);font-weight:var(--display-weight,700);color:var(--muted);letter-spacing:var(--sec-ls,.04em);text-transform:var(--sec-tt,uppercase)}",
        ".sec-title span:last-child{font-family:var(--font-ui);font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg-2);font-variant-numeric:tabular-nums}",
        ".rows{display:flex;flex-direction:column;gap:8px}",
        ".row{display:flex;align-items:center;gap:10px}",
        ".row-main{flex:1 1 auto;min-width:0}",
        ".row-name{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".row-sub{font-size:10.5px;font-weight:500;color:var(--faint)}",
        ".row-val{flex:none;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".srows{display:flex;flex-direction:column;gap:9px}",
        ".srow{display:flex;align-items:center;gap:9px}",
        ".srow-rank{flex:none;width:16px;text-align:right;font-size:10.5px;font-weight:700;color:var(--faint);font-variant-numeric:tabular-nums}",
        ".srow-sub{font-size:10.5px;font-weight:500;color:var(--faint);margin-top:2px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".srow-val{flex:none;display:flex;flex-direction:column;align-items:flex-end;gap:2px;text-align:right}",
        ".srow-tok{font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".srow-cost{font-size:10.5px;font-weight:500;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".srow-cost.zero{color:var(--faint)}",
        ".bar{height:4px;border-radius:var(--r-bar);background:var(--track);overflow:hidden;margin-top:4px}",
        ".bar i{display:block;height:100%;border-radius:var(--r-bar);background:var(--accent)}",
        ".meta-line{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}",
        // Claude style gives the tool-call block's names, counts and stats the numeric/mono face; other styles keep their own fonts.
        ".fcuh[data-style=claude] .tool-block .sec-title span:last-child,.fcuh[data-style=claude] .tool-block .row-name,.fcuh[data-style=claude] .tool-block .row-val,.fcuh[data-style=claude] .tool-block .meta-line{font-family:var(--font-num)}",
        ".muted-line{font-size:12px;color:var(--muted)}",
        ".muted-line.warn{color:var(--low)}",
        ".loading-line{padding:14px 2px}",
        ".empty{padding:18px 10px;text-align:center;display:flex;flex-direction:column;gap:5px}",
        ".empty-title{font-weight:700;font-size:13px}",
        ".empty-hint{font-size:11.5px;color:var(--muted);line-height:1.5}",
        ".picker{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted)}",
        ".picker select{flex:1 1 auto;min-width:0;height:28px;border-radius:var(--r-ctl);border:1px solid var(--line);background:var(--bg-soft);color:var(--fg);font:inherit;font-size:12px;padding:0 8px;outline:none}",
        ".picker select:focus{border-color:var(--accent)}",
        ".heat-block{background:var(--bg-soft);border-radius:var(--r-card);padding:11px 12px 10px;gap:9px}",
        ".heat-grid{display:flex;align-items:flex-start;justify-content:center;gap:4px}",
        ".heat-col{display:flex;flex-direction:column;gap:4px;flex:0 0 auto}",
        ".heat-days{width:12px;gap:4px}",
        ".heat-days span{display:block;height:22px;line-height:22px;text-align:center;font-size:9px;color:var(--faint);flex:none}",
        ".hc{display:block;width:22px;height:22px;border-radius:var(--r-cell);background:var(--heat,var(--accent));flex:none}",
        ".hc.lv0{background:var(--track)}",
        ".hc.off{background:transparent}",
        ".hc.today{box-shadow:0 0 0 1.5px var(--fg),0 0 0 3px var(--bg-soft)}",
        ".heat-legend{display:flex;align-items:center;gap:4px;font-size:10px;color:var(--faint)}",
        ".heat-legend .hc{width:10px;height:10px;border-radius:2px}",
        ".heat-hint{margin-left:auto;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".activity{display:flex;align-items:flex-end;gap:3px;height:58px;padding:0 1px}",
        ".activity i{flex:1 1 0;border-radius:3px 3px 1px 1px;min-height:2px}",
        ".activity i.on{background:var(--accent)}",
        ".activity i.off{background:var(--track)}",
        ".act-sub{font-size:10.5px;color:var(--faint);line-height:1.45}",
        ".axis{display:flex;justify-content:space-between;gap:8px;font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums}",
        ".axis span:nth-child(2){color:var(--fg-2);font-weight:600;text-align:center;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".quota-group{display:flex;flex-direction:column;gap:8px}",
        ".quota-sub{font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.02em}",
        ".quota{display:flex;flex-direction:column;gap:10px}",
        ".quota-big{background:var(--bg-soft);border-radius:var(--r-card-sm);padding:10px 12px;display:flex;flex-direction:column;gap:6px}",
        ".quota-big-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted);font-weight:600}",
        ".quota-big-top>span:first-child{flex:none}",
        ".quota-big-right{display:inline-flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:4px 6px;min-width:0}",
        ".quota-reset{font-size:10.5px;font-weight:600;color:var(--muted);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;cursor:default}",
        ".quota-reset b{color:var(--fg-2);font-weight:700}",
        ".quota-big-num{font-family:var(--font-num);font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}",
        ".quota-big-num span{font-size:11px;font-weight:500;color:var(--muted);margin-left:8px}",
        ".quota-big-num.danger,.meter-pct.danger{color:var(--low)}",
        ".meter{display:flex;flex-direction:column;gap:4px}",
        ".meter-top{display:flex;align-items:center;gap:6px;font-size:12px}",
        ".meter-label{display:inline-flex;align-items:center;gap:6px;color:var(--fg-2);font-weight:600;flex:1 1 auto;min-width:0}",
        ".meter-pct{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".meter-bar{height:7px;border-radius:var(--r-pill);background:var(--track);overflow:hidden}",
        ".meter-bar.big{height:10px}",
        ".meter-bar i{display:block;height:100%;border-radius:var(--r-pill)}",
        ".meter-foot{font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums}",
        "@keyframes spin{to{transform:rotate(360deg)}}",
        "@keyframes pulse{0%,100%{opacity:1}50%{opacity:.35}}",
        "@media (prefers-reduced-motion:reduce){.spinner,.pill .spark.live{animation:none}}"
    ].join("\n");

    // ---- boot ---------------------------------------------------------------------------

    function boot() {
        if (host) return;
        host = document.createElement("div");
        host.id = "freecode-usage-hud";
        host.setAttribute("data-freecode-usage-hud", "");
        host.style.cssText = "position:fixed;left:0;top:0;z-index:2147483000;margin:0;padding:0;border:0;background:transparent;width:auto;height:auto;";
        document.documentElement.appendChild(host);
        shadow = host.attachShadow({ mode: "open" });
        loadSettings();
        applySpeedStore(loadSpeedStore());
        shadow.addEventListener("click", onShadowClick);
        shadow.addEventListener("change", onShadowChange);
        shadow.addEventListener("pointerdown", onPointerDown);
        shadow.addEventListener("pointermove", onPointerMove);
        shadow.addEventListener("pointerup", onPointerUp);
        shadow.addEventListener("pointercancel", onPointerUp);
        shadow.addEventListener("keydown", onKeyDown);
        window.addEventListener("resize", function () { applyPosition(); });
        document.addEventListener("visibilitychange", function () { if (document.visibilityState === "visible") tick(); });
        render();
        refresh(true);
        window.setInterval(tick, 30000);
    }

    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot, { once: true });
    else boot();
})();