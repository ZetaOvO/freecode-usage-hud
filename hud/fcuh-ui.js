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
    var TABS = [
        ["session", "tabSession"],
        ["today", "tabToday"],
        ["month", "tabMonth"],
        ["all", "tabAll"]
    ];
    var TOKEN_COLORS = { input: "c-input", output: "c-output", reasoning: "c-reasoning", cacheRead: "c-cread", cacheWrite: "c-cwrite" };

    var state = {
        collapsed: false,
        tab: "session",
        x: null,
        y: null,
        chats: [],
        sessionId: null,
        session: null,
        sessionLoadedAt: 0,
        data: null,
        loading: false,
        pendingRefresh: false,
        error: null
    };

    var host = null, shadow = null, ticks = 0, drag = null;

    // ---- storage ------------------------------------------------------------------------

    function loadSettings() {
        try {
            var raw = window.localStorage.getItem(STORE_KEY);
            if (!raw) return;
            var saved = JSON.parse(raw);
            if (!saved || typeof saved !== "object") return;
            if (saved.collapsed === true) state.collapsed = true;
            if (typeof saved.tab === "string" && TABS.some(function (x) { return x[0] === saved.tab; })) state.tab = saved.tab;
            if (typeof saved.x === "number" && isFinite(saved.x)) state.x = saved.x;
            if (typeof saved.y === "number" && isFinite(saved.y)) state.y = saved.y;
        } catch (e) {}
    }

    function saveSettings() {
        try {
            window.localStorage.setItem(STORE_KEY, JSON.stringify({ collapsed: state.collapsed, tab: state.tab, x: state.x, y: state.y }));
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

    function unwrapList(res) {
        if (!res || !res.ok) return null;
        if (Array.isArray(res)) return res;
        var json = res.json;
        if (!json || typeof json !== "object") return null;
        if (Array.isArray(json)) return json;
        if (Array.isArray(json.data)) return json.data;
        return null;
    }

    // ---- loading ------------------------------------------------------------------------

    function statsPath(from, to, withTools) {
        return "/api/experimental/session/stats?from=" + num(from) + "&to=" + num(to) + "&timezone=" + encodeURIComponent(C.TIMEZONE) + (withTools ? "&tools=detail" : "");
    }

    function readStats(res) {
        return res && res.ok && res.json && res.json.data ? C.normalizeStats(res.json.data) : null;
    }

    function buildChats(projectsRes, runningRes, listRes, activeRes) {
        var chats = [], seen = Object.create(null), runSet = Object.create(null);
        (unwrapList(runningRes) || []).forEach(function (item) {
            var id = Array.isArray(item) ? item[1] : (item && (item.chatId || item.chat || item.id)) || (typeof item === "string" ? item : null);
            if (id) runSet[id] = true;
        });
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
            request("/api/experimental/usage/limits"),
            request("/api/session?limit=50&order=desc"),
            request("/api/session/active"),
            bridgeCall("recent"),
            bridgeCall("runningChats")
        ]).then(function (r) {
            var todayRes = r[0], monthRes = r[1], allRes = r[2], limitsRes = r[3];
            var limitsReady = limitsRes && limitsRes.ok && limitsRes.json !== undefined;
            return {
                now: now,
                fetchedAt: Date.now(),
                dayStart: dayStart,
                monthStart: monthStart,
                today: readStats(todayRes),
                month: readStats(monthRes),
                all: readStats(allRes),
                limits: limitsReady ? C.normalizeLimits(limitsRes.json) : null,
                chats: buildChats(r[6], r[7], r[4], r[5]),
                errors: {
                    today: readStats(todayRes) ? null : C.httpError(todayRes),
                    month: readStats(monthRes) ? null : C.httpError(monthRes),
                    all: readStats(allRes) ? null : C.httpError(allRes),
                    limits: limitsReady ? null : C.httpError(limitsRes)
                }
            };
        });
    }

    function loadSession(id) {
        if (!id) return Promise.resolve(null);
        var encoded = encodeURIComponent(id);
        return request("/api/session/" + encoded).then(function (info) {
            if (!info || !info.ok || !info.json || !info.json.data) {
                var status = info ? info.status : 0;
                return {
                    id: id,
                    ok: false,
                    status: status,
                    notFound: status === 404,
                    error: status === 404 ? t("sessionNotFound") : C.httpError(info)
                };
            }
            var tools = C.emptyToolSummary(), toolsOk = true, cursor = null, prev = null, page = 0;
            function next() {
                if (page >= 6) return Promise.resolve();
                var path = "/api/session/" + encoded + "/message?limit=200&order=asc" + (cursor ? "&cursor=" + encodeURIComponent(cursor) : "");
                return request(path).then(function (res) {
                    if (!res || !res.ok || !res.json || !Array.isArray(res.json.data)) {
                        toolsOk = false;
                        return;
                    }
                    C.summarizeMessages(res.json.data, tools);
                    var n = res.json.cursor && typeof res.json.cursor.next === "string" ? res.json.cursor.next : null;
                    if (!n || n === prev || res.json.data.length === 0) return;
                    prev = n;
                    cursor = n;
                    page += 1;
                    return next();
                });
            }
            return next().then(function () {
                return { id: id, ok: true, info: info.json.data, tools: toolsOk ? tools : null };
            });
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

    function refresh(force) {
        if (state.loading) {
            if (force) state.pendingRefresh = true;
            return;
        }
        state.loading = true;
        state.error = null;
        render();
        loadAggregates().then(function (data) {
            state.data = data;
            state.chats = data.chats;
            state.sessionId = pickSessionId(data.chats);
            if (!state.sessionId) {
                state.session = null;
                return null;
            }
            if (!force && state.session && state.session.id === state.sessionId && state.session.ok && Date.now() - state.sessionLoadedAt < 8000) return null;
            return loadSession(state.sessionId).then(function (s) {
                state.session = s;
                state.sessionLoadedAt = Date.now();
            });
        }).catch(function (error) {
            state.error = String((error && error.message) || error);
        }).then(function () {
            state.loading = false;
            render();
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
        loadSession(id).then(function (s) {
            if (state.sessionId !== id) return;
            state.session = s;
            state.sessionLoadedAt = Date.now();
            state.loading = false;
            render();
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

    function cacheBadge(rate) {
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
                (o.meta ? '<div class="hero-meta" title="' + esc(o.meta) + '">' + esc(o.meta) + '</div>' : "") + '</div>' +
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
        return '<section class="block">' + sectionTitle(title, right) +
            (entries && entries.length ? toolRowsHtml(entries, true) : '<div class="muted-line">' + esc(t("toolsEmpty")) + '</div>') +
            (meta.length ? '<div class="meta-line">' + esc(meta.join(" · ")) + '</div>' : "") +
        '</section>';
    }

    function modelsSection(models) {
        if (!models || !models.length) {
            return '<section class="block">' + sectionTitle(t("modelsTitle"), "") + '<div class="muted-line">' + esc(t("modelsEmpty")) + '</div></section>';
        }
        var top = models.slice(0, 6);
        var max = top[0].total || 1;
        var totalAll = 0;
        models.forEach(function (m) { totalAll += m.total; });
        var rows = top.map(function (m) {
            var label = m.model.id + (m.model.variant ? " · " + m.model.variant : "");
            var sub = (m.model.providerID ? m.model.providerID + " · " : "") + t("steps") + " " + C.fmtInt(m.steps);
            return '<div class="row">' +
                '<div class="row-main"><div class="row-name" title="' + esc(label) + '">' + esc(label) + ' <span class="row-sub">' + esc(sub) + '</span></div>' +
                '<div class="bar"><i style="width:' + Math.max(3, Math.round((m.total / max) * 100)) + '%"></i></div></div>' +
                '<div class="row-val">' + esc(C.fmtTokens(m.total)) + ' <span class="row-sub">' + esc(C.fmtCost(m.cost)) + '</span></div>' +
            '</div>';
        }).join("");
        return '<section class="block">' + sectionTitle(t("modelsTitle"), C.fmtTokens(totalAll) + " tok") + '<div class="rows">' + rows + '</div></section>';
    }

    function activitySection(stats, monthStart, now) {
        var series = C.buildDaySeries(stats.activity, monthStart, now);
        var max = 0;
        series.forEach(function (d) { if (d.steps > max) max = d.steps; });
        var head = sectionTitle(t("activityTitle"), t("activeDays") + " " + C.fmtInt(stats.activeDays) + " · " + t("streak") + " " + C.fmtInt(stats.streak));
        if (!max) return '<section class="block">' + head + '<div class="muted-line">' + esc(t("activityEmpty")) + '</div></section>';
        var bars = series.map(function (d) {
            var h = d.steps > 0 ? Math.max(4, Math.round((d.steps / max) * 100)) : 2;
            return '<i class="' + (d.steps > 0 ? "on" : "off") + '" style="height:' + h + '%" title="' + esc(d.key + " · " + d.steps) + '"></i>';
        }).join("");
        function dayStartTs(d) { return Date.UTC(d.year, d.month - 1, d.day) - 8 * 3600000; }
        var axis = '<div class="axis"><span>' + esc(series.length ? C.fmtDayLabel(dayStartTs(series[0])) : "") + '</span><span>' + esc(C.fmtInt(max)) + ' ' + esc(t("steps")) + '</span><span>' + esc(series.length ? C.fmtDayLabel(dayStartTs(series[series.length - 1])) : "") + '</span></div>';
        return '<section class="block">' + head + '<div class="activity">' + bars + '</div>' + axis + '</section>';
    }

    function meterHtml(label, meter, tone, now) {
        var pct = Math.max(0, Math.min(100, num(meter.percent)));
        var danger = meter.limited || pct >= 100;
        return '<div class="meter">' +
            '<div class="meter-top"><span class="meter-label"><i class="dot ' + (danger ? "c-cwrite" : tone) + '"></i>' + esc(label) + '</span>' +
            (meter.limited ? '<span class="badge tone-low">' + esc(t("quotaLimited")) + '</span>' : "") +
            '<span class="meter-pct' + (danger ? " danger" : "") + '">' + esc(C.fmtPercent(pct / 100, 1)) + '</span></div>' +
            '<div class="meter-bar"><i class="' + (danger ? "c-cwrite" : tone) + '" style="width:' + pct.toFixed(1) + '%"></i></div>' +
            '<div class="meter-foot">' + esc(t("quotaLeft", { pct: C.fmtPercent(Math.max(0, 100 - pct) / 100, 0) })) + (meter.resetsAt ? " · " + esc(t("quotaResets", { time: C.fmtWhen(meter.resetsAt, now) })) : "") + '</div>' +
        '</div>';
    }

    function quotaSection(data) {
        var limits = data.limits;
        var err = data.errors && data.errors.limits;
        var head = sectionTitle(t("quotaTitle"), limits && limits.workspace && limits.workspace.name ? limits.workspace.name : "");
        var inner = "";
        if (!limits) {
            inner = err && err.indexOf("404") < 0
                ? '<div class="muted-line warn">' + esc(t("quotaError", { error: err })) + '</div>'
                : '<div class="muted-line">' + esc(t("quotaNone")) + '</div>';
            return '<section class="block">' + head + inner + '</section>';
        }
        if (limits.go) {
            var m = limits.go.monthly;
            var pct = Math.max(0, Math.min(100, num(m.percent)));
            var danger = m.limited || pct >= 100;
            inner += '<div class="quota-big">' +
                '<div class="quota-big-top"><span>' + esc(t("quotaMonthly")) + '</span>' + (m.limited ? '<span class="badge tone-low">' + esc(t("quotaLimited")) + '</span>' : "") + '</div>' +
                '<div class="quota-big-num' + (danger ? " danger" : "") + '">' + esc(C.fmtPercent(pct / 100, 1)) + '<span>' + esc(t("quotaLeft", { pct: C.fmtPercent(Math.max(0, 100 - pct) / 100, 1) })) + '</span></div>' +
                '<div class="meter-bar big"><i class="' + (danger ? "c-cwrite" : "c-input") + '" style="width:' + pct.toFixed(1) + '%"></i></div>' +
                (m.resetsAt ? '<div class="meter-foot">' + esc(t("quotaResets", { time: C.fmtWhen(m.resetsAt, data.now) })) + '</div>' : "") +
            '</div>';
            inner += meterHtml(t("quotaWeekly"), limits.go.weekly, "c-output", data.now);
            inner += meterHtml(t("quotaRolling"), limits.go.rolling, "c-reasoning", data.now);
        }
        (limits.budgets || []).slice(0, 4).forEach(function (b) {
            var pct = b.limit > 0 ? Math.max(0, Math.min(100, (b.spent / b.limit) * 100)) : 0;
            var danger = pct >= 100;
            inner += '<div class="meter">' +
                '<div class="meter-top"><span class="meter-label">' + esc(b.shared ? t("quotaBudgetShared") : t("quotaBudget")) + '</span>' +
                '<span class="meter-pct' + (danger ? " danger" : "") + '">' + esc(C.fmtCost(b.spent) + " / " + C.fmtCost(b.limit)) + '</span></div>' +
                '<div class="meter-bar"><i class="' + (danger ? "c-cwrite" : "c-cread") + '" style="width:' + pct.toFixed(1) + '%"></i></div>' +
                (b.resetsAt ? '<div class="meter-foot">' + esc(t("quotaResets", { time: C.fmtWhen(b.resetsAt, data.now) })) + '</div>' : "") +
            '</div>';
        });
        if (!limits.go && !(limits.budgets || []).length) inner += '<div class="muted-line">' + esc(t("quotaNone")) + '</div>';
        return '<section class="block">' + head + '<div class="quota">' + inner + '</div></section>';
    }

    // ---- tab renderers ------------------------------------------------------------------

    function sessionMeta(info, tools) {
        var parts = [];
        var model = info.model;
        if (model && typeof model === "object") parts.push((model.id || t("unknownModel")) + (model.variant ? " · " + model.variant : ""));
        else if (typeof model === "string" && model) parts.push(model);
        if (info.agent) parts.push("Agent " + info.agent);
        if (info.time && (info.time.updated || info.time.created)) parts.push(t("updatedAt") + " " + C.fmtDateTime(info.time.updated || info.time.created));
        if (tools) parts.push(t("steps") + " " + C.fmtInt(tools.steps) + " · " + t("prompts") + " " + C.fmtInt(tools.prompts));
        return parts.join("  ·  ");
    }

    function pickerHtml() {
        if (state.chats.length < 2) return "";
        var list = state.chats.slice(0, 40);
        if (state.sessionId && !list.some(function (c) { return c.id === state.sessionId; })) {
            var info = state.session && state.session.ok && state.session.info ? state.session.info : null;
            list = [{ id: state.sessionId, title: info && info.title ? info.title : "", running: false }].concat(list);
        }
        var options = list.map(function (c) {
            var label = (c.title || t("untitled")) + (c.running ? " · " + t("sessionRunning") : "");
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
        html += heroHtml({
            title: info.title || t("untitled"),
            meta: sessionMeta(info, s.tools),
            badge: cacheBadge(hit),
            total: total,
            cost: num(info.cost),
            tokens: tokens
        });
        html += tokenCardsHtml(tokens);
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
        var html = heroHtml({ title: title, meta: meta, badge: cacheBadge(hit), total: total, cost: stats.cost, tokens: tokens });
        html += cardsHtml([
            [t("input"), C.fmtTokens(tokens.input), TOKEN_COLORS.input, exactTitle(tokens.input)],
            [t("output"), C.fmtTokens(tokens.output), TOKEN_COLORS.output, exactTitle(tokens.output)],
            [t("reasoning"), C.fmtTokens(tokens.reasoning), TOKEN_COLORS.reasoning, exactTitle(tokens.reasoning)],
            [t("cacheRead"), C.fmtTokens(tokens.cacheRead), TOKEN_COLORS.cacheRead, exactTitle(tokens.cacheRead)],
            [t("cacheWrite"), C.fmtTokens(tokens.cacheWrite), TOKEN_COLORS.cacheWrite, exactTitle(tokens.cacheWrite)],
            [t("sessions"), C.fmtInt(stats.sessions), "", ""],
            [t("subagents"), C.fmtInt(stats.subagents), "", ""],
            [t("prompts"), C.fmtInt(stats.prompts), "", ""],
            [t("steps"), C.fmtInt(stats.steps), "", ""]
        ]);
        var totals = stats.tools.totals;
        if (totals.calls > 0 || stats.tools.usage.length > 0) {
            var entries = stats.tools.usage.length
                ? stats.tools.usage.slice(0, 8)
                : [];
            html += toolsSection(t("toolsTitle"), t("toolsCalls", { n: C.fmtInt(totals.calls) }), totals, entries);
        }
        html += modelsSection(stats.models);
        if (kind === "month") {
            html += activitySection(stats, data.monthStart, now);
            html += quotaSection(data);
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
        var theme = detectTheme();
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
            inner = '<section class="panel" role="dialog" aria-label="' + esc(t("title")) + '">' +
                '<header class="head" data-drag title="' + esc(t("drag")) + '">' +
                    '<div class="brand"><span class="logo" aria-hidden="true">▦</span><span class="brand-name">' + esc(t("title")) + '</span>' + (state.loading ? '<i class="spinner" aria-hidden="true"></i>' : "") + '</div>' +
                    '<div class="acts">' +
                        '<button class="ibtn" data-act="refresh" title="' + esc(t("refresh")) + '" aria-label="' + esc(t("refresh")) + '">↻</button>' +
                        '<button class="ibtn" data-act="collapse" title="' + esc(t("collapse")) + '" aria-label="' + esc(t("collapse")) + '">—</button>' +
                    '</div>' +
                '</header>' +
                '<nav class="tabs" role="tablist">' + tabs + '</nav>' +
                '<div class="body">' + body + '</div>' +
                '<footer class="foot" title="' + esc(foot) + '">' + esc(foot) + '</footer>' +
            '</section>';
        }
        shadow.innerHTML = "<style>" + CSS + "</style>" + '<div class="fcuh" data-theme="' + theme + '">' + inner + "</div>";
        applyPosition();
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
        if (act === "collapse") {
            state.collapsed = true; saveSettings();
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
        ".fcuh{--bg:#ffffff;--bg-soft:#f5f6f8;--bg-hover:#eef0f3;--fg:#111827;--fg-2:#374151;--muted:#6b7280;--faint:#9ca3af;--line:rgba(17,24,39,.10);--track:rgba(17,24,39,.08);--accent:#2563eb;--ok:#16a34a;--warn:#d97706;--low:#dc2626;--shadow:0 14px 40px rgba(15,23,42,.22),0 2px 6px rgba(15,23,42,.10);font-family:-apple-system,BlinkMacSystemFont,'Segoe UI','Microsoft YaHei UI','PingFang SC','Noto Sans SC',sans-serif;color:var(--fg);font-size:13px;line-height:1.45;font-weight:400;letter-spacing:normal;text-align:left}",
        ".fcuh[data-theme=dark]{--bg:#17191f;--bg-soft:#20232b;--bg-hover:#2a2e38;--fg:#f3f4f6;--fg-2:#d1d5db;--muted:#9ca3af;--faint:#6b7280;--line:rgba(255,255,255,.10);--track:rgba(255,255,255,.09);--accent:#60a5fa;--ok:#4ade80;--warn:#fbbf24;--low:#f87171;--shadow:0 16px 44px rgba(0,0,0,.55),0 2px 8px rgba(0,0,0,.35)}",
        ".fcuh *{box-sizing:border-box}",
        ".pill{display:inline-flex;align-items:center;gap:8px;padding:8px 14px 8px 12px;border-radius:999px;border:1px solid var(--line);background:var(--bg);color:var(--fg);box-shadow:var(--shadow);cursor:pointer;font:inherit;font-size:13px;white-space:nowrap;transition:background .15s,transform .15s}",
        ".pill:hover{background:var(--bg-hover)}",
        ".pill .spark{width:8px;height:8px;border-radius:50%;background:var(--accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--accent) 22%,transparent);flex:none}",
        ".pill .spark.live{animation:pulse 1.4s ease-in-out infinite}",
        ".pill-k{color:var(--muted);font-weight:500}",
        ".pill-v{font-weight:700;font-variant-numeric:tabular-nums}",
        ".pill-caret{color:var(--faint);font-size:11px;line-height:1}",
        ".panel{width:min(484px,calc(100vw - 16px));max-height:min(760px,calc(100vh - 16px));display:flex;flex-direction:column;background:var(--bg);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow);overflow:hidden}",
        ".head{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:10px 10px 10px 16px;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;flex:none}",
        ".head:active{cursor:grabbing}",
        ".brand{display:flex;align-items:center;gap:8px;min-width:0}",
        ".logo{display:inline-grid;place-items:center;width:22px;height:22px;border-radius:7px;background:var(--accent);color:#fff;font-size:13px;line-height:1;flex:none}",
        ".brand-name{font-weight:700;font-size:14px;letter-spacing:.01em;white-space:nowrap}",
        ".spinner{width:12px;height:12px;border-radius:50%;border:2px solid var(--track);border-top-color:var(--accent);animation:spin .8s linear infinite;flex:none}",
        ".acts{display:flex;gap:2px;flex:none}",
        ".ibtn{appearance:none;border:0;background:transparent;color:var(--muted);width:28px;height:28px;border-radius:8px;font-size:15px;line-height:1;cursor:pointer;display:grid;place-items:center;font-family:inherit;padding:0}",
        ".ibtn:hover{background:var(--bg-hover);color:var(--fg)}",
        ".tabs{display:flex;gap:4px;padding:0 12px;border-bottom:1px solid var(--line);flex:none}",
        ".tab{appearance:none;border:0;background:transparent;color:var(--muted);font:inherit;font-size:12.5px;font-weight:500;padding:8px 11px 9px;cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px;white-space:nowrap}",
        ".tab:hover{color:var(--fg)}",
        ".tab.on{color:var(--fg);font-weight:700;border-bottom-color:var(--accent)}",
        ".body{padding:12px 14px 14px;display:flex;flex-direction:column;gap:12px;overflow-y:auto;min-height:0;flex:1 1 auto}",
        ".body::-webkit-scrollbar{width:8px}",
        ".body::-webkit-scrollbar-track{background:transparent}",
        ".body::-webkit-scrollbar-thumb{background:var(--track);border-radius:999px}",
        ".foot{flex:none;padding:7px 14px 9px;border-top:1px solid var(--line);color:var(--faint);font-size:10.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".hero{background:var(--bg-soft);border-radius:12px;padding:12px 14px 12px;display:flex;flex-direction:column;gap:9px}",
        ".hero-top{display:flex;align-items:flex-start;justify-content:space-between;gap:8px}",
        ".hero-titles{min-width:0;flex:1 1 auto}",
        ".hero-title{font-size:15px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".hero-meta{font-size:11px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;margin-top:1px}",
        ".badge{display:inline-flex;align-items:center;padding:2px 8px;border-radius:999px;font-size:10.5px;font-weight:600;white-space:nowrap;flex:none;background:var(--track);color:var(--fg-2)}",
        ".badge.tone-ok{color:var(--ok);background:color-mix(in srgb,var(--ok) 14%,transparent)}",
        ".badge.tone-warn{color:var(--warn);background:color-mix(in srgb,var(--warn) 16%,transparent)}",
        ".badge.tone-low{color:var(--low);background:color-mix(in srgb,var(--low) 15%,transparent)}",
        ".hero-row{display:flex;align-items:flex-end;justify-content:space-between;gap:10px}",
        ".hero-main{min-width:0}",
        ".hero-num{font-size:31px;font-weight:700;letter-spacing:-.02em;line-height:1.1;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".hero-num .unit{font-size:12px;font-weight:500;color:var(--muted);margin-left:5px;letter-spacing:0}",
        ".hero-exact{font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".hero-cost{text-align:right;flex:none}",
        ".hero-cost .k{font-size:10.5px;color:var(--muted)}",
        ".hero-cost .cost{font-size:20px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}",
        ".comp-bar{display:flex;height:8px;border-radius:999px;overflow:hidden;background:var(--track);gap:1px}",
        ".comp-bar i{display:block;height:100%;min-width:2px}",
        ".c-input{background:#3b82f6}.c-output{background:#22c55e}.c-reasoning{background:#a855f7}.c-cread{background:#f59e0b}.c-cwrite{background:#f43f5e}",
        ".fcuh[data-theme=dark] .c-input{background:#60a5fa}.fcuh[data-theme=dark] .c-output{background:#4ade80}.fcuh[data-theme=dark] .c-reasoning{background:#c084fc}.fcuh[data-theme=dark] .c-cread{background:#fbbf24}.fcuh[data-theme=dark] .c-cwrite{background:#fb7185}",
        ".comp-legend{display:flex;flex-wrap:wrap;gap:3px 12px;font-size:10.5px;color:var(--muted)}",
        ".comp-legend .lg{display:inline-flex;align-items:center;gap:4px;white-space:nowrap}",
        ".comp-legend i{width:7px;height:7px;border-radius:2px;flex:none}",
        ".comp-legend b{font-weight:600;color:var(--fg-2);font-variant-numeric:tabular-nums}",
        ".cards{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}",
        ".card{background:var(--bg-soft);border-radius:10px;padding:8px 10px;min-width:0}",
        ".card .k{display:flex;align-items:center;gap:5px;font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
        ".card .v{font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;margin-top:1px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".dot{display:inline-block;width:7px;height:7px;border-radius:50%;flex:none}",
        ".block{display:flex;flex-direction:column;gap:7px}",
        ".sec-title{display:flex;align-items:baseline;justify-content:space-between;gap:8px;font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.04em;text-transform:uppercase}",
        ".sec-title span:last-child{font-weight:600;letter-spacing:0;text-transform:none;color:var(--fg-2);font-variant-numeric:tabular-nums}",
        ".rows{display:flex;flex-direction:column;gap:8px}",
        ".row{display:flex;align-items:center;gap:10px}",
        ".row-main{flex:1 1 auto;min-width:0}",
        ".row-name{font-size:12px;font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
        ".row-sub{font-size:10.5px;font-weight:500;color:var(--faint)}",
        ".row-val{flex:none;font-size:12px;font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".bar{height:4px;border-radius:2px;background:var(--track);overflow:hidden;margin-top:4px}",
        ".bar i{display:block;height:100%;border-radius:2px;background:var(--accent)}",
        ".meta-line{font-size:11px;color:var(--muted);font-variant-numeric:tabular-nums}",
        ".muted-line{font-size:12px;color:var(--muted)}",
        ".muted-line.warn{color:var(--low)}",
        ".loading-line{padding:14px 2px}",
        ".empty{padding:18px 10px;text-align:center;display:flex;flex-direction:column;gap:5px}",
        ".empty-title{font-weight:700;font-size:13px}",
        ".empty-hint{font-size:11.5px;color:var(--muted);line-height:1.5}",
        ".picker{display:flex;align-items:center;gap:8px;font-size:11px;color:var(--muted)}",
        ".picker select{flex:1 1 auto;min-width:0;height:28px;border-radius:8px;border:1px solid var(--line);background:var(--bg-soft);color:var(--fg);font:inherit;font-size:12px;padding:0 8px;outline:none}",
        ".picker select:focus{border-color:var(--accent)}",
        ".activity{display:flex;align-items:flex-end;gap:3px;height:58px;padding:0 1px}",
        ".activity i{flex:1 1 0;border-radius:3px 3px 1px 1px;min-height:2px}",
        ".activity i.on{background:var(--accent)}",
        ".activity i.off{background:var(--track)}",
        ".axis{display:flex;justify-content:space-between;font-size:10.5px;color:var(--faint);font-variant-numeric:tabular-nums}",
        ".quota{display:flex;flex-direction:column;gap:10px}",
        ".quota-big{background:var(--bg-soft);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}",
        ".quota-big-top{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:11.5px;color:var(--muted);font-weight:600}",
        ".quota-big-num{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.15}",
        ".quota-big-num span{font-size:11px;font-weight:500;color:var(--muted);margin-left:8px}",
        ".quota-big-num.danger,.meter-pct.danger{color:var(--low)}",
        ".meter{display:flex;flex-direction:column;gap:4px}",
        ".meter-top{display:flex;align-items:center;gap:6px;font-size:12px}",
        ".meter-label{display:inline-flex;align-items:center;gap:6px;color:var(--fg-2);font-weight:600;flex:1 1 auto;min-width:0}",
        ".meter-pct{font-weight:700;font-variant-numeric:tabular-nums;white-space:nowrap}",
        ".meter-bar{height:7px;border-radius:999px;background:var(--track);overflow:hidden}",
        ".meter-bar.big{height:10px}",
        ".meter-bar i{display:block;height:100%;border-radius:999px}",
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