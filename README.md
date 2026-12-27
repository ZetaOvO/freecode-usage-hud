# FreeCode Usage HUD

参考 [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud) 的界面与信息架构，为 **FreeCode 桌面客户端** 适配的 Token 用量悬浮窗。

悬浮窗出现在本地窗口右下角，可拖动、可收起为胶囊。展开后提供四个页签：

| 页签 | 内容 |
| --- | --- |
| 当前会话 | 当前对话的 Token 构成、缓存命中率、成本、工具调用次数与成功率；可在下拉框切换其他会话 |
| 本日 | 今天 00:00 至现在的 Token、成本、会话/子代理/提示词/步骤、工具调用与模型用量 |
| 本月 | 本月累计；额外显示每日活跃度柱状图与订阅额度消耗（每月/每周/5 小时滚动窗口 + 预算） |
| 全部时间 | 全部历史累计 |

- 界面语言跟随客户端语言（中文优先，回退英文），明暗主题跟随本地窗口背景自动切换。
- 每 30 秒自动刷新；收起为胶囊时约 2 分钟刷新一次。
- 点击标题栏的 `↻` 可手动刷新，`—` 收起为胶囊；焦点在悬浮窗内时按 `Esc` 也可收起。

## 为什么是注入式适配

FreeCode 目前的插件体系只支持 Agent Plugins（skills + MCP servers），**没有 OpenCode Desktop V2 的 Rune GUI 插件接口**，不能直接安装 `plugin.toml` + 进程内 Rune 组件。因此本项目沿用汉化包 `freecode-zh-cn` 的思路，对已安装的客户端做可还原的注入：

1. `patch-usage-hud.cjs` 在 `resources\app\desktop\main.cjs` 中注册只读 IPC `local:usage-hud`，在 `preload.cjs` 中暴露 `window.localFreecode.usageHud({ path })`。
2. `apply-hud.ps1` 把 `hud\fcuh-core.js`、`hud\fcuh-ui.js` 复制到 `dist\hud\`，并在 `dist\local.html` 的 `</body>` 前注入两个 `<script>` 标签（满足页面 CSP 的 `script-src 'self'`）。
3. 悬浮窗通过 IPC 让主进程用已有的 `runtime.api('GET', path)` 读取本机引擎，不直接访问网络或引擎端口。

主进程只放行以下只读路径，其他路径一律拒绝：

- `/api/experimental/session/stats`
- `/api/experimental/usage/limits`
- `/api/session`、`/api/session/active`、`/api/session/{id}`、`/api/session/{id}/message`

## 环境要求

- Windows 版 FreeCode 桌面客户端，默认安装路径 `%LOCALAPPDATA%\Programs\freecode`。
- Node.js（与汉化包相同，补丁脚本需要 `node` 在 `PATH` 中）。
- 当前适配对应 `0.1.0-rc.2038` 的客户端文件结构。客户端升级后如果注入锚点变化，脚本会报错停止，不会写入半成品。

## 安装与卸载

在 PowerShell 中进入本项目目录：

```powershell
# 安装（或更新到本仓库当前版本）
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1

