# FreeCode Usage HUD

**简体中文** | [English](README.en.md)

参考 [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud) 的界面与信息架构，为 **FreeCode 桌面客户端** 适配的 Token 用量悬浮窗。

悬浮窗出现在本地窗口右下角，可拖动、可收起为胶囊。展开后提供四个页签：

| 页签 | 内容 |
| --- | --- |
| 当前会话 | 当前对话的 Token 构成、缓存命中率、成本、工具调用次数与成功率，页头副标题附带提示词数与当前会话输出速度，概览卡片下方显示额度消耗；可在下拉框切换其他会话 |
| 本日 | 今天 00:00 至现在的 Token、成本、会话/提示词/步骤/输出速度，以及额度消耗（账号每日额度及「本次重置」累计、模型促销额度、Ergo 额度）和模型用量（模型行附带各自输出速度） |
| 本月 | 本月累计；概览卡片下方同样显示额度消耗；额外显示「各对话额度消耗」（本月活跃会话按累计 Token 排前 8 名，替代本日 / 全部时间页的「工具调用」区块）、每日用量热力图（近 16 周方格板）与本月每日输出速度柱状图 |
| 全部时间 | 全部历史累计，概览卡片下方同样显示额度消耗（含「本次重置」累计） |

四个页签都在概览卡片下方统一显示「额度消耗」分组（每日额度及其「本次重置」累计、模型促销额度、Ergo 额度），切换页签不会找不到「本次重置」。

- 界面语言跟随客户端语言（中文优先，回退英文）；默认采用 FreeCode 原色风格，明暗跟随本地窗口背景自动切换，也可在标题栏点击 `◐` 换成经典蓝或终端风格（见「HUD 风格」）。
- 每 30 秒自动刷新；收起为胶囊时约 2 分钟刷新一次。首屏统计读取失败（例如客户端刚启动、引擎尚未就绪）时，会按 2s → 5s → 10s → 20s 自动重试，成功后清零。
- 点击标题栏的 `↻` 可手动刷新，`—` 收起为胶囊；焦点在悬浮窗内时按 `Esc` 也可收起。
- 模型名称显示为可读名称（如 `free` → `DeepSeek 4.1 Flash 12-14`，`muse-ember` → `Muse Ember 1.1`，`gpt-astra` → `GPT-6.3 Astra`，`ergo` → `Ergo`，`gemini-neon` → `Gemini Helium`），优先使用账号接口返回的 `funded.models[].label`；技术 id（如 `freecode/free`）作为副标题显示，`variant: "default"` 不追加到名称后。

## 截图

下面默认显示白底浅色主题；GitHub 处于深色模式时会自动换成对应的深色主题截图。英文界面见 [README.en.md](README.en.md)。

**关于截图。** 截图由本仓库真实的 `hud\fcuh-ui.js` 在静态测试页中渲染后裁剪得到（透明背景，2 倍像素密度），测试页使用虚构的演示会话与统计数据；其中的会话标题、模型用量和所有数字均为虚构演示数据，不是本机真实会话的截屏。截图对应的客户端文件结构为 `0.1.0-rc.2043`；截图摄于加入输出速度、「本次重置」、本月页「各对话额度消耗」与 Claude 风格之前，卡片与图表细节以实际运行为准。

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/styles.png">
  <img src="assets/zh/light/styles.png" width="524" alt="点击标题栏的 ◐ 展开 HUD 风格面板，可选 FreeCode 原色、经典蓝、终端">
</picture>

*点击标题栏的 `◐` 展开风格面板，点选即切换。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/session.png">
  <img src="assets/zh/light/session.png" width="524" alt="当前会话页签：会话下拉框、Hero 卡、五张 Token 卡与工具调用">
</picture>

*当前会话页签。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/today.png">
  <img src="assets/zh/light/today.png" width="524" alt="本日页签：当日 Token、八项指标、额度消耗与模型用量">
