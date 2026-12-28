param(
    [string]$TvIp,
    [int]$Port = 0,
    [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp -Port $Port `
    -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -BoundPort:($PSBoundParameters.ContainsKey('Port') -and $Port -ne 0) `
    -RequireTv -RequireSdk
$script:SdbExe = $cfg.SdbExe
$connected = Connect-PhysicalSamsungTv -Config $cfg
Write-Host "Connected: $($connected.Serial)" -ForegroundColor Green
Get-SdbDeviceLines -SdbPath $cfg.SdbExe | ForEach-Object { Write-Host $_ }
Write-Output $connected.Serial
