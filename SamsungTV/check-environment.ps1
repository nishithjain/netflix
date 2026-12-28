param(
    [string]$SecurityProfile,
    [string]$TvIp,
    [string]$ConfigPath
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
. "$PSScriptRoot\scripts\tv-deploy.ps1"

$failed = $false
try {
    $cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -TvIp $TvIp -SecurityProfile $SecurityProfile `
        -BoundTvIp:($PSBoundParameters.ContainsKey('TvIp')) -BoundProfile:($PSBoundParameters.ContainsKey('SecurityProfile')) `
        -RequireSdk
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 2
}
$script:TizenCli = $cfg.TizenCli
$script:SdbExe = $cfg.SdbExe

Write-Host 'NetMirror TV — Tizen environment check' -ForegroundColor Cyan
Write-Host "Project: $($cfg.ProjectRoot)"
Write-Host "Application: $($cfg.App.Name) $($cfg.App.Version)"
Write-Host "Application ID: $($cfg.App.Id)"
Write-Host "Package ID: $($cfg.App.Package)"
Write-Host "Required Tizen: $($cfg.App.RequiredVersion)"
Write-Host "[OK] Tizen CLI: $($cfg.TizenCli)" -ForegroundColor Green
if (Test-Path -LiteralPath $cfg.SdbExe) { Write-Host "[OK] sdb: $($cfg.SdbExe)" -ForegroundColor Green }
else { Write-Host '[FAIL] sdb is missing' -ForegroundColor Red; $failed = $true }
Write-Host (& $cfg.TizenCli version 2>&1 | Out-String)

$tvSdk = Get-ChildItem -LiteralPath (Join-Path $cfg.SdkPath 'platforms') -Directory -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -like 'tizen-*' -or $_.Name -like '*tv-samsung*' }
if ($tvSdk) { Write-Host "[OK] Platform directories: $((($tvSdk | Select-Object -ExpandProperty Name) -join ', '))" -ForegroundColor Green }
else { Write-Host '[UNKNOWN] Samsung TV platform directory was not found under this SDK root.' -ForegroundColor Yellow }
$certMgr = @(
    (Join-Path $cfg.SdkPath 'tools\certificate-manager\certificate-manager.exe'),
    (Join-Path $cfg.SdkPath 'tools\certificate-manager\plugins')
) | Where-Object { Test-Path -LiteralPath $_ }
if ($certMgr) { Write-Host '[OK] Certificate Manager tools are present.' -ForegroundColor Green }
else { Write-Host '[UNKNOWN] Certificate Manager path was not detected. Use Tizen Studio → Tools → Certificate Manager.' -ForegroundColor Yellow }

Write-Host "`nSecurity profiles:" -ForegroundColor Cyan
Write-Host (Get-SecurityProfiles)
if (-not $cfg.SecurityProfile -or -not (Test-SecurityProfile $cfg.SecurityProfile)) {
    Write-Host "[FAIL] Profile '$($cfg.SecurityProfile)' was not found." -ForegroundColor Red
    Write-Host 'Tizen Studio → Tools → Certificate Manager → Samsung → TV'
    Write-Host 'Create an author certificate and a Samsung distributor certificate, then add the physical TV DUID.'
    Write-Host 'DUID authorization has not been verified.'
    $failed = $true
} else {
    Write-Host "[OK] Profile '$($cfg.SecurityProfile)' exists." -ForegroundColor Green
    Write-Host 'DUID authorization: UNKNOWN. The physical TV must be listed on that Samsung distributor certificate.' -ForegroundColor Yellow
}

if (-not $cfg.TvIp) {
    Write-Host "`nPlease configure your Samsung TV IP address in:`nconfig\tv-config.json" -ForegroundColor Yellow
    $failed = $true
} else {
    Write-Host "`nConnecting to $($cfg.TvIp):$($cfg.Port)" -ForegroundColor Cyan
    try {
        $connected = Connect-PhysicalSamsungTv -Config $cfg
        Write-Host "[OK] Serial $($connected.Serial)" -ForegroundColor Green
        $platform = Get-TvPlatformVersion -SdbPath $cfg.SdbExe -Serial $connected.Serial
        if (-not $platform) { Write-Host '[UNKNOWN] TV platform version was not reported.' -ForegroundColor Yellow }
        else {
            $ok = Test-TizenVersionCompatible -Actual $platform -Required $cfg.App.RequiredVersion
            if ($ok -eq $false) {
                Write-Host "[FAIL] TV platform $platform is older than required $($cfg.App.RequiredVersion)." -ForegroundColor Red
                $failed = $true
            } else { Write-Host "[OK] TV platform $platform" -ForegroundColor Green }
        }
    } catch {
        Write-Host "[FAIL] $($_.Exception.Message)" -ForegroundColor Red
        $failed = $true
    }
}
if ($failed) { exit 2 }
Write-Host 'Done.' -ForegroundColor Green
