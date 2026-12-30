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
            styleTitle: "HUD 风格",
            styleHint: "点击切换，立即生效",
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
            cacheNone: "无缓存记录",
            exact: "精确值 {{n}}",
            compose: "Token 构成",
            toolsTitle: "工具调用",
            toolsCalls: "调用 {{n}} 次",
            toolsOk: "成功 {{n}}",
            toolsFail: "失败 {{n}}",
            toolsUnfinished: "进行中 {{n}}",
            successRate: "成功率 {{v}}",
            toolsEmpty: "该会话暂无工具调用记录",
            sessionsRankTitle: "各对话额度消耗",
            sessionsRankCount: "前 {{n}} 名",
            sessionsRankSource: "按会话累计 Token 排名 · 取自最近 50 个会话 · 不含子会话",
            sessionsEmpty: "该时段暂无会话记录",
            sessionsUnavailable: "会话列表暂不可用",
            sessionsHit: "命中 {{rate}}",
            sessionsTokensTip: "{{n}} tokens",
            sessions: "会话",
            subagents: "子代理",
            speed: "输出速度",
            speedValue: "{{speed}} tok/s",
            speedHelp: "按生成耗时加权，含推理 token：{{out}} 个输出 tokens，共 {{n}} 轮。",
            speedHelpNone: "还没有可用的生成耗时记录。",
            speedMethod: "按 assistant 消息的生成耗时（streamed - created）估算；不足 0.25 秒或超过 15 分钟的一轮不计入。",
            speedPartial: "{{count}} 个会话的速度数据读取失败",
            prompts: "提示词",
            steps: "步骤",
            activeDays: "活跃天数",
            streak: "连续活跃",
            modelsTitle: "模型用量",
            modelsEmpty: "暂无模型用量数据",
            activityTitle: "本月每日活跃度",
            activityEmpty: "本月暂无活跃记录",
            activitySubtitle: "按本地日期汇总输出速度，悬停柱形可查看当天速度与输出 Token",
            activityPeak: "单日最高 {{speed}} tok/s",
            activityPeakNone: "暂无生成耗时数据",
            activityTip: "{{date}} · {{speed}} tok/s · {{tokens}} tokens",
            heatTitle: "每日用量热力图",
            heatLoading: "正在读取近 {{weeks}} 周每日用量…",
            heatWeeks: "近 {{count}} 周",
            heatTotal: " · 合计 {{tokens}}",
            heatPeak: " · 峰值 {{tokens}}（{{date}}）",
            heatLess: "少",
            heatMore: "多",
            heatNone: "无用量",
            heatValue: "{{tokens}} Token",
            heatTip: "{{date}} — {{value}}",
            heatLegendHint: "悬浮查看当日用量",
            heatError: "有 {{count}} 天读取失败",
            heatDays: "一| |三| |五| |日",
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
            quotaExpires: "到期 {{time}}",
            quotaUnavailable: "当前不可用",
            quotaAccountTotals: "账号累计 {{messages}} 条消息 · {{tokens}} tok",
            quotaNoDaily: "今日暂无每日额度消耗记录",
            sessionPartial: "部分消息未能读取，当前显示的是已读取部分。",
            quotaResets: "重置于 {{time}}",
            quotaLimited: "已用尽",
            quotaSinceReset: "本次重置",
            quotaSinceResetTip: "上次额度重置（{{time}}）至今的累计：{{tokens}} tok · {{cost}} · {{sessions}} 个会话",
            quotaLeft: "剩余 {{pct}}",
            quotaNone: "未读取到 FreeCode 额度信息（请确认已登录 FreeCode 账号）",
            quotaAccountError: "账号额度读取失败：{{error}}",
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
            styleTitle: "HUD style",
            styleHint: "Pick one — applies right away",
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
            cacheNone: "No cache recorded",
            exact: "Exact value {{n}}",
            compose: "Token mix",
            toolsTitle: "Tool calls",
            toolsCalls: "{{n}} calls",
            toolsOk: "{{n}} ok",
            toolsFail: "{{n}} failed",
            toolsUnfinished: "{{n}} running",
            successRate: "{{v}} success",
            toolsEmpty: "No tool calls in this session yet",
            sessionsRankTitle: "Allowance usage by conversation",
            sessionsRankCount: "Top {{n}}",
            sessionsRankSource: "Ranked by session total tokens · latest 50 sessions · subagents excluded",
            sessionsEmpty: "No sessions in this period",
            sessionsUnavailable: "Session list unavailable",
            sessionsHit: "{{rate}} hit",
            sessionsTokensTip: "{{n}} tokens",
            sessions: "Sessions",
            subagents: "Subagents",
            speed: "Output speed",
            speedValue: "{{speed}} tok/s",
            speedHelp: "Time-weighted average including reasoning tokens: {{out}} output tokens across {{n}} rounds.",
            speedHelpNone: "No timed rounds recorded yet.",
            speedMethod: "Estimated from assistant message timing (streamed - created); rounds under 0.25 s or over 15 min are ignored.",
            speedPartial: "{{count}} sessions could not be read for speed",
            prompts: "Prompts",
            steps: "Steps",
            activeDays: "Active days",
            streak: "Streak",
            modelsTitle: "Models",
            modelsEmpty: "No model usage yet",
            activityTitle: "Daily activity this month",
            activityEmpty: "No activity this month",
            activitySubtitle: "Output speed per local calendar day; hover a bar for that day's speed and output tokens",
            activityPeak: "Peak {{speed}} tok/s",
            activityPeakNone: "No timing data yet",
            activityTip: "{{date}} · {{speed}} tok/s · {{tokens}} tokens",
            heatTitle: "Daily usage heatmap",
            heatLoading: "Reading daily usage for the last {{weeks}} weeks…",
            heatWeeks: "Last {{count}} weeks",
            heatTotal: " · Total {{tokens}}",
            heatPeak: " · Peak {{tokens}} ({{date}})",
            heatLess: "Less",
            heatMore: "More",
            heatNone: "No usage",
            heatValue: "{{tokens}} tokens",
            heatTip: "{{date}} — {{value}}",
            heatLegendHint: "Hover for daily usage",
            heatError: "{{count}} days failed to load",
            heatDays: "M| |W| |F| |S",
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
            quotaExpires: "Ends {{time}}",
            quotaUnavailable: "Unavailable",
            quotaAccountTotals: "Account total: {{messages}} messages · {{tokens}} tok",
            quotaNoDaily: "No daily allowance usage recorded today",
            sessionPartial: "Some messages couldn't be read; showing what was loaded.",
            quotaResets: "Resets {{time}}",
            quotaLimited: "Limit reached",
            quotaSinceReset: "Since last reset",
            quotaSinceResetTip: "Since the last allowance reset ({{time}}): {{tokens}} tok · {{cost}} · {{sessions}} sessions",
            quotaLeft: "{{pct}} left",
            quotaNone: "No FreeCode allowance data (make sure you're signed in to FreeCode)",
            quotaAccountError: "Failed to read account allowance: {{error}}",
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

    /** Output speed text: accepts a rate or a { tokPerSec } summary; missing or non-positive rates show "—". */
    function fmtSpeed(value) {
        var raw = value && typeof value === "object" ? value.tokPerSec : value;
        if (raw === null || raw === undefined || raw === "") return "—";
        var n = Number(raw);
        if (!Number.isFinite(n) || n <= 0) return "—";
        return n.toFixed(1);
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

    /**
     * Root conversations (subagent sessions excluded) active in a range, ordered by token total.
     * A session counts for the range when it was created or last updated inside it. The totals are
     * the session's cumulative usage from the session list, not the usage inside the range.
     */
    function rankSessions(sessions, rangeStart, limit) {
        if (!Array.isArray(sessions)) return [];
        var start = num(rangeStart);
        var rows = [];
        for (var i = 0; i < sessions.length; i++) {
            var s = sessions[i];
            if (!s || s.parentID || typeof s.id !== "string" || !s.id) continue;
            var created = num(s.time && s.time.created);
            var updated = num(s.time && s.time.updated);
            if (start > 0 && created < start && updated < start) continue;
            var tokens = normalizeTokens(s.tokens);
            var title = typeof s.title === "string" && s.title.trim() ? s.title.trim() : "";
            rows.push({
                id: s.id,
                title: title || t("untitled"),
                model: s.model || null,
                agent: s.agent || "",
                created: created,
                updated: updated,
                cost: num(s.cost),
                tokens: tokens,
                total: totalTokens(tokens),
                hit: cacheHitRate(tokens)
            });
        }
        rows.sort(function (a, b) { return (b.total - a.total) || (b.updated - a.updated); });
        var max = num(limit);
        return max > 0 ? rows.slice(0, max) : rows;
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


    // ---- Output speed (tok/s): rounds, persisted store, scanning and aggregation -------------
    //
    // One assistant message is one model round. The engine records `time.created` and `time.streamed`
    // (last generated token); only `streamed - created` is generation time. `tokens.output` and
    // `tokens.reasoning` are both generated tokens, so output speed counts both.
    //
    // Persisted store: { v, models: [modelKey], sessions: { [sid]: { updated, rounds } } } where a
    // round is [messageId, createdMs, outTokens, genMs, modelIndex]. Scans append new rounds and stop
    // at the previous newest round; a scan that reaches the oldest message rebuilds that session.

    var SPEED_STORE_VERSION = 1;
    var SPEED_MIN_MS = 250;
    var SPEED_MAX_MS = 15 * 60 * 1000;
    var SPEED_SCAN_PAGE_SIZE = 40;
    var SPEED_SCAN_MAX_PAGES = 50;
    var SPEED_SCAN_CONCURRENCY = 3;
    var SPEED_SCAN_MAX_SESSIONS = 200;
    var SPEED_SCAN_EXTRA_PAGES = 4;
    var SPEED_STORE_MAX_SESSIONS = 200;
    var SPEED_STORE_MAX_ROUNDS = 6000;

    function speedModelKey(model) {
        var m = model && typeof model === "object" ? model : {};
        return (typeof m.providerID === "string" ? m.providerID : "") +
            "|" + (typeof m.id === "string" && m.id ? m.id : "unknown") +
            "|" + (typeof m.variant === "string" ? m.variant : "");
    }

    /** Converts one assistant message into a qualifying speed round, or null. */
    function speedRoundFromMessage(message) {
        if (!message || typeof message !== "object") return null;
        var info = firstObject(message.info);
        var data = firstObject(message.data);
        var primary = data || info || message;
        var type = message.type || message.role || (info && (info.type || info.role)) || (data && (data.type || data.role)) || primary.type || primary.role;
        if (type !== "assistant") return null;
        var id = typeof message.id === "string" && message.id ? message.id : (typeof primary.id === "string" && primary.id ? primary.id : null);
        var time = firstObject(message.time, primary.time, info && info.time);
        var tokens = firstObject(message.tokens, primary.tokens, info && info.tokens);
        if (!id || !time || !tokens) return null;
        var t = Math.round(num(time.created));
        var out = num(tokens.output) + num(tokens.reasoning);
        var ms = Math.round(num(time.streamed) - t);
        if (!(t > 0) || !(out > 0) || !(ms >= SPEED_MIN_MS) || ms > SPEED_MAX_MS) return null;
        var rawModel = message.model !== undefined ? message.model : (info && info.model !== undefined ? info.model : primary.model);
        return { id: id, t: t, out: out, ms: ms, model: speedModelKey(normalizeModel(rawModel)) };
    }

    function finalizeSpeed(out, ms, n) {
        var o = num(out), m = num(ms), c = Math.max(0, Math.round(num(n)));
        var rate = m > 0 && o > 0 ? Math.round((o / (m / 1000)) * 10) / 10 : null;
        return { tokPerSec: rate, out: o, ms: m, n: c };
    }

    function normalizeSpeedStore(raw) {
        var src = raw && typeof raw === "object" ? raw : {};
        var models = [];
        var modelIndex = new Map();
        function intern(key) {
            var k = typeof key === "string" && key ? key : "|unknown|";
            var i = modelIndex.get(k);
            if (i === undefined) { i = models.length; models.push(k); modelIndex.set(k, i); }
            return i;
        }
        var rawModels = Array.isArray(src.models) ? src.models : [];
        var sessionsSrc = src.sessions && typeof src.sessions === "object" ? src.sessions : {};
        var sids = Object.keys(sessionsSrc).filter(function (sid) {
            return sid && sessionsSrc[sid] && typeof sessionsSrc[sid] === "object";
        }).sort();
        var staged = [];
        for (var a = 0; a < sids.length; a++) {
            var sid = sids[a], entry = sessionsSrc[sid];
            var byId = new Map();
            var rawRounds = Array.isArray(entry.rounds) ? entry.rounds : [];
            for (var b = 0; b < rawRounds.length; b++) {
                var rawRound = rawRounds[b];
                if (!Array.isArray(rawRound) || rawRound.length < 5) continue;
                var id = typeof rawRound[0] === "string" && rawRound[0] ? rawRound[0] : null;
                var t = Math.round(num(rawRound[1]));
                var out = num(rawRound[2]);
                var ms = Math.round(num(rawRound[3]));
                if (!id || !(t > 0) || !(out > 0) || !(ms >= SPEED_MIN_MS) || ms > SPEED_MAX_MS || byId.has(id)) continue;
                var mi = Math.round(num(rawRound[4]));
                var key = typeof rawModels[mi] === "string" && rawModels[mi] ? rawModels[mi] : "|unknown|";
                byId.set(id, { id: id, t: t, out: out, ms: ms, model: key });
            }
            var rounds = Array.from(byId.values()).sort(function (x, y) {
                return x.t - y.t || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
            });
            var kept = rounds.length > SPEED_STORE_MAX_ROUNDS ? rounds.slice(rounds.length - SPEED_STORE_MAX_ROUNDS) : rounds;
            staged.push({ sid: sid, updated: Math.max(0, Math.round(num(entry.updated))), rounds: kept });
        }
        var selected = staged;
        if (staged.length > SPEED_STORE_MAX_SESSIONS) {
            selected = staged.slice().sort(function (x, y) {
                return y.updated - x.updated || (x.sid < y.sid ? -1 : 1);
            }).slice(0, SPEED_STORE_MAX_SESSIONS);
        }
        selected.sort(function (x, y) { return x.sid < y.sid ? -1 : x.sid > y.sid ? 1 : 0; });
        var sessions = {};
        for (var c = 0; c < selected.length; c++) {
            var item = selected[c];
            sessions[item.sid] = {
                updated: item.updated,
                rounds: item.rounds.map(function (r) { return [r.id, r.t, r.out, r.ms, intern(r.model)]; })
            };
        }
        return { v: SPEED_STORE_VERSION, models: models, sessions: sessions };
    }

    /** Flat list of rounds { sid, id, t, out, ms, model } used by every aggregation helper. */
    function flattenSpeedRounds(store) {
        var out = [];
        if (!store || typeof store !== "object" || !store.sessions || typeof store.sessions !== "object") return out;
        var models = Array.isArray(store.models) ? store.models : [];
        Object.keys(store.sessions).forEach(function (sid) {
            var entry = store.sessions[sid];
            if (!entry || !Array.isArray(entry.rounds)) return;
            entry.rounds.forEach(function (r) {
                if (!Array.isArray(r) || r.length < 5) return;
                out.push({
                    sid: sid,
                    id: r[0],
                    t: num(r[1]),
                    out: num(r[2]),
                    ms: num(r[3]),
                    model: typeof models[r[4]] === "string" && models[r[4]] ? models[r[4]] : "|unknown|"
                });
            });
        });
        return out;
    }

    /**
     * Entry-level merge for the store: for each session the entry with the newer `updated`
     * watermark wins (then more rounds, then canonical JSON).
     */
    function mergeSpeedStores(base, incoming) {
        var a = normalizeSpeedStore(base);
        var b = normalizeSpeedStore(incoming);
        var models = a.models.slice();
        var modelIndex = new Map(models.map(function (key, i) { return [key, i]; }));
        function intern(key) {
            var k = typeof key === "string" && key ? key : "|unknown|";
            var i = modelIndex.get(k);
            if (i === undefined) { i = models.length; models.push(k); modelIndex.set(k, i); }
            return i;
        }
        var sessions = {};
        var sidSet = new Set(Object.keys(a.sessions).concat(Object.keys(b.sessions)));
        var sids = Array.from(sidSet).sort();
        for (var s = 0; s < sids.length; s++) {
            var sid = sids[s];
            var ea = a.sessions[sid] || null, eb = b.sessions[sid] || null;
            var chosen = ea, source = a.models;
            if (!ea) { chosen = eb; source = b.models; }
            else if (eb) {
                var takeB = false;
                if (eb.updated !== ea.updated) takeB = eb.updated > ea.updated;
                else if (eb.rounds.length !== ea.rounds.length) takeB = eb.rounds.length > ea.rounds.length;
                else takeB = JSON.stringify(eb) > JSON.stringify(ea);
                if (takeB) { chosen = eb; source = b.models; }
            }
            sessions[sid] = {
                updated: chosen.updated,
                rounds: chosen.rounds.map(function (r) { return [r[0], r[1], r[2], r[3], intern(source[r[4]] || "|unknown|")]; })
            };
        }
        return normalizeSpeedStore({ v: SPEED_STORE_VERSION, models: models, sessions: sessions });
    }

    /** Reads one session's assistant messages (newest first) until `head` or the oldest message. */
    async function loadSessionSpeedRounds(request, sessionId, opts) {
        var o = opts || {};
        var head = typeof o.head === "string" && o.head ? o.head : null;
        var limit = Math.max(1, Math.min(200, Math.round(num(o.limit)) || SPEED_SCAN_PAGE_SIZE));
        var maxPages = Math.max(1, Math.min(200, Math.round(num(o.maxPages)) || SPEED_SCAN_MAX_PAGES));
        var encoded = encodeURIComponent(sessionId);
        var path = "/api/session/" + encoded + "/message?type=assistant&limit=" + limit + "&order=desc";
        var previousCursor = null;
        var rows = 0, pages = 0, sawHead = false, hitEnd = false, headId = null;
        var rounds = [];
        for (var page = 0; page < maxPages; page++) {
            var res = await request(path);
            if (!res || !res.ok || !res.json || !Array.isArray(res.json.data)) {
                return { ok: false, status: res ? res.status : 0, rounds: [], rows: rows, pages: pages, head: headId, sawHead: sawHead, hitEnd: hitEnd };
            }
            pages += 1;
            rows += res.json.data.length;
            var stop = false;
            for (var i = 0; i < res.json.data.length; i++) {
                var message = res.json.data[i];
                if (!message || typeof message !== "object") continue;
                if (head && typeof message.id === "string" && message.id === head) { sawHead = true; stop = true; break; }
                var round = speedRoundFromMessage(message);
                if (!round) continue;
                if (!headId) headId = round.id;
                rounds.push(round);
            }
            if (stop) break;
            var next = res.json.cursor && typeof res.json.cursor.next === "string" ? res.json.cursor.next : null;
            if (!next || next === previousCursor || res.json.data.length === 0) { hitEnd = true; break; }
            previousCursor = next;
            path = "/api/session/" + encoded + "/message?type=assistant&limit=" + limit + "&cursor=" + encodeURIComponent(next);
        }
        return { ok: true, status: 200, rounds: rounds, rows: rows, pages: pages, head: headId, sawHead: sawHead, hitEnd: hitEnd };
    }

    /**
     * Scans sessions whose `time.updated` changed since the last successful scan and returns an
     * updated speed store. Failed sessions keep their previous entry and watermark.
     */
    async function scanSpeedStore(request, sessions, opts) {
        var o = opts || {};
        var base = normalizeSpeedStore(o.store);
        var list = [];
        var seen = new Set();
        function addSession(s) {
            if (!s || typeof s.id !== "string" || !s.id || seen.has(s.id) || list.length >= SPEED_SCAN_MAX_SESSIONS) return;
            seen.add(s.id);
            list.push(s);
        }
        (Array.isArray(sessions) ? sessions : []).forEach(addSession);
        var cursor = typeof o.cursor === "string" && o.cursor ? o.cursor : null;
        var previousCursor = null;
        for (var page = 0; cursor && cursor !== previousCursor && page < SPEED_SCAN_EXTRA_PAGES && list.length < SPEED_SCAN_MAX_SESSIONS; page++) {
            var pageRes = await request("/api/session?limit=50&cursor=" + encodeURIComponent(cursor));
            if (!pageRes || !pageRes.ok || !pageRes.json || !Array.isArray(pageRes.json.data)) break;
            pageRes.json.data.forEach(addSession);
            previousCursor = cursor;
            cursor = pageRes.json.cursor && typeof pageRes.json.cursor.next === "string" ? pageRes.json.cursor.next : null;
            if (pageRes.json.data.length === 0) break;
        }
        var forceAll = !!o.forceAll;
        var targets = [];
        list.forEach(function (s) {
            var updated = Math.round(num(s.time && s.time.updated));
            var before = base.sessions[s.id] || null;
            if (!forceAll && before && updated > 0 && before.updated === updated) return;
            targets.push({ id: s.id, updated: updated, before: before });
        });
        var models = base.models.slice();
        var modelIndex = new Map(models.map(function (key, i) { return [key, i]; }));
        function intern(key) {
            var k = typeof key === "string" && key ? key : "|unknown|";
            var i = modelIndex.get(k);
            if (i === undefined) { i = models.length; models.push(k); modelIndex.set(k, i); }
            return i;
        }
        var sessionsOut = {};
        Object.keys(base.sessions).forEach(function (sid) {
            sessionsOut[sid] = { updated: base.sessions[sid].updated, rounds: base.sessions[sid].rounds.map(function (r) { return r.slice(); }) };
        });
        var failed = [], added = 0, next = 0;
        async function worker() {
            while (next < targets.length) {
                var target = targets[next++];
                var before = target.before;
                var oldHead = !forceAll && before && before.rounds.length ? before.rounds[before.rounds.length - 1][0] : null;
                var res;
                try {
                    res = await loadSessionSpeedRounds(request, target.id, { head: oldHead, maxPages: SPEED_SCAN_MAX_PAGES });
                } catch (_) {
                    res = { ok: false, rounds: [] };
                }
                if (!res || !res.ok) { failed.push(target.id); continue; }
                var rounds = null;
                if (oldHead && res.sawHead) {
                    var old = before.rounds.map(function (r) {
                        return { id: r[0], t: r[1], out: r[2], ms: r[3], model: models[r[4]] || "|unknown|" };
                    });
                    rounds = res.rounds.concat(old);
                } else if (res.hitEnd) {
                    // Reached the first message: rebuild (covers first scans, reverts and deletes).
                    rounds = res.rounds;
                } else {
                    // Page cap hit before reaching the previous head: keep the old entry intact.
                    failed.push(target.id);
                    continue;
                }
                var byId = new Map();
                rounds.forEach(function (r) { if (r && !byId.has(r.id)) byId.set(r.id, r); });
                var sorted = Array.from(byId.values()).sort(function (x, y) {
                    return x.t - y.t || (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
                });
                var kept = sorted.length > SPEED_STORE_MAX_ROUNDS ? sorted.slice(sorted.length - SPEED_STORE_MAX_ROUNDS) : sorted;
                sessionsOut[target.id] = {
                    updated: target.updated > 0 ? target.updated : before ? before.updated : 0,
                    rounds: kept.map(function (r) { return [r.id, r.t, r.out, r.ms, intern(r.model)]; })
                };
                added += res.rounds.length;
            }
        }
        var workers = [];
        for (var w = 0; w < Math.min(SPEED_SCAN_CONCURRENCY, targets.length); w++) workers.push(worker());
        await Promise.all(workers);
        var store = normalizeSpeedStore({ v: SPEED_STORE_VERSION, models: models, sessions: sessionsOut });
        return { ok: failed.length === 0, store: store, scannedCount: targets.length, added: added, failed: failed };
    }

    /** Accumulates speed over rounds in [from, to], optionally only one session. */
    function speedUpperBound(to) {
        if (to === undefined || to === null) return Infinity;
        var n = Number(to);
        return Number.isNaN(n) ? 0 : n;
    }

    function speedStats(rounds, from, to, sid) {
        var lo = num(from), hi = speedUpperBound(to), out = 0, ms = 0, n = 0;
        var list = Array.isArray(rounds) ? rounds : [];
        for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (!r || (sid && r.sid !== sid)) continue;
            var t = num(r.t);
            if (t < lo || t > hi) continue;
            out += num(r.out); ms += num(r.ms); n += 1;
        }
        return finalizeSpeed(out, ms, n);
    }

    /** Speed of one session across all stored rounds. */
    function sessionSpeed(rounds, sid) {
        if (!sid) return finalizeSpeed(0, 0, 0);
        return speedStats(rounds, 0, Infinity, sid);
    }

    /** Overall, per-model and per-day speed for rounds in [from, to]. */
    function speedOverview(rounds, from, to) {
        var lo = num(from), hi = speedUpperBound(to);
        var total = { out: 0, ms: 0, n: 0 };
        var byModel = {}, byDay = {};
        var list = Array.isArray(rounds) ? rounds : [];
        for (var i = 0; i < list.length; i++) {
            var r = list[i];
            if (!r) continue;
            var t = num(r.t);
            if (t < lo || t > hi) continue;
            var out = num(r.out), ms = num(r.ms);
            total.out += out; total.ms += ms; total.n += 1;
            var mk = r.model || "|unknown|";
            var mb = byModel[mk] || (byModel[mk] = { out: 0, ms: 0, n: 0 });
            mb.out += out; mb.ms += ms; mb.n += 1;
            var dk = zoneDateKey(t);
            var db = byDay[dk] || (byDay[dk] = { out: 0, ms: 0, n: 0 });
            db.out += out; db.ms += ms; db.n += 1;
        }
        var modelsOut = {}, daysOut = {};
        Object.keys(byModel).forEach(function (key) { modelsOut[key] = finalizeSpeed(byModel[key].out, byModel[key].ms, byModel[key].n); });
        Object.keys(byDay).forEach(function (key) { daysOut[key] = finalizeSpeed(byDay[key].out, byDay[key].ms, byDay[key].n); });
        return { summary: finalizeSpeed(total.out, total.ms, total.n), byModel: modelsOut, byDay: daysOut };
    }

    /** Looks up a stats model entry's speed, tolerating a missing providerID in either key. */
    function speedForModel(byModel, model) {
        if (!byModel || typeof byModel !== "object") return null;
        var m = model && typeof model === "object" ? model : {};
        var id = typeof m.id === "string" && m.id ? m.id : "unknown";
        var variant = typeof m.variant === "string" ? m.variant : "";
        var provider = typeof m.providerID === "string" ? m.providerID : "";
        var exact = speedModelKey({ id: id, providerID: provider, variant: variant });
        if (byModel[exact]) return byModel[exact];
        var out = 0, ms = 0, n = 0, hit = false;
        var suffix = "|" + id + "|" + variant;
        Object.keys(byModel).forEach(function (key) {
            if (key.slice(key.indexOf("|")) !== suffix) return;
            if (provider && key !== provider + suffix) return;
            hit = true;
            out += num(byModel[key].out); ms += num(byModel[key].ms); n += num(byModel[key].n);
        });
        return hit ? finalizeSpeed(out, ms, n) : null;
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

    /** Parses `YYYY-MM-DD` into Asia/Shanghai day bounds [from, to] in epoch ms, or null when invalid. */
    function zoneDayBounds(key) {
        var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(typeof key === "string" ? key : "");
        if (!m) return null;
        var year = Number(m[1]), month = Number(m[2]), day = Number(m[3]);
        if (month < 1 || month > 12 || day < 1 || day > 31) return null;
        var from = Date.UTC(year, month - 1, day) - ZONE_OFFSET_MS;
        var check = zoneParts(from);
        if (check.year !== year || check.month !== month || check.day !== day) return null;
        return { from: from, to: from + DAY_MS - 1 };
    }

    /**
     * Start of the current 24h allowance window: the last reset boundary at or before `now`.
     * `resetsAt` is the end of the window the account last reported. When it is still ahead of
     * `now`, the window started 24h earlier; once it has passed (stale account cache), advance in
     * whole 24h steps to the most recent reset that already happened. Returns 0 when unknown.
     */
    function lastResetAt(resetsAt, now) {
        var r = toMillis(resetsAt);
        var n = num(now);
        if (!(r > 0) || !(n > 0)) return 0;
        if (r > n) {
            var prev = r - DAY_MS;
            return prev > 0 && prev <= n ? prev : 0;
        }
        var boundary = r + Math.floor((n - r) / DAY_MS) * DAY_MS;
        return boundary > 0 && boundary <= n ? boundary : 0;
    }

    /**
     * One entry per UTC+08:00 calendar day from startTs through endTs, gaps filled with 0.
     * `speedByDay` maps YYYY-MM-DD to a speedOverview().byDay bucket and adds the day's speed and
     * output tokens to each entry.
     */
    function buildDaySeries(activity, startTs, endTs, speedByDay) {
        var byDate = Object.create(null);
        for (var i = 0; i < (activity || []).length; i++) {
            var day = activity[i];
            if (day && typeof day.date === "string") byDate[day.date] = Math.max(byDate[day.date] || 0, num(day.steps));
        }
        var speedDays = speedByDay && typeof speedByDay === "object" ? speedByDay : {};
        var series = [];
        var end = startOfZoneDay(endTs);
        var t = startOfZoneDay(startTs);
        for (var n = 0; n < 400; n++) {
            if (t > end) break;
            var key = zoneDateKey(t);
            var p = zoneParts(t);
            var sp = speedDays[key];
            series.push({
                key: key,
                steps: byDate[key] || 0,
                speed: sp && sp.tokPerSec !== null && sp.tokPerSec !== undefined ? num(sp.tokPerSec) : null,
                out: sp ? num(sp.out) : 0,
                rounds: sp ? num(sp.n) : 0,
                day: p.day,
                month: p.month,
                year: p.year
            });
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
        fmtSpeed: fmtSpeed,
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
        zoneDayBounds: zoneDayBounds,
        lastResetAt: lastResetAt,
        normalizeTokens: normalizeTokens,
        totalTokens: totalTokens,
        cacheHitRate: cacheHitRate,
        rankSessions: rankSessions,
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
        buildDaySeries: buildDaySeries,
        SPEED_MIN_MS: SPEED_MIN_MS,
        SPEED_MAX_MS: SPEED_MAX_MS,
        SPEED_SCAN_PAGE_SIZE: SPEED_SCAN_PAGE_SIZE,
        SPEED_SCAN_MAX_PAGES: SPEED_SCAN_MAX_PAGES,
        SPEED_SCAN_MAX_SESSIONS: SPEED_SCAN_MAX_SESSIONS,
        SPEED_STORE_MAX_SESSIONS: SPEED_STORE_MAX_SESSIONS,
        SPEED_STORE_MAX_ROUNDS: SPEED_STORE_MAX_ROUNDS,
        speedModelKey: speedModelKey,
        speedRoundFromMessage: speedRoundFromMessage,
        finalizeSpeed: finalizeSpeed,
        normalizeSpeedStore: normalizeSpeedStore,
        flattenSpeedRounds: flattenSpeedRounds,
        mergeSpeedStores: mergeSpeedStores,
        loadSessionSpeedRounds: loadSessionSpeedRounds,
        scanSpeedStore: scanSpeedStore,
        speedStats: speedStats,
        sessionSpeed: sessionSpeed,
        speedOverview: speedOverview,
        speedForModel: speedForModel,
        httpError: httpError
    };
})(window);