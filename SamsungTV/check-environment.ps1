param(
    [string]$SecurityProfile = $env:TIZEN_SECURITY_PROFILE
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

Write-Host "NetMirror TV — Tizen environment check" -ForegroundColor Cyan
Write-Host "Project: $ProjectRoot"

try { Assert-TizenCli; Write-Host "[OK] Tizen CLI: $TizenCli" -ForegroundColor Green }
catch { Write-Host "[FAIL] $($_.Exception.Message)" -ForegroundColor Red; exit 1 }

if (Test-Path $SdbExe) { Write-Host "[OK] sdb: $SdbExe" -ForegroundColor Green }
else { Write-Host "[WARN] sdb missing — TV deploy will fail" -ForegroundColor Yellow }

$ver = & $TizenCli version 2>&1
Write-Host "CLI version: $ver"

Write-Host "`nSecurity profiles:" -ForegroundColor Cyan
$profiles = Get-SecurityProfiles
Write-Host $profiles

if ($SecurityProfile) {
    if (Test-SecurityProfile $SecurityProfile) {
        Write-Host "[OK] Profile '$SecurityProfile' exists" -ForegroundColor Green
    } else {
        Write-Host "[FAIL] Profile '$SecurityProfile' not found. Create it in Certificate Manager (Samsung TV)." -ForegroundColor Red
        Write-Host "  Tizen Studio → Tools → Certificate Manager → Samsung → TV"
        exit 2
    }
} else {
    if ($profiles -match '\[Profile Name\]\s+\[Active\]' -and $profiles -notmatch '\S+\s+\*') {
        Write-Host "[WARN] No Samsung TV security profile configured (emulator sign only)." -ForegroundColor Yellow
    }
}

Write-Host "`nConnected devices (sdb):" -ForegroundColor Cyan
try { Get-SdbDevices } catch { Write-Host $_.Exception.Message -ForegroundColor Yellow }

Write-Host "`nNode (for Playwright): $(node -v 2>$null)"
Write-Host "Done."