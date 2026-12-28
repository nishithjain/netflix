param(
    [string]$TvIp,
    [string]$DeviceName,
    [string]$AppId,
    [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp `
    -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -RequireTv:(-not $DeviceName) -RequireSdk
$script:TizenCli = $cfg.TizenCli
$script:SdbExe = $cfg.SdbExe
if (-not $AppId) { $AppId = $cfg.App.Id }
if ($DeviceName) {
    $ran = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('run','-t',$DeviceName,'-p',$AppId)
} else {
    $connected = Connect-PhysicalSamsungTv -Config $cfg
    $ran = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('run','-s',$connected.Serial,'-p',$AppId)
}
Write-Host $ran.Output
if ($ran.ExitCode -ne 0) { throw "Launch failed with exit $($ran.ExitCode). Install first with .\deploy-tv.ps1 or .\install-tv.ps1." }
Write-Host "[OK] Launched $AppId" -ForegroundColor Green
