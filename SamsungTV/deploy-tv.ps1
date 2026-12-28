# Build, sign, install and launch NetMirror TV on the configured physical Samsung TV.
param(
    [switch]$CheckOnly,
    [switch]$BuildOnly,
    [switch]$PackageOnly,
    [switch]$SkipBuild,
    [switch]$SkipLaunch,
    [switch]$Logs,
    [string]$TvIp,
    [string]$SecurityProfile,
    [string]$ConfigPath,
    [ValidateSet('Enabled','Disabled')]
    [string]$MouseMode = 'Enabled'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$started = Get-Date
$status = [ordered]@{
    Configuration = 'FAIL'; SDK = 'SKIPPED'; Certificate = 'SKIPPED'; 'TV Connection' = 'SKIPPED'
    Compatibility = 'SKIPPED'; Build = 'SKIPPED'; Signing = 'SKIPPED'; Installation = 'SKIPPED'; Launch = 'SKIPPED'
}
$logPath = $null
$serial = ''

function Set-Status([string]$Name, [string]$Value) { $status[$Name] = $Value }

try {
    Assert-DeployParameterSet -CheckOnly:$CheckOnly -BuildOnly:$BuildOnly -PackageOnly:$PackageOnly -SkipBuild:$SkipBuild -SkipLaunch:$SkipLaunch -Logs:$Logs
    $needTv = -not ($BuildOnly -or $PackageOnly)
    $needProfile = -not $BuildOnly
    $cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp -SecurityProfile $SecurityProfile `
        -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -BoundProfile:($PSBoundParameters.ContainsKey('SecurityProfile')) `
        -RequireTv:$needTv -RequireProfile:$needProfile -RequireSdk
    $cfg = Apply-DeployMode -Config $cfg -CheckOnly:$CheckOnly -BuildOnly:$BuildOnly -PackageOnly:$PackageOnly -SkipBuild:$SkipBuild -SkipLaunch:$SkipLaunch -Logs:$Logs
    $script:TizenCli = $cfg.TizenCli
    $script:SdbExe = $cfg.SdbExe
    Set-Status 'Configuration' 'PASS'

    if ($cfg.LogEnabled) {
        New-Item -ItemType Directory -Path $cfg.LogDirectory -Force | Out-Null
        Remove-OldDeployLogs -Directory $cfg.LogDirectory -RetentionDays $cfg.RetentionDays
        $logPath = Join-Path $cfg.LogDirectory ('deploy-{0}.log' -f $started.ToString('yyyyMMdd-HHmmss'))
        Start-Transcript -LiteralPath $logPath -Force | Out-Null
    }

    $targetLabel = if ($BuildOnly) { 'Build only' } elseif ($PackageOnly) { 'Package only' } elseif ($CheckOnly) { 'Check only' } else { 'Physical Samsung TV' }
    Write-DeployBanner -Config $cfg -TargetLabel $targetLabel -MouseMode $MouseMode

    Write-Host '[1/9] Validating configuration' -ForegroundColor Cyan
    Write-Host '[2/9] Checking Tizen SDK' -ForegroundColor Cyan
    if (-not (Test-Path -LiteralPath $cfg.TizenCli)) { throw "Tizen CLI not found at $($cfg.TizenCli)" }
    if (($cfg.Install -or $needTv) -and -not (Test-Path -LiteralPath $cfg.SdbExe)) { throw "sdb not found at $($cfg.SdbExe)" }
    $version = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('version')
    Write-Host $version.Output.Trim()
    Set-Status 'SDK' 'PASS'

    Write-Host '[3/9] Checking certificate profile' -ForegroundColor Cyan
    if ($cfg.Sign -or ($CheckOnly -and $cfg.SecurityProfile)) {
        if (-not (Test-SecurityProfile $cfg.SecurityProfile)) {
            throw @"
Security profile '$($cfg.SecurityProfile)' was not found.
Create it in Tizen Studio: Tools → Certificate Manager → Samsung → TV.
Add this physical TV's DUID to the Samsung distributor certificate (public privilege).
A generic Tizen distributor certificate is not accepted by Samsung TVs.
DUID authorization has not been verified from this computer.
"@
        }
        Write-Host "Profile '$($cfg.SecurityProfile)' is installed."
        Write-Host 'DUID authorization: UNKNOWN. Confirm the TV appears on the Samsung distributor certificate before the first install.' -ForegroundColor Yellow
        Set-Status 'Certificate' 'PASS'
    } else { Set-Status 'Certificate' 'SKIPPED' }

    Write-Host '[4/9] Connecting to Samsung TV' -ForegroundColor Cyan
    if ($needTv) {
        $connected = Connect-PhysicalSamsungTv -Config $cfg
        $serial = $connected.Serial
        Write-Host "Connected serial: $serial"
        Set-Status 'TV Connection' 'PASS'
        Write-Host '[5/9] Checking compatibility' -ForegroundColor Cyan
        $platform = Get-TvPlatformVersion -SdbPath $cfg.SdbExe -Serial $serial
        if (-not $platform) {
            Write-Host "TV platform version: UNKNOWN. config.xml requires Tizen $($cfg.App.RequiredVersion) or newer." -ForegroundColor Yellow
            Set-Status 'Compatibility' 'UNKNOWN'
        } else {
            $ok = Test-TizenVersionCompatible -Actual $platform -Required $cfg.App.RequiredVersion
            if ($ok -eq $false) { throw "TV platform $platform is older than required Tizen $($cfg.App.RequiredVersion). Installation was not started." }
            Write-Host "TV platform $platform meets required $($cfg.App.RequiredVersion)."
            Set-Status 'Compatibility' 'PASS'
        }
    } else {
        Write-Host 'TV connection is not required for this command.'
        Write-Host '[5/9] Checking compatibility' -ForegroundColor Cyan
    }

    Write-Host '[6/9] Building application' -ForegroundColor Cyan
    if ($cfg.Build) {
        & "$PSScriptRoot\build.ps1" -MouseMode $MouseMode
        if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "build.ps1 exited with $LASTEXITCODE" }
        Set-Status 'Build' 'PASS'
    } elseif ($cfg.Sign -or $cfg.Install) {
        Assert-ExistingBuildOutput -BuildResult $cfg.BuildResult
        Assert-BuildMouseMode -BuildResult $cfg.BuildResult -MouseMode $MouseMode
        Write-Host 'Using the existing .buildResult.'
        Set-Status 'Build' 'SKIPPED'
    }

    Write-Host '[7/9] Signing package' -ForegroundColor Cyan
    if ($cfg.Sign) {
        if (-not (Test-SecurityProfile $cfg.SecurityProfile)) { throw "Security profile '$($cfg.SecurityProfile)' was not found." }
        Push-Location $cfg.ProjectRoot
        try {
            $pack = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('package','-t','wgt','-s',$cfg.SecurityProfile,'--',$cfg.BuildResult)
            Write-Host $pack.Output
            if ($pack.ExitCode -ne 0) { throw "Signing failed with exit $($pack.ExitCode)." }
        } finally { Pop-Location }
        $wgt = Get-SingleWgt -BuildResult $cfg.BuildResult
        Assert-WgtIsSafe -WgtPath $wgt.FullName
        $validator = Join-Path $cfg.ProjectRoot 'scripts\validate_wgt.py'
        if (Get-Command python -ErrorAction SilentlyContinue) {
            & python $validator $wgt.FullName --mouse (ConvertTo-MouseSupportValue $MouseMode)
            if ($LASTEXITCODE -ne 0) { throw 'WGT validation failed.' }
        }
        Set-Status 'Signing' 'PASS'
    }

    Write-Host '[8/9] Installing application' -ForegroundColor Cyan
    if ($cfg.Install) {
        if (-not $serial) { throw 'Installation requires the connected TV serial.' }
        $wgt = Get-SingleWgt -BuildResult $cfg.BuildResult
        Assert-WgtIsSafe -WgtPath $wgt.FullName
        Install-StagedWidget -Config $cfg -Serial $serial -WgtPath $wgt.FullName
        if ($cfg.VerifyInstallation) {
            $present = Test-AppInstalled -Config $cfg -Serial $serial
            if ($present -eq $false) { throw "Install finished but package $($cfg.App.Package) was not listed." }
            if ($null -eq $present) { Write-Host 'Installation list check: UNKNOWN' -ForegroundColor Yellow }
        }
        Set-Status 'Installation' 'PASS'
    }

    Write-Host '[9/9] Launching application' -ForegroundColor Cyan
    if ($cfg.Launch) {
        $ran = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('run','-s',$serial,'-p',$cfg.App.Id)
        Write-Host $ran.Output
        if ($ran.ExitCode -ne 0) { throw "Launch failed with exit $($ran.ExitCode)." }
        Set-Status 'Launch' 'PASS'
    }
    if ($cfg.CollectLogs -and $serial) {
        $runtime = Join-Path $cfg.LogDirectory ('runtime-{0}.log' -f (Get-Date -Format 'yyyyMMdd-HHmmss'))
        $dump = Invoke-NativeCommand -FilePath $cfg.SdbExe -CommandArguments @('-s',$serial,'dlog','-d','-t','200')
        Set-Content -LiteralPath $runtime -Value $dump.Output -Encoding UTF8
        Write-Host "Runtime log: $runtime"
    }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    if ($status['SDK'] -eq 'SKIPPED' -and $status['Configuration'] -eq 'PASS') { Set-Status 'SDK' 'FAIL' }
    elseif ($status['SDK'] -eq 'PASS' -and $status['Certificate'] -eq 'SKIPPED' -and -not $BuildOnly) { Set-Status 'Certificate' 'FAIL' }
    $failed = $false
    foreach ($key in @($status.Keys)) { if ($status[$key] -eq 'FAIL') { $failed = $true } }
    if (-not $failed) {
        if ($status['Build'] -eq 'SKIPPED' -and $cfg -and $cfg.Build) { Set-Status 'Build' 'FAIL' }
        elseif ($status['Signing'] -eq 'SKIPPED' -and $cfg -and $cfg.Sign) { Set-Status 'Signing' 'FAIL' }
        elseif ($status['Installation'] -eq 'SKIPPED' -and $cfg -and $cfg.Install) { Set-Status 'Installation' 'FAIL' }
        elseif ($status['Launch'] -eq 'SKIPPED' -and $cfg -and $cfg.Launch) { Set-Status 'Launch' 'FAIL' }
        elseif ($status['TV Connection'] -eq 'SKIPPED' -and $cfg -and -not ($BuildOnly -or $PackageOnly)) { Set-Status 'TV Connection' 'FAIL' }
        else { Set-Status 'Configuration' 'FAIL' }
    }
    $script:DeployFailed = $true
} finally {
    Write-DeploySummary -Status $status -Elapsed ((Get-Date) - $started)
    if ($logPath) {
        try { Stop-Transcript | Out-Null } catch { }
        Write-Host "Deployment log: $logPath"
    }
}

if ($script:DeployFailed) { exit 1 }
exit 0