</picture>

*本日页签：当日 Token、八项指标、额度消耗与模型用量。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/month-heatmap.png">
  <img src="assets/zh/light/month-heatmap.png" width="524" alt="本月页签滚动到每日用量热力图与本月每日活跃度">
</picture>

*本月页签滚动到每日用量热力图与本月每日活跃度。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/month-quota.png">
  <img src="assets/zh/light/month-quota.png" width="524" alt="旧版截图：本月页签底部的每日额度、模型促销额度与 Ergo 额度">
</picture>

*旧版截图：本月页签底部：每日额度、模型促销额度与 Ergo 额度（现在额度分组显示在概览卡片下方）。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/all.png">
  <img src="assets/zh/light/all.png" width="524" alt="全部时间页签">
</picture>

*全部时间页签。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/terminal.png">
  <img src="assets/zh/light/terminal.png" width="524" alt="终端风格（始终为深色）下的本日页签">
</picture>

*终端风格（始终为深色），本日页签。*

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="assets/zh/dark/pill.png">
  <img src="assets/zh/light/pill.png" width="226" alt="收起后的胶囊，显示当日 Token">
</picture>

*收起后的胶囊：显示当日 Token，点击展开。*

## HUD 风格

悬浮窗外观与界面逻辑分离：所有风格都定义在 `hud\fcuh-themes.js` 的 `window.FCUH_THEMES` 里，只是 CSS 变量、字体与 Logo 的数据，`fcuh-ui.js` 负责把变量内联到悬浮窗根节点。内置四种：

| 风格 | id | 说明 |
| --- | --- | --- |
| FreeCode 原色（默认） | `freecode` | 取自 FreeCode 客户端界面令牌：纸白/墨色中性底、`Public Sans` 界面字体 + `Paper Mono` 数字字体、双色板 `$` Logo、面板顶部与当前页签的五段渐变条、Token 五色改用 Logo 色板；明暗跟随窗口 |
| 经典蓝 | `classic` | HUD 早期的蓝/灰外观：蓝色强调、`▦` 图标、系统字体、Token 为蓝绿紫橙红；明暗跟随窗口 |
| 终端 | `terminal` | 取自 freecode.sh 官网：`#0f1315` 深色底 + `#00afdd` 青色强调、全 `Paper Mono`、大写页签、七段弧光渐变、较小的圆角；始终为深色 |
| Claude 风格 | `claude` | 对照 Anthropic 官方色板与 Claude 官方设计指南的排版分工：象牙白 `#FAF9F5` 纸面 + 羊皮纸 `#F0EEE6` 卡片 + 燕麦 `#E8E6DC` 悬停 + 板岩墨色 `#141413` 正文，强调色为陶土 `#D97757`（悬停 `#C6613F`），暖灰细边 `#DEDCD1`，顶部一条 2px 陶土到燕麦的细条，`✳` 字符 Logo；标题用 `Anthropic Serif`、界面文字用 `Anthropic Sans`、数字用 `Anthropic Mono`（优先使用本机已安装的这三款字体，字体文件不随项目分发）；深色沿用同一套暖色阶：`#262624` 面板 + `#30302E` 卡片 + `#FAF9F5` 文字；明暗跟随窗口 |

