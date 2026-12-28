# Local deployment configuration tests. These do not install an application.
$ErrorActionPreference = 'Stop'
$root = Split-Path (Split-Path $PSScriptRoot -Parent) -Parent
. (Join-Path $root 'scripts\tizen-config.ps1')
. (Join-Path $root 'scripts\tv-deploy.ps1')

$passed = 0
$failed = 0
function Check([string]$Name, [scriptblock]$Action) {
    try { & $Action; Write-Host "PASS  $Name" -ForegroundColor Green; $script:passed++ }
    catch { Write-Host "FAIL  $Name`n      $($_.Exception.Message)" -ForegroundColor Red; $script:failed++ }
}
function ExpectThrow([string]$Name, [string]$Pattern, [scriptblock]$ExpectedAction) {
    Check $Name {
        $threw = $false
        try { & $ExpectedAction } catch { $threw = $true; if ($Pattern -and $_.Exception.Message -notmatch $Pattern) { throw $_.Exception.Message } }
        if (-not $threw) { throw 'Expected an error.' }
    }
}

$example = ConvertFrom-JsonText -Text (Get-Content -Raw -LiteralPath (Join-Path $root 'config\tv-config.example.json'))
function New-TempConfig([string]$Ip) {
    $dir = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-cfg-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path $dir | Out-Null
    $copy = ConvertFrom-JsonText -Text ($example | ConvertTo-Json -Depth 6)
    $copy.tv.ip = $Ip
    $path = Join-Path $dir 'tv-config.json'
    $copy | ConvertTo-Json -Depth 6 | Set-Content -LiteralPath $path -Encoding UTF8
    return $path
}

