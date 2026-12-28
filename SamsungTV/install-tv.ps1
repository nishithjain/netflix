# SamsungTV installer. Keep this file in the project folder beside build.ps1.
# -SkipBuild reuses .buildResult and signs a new WGT.
# -UseExistingPackage installs the single WGT already there, without signing it again.
# -DeviceName is only for an explicitly named emulator target. It is not read from the environment.
param(
    [Parameter(Mandatory = $false)]
    [string]$SecurityProfile,
    [Parameter(Mandatory = $false)]
    [string]$TvIp,
    [Parameter(Mandatory = $false)]
    [string]$DeviceName,
    [string]$ConfigPath,
    [switch]$SkipBuild,
    [switch]$UseExistingPackage
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$physical = -not $DeviceName
if ($UseExistingPackage -and $PSBoundParameters.ContainsKey('SecurityProfile')) {
    throw 'UseExistingPackage uses the existing signature. Omit -SecurityProfile or remove -UseExistingPackage to sign again.'
}
$cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp -SecurityProfile $SecurityProfile `
    -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -BoundProfile:($PSBoundParameters.ContainsKey('SecurityProfile')) `
    -RequireTv:$physical -RequireProfile:(-not $UseExistingPackage) -RequireSdk
$script:TizenCli = $cfg.TizenCli
$script:SdbExe = $cfg.SdbExe

if (-not $UseExistingPackage) {
    if (-not $SkipBuild) { & "$PSScriptRoot\build.ps1" }
    else { Assert-ExistingBuildOutput -BuildResult $cfg.BuildResult }
    if (-not (Test-SecurityProfile $cfg.SecurityProfile)) {
        throw "Profile '$($cfg.SecurityProfile)' was not found. Create a Samsung TV profile in Certificate Manager and add the TV DUID. DUID authorization has not been verified."
    }
    Push-Location $cfg.ProjectRoot
    try {
        $pack = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('package','-t','wgt','-s',$cfg.SecurityProfile,'--',$cfg.BuildResult)
        Write-Host $pack.Output
        if ($pack.ExitCode -ne 0) { throw "package failed with exit $($pack.ExitCode)" }
    } finally { Pop-Location }
} elseif (-not (Test-Path -LiteralPath $cfg.BuildResult -PathType Container)) {
    throw 'Missing .buildResult. Build and sign once before using -UseExistingPackage.'
}

$wgt = Get-SingleWgt -BuildResult $cfg.BuildResult
Assert-WgtIsSafe -WgtPath $wgt.FullName
if ($physical) {
    $connected = Connect-PhysicalSamsungTv -Config $cfg
    Install-StagedWidget -Config $cfg -Serial $connected.Serial -WgtPath $wgt.FullName
} else {
    if (Test-EmulatorSerial $DeviceName) { Write-Host "Using explicit emulator target $DeviceName" }
    Install-StagedWidget -Config $cfg -TargetName $DeviceName -WgtPath $wgt.FullName
}
Write-Host '[OK] Installed.' -ForegroundColor Green
