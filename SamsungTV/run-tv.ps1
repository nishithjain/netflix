param(
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [Parameter(Mandatory = $false)]
    [string]$DeviceName = $env:TIZEN_TARGET_DEVICE,
    [string]$AppId = ''
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
Assert-TizenCli

if (-not $AppId) {
    [xml]$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $ProjectRoot 'config.xml')
    $app = $manifest.SelectSingleNode("/*[local-name()='widget']/*[local-name()='application' and namespace-uri()='http://tizen.org/ns/widgets']")
    if (-not $app) { throw 'No tizen:application in config.xml' }
    $AppId = $app.GetAttribute('id')
    if (-not $AppId) { throw 'No application ID in config.xml' }
}

$deviceArgs = Get-TargetArguments -DeviceName $DeviceName -TvIp $TvIp
Write-Host "Launching $AppId"
& $TizenCli run @deviceArgs -p $AppId
if ($LASTEXITCODE -ne 0) {
    Write-Host "Launch failed. Install first: .\install-tv.ps1" -ForegroundColor Red
    exit $LASTEXITCODE
}