Check 'example file has an empty TV address' { if ($example.tv.ip) { throw 'example IP must stay empty' } }
Check 'missing configuration file is created from the example' {
    $dir = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-miss-' + [guid]::NewGuid().ToString('N'))
    $path = Join-Path $dir 'tv-config.json'
    Initialize-TvConfigFile -Path $path | Out-Null
    $made = ConvertFrom-JsonText -Text (Get-Content -Raw -LiteralPath $path)
    if ($made.tv.ip) { throw 'created file must keep an empty IP' }
    Remove-Item -LiteralPath $dir -Recurse -Force
}
ExpectThrow 'invalid JSON is rejected' 'Invalid JSON' {
    $path = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-bad-' + [guid]::NewGuid().ToString('N') + '.json')
    Set-Content -LiteralPath $path -Value '{ "tv": ' -Encoding UTF8
    Read-TvConfigObject -Path $path
}
ExpectThrow 'empty TV IP stops deployment' 'config\\tv-config.json' {
    Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '') -RequireTv
}
foreach ($bad in @('127.0.0.1','0.0.0.0','224.0.0.1','255.255.255.255','10.0.0.1.2','not-an-ip')) {
    ExpectThrow "invalid address $bad" 'Invalid TV address' { Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig $bad) -RequireTv }
}
ExpectThrow 'missing SDK path is not replaced when explicitly requested' 'Tizen CLI not found' {
    Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '10.1.1.1') -SdkPath 'C:\no-such-tizen-sdk' -BoundSdk -RequireTv -RequireSdk
}
Check 'configured unicast address is accepted' {
    $cfg = Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '10.4.4.4') -RequireTv
    if ($cfg.TvIp -ne '10.4.4.4') { throw $cfg.TvIp }
}
Check 'command line overrides environment and file' {
    $previous = $env:SAMSUNG_TV_IP
    try {
        $env:SAMSUNG_TV_IP = '10.2.2.2'
        $cfg = Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '10.1.1.1') -TvIp '10.3.3.3' -BoundTvIp -RequireTv
        if ($cfg.TvIp -ne '10.3.3.3') { throw "expected parameter address, got $($cfg.TvIp)" }
        $envOnly = Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '10.1.1.1') -RequireTv
        if ($envOnly.TvIp -ne '10.2.2.2') { throw "expected environment address, got $($envOnly.TvIp)" }
    } finally { $env:SAMSUNG_TV_IP = $previous }
}
Check 'BuildOnly does not require a TV address' {
    $cfg = Get-SamsungTvDeploymentConfig -ConfigPath (New-TempConfig '') 
    $cfg = Apply-DeployMode -Config $cfg -BuildOnly
    if ($cfg.Build -ne $true -or $cfg.Sign -or $cfg.Install -or $cfg.Launch) { throw 'BuildOnly changed the action flags incorrectly' }
}
ExpectThrow 'CheckOnly cannot collect logs' 'CheckOnly' { Assert-DeployParameterSet -CheckOnly -Logs }
ExpectThrow 'SkipBuild cannot be combined with BuildOnly' 'SkipBuild' { Assert-DeployParameterSet -BuildOnly -SkipBuild }
ExpectThrow 'SkipBuild rejects an empty build directory' 'Missing .buildResult' {
    Assert-ExistingBuildOutput -BuildResult (Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-empty-' + [guid]::NewGuid().ToString('N')))
}
Check 'emulator is not selected when the physical TV is also connected' {
    $lines = @(
        'List of devices attached',
        'emulator-26101     device    T-samsung-10.0-x86_64',
        '10.8.8.8:26101     device    UN65AU'
    )
    $serial = Select-PhysicalTvSerial -Lines $lines -TvIp '10.8.8.8' -Port 26101
    if ($serial -ne '10.8.8.8:26101') { throw $serial }
}
ExpectThrow 'two physical TVs do not fall through to the other address' 'not connected' {
    Select-PhysicalTvSerial -Lines @('10.8.8.8:26101 device','10.8.8.9:26101 device') -TvIp '10.7.7.7' -Port 26101
}
ExpectThrow 'an online emulator is not used when the configured TV is absent' 'not connected' {
    Select-PhysicalTvSerial -Lines @('emulator-26101 device T-samsung') -TvIp '10.8.8.8' -Port 26101
}
Check 'emulator serials are recognizable' {
    if (-not (Test-EmulatorSerial 'emulator-26101')) { throw 'emulator serial was not recognized' }
    if (Test-EmulatorSerial '10.8.8.8:26101') { throw 'physical serial was treated as an emulator' }
}
Check 'TCP probe to a documentation address does not connect' {
    $open = Test-TcpEndpoint -Ip '192.0.2.1' -Port 26101 -TimeoutSeconds 1
    if ($open) { throw '192.0.2.1 unexpectedly accepted the connection' }
}
Check 'existing signed package contains no personal configuration' {
    $wgt = Join-Path $root '.buildResult\NetMirror TV.wgt'
    if (-not (Test-Path -LiteralPath $wgt)) { Write-Host '      SKIP inside check: no current WGT'; return }
    Assert-WgtIsSafe -WgtPath $wgt
    if (Get-Command python -ErrorAction SilentlyContinue) {
        & python (Join-Path $root 'scripts\validate_wgt.py') $wgt
        if ($LASTEXITCODE -ne 0) { throw "validate_wgt.py exited $LASTEXITCODE" }
    }
}
if (Test-Path -LiteralPath (Join-Path $root 'tools')) { }
if (Get-Command (Join-Path $root 'scripts\tizen-config.ps1') -ErrorAction SilentlyContinue) { }
$cli = Resolve-TizenToolRoot -RequestedPath 'C:\tizen-studio'
if ($cli) {
    $script:TizenCli = Join-Path $cli 'tools\ide\bin\tizen.bat'
    Check 'missing security profile is reported by the installed CLI' {
        if (Test-SecurityProfile 'SamsungTVProfileThatDoesNotExist') { throw 'unexpected profile match' }
    }
} else { Write-Host 'SKIP  missing security profile (Tizen CLI not found)' -ForegroundColor Yellow }

Check 'mouse override changes only the temporary stage' {
    $dir = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-mouse-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path (Join-Path $dir 'js') | Out-Null
    $sourceConfig = Join-Path $root 'config.xml'
    $sourceScript = Join-Path $root 'js\config.js'
    Copy-Item -LiteralPath $sourceConfig -Destination (Join-Path $dir 'config.xml')
    Copy-Item -LiteralPath $sourceScript -Destination (Join-Path $dir 'js\config.js')
    $beforeConfig = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash
    $beforeScript = (Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash
    $disabled = Set-StagedMouseSupport -StageRoot $dir -MouseMode 'Disabled'
    if ($disabled -ne 'disable') { throw $disabled }
    $stagedConfig = [IO.File]::ReadAllText((Join-Path $dir 'config.xml'))
    $stagedScript = [IO.File]::ReadAllText((Join-Path $dir 'js\config.js'))
    if ($stagedConfig -notmatch 'pointing-device-support="disable"') { throw 'disable was not written to staged config.xml' }
    if ([regex]::Matches($stagedConfig, 'pointing-device-support=').Count -ne 1) { throw 'duplicate mouse setting' }
    if ($stagedScript -notmatch "POINTING_DEVICE_SUPPORT:\s*'disable'") { throw 'disable was not written to staged config.js' }
    $enabled = Set-StagedMouseSupport -StageRoot $dir -MouseMode 'Enabled'
    if ($enabled -ne 'enable') { throw $enabled }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sourceConfig).Hash -ne $beforeConfig) { throw 'source config.xml changed' }
    if ((Get-FileHash -Algorithm SHA256 -LiteralPath $sourceScript).Hash -ne $beforeScript) { throw 'source js/config.js changed' }
    Remove-Item -LiteralPath $dir -Recurse -Force
}
ExpectThrow 'unknown mouse mode is rejected' 'Enabled or Disabled' {
    $dir = Join-Path ([System.IO.Path]::GetTempPath()) ('nmtv-mouse-bad-' + [guid]::NewGuid().ToString('N'))
    New-Item -ItemType Directory -Path (Join-Path $dir 'js') | Out-Null
    Copy-Item -LiteralPath (Join-Path $root 'config.xml') -Destination (Join-Path $dir 'config.xml')
    Copy-Item -LiteralPath (Join-Path $root 'js\config.js') -Destination (Join-Path $dir 'js\config.js')
    try { Set-StagedMouseSupport -StageRoot $dir -MouseMode 'Sometimes' } finally { Remove-Item -LiteralPath $dir -Recurse -Force }
}

Write-Host "Deployment unit checks: $passed passed, $failed failed"
if ($failed) { exit 1 }
