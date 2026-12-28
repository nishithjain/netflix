# Shared Tizen CLI paths and defaults for SamsungTV scripts.
$script:TizenStudio = if ($env:TIZEN_STUDIO) { $env:TIZEN_STUDIO } else { 'C:\tizen-studio' }
$script:TizenCli = Join-Path $TizenStudio 'tools/ide/bin/tizen.bat'
if ($env:OS -ne 'Windows_NT') { $script:TizenCli = Join-Path $TizenStudio 'tools/ide/bin/tizen' }
$script:SdbExe = Join-Path $TizenStudio 'tools/sdb.exe'
if ($env:OS -ne 'Windows_NT') { $script:SdbExe = Join-Path $TizenStudio 'tools/sdb' }
$script:ProjectRoot = Split-Path $PSScriptRoot -Parent
$script:BuildResult = Join-Path $ProjectRoot '.buildResult'
$script:DefaultTvIp = if ($env:SAMSUNG_TV_IP) { $env:SAMSUNG_TV_IP } else { '' }
$script:DefaultProfile = if ($env:TIZEN_SECURITY_PROFILE) { $env:TIZEN_SECURITY_PROFILE } else { '' }
$script:DefaultDevice = if ($env:TIZEN_TARGET_DEVICE) { $env:TIZEN_TARGET_DEVICE } else { '' }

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
