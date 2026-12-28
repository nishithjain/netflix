# SamsungTVFixed installer. Keep this file in the project folder beside build.ps1.
# -SkipBuild reuses .buildResult and signs a new WGT.
# -UseExistingPackage installs the single WGT already there, without signing it again.
param(
    [Parameter(Mandatory = $false)]
    [string]$SecurityProfile = $env:TIZEN_SECURITY_PROFILE,
    [Parameter(Mandatory = $false)]
    [string]$TvIp = $env:SAMSUNG_TV_IP,
    [Parameter(Mandatory = $false)]
    [string]$DeviceName = $env:TIZEN_TARGET_DEVICE,
    [switch]$SkipBuild,
    [switch]$UseExistingPackage
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
Assert-TizenCli

if ($UseExistingPackage) {
    if ($PSBoundParameters.ContainsKey('SecurityProfile')) {
        throw 'UseExistingPackage uses the existing signature. Omit -SecurityProfile or remove -UseExistingPackage to sign again.'
    }
    if (-not (Test-Path -LiteralPath $BuildResult -PathType Container)) {
        throw 'Missing .buildResult. Build and sign once before using -UseExistingPackage.'
    }
    Write-Host 'Using existing signed package. Build and signing skipped.' -ForegroundColor Cyan
} else {
    if (-not $SkipBuild) {
        & "$PSScriptRoot\build.ps1"
    }

    if (-not $SecurityProfile) {
        Write-Host "[FAIL] -SecurityProfile or TIZEN_SECURITY_PROFILE required for Samsung TV and recent TV emulators." -ForegroundColor Red
        Write-Host "Create a Samsung TV profile in Certificate Manager, then:"
        Write-Host "  .\check-environment.ps1 -SecurityProfile NetMirrorTV"
        exit 2
    }
    if (-not (Test-SecurityProfile $SecurityProfile)) {
        Write-Host "[FAIL] Profile '$SecurityProfile' not found." -ForegroundColor Red
        exit 2
    }

    if (-not (Test-Path $BuildResult)) {
        throw "Missing .buildResult. Run .\build.ps1 first"
    }

    Write-Host "Packaging WGT (profile: $SecurityProfile)..." -ForegroundColor Cyan
    Push-Location $ProjectRoot
    try {
        & $TizenCli package -t wgt -s $SecurityProfile -- $BuildResult
        if ($LASTEXITCODE -ne 0) { throw "package failed" }
    } finally {
        Pop-Location
    }
}

$packages = @(Get-ChildItem -LiteralPath $BuildResult -File -Filter '*.wgt')
if ($packages.Count -ne 1) {
    throw 'Expected one WGT in .buildResult. Check the package command output and any older packages.'
}
$wgt = $packages[0]
$deviceArgs = Get-TargetArguments -DeviceName $DeviceName -TvIp $TvIp
# Avoid spaces in the filename sent to the device. Never edit the signed archive
# and keep temporary files out of .buildResult so the next build finds one WGT.
$stageDir = Join-Path ([System.IO.Path]::GetTempPath()) ('SamsungTV-' + [guid]::NewGuid().ToString('N'))
$stageName = 'NetMirrorTV.wgt'
$stageFile = Join-Path $stageDir $stageName
New-Item -ItemType Directory -Path $stageDir -ErrorAction Stop | Out-Null
try {
    Copy-Item -LiteralPath $wgt.FullName -Destination $stageFile -ErrorAction Stop
    $originalHash = (Get-FileHash -LiteralPath $wgt.FullName -Algorithm SHA256).Hash
    $copyHash = (Get-FileHash -LiteralPath $stageFile -Algorithm SHA256).Hash
    if ($originalHash -ne $copyHash) {
        throw 'The temporary WGT differs from the original. Stopping before installation.'
    }
    Write-Host "Installing $($wgt.Name) as $stageName on $($deviceArgs -join ' ') ..."
    & $TizenCli install @deviceArgs --name $stageName -- $stageDir
    $installCode = $LASTEXITCODE
} finally {
    # Clean up only this run's temporary copy and its empty directory.
    if (Test-Path -LiteralPath $stageFile -PathType Leaf) {
        Remove-Item -LiteralPath $stageFile -ErrorAction SilentlyContinue
    }
    try {
        [System.IO.Directory]::Delete($stageDir, $false)
    } catch {
        Write-Warning "Could not remove temporary directory $stageDir."
    }
}

if ($installCode -ne 0) {
    Write-Host "[FAIL] Tizen install exited with code $installCode. Keep the platform log above." -ForegroundColor Red
    Write-Host 'For a missing target, check sdb devices. For a certificate error, check the Samsung TV distributor certificate.'
    exit $installCode
}
Write-Host "[OK] Installed." -ForegroundColor Green