- **切换**：点击标题栏的 `◐` 在页签上方展开风格面板，点选即生效并写入 `localStorage`（键 `freecode-usage-hud:v1` 的 `style` 字段），下次打开保持。焦点在悬浮窗内时按 `Esc` 先关闭风格面板，再按一次收起为胶囊。
- **修改 / 新增风格**：编辑 `hud\fcuh-themes.js`（每个风格是 `{ id, name: { zh, en }, mode, logo, glyph, swatch, vars }` 对象，文件顶部有字段注释），然后重新运行 `apply-hud.ps1` 并完全重启客户端。`fcuh-themes.js` 缺失或 `window.FCUH_THEMES` 为空时，界面回退到样式表默认值（即经典蓝外观）并隐藏 `◐` 按钮；`localStorage` 里保存了不存在的风格 id 时同样回退到列表中的第一个风格。
- `mode`：`auto` 跟随本地窗口明暗，`light` / `dark` 固定。`logo`：`plates` 用 `swatch` 生成双色板 Logo，`glyph` 显示 `glyph` 里的单个字符。`swatch` 至少 2 个颜色，用作风格面板的渐变色块（`plates` 时也是 Logo 渐变色）。
- **字体**：Claude 风格优先使用本机已安装的 Anthropic Web 字体（`Anthropic Sans Web Text` / `Anthropic Serif Web Text` / `Anthropic Mono Web`）。这三款字体是 Anthropic 的专有字体，本仓库不包含、也不内嵌任何字体文件；未安装或缺少中文字形时，按字体栈回退到 Georgia、系统无衬线 / 等宽字体与系统中文字体。
- `vars` 分 `base`（两种明暗都生效）、`light`、`dark`（覆盖 `base`），键必须是 `--` 开头的 CSS 自定义属性，值不能含 `; < > "`。支持的全部变量：

| 变量 | 作用 |
| --- | --- |
| `--bg` `--bg-soft` `--bg-hover` `--fg` `--fg-2` `--muted` `--faint` `--line` `--track` | 面板、卡片、悬停、各级文字、分隔线与进度条底色 |
| `--accent` `--ok` `--warn` `--low` `--shadow` | 强调色、正常/警告/严重状态色、阴影 |
| `--grad` `--stripe-h` `--tab-ink` `--tab-inset` `--spark` | 面板顶部渐变条、其高度、当前页签下划线（不设则为 `--accent` 实线）与其左右内缩、胶囊圆点 |
| `--heat` | 热力图已用格子的底色（不设则同 `--accent`），透明度分档由界面计算 |
| `--logo-bg` `--logo-fg` | 字符 Logo 的底色与字色（`plates` 的渐变取自 `swatch`） |
| `--font-ui` `--font-display` `--font-num` | 界面字体、标题字体（品牌名、Hero 标题、章节标题；不设则同 `--font-ui`）、大数字字体（默认继承） |
| `--display-weight` `--sec-size` `--sec-tt` `--sec-ls` | 标题字重（默认 `700`）；章节标题的字号、大小写、字距（默认 `11px` / `uppercase` / `.04em`；右侧计数仍用界面字体） |
| `--r-panel` `--r-card` `--r-card-sm` `--r-ctl` `--r-cell` `--r-pill` `--r-bar` | 面板、卡片、小卡片、按钮/选择框、热力图格子、胶囊、进度条的圆角 |
| `--c-input` `--c-output` `--c-reasoning` `--c-cread` `--c-cwrite` | Token 构成色（输入 / 输出 / 推理 / 缓存读 / 缓存写） |

## 为什么是注入式适配

FreeCode 目前的插件体系只支持 Agent Plugins（skills + MCP servers），**没有 OpenCode Desktop V2 的 Rune GUI 插件接口**，不能直接安装 `plugin.toml` + 进程内 Rune 组件。因此本项目沿用汉化包 `freecode-zh-cn` 的思路，对已安装的客户端做可还原的注入：

