param(
    [switch]$Optimize
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"
Assert-TizenCli

Push-Location $ProjectRoot
try {
    $args = @('build-web', '--', '.')
    if ($Optimize) { $args = @('build-web', '--optimize', '--', '.') }
    Write-Host "Running: tizen $($args -join ' ')" -ForegroundColor Cyan
    & $TizenCli @args
    if ($LASTEXITCODE -ne 0) { throw "build-web failed with exit $LASTEXITCODE" }
    if (-not (Test-Path $BuildResult)) { throw ".buildResult not created" }
    Write-Host "[OK] Web build output: $BuildResult" -ForegroundColor Green
} finally {
    Pop-Location
}