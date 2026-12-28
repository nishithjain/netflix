param(
    [string]$TvIp,
    [string]$ConfigPath,
    [string]$OutFile
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp `
    -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -RequireTv -RequireSdk
$script:SdbExe = $cfg.SdbExe
New-Item -ItemType Directory -Path $cfg.LogDirectory -Force | Out-Null
Remove-OldDeployLogs -Directory $cfg.LogDirectory -RetentionDays $cfg.RetentionDays
if (-not $OutFile) { $OutFile = Join-Path $cfg.LogDirectory ('runtime-{0}.log' -f (Get-Date -Format 'yyyyMMdd-HHmmss')) }
elseif (-not [System.IO.Path]::IsPathRooted($OutFile)) { $OutFile = Join-Path $cfg.ProjectRoot $OutFile }
$connected = Connect-PhysicalSamsungTv -Config $cfg
Write-Host "Collecting dlog from $($connected.Serial) to $OutFile"
Write-Host 'Press Ctrl+C after reproducing the issue. Passwords and tokens are not added by this script.'
& $cfg.SdbExe -s $connected.Serial dlog | Out-File -FilePath $OutFile -Encoding utf8