1. 从 `0.1.0-rc.2043` 起，客户端把 `desktop\main.cjs`、`desktop\preload.cjs`、`dist\*.html` 等打包进 `resources\app.asar`，`freecode.exe` 还内嵌了该归档头部 JSON 的 SHA-256 供启动时做完整性校验。`client-store.cjs` 同时处理两种布局：旧版直接读写 `resources\app\` 目录；新版在内存中重建 `app.asar`（按原文件头顺序重排数据、重算每个文件的 SHA-256 与 4MB 分块校验），把 `freecode.exe` 里内嵌的 64 位十六进制校验值原位替换为新文件头的哈希，再原子替换 `app.asar`。首次修改前会把原始 `app.asar`（或旧版 `resources\app\` 目录）备份到 `resources\fc-patch-backup\`。
2. `patch-usage-hud.cjs` 在 `desktop/main.cjs` 中注册只读 IPC `local:usage-hud` 与 `local:usage-hud-account`，在 `desktop/preload.cjs` 中暴露 `window.localFreecode.usageHud({ path })` 与 `window.localFreecode.usageHudAccount()`。后者在已登录账号的上下文中调用客户端自己的 `runtime.accountUsage()` 与 `runtime.fundedPickerModels()`，返回 FreeCode 账号用量（每日已用比例、重置时间、累计消息/Token）与可用模型目录（促销额度、Ergo 额度）；未登录时返回错误码而不是抛出。
3. `apply-hud.ps1` 调用 `patch-usage-hud.cjs`，把 `hud\fcuh-themes.js`、`hud\fcuh-core.js`、`hud\fcuh-ui.js` 写入 `dist\hud\`，并在 `dist\local.html` 的 `</body>` 前按此顺序注入三个 `<script>` 标签（满足页面 CSP 的 `script-src 'self'`）。
4. 悬浮窗通过 IPC 让主进程用已有的 `runtime.api('GET', path)` 读取本机引擎，不直接访问网络或引擎端口。

主进程只放行以下只读路径，其他路径一律拒绝：

- `/api/experimental/session/stats`
- `/api/session`、`/api/session/active`、`/api/session/{id}`、`/api/session/{id}/message`

OpenCode Go / Console 的订阅额度接口（`/api/experimental/usage/limits`）不在放行范围内，插件不读取、不显示任何 OpenCode 订阅数据。

## 环境要求

- Windows 版 FreeCode 桌面客户端，默认安装路径 `%LOCALAPPDATA%\Programs\freecode`。
- Node.js（与汉化包相同，补丁脚本需要 `node` 在 `PATH` 中）。
- 当前适配 `0.1.0-rc.2043`（`app.asar` 打包 + `freecode.exe` 内嵌完整性校验）以及更早的 `resources\app` 解包版客户端。注入锚点同时识别压缩版和旧版可读版 `main.cjs`；客户端升级后如果注入锚点变化，脚本会报错停止，不会写入半成品。升级客户端后重新运行 `apply-hud.ps1` 即可恢复 HUD。

## 安装与卸载

在 PowerShell 中进入本项目目录：

```powershell
# 安装（或更新到本仓库当前版本）
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1

