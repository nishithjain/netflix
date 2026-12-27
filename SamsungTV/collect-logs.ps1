param(
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [string]$OutFile = "samsungtv-log-$(Get-Date -Format 'yyyyMMdd-HHmmss').txt"
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

if (-not (Test-Path $SdbExe)) { throw "sdb not found" }
if ($TvIp) {
    & $SdbExe connect "${TvIp}:26101" 2>$null | Out-Null
}

$outPath = Join-Path $ProjectRoot $OutFile
Write-Host "Collecting dlog to $outPath (Ctrl+C to stop after repro)..."
& $SdbExe dlog > $outPath