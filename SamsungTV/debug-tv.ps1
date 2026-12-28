# Connect a physical Samsung TV and print the Web Inspector address.
# Uses config\tv-config.json. Does not install, uninstall, or collect page data.
param(
    [string]$TvIp,
    [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp `
    -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -RequireTv -RequireSdk
$script:SdbExe = $cfg.SdbExe
Write-Host "SamsungTV debug" -ForegroundColor Cyan
Write-Host "Application: $($cfg.App.Id)"
Write-Host "SDK: $($cfg.SdkPath)"
Write-Host "TV: $($cfg.TvIp):$($cfg.Port)"
Write-Host "Run this on the computer that can reach the television. It selects only the configured physical TV."
Write-Host "This script reads only this computer's config\tv-config.json."

$open = Test-TcpEndpoint -Ip $cfg.TvIp -Port $cfg.Port -TimeoutSeconds $cfg.TimeoutSec
if (-not $open) {
    Write-Host "TCP $($cfg.TvIp):$($cfg.Port) did not open." -ForegroundColor Red
    Write-Host "On the TV, Developer Mode must be on and Host PC IP must be this computer's current IPv4 address."
    Write-Host "A config file edited on another computer does not apply to this one."
    exit 2
}

$connected = Connect-PhysicalSamsungTv -Config $cfg
if ($connected.Serial -match '^(emulator-\d+|T-\d|T-samsung)') {
    Write-Host "Refusing emulator serial $($connected.Serial). Configure the physical TV address." -ForegroundColor Red
    exit 2
}
Write-Host "Connected: $($connected.Serial)" -ForegroundColor Green
$debug = Invoke-NativeCommand -FilePath $cfg.SdbExe -CommandArguments @('-s', $connected.Serial, 'shell', '0', 'debug', $cfg.App.Id)
Write-Host $debug.Output
if ($debug.Output -match ':(\d+)') {
    $port = $Matches[1]
    Invoke-NativeCommand -FilePath $cfg.SdbExe -CommandArguments @('-s', $connected.Serial, 'forward', "tcp:$port", "tcp:$port") | Out-Null
    Write-Host "Web Inspector: http://127.0.0.1:$port" -ForegroundColor Green
    Write-Host "Open that address in Chrome on this computer. Do not copy cookies, passwords, or tokens from the inspector."
} else {
    Write-Host "The TV did not report an inspector port. In Tizen Studio use Tools, Web Inspector, and select NetMirror TV." -ForegroundColor Yellow
}
