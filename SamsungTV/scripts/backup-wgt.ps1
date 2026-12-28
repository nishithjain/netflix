# Copy the single signed WGT from .buildResult into releases/ without overwriting prior backups.
param(
    [string]$Label = ''
)
$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\tizen-config.ps1"
$wgts = @(Get-ChildItem -LiteralPath $BuildResult -File -Filter '*.wgt' -ErrorAction SilentlyContinue)
if ($wgts.Count -ne 1) {
    Write-Host "[FAIL] Expected exactly one WGT in $BuildResult" -ForegroundColor Red
    exit 2
}
$releases = Join-Path $ProjectRoot 'releases'
New-Item -ItemType Directory -Path $releases -Force | Out-Null
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$suffix = if ($Label) { "-$Label" } else { '' }
$destName = 'NetMirrorTV-' + $stamp + $suffix + '.wgt'
$dest = Join-Path $releases $destName
Copy-Item -LiteralPath $wgts[0].FullName -Destination $dest
Write-Host "[OK] Backup: $dest" -ForegroundColor Green