# FreeCode Usage HUD

**English** | [简体中文](README.md)

A Token usage HUD for the **FreeCode desktop client**, following the layout and information architecture of [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud).

The HUD sits in the bottom-right corner of the local window; it can be dragged and collapsed into a pill. Expanded, it offers four tabs:

| Tab | Content |
| --- | --- |
| Session | Token split, cache hit rate, cost, tool call count and success rate for the current conversation, with prompts and the session's output speed in the hero subtitle and the allowance usage block under the summary cards; use the drop-down to switch to another session |
| Today | Tokens, cost, sessions / prompts / steps / output speed from 00:00 today until now, plus allowance usage (account daily allowance with its since-reset total, model promotional allowance, Ergo allowance) and model usage (each model row shows its own output speed) |
| Month | Month-to-date totals with the same allowance usage block under the summary cards; also shows "Allowance usage by conversation" (sessions active this month ranked by cumulative tokens, top 8, replacing the Tool calls block used on the Today and All time tabs), a daily usage heatmap (a 16-week grid) and a bar chart of daily output speed this month |
| All time | Cumulative totals over all history, with the same allowance usage block (including the since-reset total) under the summary cards |

Every tab shows the "Quota usage" group directly under its summary cards (daily allowance with its since-reset total, model promotional allowance, Ergo allowance), so "Since last reset" is never hidden behind a tab switch.

