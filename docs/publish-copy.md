# 上传到新仓库的文案（待审阅）

> 本文件是上传到新仓库时的文案底稿。仓库已创建并推送：<https://github.com/ZetaOvO/freecode-usage-hud>（公开）。ABOUT 描述与 Topics 已按第 2、3 节填写；Release v0.3.0 已按第 5 节文案发布。README 已双语化（`README.md` 中文为默认，`README.en.md` 英文），截图位于 `assets/{zh,en}/{light,dark}/`。

## 1. 仓库名

- 首选：`freecode-usage-hud`（与本地目录、README 标题一致，一眼看出是给 FreeCode 用的用量 HUD）
- 备选：`freecode-hud`（更短，但以后如果加了别的小组件也不用改名）

## 2. GitHub 描述（About 栏的一句话）

中文：

> 为 FreeCode 桌面端打造的 Token 用量悬浮窗：读数只走本机引擎，默认 FreeCode 原色风格，可切换经典蓝 / 终端。

English：

> Read-only token usage overlay for the FreeCode desktop client — local engine only, FreeCode-branded by default, with Classic blue and Terminal styles.

## 3. Topics

`freecode` `usage-hud` `token-usage` `desktop-overlay` `electron` `windows` `local-first` `no-telemetry`

## 4. 首批提交信息

现有历史已经分了 4 个提交（`81872af` 初版 → `7fbeb30` 数据映射 → `869fb75` 热力图 → 本次风格系统），**直接保留历史推送**即可；如果更想以一个干净的初始提交开仓库，用下面的 squash 版本。

保留历史时，本次提交建议用：

```
feat: add swappable HUD styles with FreeCode brand theme
```

squash 成一个初始提交时：

```
feat: FreeCode Usage HUD — read-only token usage overlay for FreeCode desktop

- Hover panel with four tabs: current session, today, this month, all time
- Token breakdown, cost, cache hit rate, model list, account quotas (daily / promo / Ergo)
- Daily usage heatmap (last 16 weeks) and month-to-date activity bars on the Month tab
- Local-engine reads only (GET); IPC allow-list; no external requests, no telemetry
- Swappable HUD styles:`freecode` (default, FreeCode brand colors + Public Sans / Paper Mono + plate mark), `classic`, `terminal`
- Reversible injection via apply-hud.ps1 / restore-hud.ps1; Windows, FreeCode 0.1.0-rc.2038
```

## 5. Release 文案（建议 `v0.3.0`，首个公开版本）

标题：**FreeCode Usage HUD v0.3.0**

```markdown
第一个公开版本：一个只读的 Token 用量悬浮窗，注入到本机 FreeCode 桌面客户端里运行。

## 亮点

- **四个页签**：当前会话 / 本日 / 本月 / 全部时间，包含 Token 构成、缓存命中率、成本、模型用量、工具调用统计与额度消耗（FreeCode 账号每日额度、模型促销额度、Ergo 额度）。
- **本月每日用量热力图**：近 16 周（16 × 7）方格板 + 本月每日活跃度柱状图，悬浮格子看当日用量。
- **三套可切换 HUD 风格**（新）：标题栏点 ◐ 即换即存
  - **FreeCode 原色**（默认）——客户端同款纸墨配色、Public Sans + Paper Mono、双色板 `$` Logo、五段渐变条
  - **经典蓝**——HUD 早期的蓝灰外观
  - **终端**——freecode.sh 官网同款深色 + 青色强调、全等宽字体、大写页签
- **不伪造数据**：推理、缓存读、缓存写直接取引擎字段，不估算；实测引擎当前对这三项均返回 0，所以缓存读/写为 0 时显示中性的「无缓存记录」而不是红色 0%，推理如实显示 0。
- **只读、本机、可还原**：只向本机引擎发 GET，请求路径走主进程白名单；不访问外部服务、不发送遥测；`restore-hud.ps1` 一键回到安装前。

## 安装

需要 Windows 版 FreeCode（适配 0.1.0-rc.2038）和 Node.js（在 PATH 中）。

```powershell
git clone https://github.com/ZetaOvO/freecode-usage-hud freecode-usage-hud
cd freecode-usage-hud
powershell -ExecutionPolicy Bypass -File .\apply-hud.ps1
```

然后**完全退出 FreeCode（包括托盘/后台进程）再重新启动**，悬浮窗出现在本地窗口右下角。卸载：`restore-hud.ps1`。

## 已知限制

- 非官方注入式适配，FreeCode 自动更新后可能需要重新运行 `apply-hud.ps1`。
- 默认风格的 Public Sans / Paper Mono 由客户端样式表提供，缺失时回退系统字体。
- 实测当前引擎对所有会话返回的推理（reasoning）与缓存读/写字段均为 0，界面如实显示 0（缓存为 0 时页头显示中性的「无缓存记录」）。

完整说明见 README。本项目与 FreeCode 官方无关，按 MIT License 发布。
```

## 6. README 开头文案（可替换现有标题下第一段）

```markdown
# FreeCode Usage HUD

**为 FreeCode 桌面客户端打造的只读 Token 用量悬浮窗。** 默认 FreeCode 原色风格，可一键切换经典蓝 / 终端；只读本机引擎、不访问外部服务、可一键还原。

参考 [opencode-usage-hud](https://github.com/ZetaOvO/opencode-usage-hud) 的界面与信息架构，针对 FreeCode 的数据通道和页面结构重写（原生 JS，无构建步骤）。
```

## 7. 发布帖（论坛 / 社区短版）

```text
FreeCode Usage HUD v0.3.0 — 给 FreeCode 桌面端加一个 Token 用量悬浮窗

· 当前会话 / 本日 / 本月 / 全部时间四个页签，Token 构成、缓存命中率、模型用量、额度消耗一目了然
· 本月页有近 16 周每日用量热力图
· 默认 FreeCode 原色外观，还能换经典蓝和终端风
· 只读本机引擎，不联网、不埋点，restore 脚本一键还原

Windows + Node.js，apply-hud.ps1 安装后完全退出重启 FreeCode 即可。
仓库：https://github.com/ZetaOvO/freecode-usage-hud
```

## 8. 上传前检查清单

- [x] 仓库内没有密钥、令牌、账号信息（当前仓库只含脚本、样式、双语 README、LICENSE、`assets/` 截图与本文案）
- [ ] `apply-hud.ps1` / `restore-hud.ps1` 保持 UTF-8 BOM + CRLF（Windows PowerShell 5.1 读中文需要）
- [ ] `hud\` 三个脚本无 `fetch` / `XMLHttpRequest` / 远程地址
- [ ] 选择仓库可见性（公开 / 私有）后再添加远程并推送
- [ ] 需要的话在 GitHub 仓库设置里填第 2、3 节的描述和 Topics，并发布第 5 节的 Release
