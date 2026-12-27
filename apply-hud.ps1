param(
  [string]$InstallDir = "$env:LOCALAPPDATA\Programs\freecode"
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$hudSourceDir = Join-Path $scriptDir "hud"
$patcher = Join-Path $scriptDir "patch-usage-hud.cjs"
$appDir = Join-Path $InstallDir "resources\app"
$distDir = Join-Path $appDir "dist"
$hudTargetDir = Join-Path $distDir "hud"
$hudFiles = @("fcuh-themes.js", "fcuh-core.js", "fcuh-ui.js")

if (-not (Test-Path $distDir)) {
  throw "未找到 FreeCode 资源目录: $distDir。请确认安装路径，或用 -InstallDir 指定。"
}
if (-not (Test-Path $patcher)) {
  throw "未找到补丁脚本: $patcher"
}
foreach ($name in $hudFiles) {
  $source = Join-Path $hudSourceDir $name
  if (-not (Test-Path $source)) {
    throw "未找到 HUD 脚本: $source"
  }
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "未找到 Node.js。请先安装 Node.js 并确保 node 在 PATH 中，然后重新运行本脚本。"
}

New-Item -ItemType Directory -Force -Path $hudTargetDir | Out-Null
foreach ($name in $hudFiles) {
  Copy-Item -Path (Join-Path $hudSourceDir $name) -Destination (Join-Path $hudTargetDir $name) -Force
}
Write-Host "[复制] hud\fcuh-themes.js, hud\fcuh-core.js, hud\fcuh-ui.js -> dist\hud\" -ForegroundColor Green

& node $patcher $InstallDir
if ($LASTEXITCODE -ne 0) {
  throw "patch-usage-hud.cjs 执行失败 (exit $LASTEXITCODE)"
}

Write-Host ""
Write-Host "Usage HUD 安装完成。请完全退出并重新启动 FreeCode 客户端，然后查看窗口右下角的悬浮窗。" -ForegroundColor Cyan
Write-Host "与汉化包一起使用时，请保持顺序：先运行 apply-zh.ps1，再运行 apply-hud.ps1。" -ForegroundColor Gray
Write-Host "卸载 HUD 请运行: .\restore-hud.ps1" -ForegroundColor Gray