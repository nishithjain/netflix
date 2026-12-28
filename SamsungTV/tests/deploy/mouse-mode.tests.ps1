# Builds both mouse variants and checks that the source manifest stays unchanged.
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
$sourceConfig = Join-Path $root 'config.xml'
$sourceScript = Join-Path $root 'js\config.js'
$beforeConfig = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash
$beforeScript = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash

function Assert-OutputMode([string]$Mode, [string]$Value) {
    $config = [IO.File]::ReadAllText((Join-Path $root '.buildResult\config.xml'))
    $script = [IO.File]::ReadAllText((Join-Path $root '.buildResult\js\config.js'))
    if ($config -notmatch ('pointing-device-support="' + $Value + '"')) { throw "$Mode output config.xml is not $Value" }
    if ([regex]::Matches($config, '<tizen:setting\b').Count -ne 1) { throw "$Mode output has duplicate settings" }
    if ($script -notmatch ("POINTING_DEVICE_SUPPORT:\s*'" + $Value + "'")) { throw "$Mode output config.js is not $Value" }
}

function Get-BuildSnapshot {
    $files = Get-ChildItem -LiteralPath (Join-Path $root '.buildResult') -Recurse -File
    $map = @{}
    foreach ($file in $files) {
        $rel = $file.FullName.Substring((Join-Path $root '.buildResult').Length + 1)
        if ($rel -eq 'config.xml' -or $rel -eq 'js\config.js') { continue }
        $map[$rel] = (Get-FileHash -Algorithm SHA256 -LiteralPath $file.FullName).Hash
    }
    return $map
}

Write-Host 'Building Mouse Disabled' -ForegroundColor Cyan
& (Join-Path $root 'deploy-tv.ps1') -BuildOnly -MouseMode Disabled
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "Disabled build exited $LASTEXITCODE" }
Assert-OutputMode 'Disabled' 'disable'
$disabledFiles = Get-BuildSnapshot

Write-Host 'Building Mouse Enabled' -ForegroundColor Cyan
& (Join-Path $root 'deploy-tv.ps1') -BuildOnly -MouseMode Enabled
if ($LASTEXITCODE -and $LASTEXITCODE -ne 0) { throw "Enabled build exited $LASTEXITCODE" }
Assert-OutputMode 'Enabled' 'enable'
$enabledFiles = Get-BuildSnapshot

$names = @($disabledFiles.Keys + $enabledFiles.Keys | Select-Object -Unique)
$diff = @()
foreach ($name in $names) {
    if ($disabledFiles[$name] -ne $enabledFiles[$name]) { $diff += $name }
}
if ($diff.Count) { throw ('Variants differ outside the mouse configuration: ' + ($diff -join ', ')) }
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash -ne $beforeConfig) { throw 'Source config.xml changed' }
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash -ne $beforeScript) { throw 'Source js/config.js changed' }
if ((Get-Content -Raw -LiteralPath $sourceConfig) -notmatch 'pointing-device-support="enable"') { throw 'Source default is no longer enabled' }
Write-Host 'PASS both mouse variants. Source config.xml remains enable.' -ForegroundColor Green
