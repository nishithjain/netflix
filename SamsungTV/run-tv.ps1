param(
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [Parameter(Mandatory = $false)]
    [string]$DeviceName = $env:TIZEN_TARGET_DEVICE,
    [string]$AppId = 'N8tMirr0r.SamsungTV'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
Assert-TizenCli

$target = if ($DeviceName) { $DeviceName } else { $TvIp }
if (-not $target) {
    throw "Set -TvIp / SAMSUNG_TV_IP or -DeviceName from sdb devices"
}

Write-Host "Launching $AppId on $target"
& $TizenCli run -p $AppId -t $target
if ($LASTEXITCODE -ne 0) {
    Write-Host "Launch failed. Install first: .\install-tv.ps1" -ForegroundColor Red
    exit $LASTEXITCODE
}