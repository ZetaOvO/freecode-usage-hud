param(
  [string]$InstallDir = "$env:LOCALAPPDATA\Programs\freecode"
)

$ErrorActionPreference = "Stop"

$scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$patcher = Join-Path $scriptDir "patch-usage-hud.cjs"
$appDir = Join-Path $InstallDir "resources\app"
$distDir = Join-Path $appDir "dist"
$desktopDir = Join-Path $appDir "desktop"

if (-not (Test-Path $distDir)) {
  throw "未找到 FreeCode 资源目录: $distDir。请确认安装路径，或用 -InstallDir 指定。"
}
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  throw "未找到 Node.js。请先安装 Node.js 并确保 node 在 PATH 中，然后重新运行本脚本。"
}
if (-not (Test-Path $patcher)) {
  throw "未找到补丁脚本: $patcher。请从插件仓库目录运行本脚本。"
}

& node $patcher $InstallDir "--restore"
if ($LASTEXITCODE -ne 0) {
  throw "patch-usage-hud.cjs 执行失败 (exit $LASTEXITCODE)"
}

$dirs = @(
  (Join-Path $distDir "hud"),
  (Join-Path $distDir ".hud-backup"),
  (Join-Path $desktopDir ".hud-backup")
)
foreach ($dir in $dirs) {
  if (Test-Path $dir) {
    Remove-Item -Path $dir -Recurse -Force
    Write-Host "[删除] $dir" -ForegroundColor Green
  }
}

Write-Host ""
Write-Host "Usage HUD 已卸载，请完全退出并重新启动 FreeCode 客户端。" -ForegroundColor Cyan
Write-Host "汉化包不受影响；如需恢复英文界面，请另行运行汉化包目录中的 restore-en.ps1。" -ForegroundColor Gray