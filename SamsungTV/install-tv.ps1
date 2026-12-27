param(
    [Parameter(Mandatory = $false)]
    [string]$SecurityProfile = $env:TIZEN_SECURITY_PROFILE,
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [Parameter(Mandatory = $false)]
    [string]$DeviceName = $env:TIZEN_TARGET_DEVICE,
    [switch]$SkipBuild
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
Assert-TizenCli

if (-not $SkipBuild) {
    & "$PSScriptRoot\build.ps1"
}

if (-not $SecurityProfile) {
    Write-Host "[FAIL] -SecurityProfile or TIZEN_SECURITY_PROFILE required for physical TV install." -ForegroundColor Red
    Write-Host "Create a Samsung TV profile in Certificate Manager, then:"
    Write-Host "  .\check-environment.ps1 -SecurityProfile NetMirrorTV"
    exit 2
}
if (-not (Test-SecurityProfile $SecurityProfile)) {
    Write-Host "[FAIL] Profile '$SecurityProfile' not found." -ForegroundColor Red
    exit 2
}

if (-not (Test-Path $BuildResult)) {
    throw "Missing .buildResult — run .\build.ps1 first"
}

Write-Host "Packaging WGT (profile: $SecurityProfile)..." -ForegroundColor Cyan
Push-Location $ProjectRoot
try {
    & $TizenCli package -t wgt -s $SecurityProfile -- $BuildResult
    if ($LASTEXITCODE -ne 0) { throw "package failed" }
} finally {
    Pop-Location
}

$wgt = Get-ChildItem -Path $ProjectRoot -Filter '*.wgt' | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $wgt) { throw 'No .wgt file after package' }

$target = if ($DeviceName) { $DeviceName } elseif ($TvIp) { $TvIp } else { $null }
if (-not $target) {
    $devOut = Get-SdbDevices | Out-String
    if ($devOut -notmatch '(?m)^\S+\s+device') {
        Write-Host "[FAIL] No sdb device. Run .\connect-tv.ps1 -TvIp <TV_IP>" -ForegroundColor Red
        exit 3
    }
}

Write-Host "Installing $($wgt.Name) ..."
if ($target) {
    & $TizenCli install -n $wgt.FullName -t $target
} else {
    & $TizenCli install -n $wgt.FullName
}
if ($LASTEXITCODE -ne 0) {
    Write-Host "Install failed. Check certificate distributor matches TV, developer mode, and app signature." -ForegroundColor Red
    exit $LASTEXITCODE
}
Write-Host "[OK] Installed." -ForegroundColor Green