- The interface language follows the client language (Chinese first, falling back to English); the default look is the FreeCode original style, switching between light and dark with the local window background. Click `◐` in the header to switch to Classic blue or Terminal (see [HUD styles](#hud-styles)).
- Refreshes automatically every 30 seconds, or roughly every 2 minutes while collapsed to a pill. If the first statistics load fails (for example right after the client starts and the engine is not ready yet), it retries at 2s → 5s → 10s → 20s and resets once a load succeeds.
- Click `↻` in the header to refresh manually, `—` to collapse to the pill; pressing `Esc` while focus is inside the HUD also collapses it.
- Model names are shown as readable names (`free` → `DeepSeek 4.1 Flash 12-14`, `muse-ember` → `Muse Ember 1.1`, `gpt-astra` → `GPT-6.3 Astra`, `ergo` → `Ergo`, `gemini-neon` → `Gemini Helium`), preferring `funded.models[].label` returned by the account API; the technical id (such as `freecode/free`) is shown as a subtitle, and `variant: "default"` is not appended to the name.

## Screenshots

Light-theme images are the default below; in GitHub dark mode the matching dark-theme images appear automatically. The Chinese README shows the Chinese interface: [README.md](README.md).

**About the screenshots.** Every image was rendered by this repository's real `hud\fcuh-ui.js` in a static test page and then cropped (transparent background, 2× pixel density). The test page uses fictional demo sessions and statistics: the session titles, model usage and all numbers were invented for the demo, and none is a capture of a real session on a machine. The screenshots match the client file layout of `0.1.0-rc.2043`, and were taken before output speed, "Since last reset", the Month tab's "Allowance usage by conversation" and the Claude style were added; the cards and charts in a running HUD may differ in detail.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/styles.png">
  <img src="assets/en/light/styles.png" width="524" alt="The HUD style panel opened from the ◐ button in the header, offering FreeCode, Classic blue and Terminal">
</picture>

*The style panel opened from `◐` in the header; clicking an option applies it at once.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/session.png">
  <img src="assets/en/light/session.png" width="524" alt="Session tab: session drop-down, hero card, five token cards and tool call list">
</picture>

*Session tab.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/today.png">
  <img src="assets/en/light/today.png" width="524" alt="Today tab: today's tokens, eight metric cards, allowance usage and model usage">
</picture>

*Today tab: today's tokens, eight metric cards, allowance usage and model usage.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/month-heatmap.png">
  <img src="assets/en/light/month-heatmap.png" width="524" alt="Month tab scrolled to the daily usage heatmap and daily activity chart">
</picture>

*Month tab scrolled to the daily usage heatmap and the daily activity chart.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/month-quota.png">
  <img src="assets/en/light/month-quota.png" width="524" alt="Older layout: daily allowance, model promotional allowance and Ergo allowance at the bottom of the Month tab">
</picture>

*Older layout: bottom of the Month tab: daily allowance, model promotional allowance and Ergo allowance (the allowance group now sits under the summary cards).*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/all.png">
  <img src="assets/en/light/all.png" width="524" alt="All time tab">
</picture>

*All time tab.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/terminal.png">
  <img src="assets/en/light/terminal.png" width="524" alt="Terminal style, which is always dark, on the Today tab">
</picture>

*Terminal style (always dark), Today tab.*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/en/dark/pill.png">
  <img src="assets/en/light/pill.png" width="226" alt="The collapsed pill showing today's tokens">
</picture>

*The collapsed pill: shows today's tokens; click to expand.*

## HUD styles

The HUD's look is kept apart from its interface logic: every style is defined in `window.FCUH_THEMES` in `hud\fcuh-themes.js` as plain data (CSS variables, fonts and logo), and `fcuh-ui.js` inlines the variables on the HUD root element. Four styles are built in:

| Style | id | Notes |
| --- | --- | --- |
| FreeCode original (default) | `freecode` | Taken from the FreeCode client's UI tokens: paper-white / ink neutral surfaces, `Public Sans` UI font + `Paper Mono` numeric font, two-plate `$` logo, a five-stop gradient strip on top of the panel and under the active tab, and the five token colours remapped to the logo palette; light/dark follows the window |
| Classic blue | `classic` | The HUD's early blue/grey look: blue accent, `▦` icon, system fonts, blue/green/purple/orange/red tokens; light/dark follows the window |
| Terminal | `terminal` | Taken from the freecode.sh website: `#0f1315` dark background + `#00afdd` cyan accent, `Paper Mono` throughout, uppercase tabs, a seven-stop arc gradient, smaller corner radii; always dark |
| Claude style | `claude` | Follows Anthropic's published palette and the typographic roles in Claude's official design guidelines: Ivory `#FAF9F5` paper + Parchment `#F0EEE6` cards + Oat `#E8E6DC` hover + Slate ink `#141413` text, with Clay `#D97757` as the single accent (hover `#C6613F`), warm grey `#DEDCD1` hairlines, a 2px Clay-to-Oat strip on top and a `✳` glyph logo; `Anthropic Serif` for headings, `Anthropic Sans` for UI text and `Anthropic Mono` for numbers (used when installed locally; the font files are not distributed with this project); dark mode keeps the same warm ramp: `#262624` panel + `#30302E` cards + `#FAF9F5` text; light/dark follows the window |

- **Switching**: click `◐` in the header to open the style panel above the tabs; picking a style applies it at once and writes it to `localStorage` (the `style` field of key `freecode-usage-hud:v1`), so it is kept next time. With focus inside the HUD, `Esc` first closes the style panel and a second press collapses to the pill.
- **Changing / adding a style**: edit `hud\fcuh-themes.js` (each style is an `{ id, name: { zh, en }, mode, logo, glyph, swatch, vars }` object; the field comments are at the top of the file), then run `apply-hud.ps1` again and fully restart the client. If `fcuh-themes.js` is missing or `window.FCUH_THEMES` is empty, the HUD falls back to the stylesheet defaults (the classic blue look) and hides the `◐` button; a stored style id that does not exist also falls back to the first style in the list.
- `mode`: `auto` follows the local window's light/dark mode, `light` / `dark` pin it. `logo`: `plates` draws the two-plate logo from `swatch`, `glyph` shows the single character in `glyph`. `swatch` needs at least 2 colours and forms the gradient chip in the style panel (and the logo gradient with `plates`).
- **Fonts**: the Claude style prefers Anthropic's web fonts when they are installed on the local machine (`Anthropic Sans Web Text` / `Anthropic Serif Web Text` / `Anthropic Mono Web`). These are proprietary Anthropic fonts; this repository contains and bundles no font files. When they are not installed or lack CJK glyphs, the stacks fall back to Georgia, system sans/mono faces and the system Chinese font.
- `vars` is split into `base` (applies in both modes), `light` and `dark` (override `base`); keys must be CSS custom properties starting with `--`, and values must not contain `; < > "`. All supported variables:

| Variable | Purpose |
| --- | --- |
| `--bg` `--bg-soft` `--bg-hover` `--fg` `--fg-2` `--muted` `--faint` `--line` `--track` | Panel, cards, hover, text levels, dividers and progress bar track |
| `--accent` `--ok` `--warn` `--low` `--shadow` | Accent, ok / warning / critical status colours, shadow |
| `--grad` `--stripe-h` `--tab-ink` `--tab-inset` `--spark` | Top gradient strip of the panel and its height, the active-tab underline (solid `--accent` when unset) and its left/right inset, the pill dot |
| `--heat` | Fill of used cells in the heatmap (same as `--accent` when unset); opacity steps are computed by the UI |
| `--logo-bg` `--logo-fg` | Background and text colour of the glyph logo (the `plates` gradient comes from `swatch`) |
| `--font-ui` `--font-display` `--font-num` | UI font, display font (brand name, hero title, section titles; same as `--font-ui` when unset), large-number font (inherited by default) |
| `--display-weight` `--sec-size` `--sec-tt` `--sec-ls` | Heading weight (default `700`); section-title size, case and letter spacing (default `11px` / `uppercase` / `.04em`; the count on the right stays in the UI font) |
| `--r-panel` `--r-card` `--r-card-sm` `--r-ctl` `--r-cell` `--r-pill` `--r-bar` | Corner radii of panel, card, small card, buttons/selects, heatmap cells, pill and progress bars |
| `--c-input` `--c-output` `--c-reasoning` `--c-cread` `--c-cwrite` | Token colours (input / output / reasoning / cache read / cache write) |

## Why an injected adaptation

FreeCode's current plugin system only supports Agent Plugins (skills + MCP servers) and has **no Rune GUI plugin interface like OpenCode Desktop V2**, so `plugin.toml` + in-process Rune components cannot be installed directly. This project therefore follows the approach of the Chinese localisation pack `freecode-zh-cn` and injects into the installed client in a reversible way:

1. Since `0.1.0-rc.2043` the client bundles `desktop\main.cjs`, `desktop\preload.cjs`, `dist\*.html` and the rest into `resources\app.asar`, and `freecode.exe` embeds the SHA-256 of the archive's header JSON for its startup integrity check. `client-store.cjs` handles both layouts: older clients are edited directly under `resources\app\`; for the new layout it rebuilds `app.asar` in memory (laying the data out in header order and recomputing each file's SHA-256 and 4 MB block hashes), replaces the embedded 64-hex integrity value inside `freecode.exe` with the hash of the new header, and then atomically swaps in the new archive. Before the first change the pristine `app.asar` (or the old `resources\app` folder) is backed up to `resources\fc-patch-backup\`.
2. `patch-usage-hud.cjs` registers the read-only IPC channels `local:usage-hud` and `local:usage-hud-account` in `desktop/main.cjs`, and exposes `window.localFreecode.usageHud({ path })` and `window.localFreecode.usageHudAccount()` in `desktop/preload.cjs`. The latter calls the client's own `runtime.accountUsage()` and `runtime.fundedPickerModels()` in the context of the signed-in account and returns FreeCode account usage (daily used ratio, reset time, cumulative messages / tokens) and the available model catalogue (promotional allowance, Ergo allowance); when not signed in it returns an error code instead of throwing.
3. `apply-hud.ps1` calls `patch-usage-hud.cjs`, which writes `hud\fcuh-themes.js`, `hud\fcuh-core.js` and `hud\fcuh-ui.js` into `dist\hud\` and injects three `<script>` tags in that order before `</body>` in `dist\local.html` (satisfying the page CSP `script-src 'self'`).
4. The HUD uses IPC to have the main process read the local engine through the existing `runtime.api('GET', path)`; it never touches the network or the engine port directly.

The main process only allows the following read-only paths and rejects all others:

- `/api/experimental/session/stats`
- `/api/session`, `/api/session/active`, `/api/session/{id}`, `/api/session/{id}/message`

The OpenCode Go / Console subscription quota endpoints (`/api/experimental/usage/limits`) are not on the allow list; the plugin reads and displays no OpenCode subscription data.

## Requirements

- The Windows FreeCode desktop client, default install path `%LOCALAPPDATA%\Programs\freecode`.
- Node.js (as with the localisation pack, the patch script needs `node` on `PATH`).
- This adaptation targets `0.1.0-rc.2043` (packed `app.asar` plus the integrity value embedded in `freecode.exe`) as well as older clients with an unpacked `resources\app` folder. The injection anchors recognise both the minified and the older readable `main.cjs`. If a client update moves the anchors, the script stops with an error instead of writing a half-applied patch; after a client update, run `apply-hud.ps1` again to restore the HUD.

## Install and uninstall

From PowerShell in this project folder:

```powershell
# Install (or update to the version in this repository)
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1

# Uninstall the HUD (leaves the localisation pack untouched)
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1
```

**Quit FreeCode completely (including the tray icon and background processes) before running the scripts**: the running client keeps `freecode.exe` locked, so the script stops with a "cannot write freecode.exe …" message without changing any file. After installing, start FreeCode again; the HUD appears then. The scripts can be run repeatedly (when everything is already up to date no client file is touched); after updating, run `apply-hud.ps1` again to replace the managed block, rebuild `app.asar` and resync the integrity value.

If the client is not in the default location, pass `-InstallDir`:

```powershell
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1 -InstallDir "D:\Apps\freecode"
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1 -InstallDir "D:\Apps\freecode"
```

## Using it with the localisation pack

- Recommended order: **run the localisation pack's `apply-zh.ps1` first, then `apply-hud.ps1`**. Both require the client to be fully quit and share the pristine backup in `resources\fc-patch-backup\`.
- The localisation pack's `apply-zh.ps1` can be run repeatedly; it does not remove the HUD injection and keeps the `dist\hud\` files.
- The localisation pack's `restore-en.ps1` restores `app.asar` (or the old `resources\app\` folder) as a whole from the backup, which also removes the HUD injection. If you still want the HUD after restoring English, run `apply-hud.ps1` once more.
- To uninstall only the HUD use `restore-hud.ps1`: it removes just the HUD's managed block and the `dist\hud\` script files and leaves the localisation untouched (`app.asar` is still rebuilt and the integrity value resynced).

## Data, privacy and diagnostic log

- **Read-only local engine**: the HUD only sends `GET` requests and changes no session, prompt, model or configuration.
- **No external services**: the scripts under `hud\` (including `fcuh-themes.js`, which only holds style data) contain no `fetch`, `XMLHttpRequest`, WebSocket or remote address; data comes only from `window.localFreecode.usageHud` and `window.localFreecode.usageHudAccount`.
- **Diagnostic log**: to locate problems when API fields differ from expectations, the injected main-process code appends a few diagnostic lines to `%TEMP%\freecode-usage-hud.log` (i.e. `os.tmpdir()`, at most 40 lines). The log contains request paths (session ids are logged only as the kind `[ses|local|msg|other]`), HTTP status, elapsed time, error messages, and the response field structure on the first success of each request kind (field names and types, no field values); it also records summaries of `tokens`/`models[0]`/`range` from the stats endpoint, the top-level keys and `info`/`data` sub-keys of the first message page, a numeric summary of `tokens` on the first assistant message of the first page (only input/output/reasoning/cache.read/cache.write values), and the shape returned by the account bridge. On failure it may include up to 240 characters of the engine's error response. Session titles, bodies and message content are never logged. The file can be deleted at any time without affecting anything.

## Definitions

- **Total tokens**: Today / Month / All time come from the engine's `/api/experimental/session/stats`; the current session comes from the paginated `/api/session/{id}/message` messages (`limit=200`, then `cursor` only, without repeating `order`). Both count only `user` and `assistant` messages and cut off at the `now` timestamp of the same stats snapshot (`time_created < now`), so "session ≤ today ≤ month ≤ all time". Tool call counts and success rates are also counted from the tool parts of assistant messages (`completed` succeeded, `error` failed, anything else unfinished).
- **Cache read/write, reasoning tokens**: taken directly from `tokens.reasoning` and `tokens.cache.read`/`tokens.cache.write` in messages/stats; nothing is estimated or invented. In practice the FreeCode engine currently writes 0 for the cache and reasoning fields (see Known limitations), so when cache read and cache write are both 0 the header shows a neutral "No cache recorded" instead of a red "cache hit rate 0.0%"; once the engine records reasoning or cache, the real values are shown automatically.
- **Daily usage heatmap** (Month tab): a GitHub-style grid, 16 columns (weeks) × 7 rows (Monday to Sunday), the last column aligned to today; cells after today stay blank and today's cell is outlined. To the right of the title it shows "Last 16 weeks · Total … · Peak … (M/D)", and hovering a cell shows that day's usage ("1.23M tokens" or "No usage"). Because `activity` in the stats endpoint only has step counts, daily token totals are requested day by day from `/api/experimental/session/stats` using `Asia/Shanghai` calendar days (today cut off at the current moment, without `tools=detail`); past days are cached for the lifetime of this run, today refreshes on a 20 second TTL, failures retry after 30 seconds, and a batch failure shows "N days failed to load". Today's cell prefers the Today total from the header so numbers agree on the same page.
- **Allowance usage by conversation** (Month tab): uses the latest 50 sessions returned by the session list endpoint `/api/session?limit=50&order=desc` (the same payload the speed scan reads), skips subagent sessions (`parentID`) and keeps only sessions created or updated this month. Rows are ordered by the session's cumulative tokens (input + output + reasoning + cache read + cache write, i.e. the whole `tokens` object from the session list, not cut off at the month boundary), with ties broken by the most recent update, and at most the top 8 are listed. Each row shows the session title (preferring the client's session index; when the engine only has the `New chat` placeholder it shows "Untitled session"), model name, cache hit rate ("No cache recorded" when both cache read and cache write are 0), last update time, cumulative tokens and the cost of the whole session, with a bar scaled to the top row (100%). If the session list cannot be read the block shows "Session list unavailable"; when no session is active in the period it shows "No sessions in this period". The Today and All time tabs keep their Tool calls block.
- **Output speed (tok/s)**: the "Output speed" card on the Today / Month / All time tabs, the speed on each model usage row, the session hero subtitle and the Month bar chart all come from one local speed store. Each round uses the assistant message's `time.created` and `time.streamed`; generation time is `streamed - created`, and only rounds lasting between 0.25 seconds and 15 minutes with output (`tokens.output + tokens.reasoning`) are counted. Multiple rounds are weighted by time (total output tokens ÷ total seconds), shown as `X tok/s` rounded to one decimal. The card tooltip gives the output tokens and the number of rounds behind the figure; the Month bar chart groups by local calendar day, scales bars to the fastest day of the month (100%), keeps a 3%-tall placeholder for days without speed and shows "Peak X tok/s" in the middle of the axis.
- **Speed scan and storage**: speed data is scanned incrementally in the background and never holds up the other statistics. The HUD first reads the engine session list (up to 4 extra pages to discover more sessions) and only rescans sessions whose `time.updated` changed; for each session it pages backwards through `type=assistant&limit=40&order=desc`, stops at the oldest round recorded last time and appends the new rounds, or rebuilds the whole session when it reaches the session's oldest page. It runs 3 requests concurrently, reads at most 50 pages per session, tracks at most 200 sessions and keeps at most 6000 rounds per session. When some sessions fail, existing records are kept, "N sessions failed to load speed data" appears under the cards and the speed tooltip adds the failure count, and the failed sessions are retried on the next refresh; with no record at all the value is "—". The store lives in its own `localStorage` key `freecode-usage-hud:speed:v1` (separate from the settings key `freecode-usage-hud:v1`). If a manual refresh arrives while a scan is running, one full rescan is queued after it.
- **Since last reset**: the "Since last reset X tok · $cost" text to the right of the daily allowance title is the cumulative usage since the allowance last refilled (reset). The last reset time is derived from `resetsAt` returned by the account API: while `resetsAt` is still ahead, it is `resetsAt − 24h`; once it has passed, whole 24-hour steps advance it to the most recent reset not later than now. One `/api/experimental/session/stats` request (without `tools=detail`) is then made from that time to now for the token total, cost and session count; the tooltip gives the last reset time, tokens, cost and sessions. While the first request is loading, or when it fails with no data to keep, the text shows "—" with the reason in the tooltip; on failure the data already held for the same reset window is kept. When this stats request fails (for example right after launch, when the engine is not ready yet and returns `engine_unavailable`), it retries automatically every 4 seconds, up to 5 times, and the counter resets after a success; a manual refresh restarts the retry count.
- **Quota usage** comes from the FreeCode account allowance (the "FreeCode account" group), read through `usageHudAccount()`. The daily allowance shows the used/left split of `today.usedRatio` and `resetsAt`, with the "Since last reset" total on the right of its title (see above); `promotion` / `astraPromotion` each show one used ratio (`available === false` is marked "Unavailable"); `ergoVoucher` shows either a claim hint or the active voucher's used ratio and expiry time depending on status; when there is no daily record it shows "No daily allowance usage recorded today". The Session, Today, Month and All time tabs all show this group under their summary cards (the Month tab no longer repeats it at the very bottom).

## Known limitations

- This project is an **unofficial injected adaptation**, not an official FreeCode plugin; a FreeCode auto-update replaces `resources\app.asar` and `freecode.exe` as a whole, so both the localisation and the HUD stop working until `apply-zh.ps1` and `apply-hud.ps1` are run again (with the client fully quit). A stale backup is ignored once the version/build no longer matches and is refreshed on the next patch run.
- FreeCode does not expose a reliable "currently open session" to the renderer, so the current session is inferred in this order: the running session in `runningChats()` → `/api/session/active` → the most recently active session. If the inference is wrong, pick a session with the drop-down below the tabs; a manual choice survives automatic refreshes.
- The session list trusts the client's own chat index (the `chatSummaries[].title` returned by `recent()`, matching the titles in the FreeCode sidebar); the engine's `/api/session` list only fills in sessions missing from that index, and a title that is still empty or just the `New chat` placeholder is shown as "Untitled chat". The client's local IPC wraps replies as `{ _tag: "Success", value }` or `{ _tag: "Failure", error }`, which the HUD unwraps first; the running chat IDs from `runningChats()` come from the same envelope. Sessions run by an external Harness may have unreadable engine messages, in which case a notice is shown. `/api/session/{id}` is only used to fill in title/agent/time (the engine may return an empty `data`); a missing title falls back to the title in the session list.
- The current session reads at most 40 pages of messages (8000 messages); beyond that, or if a page fails midway, the session tab notes "Some messages couldn't be read; showing what was loaded."
- FreeCode account quota requires the client to be signed in; when signed out it shows "No FreeCode allowance data (make sure you're signed in to FreeCode)", and other read errors show the error code directly. The "account total" returned by the account API is the historical total recorded in the cloud and is not on the same basis as the all-time token total from the local engine stats; the two are not expected to be equal.
- Sessions for which the engine has not recorded reasoning or cache tokens show 0 as they are, not an estimate. On the local FreeCode engine tested (`opencode.db` and `/api/experimental/session/stats`), `tokens.reasoning`, `tokens.cache.read` and `tokens.cache.write` are 0 for every session, so reasoning, cache read and cache write all show 0 and the header shows "No cache recorded"; that is engine-side data, not the HUD failing to read it. Once the engine reports those fields they are displayed without any change here.
- The daily usage heatmap sends one read-only stats request for each of the last 16 weeks (112 days, most of them empty), so the first visit to the Month tab briefly shows "Reading daily usage for the last 16 weeks…"; days that fail to load count as 0 in tooltips and the title total, and the number of failed days is noted under the chart.
- Output speed is an estimate: `streamed - created` includes the wait before the first token and does not subtract pauses such as tool calls; rounds longer than 15 minutes or shorter than 0.25 seconds are ignored, and a round still generating that has not written `streamed` yet is counted only after the next refresh. With many historical sessions the first scan issues several read-only message requests in the background (usually one page per session per refresh cycle) and the cards update once it finishes. Model rows and the Month bar chart share the same store, so when a session fails to scan those places are all calculated from the records already kept and all report the failure count.
- "Allowance usage by conversation" only covers the latest 50 sessions returned by the session list (most recently updated first); older sessions never enter the ranking. The tokens and cost shown are the cumulative totals of the whole session, not the usage inside the month, so the rows do not add up to the Month tab totals. Subagent sessions are excluded.
- "Since last reset" steps back from `resetsAt` in fixed 24-hour windows to find the last reset time and then queries the stats API for the cumulative usage; if `resetsAt` is missing or invalid the text shows "—". If FreeCode's server actually resets on a rhythm other than 24 hours the starting point may be slightly off; in that case the daily allowance's own used percentage and "Resets …" line remain the reference.
- "Today / Month" are divided by UTC+08:00 (`Asia/Shanghai`), matching the reference plugin, and do not follow the system time zone.
- The default style's `Public Sans` / `Paper Mono` fonts are registered globally by the FreeCode client's own stylesheet (the HUD reads the host page's fonts); on a test page without the client, or if the client renames its fonts, they fall back to system fonts without affecting function. Styles apply only to the HUD itself and do not change the client UI.
- Rendering and interaction have been verified in a static test page with fictional data; the first end-to-end check of real engine fields requires restarting FreeCode. If a tab reports a load failure, please share the contents of `%TEMP%\freecode-usage-hud.log` so the field mapping can be fixed.

## Files

| File | Purpose |
| --- | --- |
| `apply-hud.ps1` | Calls `patch-usage-hud.cjs`: writes the HUD scripts (themes / core / ui) to `dist\hud\` and injects `main.cjs`, `preload.cjs` and `local.html` |
| `restore-hud.ps1` | Calls `patch-usage-hud.cjs --restore`: removes the managed block and the `dist\hud\` script files |
| `patch-usage-hud.cjs` | Finds the injection anchors, renders the managed block and injects / restores `main.cjs`, `preload.cjs` and `local.html`; supports `--restore` and idempotent re-patching; handles both minified and older readable `main.cjs` |
| `client-store.cjs` | Client read/write layer: detects the `resources\app.asar` / `resources\app` layouts, rebuilds the archive, resyncs the integrity value in `freecode.exe` and maintains the pristine backup |
| `hud\fcuh-themes.js` | HUD style registry (FreeCode original / Classic blue / Terminal / Claude style): CSS variables, font stacks, radii, logo type and palette, pure data; loaded first |
| `hud\fcuh-core.js` | Data normalisation, session message aggregation, model name mapping, allowance normalisation, output speed (round extraction, incremental scan, per-day and per-model aggregation), formatting, UTC+08:00 date maths and Chinese/English messages |
| `hud\fcuh-ui.js` | HUD interface (Shadow DOM isolating host styles), style application and picker, IPC calls, loading and rendering of the speed store and the since-last-reset statistics |

Before the first change `client-store.cjs` backs up the pristine client files to `resources\fc-patch-backup\` (for the new layout an `app.asar` plus a `meta.json` with the version, build and original integrity value; for the old layout the `app\` folder). The backup is only reused or restored when both the version and the build match the installed client. HUD restoration goes by the `freecode-usage-hud:start/end` markers, so it does not depend on whether the backup files are stale.

## Credits and license

- The layout, metrics and allowance presentation follow [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud) by the same author; this repository reimplements them for FreeCode's data channels and page structure and contains no Rune components.
- This project is not affiliated with FreeCode and is released under the MIT License; see [LICENSE](LICENSE).
- The Claude style's colours and typographic roles follow Anthropic's published brand palette (Clay / Slate / Ivory / Oat) and the light/dark tokens in Claude's official design guidelines (`https://claude.com/docs/connectors/building/mcp-apps/design-guidelines`); the font stacks only refer to Anthropic's web fonts by name, and those proprietary fonts are not distributed with this project. Anthropic and Claude are trademarks of their respective owner; this project is not affiliated with Anthropic.
