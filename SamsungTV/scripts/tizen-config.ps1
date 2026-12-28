# Shared Tizen CLI paths and defaults for SamsungTV scripts.
# The CLI and certificate store may live in a different tree from the emulator.
function Find-TizenRoot {
    param([string]$RelativeFile)
    $candidates = @()
    if ($env:TIZEN_STUDIO) { $candidates += $env:TIZEN_STUDIO }
    $candidates += @('C:\tizen-studio', 'C:\tizen-studio1')
    foreach ($root in ($candidates | Select-Object -Unique)) {
        if ($root -and (Test-Path -LiteralPath (Join-Path $root $RelativeFile))) { return $root }
    }
    return $null
}
$script:TizenStudio = Find-TizenRoot 'tools/ide/bin/tizen.bat'
if (-not $script:TizenStudio) { $script:TizenStudio = 'C:\tizen-studio' }
$script:EmulatorStudio = Find-TizenRoot 'tools/emulator/bin/em-cli.bat'
$script:TizenCli = Join-Path $TizenStudio 'tools/ide/bin/tizen.bat'
if ($env:OS -ne 'Windows_NT') { $script:TizenCli = Join-Path $TizenStudio 'tools/ide/bin/tizen' }
$script:SdbExe = Join-Path $TizenStudio 'tools/sdb.exe'
if ($env:OS -ne 'Windows_NT') { $script:SdbExe = Join-Path $TizenStudio 'tools/sdb' }
$script:EmulatorCli = if ($EmulatorStudio) { Join-Path $EmulatorStudio 'tools/emulator/bin/em-cli.bat' } else { $null }
$script:EmulatorManager = if ($EmulatorStudio) { Join-Path $EmulatorStudio 'tools/emulator/bin/emulator-manager.exe' } else { $null }
$script:ProjectRoot = Split-Path $PSScriptRoot -Parent
$script:BuildResult = Join-Path $ProjectRoot '.buildResult'
$script:SamsungVmName = 'T-samsung-10.0-x86_64'
$script:DefaultTvIp = if ($env:SAMSUNG_TV_IP) { $env:SAMSUNG_TV_IP } else { '' }
$script:DefaultProfile = if ($env:TIZEN_SECURITY_PROFILE) { $env:TIZEN_SECURITY_PROFILE } else { '' }
$script:DefaultDevice = if ($env:TIZEN_TARGET_DEVICE) { $env:TIZEN_TARGET_DEVICE } else { '' }

function Get-TizenApplicationId {
    [xml]$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath (Join-Path $ProjectRoot 'config.xml')
    $app = $manifest.SelectSingleNode("/*[local-name()='widget']/*[local-name()='application' and namespace-uri()='http://tizen.org/ns/widgets']")
    if (-not $app -or -not $app.GetAttribute('id')) { throw 'No application ID in config.xml' }
    return $app.GetAttribute('id')
}

function Get-SdbOnlineSerials {
    if (-not (Test-Path -LiteralPath $SdbExe)) { return @() }
    @(foreach ($line in (& $SdbExe devices 2>&1)) {
        if ([string]$line -match '^\s*(\S+)\s+device(?:\s|$)') { $Matches[1] }
    })
}

function Assert-TizenCli {
    if (-not (Test-Path $TizenCli)) {
        throw "Tizen CLI not found at $TizenCli. Set TIZEN_STUDIO or install Tizen Studio."
    }
}

function Get-SecurityProfiles {
    Assert-TizenCli
    $out = & $TizenCli security-profiles list 2>&1 | Out-String
    return $out
}

function Test-SecurityProfile([string]$Name) {
    if (-not $Name) { return $false }
    $list = Get-SecurityProfiles
    return $list -match ('(?m)^\s*' + [regex]::Escape($Name) + '(?:[ \t]+[O*])?[ \t]*\r?$')
}

function Get-SdbDevices {
    Assert-TizenCli
    if (-not (Test-Path $SdbExe)) { throw "sdb not found at $SdbExe" }
    & $SdbExe devices 2>&1
}

function Get-TargetArguments {
    param([string]$DeviceName, [string]$TvIp)
    if ($DeviceName) { return @('-t', $DeviceName) }
    $online = @(foreach ($line in (Get-SdbDevices)) {
        if ([string]$line -match '^\s*(\S+)\s+device(?:\s|$)') { $Matches[1] }
    })
    if ($TvIp) {
        $online = @($online | Where-Object { $_ -eq $TvIp -or $_ -like "${TvIp}:*" })
    }
    if ($online.Count -ne 1) {
        throw 'Select one connected target. Use -DeviceName with the target name from sdb devices.'
    }
    return @('-s', $online[0])
}