# 卸载 HUD（不影响汉化包）
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1
```

运行脚本前请**完全退出 FreeCode（包括托盘图标和后台进程）**：新版客户端运行时会锁定 `freecode.exe`，脚本会提示“无法写入 freecode.exe …”并干净退出，不会改动任何文件。安装完成后重新启动 FreeCode，悬浮窗才会出现。脚本会处理重复运行（已是最新时不会改动客户端文件）；更新版本后重新执行 `apply-hud.ps1` 即可替换受管代码块、重建 `app.asar` 并同步校验值。

客户端不在默认位置时，用 `-InstallDir` 指定：

```powershell
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1 -InstallDir "D:\Apps\freecode"
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1 -InstallDir "D:\Apps\freecode"
```

## 与汉化包一起使用

- 推荐顺序：**先运行汉化包的 `apply-zh.ps1`，再运行 `apply-hud.ps1`**。两者都要求先完全退出客户端，并共用 `resources\fc-patch-backup\` 里的原始备份。
- 汉化包的 `apply-zh.ps1` 可以重复运行；它不会移除 HUD 注入块，也会保留 `dist\hud\` 下的 HUD 脚本。
- 汉化包的 `restore-en.ps1` 会按备份把 `app.asar`（或旧版 `resources\app\`）整体还原为原始版本，HUD 的注入也会一并被还原掉（不会留下坏掉的脚本引用）。恢复英文后如果仍想要 HUD，重新运行一次 `apply-hud.ps1` 即可。
- 只卸载 HUD 请用 `restore-hud.ps1`，它只移除 HUD 的受管代码块和 `dist\hud\` 脚本文件，不触碰汉化内容（`app.asar` 仍会重建并同步校验值）。

## 数据、隐私与诊断日志

- **只读本机引擎**：HUD 只发送 `GET` 请求，不修改会话、提示词、模型或任何配置。
- **不访问外部服务**：`hud\` 下的脚本（含只存样式数据的 `fcuh-themes.js`）都不包含 `fetch`、`XMLHttpRequest`、WebSocket 或任何远程地址；数据只从 `window.localFreecode.usageHud` 与 `window.localFreecode.usageHudAccount` 取得。
- **诊断日志**：为了在接口字段与预期不一致时定位问题，注入的主进程代码会把少量诊断信息追加到 `%TEMP%\freecode-usage-hud.log`（即 `os.tmpdir()`，最多保留 40 行）。日志包含请求路径（会话 id 只记录 `[ses|local|msg|other]` 类型）、HTTP 状态、耗时、错误信息，以及每类请求首次成功时的响应字段结构（字段名与类型，不含字段值）；还会记录统计接口的 `tokens`/`models[0]`/`range` 摘要、消息首页的顶层键与 `info`/`data` 子键名、消息首页中第一条 assistant 消息 `tokens` 的数值摘要（仅 input/output/reasoning/cache.read/cache.write 数值）、账号桥接返回的形状。失败时可能附带最多 240 字符的引擎错误响应片段。不记录会话标题、正文或消息内容。可随时删除该文件，不影响使用。

## 数据口径

- **Token 总量**：本日 / 本月 / 全部取自引擎 `/api/experimental/session/stats`；当前会话取自 `/api/session/{id}/message` 的消息分页（`limit=200`，之后只带 `cursor`，不再重复 `order`）。两边都只统计 `user` 与 `assistant` 两类消息，并以同一次统计快照的时间 `now` 为截止时间（`time_created < now`），所以「当前会话 ≤ 本日 ≤ 本月 ≤ 全部」。工具调用次数与成功率也从 assistant 消息的 tool part 统计（`completed` 成功、`error` 失败、其余计为未完成）。
- **缓存读写、推理 Token**：直接取消息/统计里的 `tokens.reasoning` 与 `tokens.cache.read`/`tokens.cache.write`，不估算、不伪造。实测 FreeCode 引擎目前写入的缓存字段与推理字段始终为 0（见「已知限制」），所以缓存读与缓存写都是 0 时，页头显示中性的「无缓存记录」而不是红色的「缓存命中率 0.0%」；引擎开始记录推理或缓存后，会自动按真实数值显示。
- **每日用量热力图**（本月页）：GitHub 风格方格板，16 列（周）× 7 行（周一至周日），最后一列对齐到今天，今天之后的格子留空，今天的格子带描边。标题右侧显示「近 16 周 · 合计 … · 峰值 …（M/D）」，悬浮格子可看当日用量（「M月D日 — X Token」或「无用量」）。由于引擎统计接口的 `activity` 只有步数，每日 Token 合计按 `Asia/Shanghai` 日历日逐天请求 `/api/experimental/session/stats`（今天截止到当前时刻，不带 `tools=detail`）；过去的日子在本次运行期间缓存，今天按 20 秒 TTL 刷新，失败 30 秒后重试，批量失败时显示「有 N 天读取失败」。今天的格子优先采用页头的本日 Token 合计，保证同一页数字一致。
- **各对话额度消耗（本月页）**：取会话列表接口 `/api/session?limit=50&order=desc` 返回的最近 50 个会话（与速度扫描用的是同一份数据），跳过子会话（`parentID`），只保留本月创建或本月更新过的会话；按会话累计 Token（输入 + 输出 + 推理 + 缓存读 + 缓存写，即会话列表里 `tokens` 的整段合计，不按本月截断）从高到低排序，Token 相同按最近更新时间排序，最多列前 8 名。每行显示会话标题（优先用客户端会话索引里的标题，引擎只给占位 `New chat` 时显示「未命名会话」）、模型名、缓存命中率（缓存读与缓存写都为 0 时显示「无缓存记录」）、最近更新时间、累计 Token 与整段会话成本，进度条以第一名为 100%。会话列表读取失败时显示「会话列表暂不可用」，该时段没有会话时显示「该时段暂无会话记录」。本日与全部时间页仍保留「工具调用」区块。
- **输出速度（tok/s）**：「本日 / 本月 / 全部时间」页的「输出速度」卡片、模型用量行的速度、当前会话副标题以及本月柱状图都来自同一份本地速度记录。每一轮取 assistant 消息的 `time.created` 与 `time.streamed`，生成耗时按 `streamed - created` 计算，只计入耗时在 0.25 秒至 15 分钟之间且有输出（`tokens.output + tokens.reasoning`）的轮次；多轮按耗时加权（输出 tokens 合计 ÷ 总耗时秒数），显示为四舍五入到 1 位小数的 `X tok/s`。卡片悬浮提示给出参与统计的输出 tokens 与轮数；本月柱状图按本地日历日汇总，柱高以当月最快一天为 100%，没有速度的日子保留 3% 高度的占位，轴中间显示「单日最高 X tok/s」。
- **速度扫描与存储**：速度数据在后台增量扫描，不阻塞其他统计。HUD 先取引擎会话列表（另最多多翻 4 页以发现更多会话），只重扫 `time.updated` 有变化的会话；对每个会话按 `type=assistant&limit=40&order=desc` 倒序翻页，遇到上次记录的最旧一轮即停止并追加新轮次，翻到该会话最早的一页则整会话重建；并发 3 个请求，单会话最多 50 页，最多跟踪 200 个会话，每个会话最多保留 6000 轮。部分会话失败时保留已有记录，卡片下方显示「N 个会话的速度数据读取失败」并在速度提示中附带失败数，下次刷新会重试失败会话；没有记录时显示「—」。记录存放在独立的 `localStorage` 键 `freecode-usage-hud:speed:v1`（与设置键 `freecode-usage-hud:v1` 分开）。手动刷新时若正有扫描在运行，会在其结束后追加一次全量重扫。
- **本次重置**：每日额度标题右侧的「本次重置 X tok · $cost」表示上一次额度回满（重置）之后的累计使用。上次重置时刻由账号接口返回的 `resetsAt` 推算：`resetsAt` 尚未到时取 `resetsAt − 24 小时`；已经过时则按 24 小时整步推进到不晚于当前时刻的最近一次重置。随后以该时刻作为 `from` 到当前时刻请求一次 `/api/experimental/session/stats`（不带 `tools=detail`），取 Token 合计、成本与会话数；悬浮提示给出上次重置时间、tok、成本与会话数。首次读取中，或读取失败且没有可保留的数据时显示「—」并在提示中说明原因；失败时会保留同一重置窗口的已有数据。这个统计请求失败时（例如客户端刚启动、引擎尚未就绪而返回 `engine_unavailable`）会每 4 秒自动重试，最多重试 5 次，成功后计数清零；手动刷新会让重试计数重新开始。
- **额度消耗**来自 FreeCode 账号额度（「FreeCode 账号」分组）：由 `usageHudAccount()` 读取。每日额度显示 `today.usedRatio` 的已用/剩余比例与 `resetsAt`，标题右侧同时显示「本次重置」累计（见上条）；`promotion` / `astraPromotion` 各显示一条已用比例（`available === false` 时标注「当前不可用」）；`ergoVoucher` 按状态显示可领取提示或当前券的已用比例与到期时间；没有每日记录时显示「今日暂无每日额度消耗记录」。当前会话、本日、本月、全部时间四个页签的概览卡片下方都显示该分组（本月页不再在页面最底部重复）。

## 已知限制

- 本项目是**非官方注入式适配**，不是 FreeCode 官方插件；FreeCode 自动更新会整体替换 `resources\app.asar` 和 `freecode.exe`，更新后汉化与 HUD 都会失效，需要在完全退出客户端后重新运行 `apply-zh.ps1` 与 `apply-hud.ps1`。版本号或 build 变化后旧备份会自动作废，并在下次注入时重新生成。
- FreeCode 没有向渲染层暴露可靠的「当前打开的会话」状态，因此「当前会话」按以下顺序推断：`runningChats()` 中正在运行的会话 → `/api/session/active` → 最近活跃的会话。推断不符合预期时，用页签下方的下拉框手动切换；手动选择会在自动刷新后保留。
- 会话列表以客户端自己的会话索引为准（`recent()` 返回的 `chatSummaries[].title`，与 FreeCode 侧边栏标题一致），引擎 `/api/session` 列表只用于补齐索引里没有的会话，标题仍为空或只有占位 `New chat` 时显示「未命名会话」。客户端本地 IPC 会把结果包成 `{ _tag: "Success", value }` 或 `{ _tag: "Failure", error }`，HUD 会先解包；`runningChats()` 的运行中会话 ID 来自同一包装。由外部 Harness 运行的会话可能读不到引擎消息，此时会显示提示。`/api/session/{id}` 目前只用于补充标题/Agent/时间（引擎可能返回空的 `data`），标题缺失时回退到会话列表中的标题。
- 当前会话最多读取 40 页消息（8000 条），超出或中途某页失败时会在会话页提示「部分消息未能读取，当前显示的是已读取部分」。
- FreeCode 账号额度依赖客户端已登录账号；未登录时显示「未读取到 FreeCode 额度信息」，其他读取错误会直接显示错误码。账号接口返回的「账号累计」是云端记录的历史总量，与本机引擎统计的全量 Token 口径不同，两者不要求相等。
- 引擎没有记录推理或缓存 Token 的会话会如实显示 0，而不是按估算填充。实测本机 FreeCode 引擎（`opencode.db` 与 `/api/experimental/session/stats`）对所有会话返回的 `tokens.reasoning`、`tokens.cache.read`、`tokens.cache.write` 三项均为 0，因此推理、缓存读、缓存写都会显示为 0，页头显示「无缓存记录」；这是引擎侧的数据，不是悬浮窗漏读。引擎开始上报这些字段后无需改动即可显示真实数值。
- 每日用量热力图需要为近 16 周（112 天，多数为空日）各发一次只读统计请求，首次打开本月页时会有短暂的「正在读取…」；读取失败的日子在悬停提示与标题合计中按 0 计入，并在图下方提示失败天数。
- 输出速度是估算值：`streamed - created` 包含首 token 前的等待，也不扣除工具调用等停顿；超过 15 分钟或不足 0.25 秒的轮次不计入，正在生成、尚未写入 `streamed` 的一轮要到下一次刷新后才会计入。历史会话较多时，首次扫描会在后台发出多次只读消息请求（每个会话通常每个刷新周期 1 页），完成后卡片自动更新。模型行与本月柱状图共用同一份记录，某个会话扫描失败时这些位置都会按已保留的旧数据计算并同时提示失败会话数。
- 「各对话额度消耗」只统计会话列表返回的最近 50 个会话（按最近更新倒序），更早的会话不会进入排行；排行里的 Token 与成本是整个会话的累计值，不是本月区间内的用量，所以各行之和与本月卡片合计不相等。子会话（子代理）不计入排行。
- 「本次重置」按固定 24 小时窗口从 `resetsAt` 回推上次重置时刻，再向统计接口查询累计用量；`resetsAt` 缺失或无效时该行显示「—」。如果 FreeCode 服务端的实际重置节律不是 24 小时，累计起点可能有偏差，此时以每日额度本身的「已用」与「重置于」为准。
- 「本日 / 本月」按 UTC+08:00（`Asia/Shanghai`）划分，与参考插件保持一致，不随系统时区变化。
- 默认风格的 `Public Sans` / `Paper Mono` 字体由 FreeCode 客户端自身样式表全局注册（悬浮窗读取宿主页面的字体），在脱离客户端的测试页或客户端更换字体名时会回退到系统字体，不影响功能。风格只作用于悬浮窗自身，不改动客户端界面。
- 界面渲染与交互已在静态测试页中用虚构数据验证；实际引擎字段的首次端到端验证需要重启 FreeCode 后查看。若页签提示读取失败，请把 `%TEMP%\freecode-usage-hud.log` 的内容反馈出来以便修正字段映射。

## 文件说明

| 文件 | 说明 |
| --- | --- |
| `apply-hud.ps1` | 调用 `patch-usage-hud.cjs`：把 HUD 脚本（themes / core / ui）写入 `dist\hud\` 并注入 `main.cjs`、`preload.cjs`、`local.html` |
| `restore-hud.ps1` | 调用 `patch-usage-hud.cjs --restore`：移除受管代码块与 `dist\hud\` 脚本文件 |
| `patch-usage-hud.cjs` | 定位注入锚点、渲染受管代码块并注入 / 还原 `main.cjs`、`preload.cjs`、`local.html`；支持 `--restore` 与幂等重打；兼容压缩版与旧版可读版 `main.cjs` |
| `client-store.cjs` | 客户端读写层：识别 `resources\app.asar` / `resources\app` 两种布局，重建归档、同步 `freecode.exe` 完整性校验值、维护原始备份 |
| `hud\fcuh-themes.js` | HUD 风格注册表（FreeCode 原色 / 经典蓝 / 终端 / Claude 风格）：CSS 变量、字体栈、圆角、Logo 类型与色板，纯数据；最先加载 |
| `hud\fcuh-core.js` | 数据归一化、会话消息聚合、模型名映射、额度归一化、输出速度（轮次提取、增量扫描、按日与按模型汇总）、格式化、UTC+08:00 日期计算与中英文文案 |
| `hud\fcuh-ui.js` | 悬浮窗界面（Shadow DOM 隔离宿主样式）、风格应用与选择器、IPC 调用、速度记录与「本次重置」统计的加载和渲染 |

`client-store.cjs` 在首次修改前会把原始客户端文件备份到 `resources\fc-patch-backup\`（新版为 `app.asar` + `meta.json`，记录版本号、build 与原始校验值；旧版为 `app\` 目录），备份只在版本号与 build 都与当前客户端一致时才会复用或用于还原。HUD 的还原以 `freecode-usage-hud:start/end` 标记为准，因此不依赖备份文件是否过期。

## 致谢与许可

- 界面布局、统计指标与额度展示方式参考了同一作者的 [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud)；本仓库针对 FreeCode 的数据通道和页面结构重新实现，不含 Rune 组件。
- 本项目与 FreeCode 官方无关，按 MIT License 发布，详见 [LICENSE](LICENSE)。
- Claude 风格的配色与字体分工参考 Anthropic 公布的品牌色板（Clay / Slate / Ivory / Oat）及 Claude 官方设计指南的明暗 token（`https://claude.com/docs/connectors/building/mcp-apps/design-guidelines`）；字体栈仅按名称引用 Anthropic 的 Web 字体，这些字体是 Anthropic 的专有字体，不随本项目分发。Anthropic、Claude 是其各自权利人的商标，本项目与 Anthropic 无关联。