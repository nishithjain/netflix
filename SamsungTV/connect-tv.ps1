param(
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [int]$Port = 26101
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

if (-not $TvIp) {
    throw "Set -TvIp or SAMSUNG_TV_IP. Enable Developer Mode on TV and note the IP."
}

Assert-TizenCli
if (-not (Test-Path $SdbExe)) { throw "sdb not found" }

$target = "${TvIp}:${Port}"
Write-Host "Connecting sdb to $target ..."
& $SdbExe disconnect 2>$null | Out-Null
& $SdbExe connect $target
if ($LASTEXITCODE -ne 0) {
    Write-Host "Connection failed. Check TV Developer Mode, same subnet, firewall." -ForegroundColor Red
    exit 1
}
Write-Host "Devices:"
& $SdbExe devices