# 卸载 HUD（不影响汉化包）
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1
```

安装完成后需**完全退出 FreeCode（包括托盘/后台进程）再重新启动**，悬浮窗才会出现。脚本会处理重复运行；更新版本后重新执行 `apply-hud.ps1` 即可替换受管代码块。

客户端不在默认位置时，用 `-InstallDir` 指定：

```powershell
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1 -InstallDir "D:\Apps\freecode"
powershell -ExecutionPolicy Bypass -File .\restore-hud.ps1 -InstallDir "D:\Apps\freecode"
```

## 与汉化包一起使用

- 推荐顺序：**先运行汉化包的 `apply-zh.ps1`，再运行 `apply-hud.ps1`**。
- 汉化包的 `apply-zh.ps1` 可以重复运行；它不会移除 HUD 注入块。
- 汉化包的 `restore-en.ps1` 会用原始备份覆盖 `local.html` 和 `main.cjs`，HUD 的注入也会一并被覆盖掉（不会留下坏掉的脚本引用）。恢复英文后如果仍想要 HUD，重新运行一次 `apply-hud.ps1` 即可。
- 只卸载 HUD 请用 `restore-hud.ps1`，它只移除 HUD 的受管代码块、脚本文件和备份目录，不触碰汉化内容。

## 数据、隐私与诊断日志

- **只读本机引擎**：HUD 只发送 `GET` 请求，不修改会话、提示词、模型或任何配置。
- **不访问外部服务**：`fcuh-core.js` / `fcuh-ui.js` 不包含 `fetch`、`XMLHttpRequest`、WebSocket 或任何远程地址；数据只从 `window.localFreecode.usageHud` 取得。
- **诊断日志**：为了在接口字段与预期不一致时定位问题，注入的主进程代码会把少量诊断信息追加到 `%TEMP%\freecode-usage-hud.log`（即 `os.tmpdir()`，最多保留 40 行）。日志包含请求路径、HTTP 状态、耗时、错误信息，以及每类请求首次成功时的响应字段结构（字段名与类型，不含字段值）；失败时可能附带最多 240 字符的引擎错误响应片段，不记录会话正文。可随时删除该文件，不影响使用。

## 已知限制

- 本项目是**非官方注入式适配**，不是 FreeCode 官方插件；FreeCode 自动更新可能覆盖 `resources\app` 下的文件，更新后需要重新运行 `apply-hud.ps1`。
- FreeCode 没有向渲染层暴露可靠的「当前打开的会话」状态，因此「当前会话」按以下顺序推断：`runningChats()` 中正在运行的会话 → `/api/session/active` → 最近活跃的会话。推断不符合预期时，用页签下方的下拉框手动切换；手动选择会在自动刷新后保留。
- 会话列表合并自 `recent()` 的项目/聊天摘要与引擎 `/api/session` 列表；由外部 Harness 运行的会话可能读不到引擎消息，此时会显示提示。
- 订阅额度卡片依赖 `/api/experimental/usage/limits` 的返回；当前账号或套餐没有返回额度信息时，会显示「当前账号未返回订阅额度信息」。
- 「本日 / 本月」按 UTC+08:00（`Asia/Shanghai`）划分，与参考插件保持一致，不随系统时区变化。
- 界面渲染与交互已在静态测试页中用虚构数据验证；实际引擎字段的首次端到端验证需要重启 FreeCode 后查看。若页签提示读取失败，请把 `%TEMP%\freecode-usage-hud.log` 的内容反馈出来以便修正字段映射。

## 文件说明

| 文件 | 说明 |
| --- | --- |
| `apply-hud.ps1` | 复制 HUD 脚本到 `dist\hud\`，并调用 `patch-usage-hud.cjs` 注入 |
| `restore-hud.ps1` | 移除受管代码块、`dist\hud\` 与 `.hud-backup\` 备份目录 |
| `patch-usage-hud.cjs` | 注入 / 还原 `main.cjs`、`preload.cjs`、`local.html`；支持 `--restore` 与幂等重打 |
| `hud\fcuh-core.js` | 数据归一化、格式化、UTC+08:00 日期计算与中英文文案 |
| `hud\fcuh-ui.js` | 悬浮窗界面（Shadow DOM 隔离宿主样式）与 IPC 调用 |

`patch-usage-hud.cjs` 首次注入前会把原文件备份到 `desktop\.hud-backup\` 和 `dist\.hud-backup\`；还原以 `freecode-usage-hud:start/end` 标记为准，因此不依赖备份文件是否过期。

## 致谢与许可

- 界面布局、统计指标与额度展示方式参考了同一作者的 [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud)；本仓库针对 FreeCode 的数据通道和页面结构重新实现，不含 Rune 组件。
- 本项目与 FreeCode 官方无关，按 MIT License 发布，详见 [LICENSE](LICENSE)。