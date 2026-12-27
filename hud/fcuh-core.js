// FreeCode Usage HUD — core helpers (i18n, formatting, data normalization).
// Runs in the FreeCode local window (renderer) and is injected by apply-hud.ps1.
(function (global) {
    "use strict";

    // The engine stats API is asked for Asia/Shanghai calendar days (UTC+08:00, no DST).
    var ZONE_OFFSET_MS = 8 * 3600 * 1000;
    var DAY_MS = 86400000;
    var TIMEZONE = "Asia/Shanghai";

    var LANG = (function () {
        var list = navigator.languages && navigator.languages.length ? navigator.languages : [navigator.language || "zh"];
        for (var i = 0; i < list.length; i++) {
            var v = String(list[i] || "").toLowerCase();
            if (v.indexOf("zh") === 0) return "zh";
            if (v.indexOf("en") === 0) return "en";
        }
        return "zh";
    })();

    var STR = {
        zh: {
            title: "用量统计",
            pill: "今日",
            pillSession: "当前会话",
            tabSession: "当前会话",
            tabToday: "本日",
            tabMonth: "本月",
            tabAll: "全部时间",
            refresh: "刷新",
            collapse: "收起",
            drag: "拖动标题栏可移动位置",
            loading: "正在读取用量…",
            retry: "重试",
            updated: "更新于 {{time}}",
            source: "数据来自本机 FreeCode 引擎，仅本地读取",
            total: "总 Token",
            input: "输入",
            output: "输出",
            reasoning: "推理",
            cacheRead: "缓存读",
            cacheWrite: "缓存写",
            cost: "成本",
            cacheHit: "缓存命中率",
            exact: "精确值 {{n}}",
            compose: "Token 构成",
            toolsTitle: "工具调用",
            toolsCalls: "调用 {{n}} 次",
            toolsOk: "成功 {{n}}",
            toolsFail: "失败 {{n}}",
            toolsUnfinished: "进行中 {{n}}",
            successRate: "成功率 {{v}}",
            toolsEmpty: "该会话暂无工具调用记录",
            sessions: "会话",
            subagents: "子代理",
            prompts: "提示词",
            steps: "步骤",
            activeDays: "活跃天数",
            streak: "连续活跃",
            modelsTitle: "模型用量",
            modelsEmpty: "暂无模型用量数据",
            activityTitle: "每日活跃度（步数）",
            activityEmpty: "本月暂无活跃记录",
            sessionPicker: "切换会话",
            noSession: "暂无可识别的会话",
            noSessionHint: "开始一个对话后，这里会显示它的 Token 用量。也可以在侧栏打开任意会话后点刷新。",
            noSessionData: "该会话暂时读不到引擎数据（可能是由外部 Harness 运行的对话）。",
            sessionNotFound: "会话不存在或已被清理",
            untitled: "未命名会话",
            error: "读取失败：{{error}}",
            statsEmpty: "该时间范围内暂无用量数据",
            todayRange: "今天 00:00 至现在（UTC+08:00）",
            allRange: "全部时间，截至现在",
            quotaTitle: "额度消耗",
            quotaDaily: "每日额度",
            quotaAccount: "FreeCode 账号",
            quotaUsed: "已用 {{pct}}",
            quotaPromo: "模型促销额度",
            quotaErgo: "Ergo 额度",
            quotaErgoClaimable: "有可领取的 Ergo 额度",
            quotaErgoStatus: "Ergo 状态：{{status}}",
            quotaConsole: "OpenCode Go / Console",
            quotaConsoleNone: "OpenCode Console 未登录，无 Go / Console 额度可显示（与 FreeCode 额度无关）。",
            quotaExpires: "到期 {{time}}",
            quotaUnavailable: "当前不可用",
            quotaAccountTotals: "账号累计 {{messages}} 条消息 · {{tokens}} tok",
            quotaNoDaily: "今日暂无每日额度消耗记录",
            sessionPartial: "部分消息未能读取，当前显示的是已读取部分。",
            quotaMonthly: "每月额度",
            quotaWeekly: "每周额度",
            quotaRolling: "滚动窗口（5 小时）",
            quotaResets: "重置于 {{time}}",
            quotaLimited: "已用尽",
            quotaLeft: "剩余 {{pct}}",
            quotaBudget: "预算",
            quotaBudgetShared: "共享预算",
            quotaNone: "未读取到 FreeCode 额度信息（请确认已登录 FreeCode 账号）",
            quotaAccountError: "账号额度读取失败：{{error}}",
            quotaError: "额度读取失败：{{error}}",
            quotaWorkspace: "工作区：{{name}}",
            updatedAt: "更新",
            justNow: "刚刚",
            sessionRunning: "运行中",
            unknownModel: "未知模型",
            none: "—",
            currentLabel: "当前会话",
            monthUsageLine: "本月已用 {{tokens}} tok · {{cost}}",
            noEngine: "等待 FreeCode 引擎就绪…"
        },
        en: {
            title: "Usage HUD",
            pill: "Today",
            pillSession: "Session",
            tabSession: "Session",
            tabToday: "Today",
            tabMonth: "Month",
            tabAll: "All time",
            refresh: "Refresh",
            collapse: "Collapse",
            drag: "Drag the header to move",
            loading: "Reading usage…",
            retry: "Retry",
            updated: "Updated {{time}}",
            source: "Read locally from the FreeCode engine",
            total: "Total tokens",
            input: "Input",
            output: "Output",
            reasoning: "Reasoning",
            cacheRead: "Cache read",
            cacheWrite: "Cache write",
            cost: "Cost",
            cacheHit: "Cache hit rate",
            exact: "Exact value {{n}}",
            compose: "Token mix",
            toolsTitle: "Tool calls",
            toolsCalls: "{{n}} calls",
            toolsOk: "{{n}} ok",
            toolsFail: "{{n}} failed",
            toolsUnfinished: "{{n}} running",
            successRate: "{{v}} success",
            toolsEmpty: "No tool calls in this session yet",
            sessions: "Sessions",
            subagents: "Subagents",
            prompts: "Prompts",
            steps: "Steps",
            activeDays: "Active days",
            streak: "Streak",
            modelsTitle: "Models",
            modelsEmpty: "No model usage yet",
            activityTitle: "Daily activity (steps)",
            activityEmpty: "No activity this month",
            sessionPicker: "Switch session",
            noSession: "No session detected",
            noSessionHint: "Start a conversation and its token usage shows up here. You can also open a chat in the sidebar and hit Refresh.",
            noSessionData: "No engine data for this session (it may be running in an external harness).",
            sessionNotFound: "Session not found or cleaned up",
            untitled: "Untitled session",
            error: "Failed to load: {{error}}",
            statsEmpty: "No usage in this range yet",
            todayRange: "Today 00:00 until now (UTC+08:00)",
            allRange: "All time, up to now",
            quotaTitle: "Allowance usage",
            quotaDaily: "Daily allowance",
            quotaAccount: "FreeCode account",
            quotaUsed: "{{pct}} used",
            quotaPromo: "Model promo allowance",
            quotaErgo: "Ergo allowance",
            quotaErgoClaimable: "An Ergo allowance is ready to claim",
            quotaErgoStatus: "Ergo status: {{status}}",
            quotaConsole: "OpenCode Go / Console",
            quotaConsoleNone: "OpenCode Console isn't signed in, so there are no Go / Console limits to show (unrelated to your FreeCode allowance).",
            quotaExpires: "Ends {{time}}",
            quotaUnavailable: "Unavailable",
            quotaAccountTotals: "Account total: {{messages}} messages · {{tokens}} tok",
            quotaNoDaily: "No daily allowance usage recorded today",
            sessionPartial: "Some messages couldn't be read; showing what was loaded.",
            quotaMonthly: "Monthly",
            quotaWeekly: "Weekly",
            quotaRolling: "Rolling (5 hours)",
            quotaResets: "Resets {{time}}",
            quotaLimited: "Limit reached",
            quotaLeft: "{{pct}} left",
            quotaBudget: "Budget",
            quotaBudgetShared: "Shared budget",
            quotaNone: "No FreeCode allowance data (make sure you're signed in to FreeCode)",
            quotaAccountError: "Failed to read account allowance: {{error}}",
            quotaError: "Failed to read limits: {{error}}",
            quotaWorkspace: "Workspace: {{name}}",
            updatedAt: "Updated",
            justNow: "just now",
            sessionRunning: "running",
            unknownModel: "Unknown model",
            none: "—",
            currentLabel: "Current session",
            monthUsageLine: "{{tokens}} tok used this month · {{cost}}",
            noEngine: "Waiting for the FreeCode engine…"
        }
    };

    function lang() {
        return LANG;
    }

    function fill(template, args) {
        return String(template).replace(/\{\{(\w+)\}\}/g, function (_, name) {
            var value = args ? args[name] : undefined;
            return value === undefined || value === null ? "" : String(value);
        });
    }

    function t(key, args) {
        var table = STR[LANG] || STR.zh;
        var template = table[key];
        if (template === undefined) template = STR.en[key];
        if (template === undefined) template = STR.zh[key];
        if (template === undefined) template = key;
        return fill(template, args);
    }

    function num(value) {
        var n = typeof value === "number" ? value : Number(value);
        return Number.isFinite(n) ? n : 0;
    }

    function pad2(n) {
        return n < 10 ? "0" + n : String(n);
    }

    function fmtInt(value) {
        return Math.round(num(value)).toLocaleString("en-US");
    }

    function trimZeros(text) {
        return text.indexOf(".") >= 0 ? text.replace(/\.?0+$/, "") : text;
    }

    /** Compact token count: zh 203188 -> "20.32万", 208867702 -> "2.09亿"; en -> "203.19K" / "208.87M". */
    function fmtTokens(value) {
        var n = num(value);
        var abs = Math.abs(n);
        if (LANG === "zh") {
            if (abs >= 1e8) return trimZeros((n / 1e8).toFixed(2)) + "亿";
            if (abs >= 1e4) return trimZeros((n / 1e4).toFixed(2)) + "万";
            return fmtInt(n);
        }
        if (abs >= 1e9) return trimZeros((n / 1e9).toFixed(2)) + "B";
        if (abs >= 1e6) return trimZeros((n / 1e6).toFixed(2)) + "M";
        if (abs >= 1e4) return trimZeros((n / 1e3).toFixed(2)) + "K";
        return fmtInt(n);
    }

    function fmtPercent(rate, digits) {
        if (rate === null || rate === undefined || !Number.isFinite(rate)) return "—";
        var d = digits === undefined ? 1 : digits;
        return (rate * 100).toFixed(d) + "%";
    }

    function fmtCost(value) {
        var n = num(value);
        if (n === 0) return "$0.00";
        if (Math.abs(n) >= 0.01) return "$" + n.toFixed(2);
        if (Math.abs(n) >= 0.0001) return "$" + trimZeros(n.toFixed(4));
        return (n > 0 ? "<" : ">") + "$0.0001";
    }

    // ---- UTC+08:00 zone math (same display zone as the stats API) --------------------------

    function zoneParts(ts) {
        var d = new Date(num(ts) + ZONE_OFFSET_MS);
        return {
            year: d.getUTCFullYear(),
            month: d.getUTCMonth() + 1,
            day: d.getUTCDate(),
            hours: d.getUTCHours(),
            minutes: d.getUTCMinutes(),
            seconds: d.getUTCSeconds(),
            weekday: d.getUTCDay()
        };
    }

    function startOfZoneDay(ts) {
        var p = zoneParts(ts);
        return Date.UTC(p.year, p.month - 1, p.day) - ZONE_OFFSET_MS;
    }

    function startOfZoneMonth(ts) {
        var p = zoneParts(ts);
        return Date.UTC(p.year, p.month - 1, 1) - ZONE_OFFSET_MS;
    }

    function zoneDateKey(ts) {
        var p = zoneParts(ts);
        return p.year + "-" + pad2(p.month) + "-" + pad2(p.day);
    }

    function fmtClock(ts) {
        var p = zoneParts(ts);
        return pad2(p.hours) + ":" + pad2(p.minutes) + ":" + pad2(p.seconds);
    }

    function fmtDateTime(ts) {
        var p = zoneParts(ts);
        if (LANG === "zh") return pad2(p.month) + "-" + pad2(p.day) + " " + pad2(p.hours) + ":" + pad2(p.minutes);
        var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return M[p.month - 1] + " " + p.day + ", " + pad2(p.hours) + ":" + pad2(p.minutes);
    }

    /** Accepts epoch seconds/milliseconds or an ISO date string. Returns milliseconds, or 0. */
    function toMillis(value) {
        if (typeof value === "string") {
            var parsed = Date.parse(value);
            return Number.isFinite(parsed) ? parsed : 0;
        }
        var n = num(value);
        if (n > 0 && n < 1e12) n *= 1000;
        return n > 0 ? n : 0;
    }

    function fmtWhen(ts, now) {
        var value = toMillis(ts);
        if (!value) return "";
        var d = zoneParts(value);
        var ref = zoneParts(now === undefined ? Date.now() : now);
        var hm = pad2(d.hours) + ":" + pad2(d.minutes);
        var sameDay = d.year === ref.year && d.month === ref.month && d.day === ref.day;
        if (sameDay) return (LANG === "zh" ? "今天 " : "Today ") + hm;
        var sameYear = d.year === ref.year;
        if (LANG === "zh") return (sameYear ? "" : d.year + "-") + pad2(d.month) + "-" + pad2(d.day) + " " + hm;
        var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return M[d.month - 1] + " " + d.day + (sameYear ? "" : ", " + d.year) + ", " + hm;
    }

    function monthTitle(ts) {
        var p = zoneParts(ts);
        if (LANG === "zh") return p.year + "年" + p.month + "月";
        var M = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
        return M[p.month - 1] + " " + p.year;
    }

    function fmtDayLabel(ts) {
        var p = zoneParts(ts);
        if (LANG === "zh") return p.month + "/" + p.day;
        var M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        return M[p.month - 1] + " " + p.day;
    }

    // ---- Token helpers ----------------------------------------------------------------------

    function normalizeTokens(tokens) {
        var t = tokens && typeof tokens === "object" ? tokens : {};
        var cache = t.cache && typeof t.cache === "object" ? t.cache : null;
        return {
            input: num(t.input),
            output: num(t.output),
            reasoning: num(t.reasoning),
            cacheRead: cache ? num(cache.read) : num(t.cacheRead),
            cacheWrite: cache ? num(cache.write) : num(t.cacheWrite)
        };
    }

    function totalTokens(tokens) {
        var t = normalizeTokens(tokens);
        return t.input + t.output + t.reasoning + t.cacheRead + t.cacheWrite;
    }

    function cacheHitRate(tokens) {
        var t = normalizeTokens(tokens);
        var denom = t.input + t.cacheRead;
        return denom > 0 ? t.cacheRead / denom : null;
    }

    function emptyToolSummary() {
        return { calls: 0, succeeded: 0, failed: 0, unfinished: 0, byName: {}, steps: 0, prompts: 0, messages: 0 };
    }

    function firstObject() {
        for (var i = 0; i < arguments.length; i++) {
            var v = arguments[i];
            if (v && typeof v === "object" && !Array.isArray(v)) return v;
        }
        return null;
    }

    /**
     * Normalizes the message shapes the engine can return:
     *   { id, type, data: { tokens, cost, model, time, content } }   (projection row)
     *   { info: { ... }, parts: [...] }                               (wire message)
     *   { id, role, tokens, cost, model, time, content }              (flat message)
     */
    function viewMessage(message) {
        if (!message || typeof message !== "object") return null;
        var info = firstObject(message.info);
        var data = firstObject(message.data);
        var primary = data || info || message;
        var type = "";
        var typeCandidates = [message.type, message.role, info && info.type, info && info.role, data && data.type, data && data.role, primary.type, primary.role];
        for (var i = 0; i < typeCandidates.length; i++) {
            var candidate = typeCandidates[i];
            if (candidate === "user" || candidate === "assistant") { type = candidate; break; }
            if (!type && typeof candidate === "string" && candidate) type = candidate;
        }
        if (!type) return null;
        var tokens = firstObject(data && data.tokens, info && info.tokens, message.tokens, primary.tokens);
        // model may be an object or a plain string ("freecode/free" / "free"); firstObject() would drop strings.
        var rawModel = data && data.model ? data.model : info && info.model ? info.model : message.model ? message.model : primary.model;
        var model = normalizeModel(rawModel);
        var cost = data && data.cost !== undefined ? data.cost
            : info && info.cost !== undefined ? info.cost
            : message.cost !== undefined ? message.cost
            : primary.cost;
        var time = message.time_created;
        if (time === undefined || time === null) time = message.timeCreated;
        if ((time === undefined || time === null) && primary.time && typeof primary.time === "object") time = primary.time.created;
        if ((time === undefined || time === null) && message.time && typeof message.time === "object") time = message.time.created;
        if ((time === undefined || time === null) && info && info.time && typeof info.time === "object") time = info.time.created;
        var timeMs = toMillis(time);
        var parts = [];
        var seen = [];
        [message.parts, info && info.parts, data && data.parts, message.content, info && info.content, data && data.content, primary.content, primary.parts].forEach(function (list) {
            if (Array.isArray(list) && seen.indexOf(list) < 0) { seen.push(list); parts = parts.concat(list); }
        });
        return {
            type: type,
            tokens: tokens,
            model: model,
            cost: num(cost),
            time: timeMs,
            agent: (typeof (data && data.agent) === "string" && data.agent) || (typeof (info && info.agent) === "string" && info.agent) || (typeof message.agent === "string" && message.agent) || "",
            parts: parts
        };
    }

    /**
     * Returns { name, status } for a tool part, or null. Accepts flat parts ({ type:'tool', name, state })
     * as well as parts whose type/name/state live in nested data/info objects ({ type:'tool', data:{ name, state } }).
     */
    function toolPartInfo(part) {
        if (!part || typeof part !== "object") return null;
        var sources = [part];
        var d = firstObject(part.data), i = firstObject(part.info);
        if (d) sources.push(d);
        if (i) sources.push(i);
        var isTool = false;
        for (var s = 0; s < sources.length && !isTool; s++) if (sources[s].type === "tool") isTool = true;
        if (!isTool) return null;
        function pick(key) {
            for (var k = 0; k < sources.length; k++) {
                var v = sources[k][key];
                if (v !== undefined && v !== null && v !== "") return v;
            }
            return undefined;
        }
        var name = pick("name") || pick("tool") || pick("toolName") || "unknown";
        if (typeof name !== "string") name = "unknown";
        var state = pick("state");
        var status = state && typeof state === "object" ? state.status : state;
        if (typeof status !== "string" || !status) {
            var direct = pick("status");
            status = typeof direct === "string" ? direct : "";
        }
        return { name: name, status: status };
    }

    function accumulateToolParts(summary, parts) {
        if (!Array.isArray(parts)) return;
        for (var j = 0; j < parts.length; j++) {
            var tool = toolPartInfo(parts[j]);
            if (!tool) continue;
            var entry = summary.byName[tool.name];
            if (!entry) entry = summary.byName[tool.name] = { name: tool.name, calls: 0, succeeded: 0, failed: 0, unfinished: 0 };
            summary.calls += 1;
            entry.calls += 1;
            if (tool.status === "completed") {
                summary.succeeded += 1;
                entry.succeeded += 1;
            } else if (tool.status === "error") {
                summary.failed += 1;
                entry.failed += 1;
            } else {
                summary.unfinished += 1;
                entry.unfinished += 1;
            }
        }
    }

    function summarizeMessages(messages, acc) {
        var summary = acc || emptyToolSummary();
        if (!Array.isArray(messages)) return summary;
        for (var i = 0; i < messages.length; i++) {
            var view = viewMessage(messages[i]);
            if (!view) continue;
            summary.messages += 1;
            if (view.type === "user") summary.prompts += 1;
            if (view.type !== "assistant") continue;
            summary.steps += 1;
            accumulateToolParts(summary, view.parts);
        }
        return summary;
    }

    /**
     * Aggregates one session's messages with the same rules as the engine stats query:
     * only user/assistant messages, tokens from the message itself, nothing at or after `cutoff`.
     * Using the stats snapshot time as cutoff keeps "session <= today <= month <= all".
     */
    function aggregateSession(messages, options) {
        var opts = options || {};
        var cutoff = num(opts.cutoff) > 0 ? num(opts.cutoff) : 0;
        var tokens = { input: 0, output: 0, reasoning: 0, cacheRead: 0, cacheWrite: 0 };
        var tools = emptyToolSummary();
        var out = { tokens: tokens, cost: 0, steps: 0, prompts: 0, messages: 0, model: null, agent: "", firstTime: 0, lastTime: 0, tools: tools };
        if (!Array.isArray(messages)) return out;
        for (var i = 0; i < messages.length; i++) {
            var view = viewMessage(messages[i]);
            if (!view || (view.type !== "user" && view.type !== "assistant")) continue;
            if (cutoff && view.time > 0 && view.time >= cutoff) continue;
            out.messages += 1;
            if (view.type === "user") { out.prompts += 1; tools.prompts += 1; }
            if (view.time > 0) {
                if (!out.firstTime || view.time < out.firstTime) out.firstTime = view.time;
                if (view.time > out.lastTime) out.lastTime = view.time;
            }
            if (view.type !== "assistant") continue;
            out.steps += 1;
            tools.steps += 1;
            var tk = normalizeTokens(view.tokens);
            tokens.input += tk.input;
            tokens.output += tk.output;
            tokens.reasoning += tk.reasoning;
            tokens.cacheRead += tk.cacheRead;
            tokens.cacheWrite += tk.cacheWrite;
            out.cost += view.cost;
            if (view.model) out.model = view.model;
            if (view.agent) out.agent = view.agent;
            accumulateToolParts(tools, view.parts);
        }
        tools.messages = out.messages;
        tools.prompts = out.prompts;
        tools.steps = out.steps;
        return out;
    }

    function topToolEntries(byName, limit) {
        var items = Object.keys(byName || {}).map(function (name) {
            var e = byName[name];
            return {
                name: name,
                calls: num(e.calls),
                succeeded: num(e.succeeded),
                failed: num(e.failed),
                unfinished: num(e.unfinished),
                rate: e.calls > 0 ? e.succeeded / e.calls : null
            };
        });
        items.sort(function (a, b) { return b.calls - a.calls || a.name.localeCompare(b.name); });
        return limit ? items.slice(0, limit) : items;
    }

    function normalizeStats(raw) {
        var data = raw && typeof raw === "object" ? raw : {};
        var rawTools = data.tools && typeof data.tools === "object" ? data.tools : {};
        var rawTotals = rawTools.totals && typeof rawTools.totals === "object" ? rawTools.totals : {};
        var usage = Array.isArray(rawTools.usage)
            ? rawTools.usage.filter(function (item) { return item && typeof item.name === "string"; }).map(function (item) {
                  return {
                      name: item.name,
                      calls: num(item.calls),
                      succeeded: num(item.succeeded),
                      failed: num(item.failed),
                      unfinished: num(item.unfinished),
                      rate: num(item.calls) > 0 ? num(item.succeeded) / num(item.calls) : null
                  };
              }).sort(function (a, b) { return b.calls - a.calls || a.name.localeCompare(b.name); })
            : [];

        var activity = Array.isArray(data.activity)
            ? data.activity.filter(function (day) { return day && typeof day.date === "string"; }).map(function (day) {
                  return { date: day.date, steps: num(day.steps) };
              })
            : [];

        var models = Array.isArray(data.models)
            ? data.models.filter(function (entry) { return entry && typeof entry === "object"; }).map(function (entry) {
                  var tk = normalizeTokens(entry.tokens);
                  var model = entry.model && typeof entry.model === "object" ? entry.model : {};
                  return {
                      model: {
                          id: typeof model.id === "string" ? model.id : "unknown",
                          providerID: typeof model.providerID === "string" ? model.providerID : "",
                          variant: typeof model.variant === "string" ? model.variant : ""
                      },
                      steps: num(entry.steps),
                      tokens: tk,
                      total: totalTokens(tk),
                      cost: num(entry.cost)
                  };
              }).sort(function (a, b) { return b.total - a.total; })
            : [];

        return {
            range: { from: num(data.range && data.range.from), to: num(data.range && data.range.to) },
            sessions: num(data.sessions),
            subagents: num(data.subagents),
            prompts: num(data.prompts),
            steps: num(data.steps),
            tokens: normalizeTokens(data.tokens),
            cost: num(data.cost),
            tools: {
                mode: typeof rawTools.mode === "string" ? rawTools.mode : "summary",
                totals: {
                    calls: num(rawTotals.calls),
                    succeeded: num(rawTotals.succeeded),
                    failed: num(rawTotals.failed),
                    unfinished: num(rawTotals.unfinished)
                },
                usage: usage
            },
            activeDays: num(data.activeDays),
            streak: num(data.streak),
            activity: activity,
            models: models
        };
    }

    // ---- Model labels -----------------------------------------------------------------------

    // Mirrors the funded-model catalog shipped in the desktop runtime (runtime.mjs).
    var BUILTIN_MODEL_LABELS = {
        free: "DeepSeek 4.1 Flash 12-14",
        "muse-ember": "Muse Ember 1.1",
        "gpt-astra": "GPT-6.3 Astra",
        ergo: "Ergo",
        "gemini-neon": "Gemini Helium"
    };

    function normalizeModel(model) {
        if (!model) return null;
        if (typeof model === "string") {
            var s = model.trim();
            if (!s) return null;
            var slash = s.indexOf("/");
            if (slash > 0) return { id: s.slice(slash + 1), providerID: s.slice(0, slash), variant: "" };
            return { id: s, providerID: "", variant: "" };
        }
        if (typeof model !== "object") return null;
        var id = typeof model.id === "string" ? model.id : typeof model.modelID === "string" ? model.modelID : "";
        if (!id) return null;
        return {
            id: id,
            providerID: typeof model.providerID === "string" ? model.providerID : typeof model.provider === "string" ? model.provider : "",
            variant: typeof model.variant === "string" ? model.variant : ""
        };
    }

    function modelLabel(model, labels) {
        var m = normalizeModel(model);
        if (!m) return t("unknownModel");
        var pool = labels && typeof labels === "object" ? labels : {};
        var label = pool[m.id] || pool[m.id.toLowerCase()] || BUILTIN_MODEL_LABELS[m.id] || BUILTIN_MODEL_LABELS[m.id.toLowerCase()] || m.id;
        if (m.variant && m.variant !== "default") label += " · " + m.variant;
        return label;
    }

    /** Technical model reference such as freecode/free or freecode/free#fast (for subtitles and tooltips). */
    function modelRef(model) {
        var m = normalizeModel(model);
        if (!m) return "";
        return (m.providerID ? m.providerID + "/" : "") + m.id + (m.variant && m.variant !== "default" ? "#" + m.variant : "");
    }

    // ---- Account allowance (FreeCode cloud usage + funded models) ---------------------------

    function ratioOrNull(value) {
        if (value === null || value === undefined) return null;
        var n = Number(value);
        if (!Number.isFinite(n)) return null;
        return Math.max(0, Math.min(1, n));
    }

    function normalizePromotion(p) {
        if (!p || typeof p !== "object") return null;
        var ratio = ratioOrNull(p.usedRatio);
        if (ratio === null && typeof p.model !== "string" && typeof p.label !== "string") return null;
        return {
            model: typeof p.model === "string" ? p.model : "",
            label: typeof p.label === "string" && p.label ? p.label : "",
            usedRatio: ratio,
            available: typeof p.available === "boolean" ? p.available : null,
            resetsAt: p.resetsAt === undefined || p.resetsAt === null ? null : p.resetsAt
        };
    }

    function normalizeFunded(raw) {
        if (!raw || typeof raw !== "object" || raw._tag === "Failure") return null;
        var labels = Object.create(null);
        var models = [];
        var list = Array.isArray(raw.models) ? raw.models : [];
        list.forEach(function (m) {
            if (!m || typeof m !== "object" || typeof m.id !== "string" || !m.id) return;
            var label = typeof m.label === "string" && m.label ? m.label : BUILTIN_MODEL_LABELS[m.id] || m.id;
            labels[m.id] = label;
            models.push({ id: m.id, label: label, freeForNewChatsUntil: m.freeForNewChatsUntil || null });
        });
        var voucher = null;
        var ev = raw.ergoVoucher;
        if (ev && typeof ev === "object" && typeof ev.status === "string") {
            var av = ev.activeVoucher && typeof ev.activeVoucher === "object" ? ev.activeVoucher : null;
            voucher = {
                status: ev.status,
                activeVoucher: av ? {
                    usedRatio: ratioOrNull(av.usedRatio),
                    expiresAt: av.expiresAt || null,
                    exhausted: av.exhausted === true || ev.status === "exhausted",
                    limitMicrousd: num(av.limitMicrousd),
                    committedMicrousd: num(av.committedMicrousd)
                } : null
            };
        }
        return {
            labels: labels,
            models: models,
            promotion: normalizePromotion(raw.promotion),
            astraPromotion: normalizePromotion(raw.astraPromotion),
            ergoVoucher: voucher
        };
    }

    /** Normalizes the result of the local usage-hud-account bridge (FreeCode account usage + funded models). */
    function normalizeAccount(raw) {
        if (!raw || typeof raw !== "object") return null;
        var uraw = raw.usage;
        if (uraw && typeof uraw === "object" && uraw.usage && typeof uraw.usage === "object") uraw = uraw.usage;
        var usage = null;
        if (uraw && typeof uraw === "object") {
            var today = uraw.today && typeof uraw.today === "object" ? uraw.today : {};
            var totals = uraw.totals && typeof uraw.totals === "object" ? uraw.totals : {};
            usage = {
                todayUsedRatio: ratioOrNull(today.usedRatio),
                resetsAt: today.resetsAt || null,
                totals: { messages: num(totals.messages), tokens: num(totals.tokens) },
                memberSince: typeof uraw.memberSince === "string" ? uraw.memberSince : null
            };
        }
        var funded = normalizeFunded(raw.funded);
        var srcErrors = raw.errors && typeof raw.errors === "object" ? raw.errors : {};
        var errors = {};
        if (srcErrors.usage) errors.usage = String(srcErrors.usage);
        if (srcErrors.funded) errors.funded = String(srcErrors.funded);
        if (srcErrors.account) errors.account = String(srcErrors.account);
        if (raw.funded && raw.funded._tag === "Failure" && !errors.funded) errors.funded = String(raw.funded.code || "unavailable");
        return { usage: usage, funded: funded, errors: errors };
    }

    /** Parses `/api/experimental/usage/limits` (Go allowance + Console budgets). */
    function normalizeLimits(raw) {
        if (!raw || typeof raw !== "object") return null;
        var v = raw.data && typeof raw.data === "object" ? raw.data : raw.data === null ? null : raw;
        if (!v || typeof v !== "object") return null;
        var w = v.workspace;
        if (!w || typeof w !== "object" || typeof w.usageURL !== "string") return null;
        function meter(m) {
            return m && typeof m === "object" && typeof m.percent === "number" && typeof m.limited === "boolean" && typeof m.resetsAt === "number"
                ? { percent: Math.max(0, Math.min(100, num(m.percent))), limited: m.limited, resetsAt: num(m.resetsAt) }
                : null;
        }
        var go = null;
        if (v.go && typeof v.go === "object") {
            var rolling = meter(v.go.rolling);
            var weekly = meter(v.go.weekly);
            var monthly = meter(v.go.monthly);
            if (rolling && weekly && monthly) go = { rolling: rolling, weekly: weekly, monthly: monthly };
        }
        var budgets = Array.isArray(v.budgets)
            ? v.budgets.filter(function (b) {
                  return b && typeof b === "object" && typeof b.id === "string" && typeof b.limit === "number" && typeof b.spent === "number";
              }).map(function (b) {
                  return { id: b.id, limit: num(b.limit), spent: num(b.spent), resetsAt: num(b.resetsAt), shared: b.shared === true };
              })
            : [];
        return {
            workspace: { id: typeof w.id === "string" ? w.id : "", name: typeof w.name === "string" ? w.name : "", usageURL: w.usageURL },
            go: go,
            budgets: budgets
        };
    }

    /** One entry per UTC+08:00 calendar day from startTs through endTs, gaps filled with 0. */
    function buildDaySeries(activity, startTs, endTs) {
        var byDate = Object.create(null);
        for (var i = 0; i < (activity || []).length; i++) {
            var day = activity[i];
            if (day && typeof day.date === "string") byDate[day.date] = Math.max(byDate[day.date] || 0, num(day.steps));
        }
        var series = [];
        var end = startOfZoneDay(endTs);
        var t = startOfZoneDay(startTs);
        for (var n = 0; n < 400; n++) {
            if (t > end) break;
            var key = zoneDateKey(t);
            var p = zoneParts(t);
            series.push({ key: key, steps: byDate[key] || 0, day: p.day, month: p.month, year: p.year });
            t += DAY_MS;
        }
        return series;
    }

    function httpError(res) {
        if (!res) return "no response";
        if (res.error) return String(res.error);
        return "HTTP " + res.status;
    }

    global.FCUH = {
        TIMEZONE: TIMEZONE,
        DAY_MS: DAY_MS,
        lang: lang,
        t: t,
        num: num,
        fmtInt: fmtInt,
        fmtTokens: fmtTokens,
        fmtPercent: fmtPercent,
        fmtCost: fmtCost,
        fmtClock: fmtClock,
        fmtDateTime: fmtDateTime,
        fmtWhen: fmtWhen,
        toMillis: toMillis,
        monthTitle: monthTitle,
        fmtDayLabel: fmtDayLabel,
        zoneParts: zoneParts,
        startOfZoneDay: startOfZoneDay,
        startOfZoneMonth: startOfZoneMonth,
        zoneDateKey: zoneDateKey,
        normalizeTokens: normalizeTokens,
        totalTokens: totalTokens,
        cacheHitRate: cacheHitRate,
        emptyToolSummary: emptyToolSummary,
        viewMessage: viewMessage,
        summarizeMessages: summarizeMessages,
        aggregateSession: aggregateSession,
        topToolEntries: topToolEntries,
        normalizeModel: normalizeModel,
        modelLabel: modelLabel,
        modelRef: modelRef,
        normalizeStats: normalizeStats,
        normalizePromotion: normalizePromotion,
        normalizeFunded: normalizeFunded,
        normalizeAccount: normalizeAccount,
        normalizeLimits: normalizeLimits,
        buildDaySeries: buildDaySeries,
        httpError: httpError
    };
})(window);