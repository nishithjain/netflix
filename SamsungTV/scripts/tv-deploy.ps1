# Shared physical-TV deployment helpers for SamsungTV.
# Dot-source after scripts\tizen-config.ps1. No secrets belong in here.
$script:SamsungTvRoot = Split-Path -Parent $PSScriptRoot
if (-not $script:ProjectRoot) { $script:ProjectRoot = $script:SamsungTvRoot }

function Get-TvConfigExamplePath {
    return (Join-Path $script:SamsungTvRoot 'config\tv-config.example.json')
}

function Get-DefaultTvConfigPath {
    return (Join-Path $script:SamsungTvRoot 'config\tv-config.json')
}

function Initialize-TvConfigFile {
    param([string]$Path = (Get-DefaultTvConfigPath))
    if (Test-Path -LiteralPath $Path) { return $Path }
    $example = Get-TvConfigExamplePath
    if (-not (Test-Path -LiteralPath $example)) { throw "Missing configuration template: $example" }
    $dir = Split-Path -Parent $Path
    if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    Copy-Item -LiteralPath $example -Destination $Path
    return $Path
}

function ConvertFrom-JsonText {
    param([string]$Text)
    Add-Type -AssemblyName System.Web.Extensions -ErrorAction SilentlyContinue
    $serializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
    $serializer.MaxJsonLength = 1048576
    try { $parsed = $serializer.DeserializeObject($Text) }
    catch { throw "Invalid JSON: $($_.Exception.Message)" }
    return (ConvertTo-ConfigObject $parsed)
}

function ConvertTo-ConfigObject {
    param($Value)
    if ($null -eq $Value) { return $null }
    if ($Value -is [string] -or $Value -is [bool]) { return $Value }
    if ($Value -is [int] -or $Value -is [long] -or $Value -is [double] -or $Value -is [decimal]) {
        $number = [decimal]$Value
        if ($number -eq [decimal]::Truncate($number) -and $number -le [int]::MaxValue -and $number -ge [int]::MinValue) {
            return [int]$number
        }
        return $Value
    }
    if ($Value -is [System.Collections.IDictionary]) {
        $obj = New-Object psobject
        foreach ($key in @($Value.Keys)) {
            $obj | Add-Member -NotePropertyName ([string]$key) -NotePropertyValue (ConvertTo-ConfigObject $Value[$key])
        }
        return $obj
    }
    if ($Value -is [System.Collections.IEnumerable]) {
        $items = @()
        foreach ($item in $Value) { $items += ,(ConvertTo-ConfigObject $item) }
        return $items
    }
    return $Value
}

function Read-TvConfigObject {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { throw "Configuration file not found: $Path" }
    $raw = Get-Content -LiteralPath $Path -Raw -ErrorAction Stop
    if (-not $raw -or -not $raw.Trim()) { throw "Configuration file is empty: $Path" }
    try { $cfg = ConvertFrom-JsonText -Text $raw } catch { throw "Invalid JSON in ${Path}: $($_.Exception.Message)" }
    foreach ($name in @('tv','tizen','deployment','logging')) {
        if (-not ($cfg.PSObject.Properties.Name -contains $name)) {
            throw "Configuration $Path is missing the '$name' object."
        }
    }
    return $cfg
}

function Test-RequiredProperties {
    param($Object, [string[]]$Names, [string]$Label)
    foreach ($name in $Names) {
        if (-not ($Object.PSObject.Properties.Name -contains $name)) {
            throw "Configuration $Label is missing '$name'."
        }
    }
}

function Test-SamsungTvIPv4 {
    param([string]$Ip)
    $parsed = $null
    if (-not [System.Net.IPAddress]::TryParse($Ip, [ref]$parsed)) { return $false }
    if ($parsed.AddressFamily -ne [System.Net.Sockets.AddressFamily]::InterNetwork) { return $false }
    $text = $parsed.ToString()
    if ($text -ne $Ip) { return $false }
    $octets = $text.Split('.')
    if ($octets.Count -ne 4) { return $false }
    $a = [int]$octets[0]
    if ($a -eq 0 -or $a -eq 127) { return $false }
    if ($a -ge 224) { return $false }
    if ($text -eq '255.255.255.255') { return $false }
    return $true
}

function Test-ConfigBool {
    param($Value, [string]$Name)
    if ($Value -isnot [bool]) { throw "Configuration '$Name' must be true or false." }
}

function Test-ConfigInt {
    param($Value, [string]$Name, [int]$Min, [int]$Max)
    if ($Value -isnot [int] -and $Value -isnot [long]) { throw "Configuration '$Name' must be an integer." }
    $n = [int]$Value
    if ($n -lt $Min -or $n -gt $Max) { throw "Configuration '$Name' must be between $Min and $Max." }
    return $n
}

function Assert-TvConfigShape {
    param($Config, [string]$Path)
    Test-RequiredProperties $Config.tv @('ip','port','name','connectionTimeoutSeconds','retryCount','retryDelaySeconds') 'tv'
    Test-RequiredProperties $Config.tizen @('sdkPath','securityProfile') 'tizen'
    Test-RequiredProperties $Config.deployment @('cleanBuild','build','sign','install','launch','collectLogs','verifyInstallation') 'deployment'
    Test-RequiredProperties $Config.logging @('enabled','directory','retentionDays') 'logging'
    foreach ($pair in @(
        @('deployment.cleanBuild',$Config.deployment.cleanBuild),
        @('deployment.build',$Config.deployment.build),
        @('deployment.sign',$Config.deployment.sign),
        @('deployment.install',$Config.deployment.install),
        @('deployment.launch',$Config.deployment.launch),
        @('deployment.collectLogs',$Config.deployment.collectLogs),
        @('deployment.verifyInstallation',$Config.deployment.verifyInstallation),
        @('logging.enabled',$Config.logging.enabled)
    )) { Test-ConfigBool $pair[1] $pair[0] }
    $null = Test-ConfigInt $Config.tv.port 'tv.port' 1 65535
    $null = Test-ConfigInt $Config.tv.connectionTimeoutSeconds 'tv.connectionTimeoutSeconds' 1 120
    $null = Test-ConfigInt $Config.tv.retryCount 'tv.retryCount' 0 10
    $null = Test-ConfigInt $Config.tv.retryDelaySeconds 'tv.retryDelaySeconds' 0 60
    $null = Test-ConfigInt $Config.logging.retentionDays 'logging.retentionDays' 1 365
    if (-not $Config.tv.name -or -not [string]$Config.tv.name.Trim()) { throw 'Configuration tv.name is empty.' }
    if ($Config.tv.ip -and -not (Test-SamsungTvIPv4 ([string]$Config.tv.ip))) {
        throw "Invalid TV address '$($Config.tv.ip)'. Use a unicast IPv4 address. Loopback, multicast and 0.0.0.0 are rejected."
    }
    $dir = [string]$Config.logging.directory
    if ($dir -match '[:\\]|(^|/)\.\.(/|$)' -or $dir -ne 'logs') {
        throw "Configuration logging.directory must be the relative directory 'logs'."
    }
}

function Resolve-TizenToolRoot {
    param([string]$RequestedPath, [switch]$Exact)
    if ($Exact) {
        $cli = Join-Path $RequestedPath 'tools\ide\bin\tizen.bat'
        if ($RequestedPath -and (Test-Path -LiteralPath $cli)) { return $RequestedPath }
        return $null
    }
    $candidates = @()
    if ($RequestedPath) { $candidates += $RequestedPath }
    if ($env:TIZEN_SDK_PATH) { $candidates += $env:TIZEN_SDK_PATH }
    if ($env:TIZEN_STUDIO) { $candidates += $env:TIZEN_STUDIO }
    $candidates += @('C:\tizen-studio', 'C:\tizen-studio1')
    foreach ($root in ($candidates | Select-Object -Unique)) {
        if (-not $root) { continue }
        $cli = Join-Path $root 'tools\ide\bin\tizen.bat'
        if (Test-Path -LiteralPath $cli) { return $root }
    }
    return $null
}

function Get-WidgetMetadata {
    param([string]$ManifestPath)
    if (-not $ManifestPath) { $ManifestPath = Join-Path $script:SamsungTvRoot 'config.xml' }
    [xml]$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath $ManifestPath
    $widget = $manifest.DocumentElement
    $app = $manifest.SelectSingleNode("/*[local-name()='widget']/*[local-name()='application' and namespace-uri()='http://tizen.org/ns/widgets']")
    $name = $manifest.SelectSingleNode("/*[local-name()='widget']/*[local-name()='name']")
    if (-not $app) { throw 'config.xml has no tizen:application element.' }
    return [pscustomobject]@{
        Id = $app.GetAttribute('id')
        Package = $app.GetAttribute('package')
        RequiredVersion = $app.GetAttribute('required_version')
        Name = if ($name) { $name.InnerText } else { '' }
        Version = $widget.GetAttribute('version')
    }
}

function Get-SamsungTvDeploymentConfig {
    param(
        [string]$ConfigPath = '',
        [string]$TvIp = '',
        [int]$Port = 0,
        [string]$SecurityProfile = '',
        [string]$SdkPath = '',
        [switch]$BoundTvIp,
        [switch]$BoundPort,
        [switch]$BoundProfile,
        [switch]$BoundSdk,
        [switch]$RequireTv,
        [switch]$RequireProfile,
        [switch]$RequireSdk
    )
    if (-not $ConfigPath) { $ConfigPath = Get-DefaultTvConfigPath }
    if (-not [System.IO.Path]::IsPathRooted($ConfigPath)) {
        $ConfigPath = Join-Path $script:SamsungTvRoot $ConfigPath
    }
    Initialize-TvConfigFile -Path $ConfigPath | Out-Null
    $file = Read-TvConfigObject -Path $ConfigPath
    Assert-TvConfigShape -Config $file -Path $ConfigPath

    $ip = [string]$file.tv.ip
    if ($env:SAMSUNG_TV_IP) { $ip = $env:SAMSUNG_TV_IP }
    if ($BoundTvIp) { $ip = $TvIp }
    $port = [int]$file.tv.port
    if ($env:SAMSUNG_TV_PORT) { $port = [int]$env:SAMSUNG_TV_PORT }
    if ($BoundPort) { $port = $Port }
    $profile = [string]$file.tizen.securityProfile
    if ($env:TIZEN_SECURITY_PROFILE) { $profile = $env:TIZEN_SECURITY_PROFILE }
    if ($BoundProfile) { $profile = $SecurityProfile }
    $sdkRequest = [string]$file.tizen.sdkPath
    if ($env:TIZEN_SDK_PATH) { $sdkRequest = $env:TIZEN_SDK_PATH }
    elseif ($env:TIZEN_STUDIO) { $sdkRequest = $env:TIZEN_STUDIO }
    if ($BoundSdk) { $sdkRequest = $SdkPath }

    if ($RequireTv) {
        if (-not $ip) { throw "Please configure your Samsung TV IP address in:`nconfig\tv-config.json" }
        if (-not (Test-SamsungTvIPv4 $ip)) {
            throw "Invalid TV address '$ip'. Refusing to substitute another address."
        }
    } elseif ($ip -and -not (Test-SamsungTvIPv4 $ip)) {
        throw "Invalid TV address '$ip'. Refusing to substitute another address."
    }
    if ($port -lt 1 -or $port -gt 65535) { throw "TV port $port is outside 1-65535." }
    if ($RequireProfile -and -not $profile) { throw 'No security profile is configured. Set tizen.securityProfile or -SecurityProfile.' }

    $sdkRoot = $null
    if ($RequireSdk) {
        $sdkRoot = Resolve-TizenToolRoot -RequestedPath $sdkRequest -Exact:$BoundSdk
        if (-not $sdkRoot) { throw "Tizen CLI not found. Checked '$sdkRequest'. Set tizen.sdkPath or TIZEN_SDK_PATH." }
    }
    $meta = Get-WidgetMetadata
    if ($meta.Id -ne 'N8tMirr0r1.SamsungTVFixed' -or $meta.Package -ne 'N8tMirr0r1') {
        throw 'config.xml application identity does not match the installed SamsungTV package.'
    }
    return [pscustomobject]@{
        ConfigPath = $ConfigPath
        TvIp = $ip
        Port = $port
        TvName = [string]$file.tv.name
        TimeoutSec = [int]$file.tv.connectionTimeoutSeconds
        RetryCount = [int]$file.tv.retryCount
        RetryDelaySec = [int]$file.tv.retryDelaySeconds
        SdkPath = $(if ($sdkRoot) { $sdkRoot } else { $sdkRequest })
        TizenCli = $(if ($sdkRoot) { Join-Path $sdkRoot 'tools\ide\bin\tizen.bat' } else { '' })
        SdbExe = $(if ($sdkRoot) { Join-Path $sdkRoot 'tools\sdb.exe' } else { '' })
        SecurityProfile = $profile
        ProjectRoot = $script:SamsungTvRoot
        BuildResult = Join-Path $script:SamsungTvRoot '.buildResult'
        CleanBuild = [bool]$file.deployment.cleanBuild
        Build = [bool]$file.deployment.build
        Sign = [bool]$file.deployment.sign
        Install = [bool]$file.deployment.install
        Launch = [bool]$file.deployment.launch
        CollectLogs = [bool]$file.deployment.collectLogs
        VerifyInstallation = [bool]$file.deployment.verifyInstallation
        LogEnabled = [bool]$file.logging.enabled
        LogDirectory = Join-Path $script:SamsungTvRoot 'logs'
        RetentionDays = [int]$file.logging.retentionDays
        App = $meta
    }
}

function Assert-DeployParameterSet {
    param([switch]$CheckOnly, [switch]$BuildOnly, [switch]$PackageOnly, [switch]$SkipBuild, [switch]$SkipLaunch, [switch]$Logs)
    $chosen = @()
    if ($CheckOnly) { $chosen += '-CheckOnly' }
    if ($BuildOnly) { $chosen += '-BuildOnly' }
    if ($PackageOnly) { $chosen += '-PackageOnly' }
    if ($chosen.Count -gt 1) { throw ("Use only one of " + ($chosen -join ', ') + '.') }
    if ($SkipBuild -and ($BuildOnly -or $PackageOnly -or $CheckOnly)) {
        throw '-SkipBuild cannot be combined with -CheckOnly, -BuildOnly, or -PackageOnly.'
    }
    if ($CheckOnly -and ($SkipLaunch -or $Logs)) {
        throw '-CheckOnly validates the environment only. It does not launch or collect logs.'
    }
}

function Apply-DeployMode {
    param($Config, [switch]$CheckOnly, [switch]$BuildOnly, [switch]$PackageOnly, [switch]$SkipBuild, [switch]$SkipLaunch, [switch]$Logs)
    if ($CheckOnly) {
        $Config.Build = $false; $Config.Sign = $false; $Config.Install = $false; $Config.Launch = $false; $Config.CollectLogs = $false
    } elseif ($BuildOnly) {
        $Config.Build = $true; $Config.Sign = $false; $Config.Install = $false; $Config.Launch = $false; $Config.CollectLogs = $false
    } elseif ($PackageOnly) {
        $Config.Build = $true; $Config.Sign = $true; $Config.Install = $false; $Config.Launch = $false; $Config.CollectLogs = $false
    }
    if ($SkipBuild) { $Config.Build = $false }
    if ($SkipLaunch) { $Config.Launch = $false }
    if ($Logs) { $Config.CollectLogs = $true }
    return $Config
}

function Test-TcpEndpoint {
    param([string]$Ip, [int]$Port, [int]$TimeoutSeconds)
    $client = New-Object System.Net.Sockets.TcpClient
    try {
        $wait = $client.BeginConnect($Ip, $Port, $null, $null)
        if (-not $wait.AsyncWaitHandle.WaitOne([Math]::Max(1, $TimeoutSeconds) * 1000, $false)) { return $false }
        try { $client.EndConnect($wait) } catch { return $false }
        return $client.Connected
    } catch { return $false }
    finally { $client.Close() }
}

function Get-SdbDeviceRecords {
    param([string[]]$Lines)
    $records = @()
    foreach ($line in $Lines) {
        if ($line -match '^\s*(\S+)\s+(device|offline|unauthorized)\b(?:\s+(.*))?$') {
            $records += [pscustomobject]@{ Serial = $Matches[1]; State = $Matches[2]; Detail = $(if ($Matches[3]) { $Matches[3].Trim() } else { '' }) }
        }
    }
    return $records
}

function Test-EmulatorSerial {
    param([string]$Serial)
    return [bool]($Serial -match '^(?i)(emulator-\d+|T-\d|T-samsung)')
}

function Select-PhysicalTvSerial {
    param([string[]]$Lines, [string]$TvIp, [int]$Port)
    if (-not (Test-SamsungTvIPv4 $TvIp)) { throw "Invalid TV address '$TvIp'. Refusing to choose another device." }
    $wanted = @($TvIp, "${TvIp}:${Port}")
    $records = @(Get-SdbDeviceRecords -Lines $Lines)
    $matches = @($records | Where-Object { $wanted -contains $_.Serial -or $_.Serial -like "${TvIp}:*" })
    if ($matches.Count -eq 0) {
        $others = @($records | ForEach-Object { $_.Serial }) -join ', '
        throw "Samsung TV ${TvIp}:${Port} is not connected. Other SDB devices were not selected" + $(if ($others) { " ($others)." } else { '.' })
    }
    if ($matches.Count -gt 1) { throw "More than one SDB device matches $TvIp. Stopping." }
    $hit = $matches[0]
    if (Test-EmulatorSerial $hit.Serial) { throw "Matched serial '$($hit.Serial)' looks like an emulator. Stopping." }
    if ($hit.State -eq 'unauthorized') { throw "TV $TvIp is unauthorized. Accept the prompt on the TV or check Developer Mode." }
    if ($hit.State -ne 'device') { throw "TV $TvIp is $($hit.State). Stopping." }
    return $hit.Serial
}

function Invoke-NativeCommand {
    param([string]$FilePath, [string[]]$CommandArguments)
    $output = & $FilePath @CommandArguments 2>&1 | Out-String
    return [pscustomobject]@{ ExitCode = $LASTEXITCODE; Output = $output }
}

function Get-SdbDeviceLines {
    param([string]$SdbPath)
    if (-not (Test-Path -LiteralPath $SdbPath)) { throw "sdb not found at $SdbPath" }
    $ran = Invoke-NativeCommand -FilePath $SdbPath -CommandArguments @('devices')
    return @($ran.Output -split "`r?`n" | Where-Object { $_ -and $_.Trim() })
}

function Connect-PhysicalSamsungTv {
    param($Config)
    if (-not (Test-Path -LiteralPath $Config.SdbExe)) { throw "sdb not found at $($Config.SdbExe)" }
    $target = "$($Config.TvIp):$($Config.Port)"
    $reachable = Test-TcpEndpoint -Ip $Config.TvIp -Port $Config.Port -TimeoutSeconds $Config.TimeoutSec
    if (-not $reachable) {
        throw @"
Cannot open TCP $($Config.TvIp):$($Config.Port).
Developer Mode may be off, the laptop IP on the TV may be wrong, or the TV may be on another network.
Ping was not used. No other device was contacted.
"@
    }
    $maxAttempts = [Math]::Max(1, [int]$Config.RetryCount)
    $attempt = 0
    $last = ''
    do {
        $attempt++
        $ran = Invoke-NativeCommand -FilePath $Config.SdbExe -CommandArguments @('connect', $target)
        $last = $ran.Output
        $lines = Get-SdbDeviceLines -SdbPath $Config.SdbExe
        try {
            $serial = Select-PhysicalTvSerial -Lines $lines -TvIp $Config.TvIp -Port $Config.Port
            return [pscustomobject]@{ Serial = $serial; ConnectOutput = $last; Attempts = $attempt }
        } catch {
            $last = $_.Exception.Message
            if ($attempt -lt $maxAttempts) { Start-Sleep -Seconds $Config.RetryDelaySec }
        }
    } while ($attempt -lt $maxAttempts)
    throw "Could not connect to $target after $attempt attempt(s). $last"
}

function Get-TvPlatformVersion {
    param([string]$SdbPath, [string]$Serial)
    $commands = @(
        @('-s', $Serial, 'shell', 'cat /etc/tizen-release'),
        @('-s', $Serial, 'capability')
    )
    foreach ($args in $commands) {
        $ran = Invoke-NativeCommand -FilePath $SdbPath -CommandArguments $args
        if ($ran.Output -match 'tizen[_ ]?(\d+\.\d+)') { return $Matches[1] }
        if ($ran.Output -match 'platform_version:(\d+\.\d+)') { return $Matches[1] }
    }
    return ''
}

function Test-TizenVersionCompatible {
    param([string]$Actual, [string]$Required)
    if (-not $Actual -or -not $Required) { return $null }
    $a = $Actual.Split('.')
    $r = $Required.Split('.')
    $amax = [Math]::Max($a.Count, $r.Count)
    for ($i = 0; $i -lt $amax; $i++) {
        $av = 0; $rv = 0
        if ($i -lt $a.Count) { [void][int]::TryParse($a[$i], [ref]$av) }
        if ($i -lt $r.Count) { [void][int]::TryParse($r[$i], [ref]$rv) }
        if ($av -gt $rv) { return $true }
        if ($av -lt $rv) { return $false }
    }
    return $true
}

function Assert-ExistingBuildOutput {
    param([string]$BuildResult)
    if (-not (Test-Path -LiteralPath $BuildResult -PathType Container)) {
        throw "Missing .buildResult. Run .\deploy-tv.ps1 -BuildOnly or .\build.ps1 before -SkipBuild."
    }
    foreach ($name in @('config.xml','index.html','js\app.js')) {
        if (-not (Test-Path -LiteralPath (Join-Path $BuildResult $name))) {
            throw "Existing build output is incomplete (missing $name)."
        }
    }
}

function Assert-WgtIsSafe {
    param([string]$WgtPath)
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $zip = [System.IO.Compression.ZipFile]::OpenRead($WgtPath)
    try {
        $blocked = @()
        foreach ($entry in $zip.Entries) {
            $name = $entry.FullName.Replace('\','/')
            if ($name -match '(?i)(^|/)(tv-config\.json|profiles\.xml|.*\.(p12|pfx|key|pem)$)|(^|/)logs/') {
                $blocked += $name
            }
        }
        if ($blocked.Count) { throw ("Package contains private files: " + ($blocked -join ', ')) }
    } finally { $zip.Dispose() }
}

function Get-SingleWgt {
    param([string]$BuildResult)
    $packages = @(Get-ChildItem -LiteralPath $BuildResult -File -Filter '*.wgt' -ErrorAction SilentlyContinue)
    if ($packages.Count -ne 1) { throw "Expected one WGT in $BuildResult." }
    return $packages[0]
}

function Install-StagedWidget {
    param($Config, [string]$Serial, [string]$TargetName, [string]$WgtPath)
    $stageDir = Join-Path ([System.IO.Path]::GetTempPath()) ('SamsungTV-' + [guid]::NewGuid().ToString('N'))
    $stageFile = Join-Path $stageDir 'NetMirrorTV.wgt'
    New-Item -ItemType Directory -Path $stageDir -ErrorAction Stop | Out-Null
    $installCode = 1
    try {
        Copy-Item -LiteralPath $WgtPath -Destination $stageFile -ErrorAction Stop
        $originalHash = (Get-FileHash -LiteralPath $WgtPath -Algorithm SHA256).Hash
        $copyHash = (Get-FileHash -LiteralPath $stageFile -Algorithm SHA256).Hash
        if ($originalHash -ne $copyHash) { throw 'The staged WGT differs from the signed package. Installation stopped.' }
        if ($Serial) {
            $again = Select-PhysicalTvSerial -Lines (Get-SdbDeviceLines -SdbPath $Config.SdbExe) -TvIp $Config.TvIp -Port $Config.Port
            if ($again -ne $Serial) { throw "TV serial changed from $Serial to $again. Installation stopped." }
            $installArgs = @('install','-s',$Serial,'--name','NetMirrorTV.wgt','--',$stageDir)
            Write-Host "Installing on $Serial as NetMirrorTV.wgt"
        } elseif ($TargetName) {
            $installArgs = @('install','-t',$TargetName,'--name','NetMirrorTV.wgt','--',$stageDir)
            Write-Host "Installing on target $TargetName as NetMirrorTV.wgt"
        } else { throw 'No installation target was provided.' }
        $ran = Invoke-NativeCommand -FilePath $Config.TizenCli -CommandArguments $installArgs
        Write-Host $ran.Output
        $installCode = $ran.ExitCode
        if ($installCode -ne 0) { throw "Tizen install exited with code $installCode. The application was not uninstalled." }
    } finally {
        if (Test-Path -LiteralPath $stageFile) { Remove-Item -LiteralPath $stageFile -Force -ErrorAction SilentlyContinue }
        if (Test-Path -LiteralPath $stageDir) { Remove-Item -LiteralPath $stageDir -Force -ErrorAction SilentlyContinue }
    }
}

function Test-AppInstalled {
    param($Config, [string]$Serial)
    $ran = Invoke-NativeCommand -FilePath $Config.SdbExe -CommandArguments @('-s',$Serial,'shell','pkgcmd -l')
    if ($ran.ExitCode -ne 0 -or -not $ran.Output) { return $null }
    return [bool]($ran.Output -match [regex]::Escape($Config.App.Package))
}

function Remove-OldDeployLogs {
    param([string]$Directory, [int]$RetentionDays)
    if (-not (Test-Path -LiteralPath $Directory)) { return }
    $cutoff = (Get-Date).AddDays(-1 * $RetentionDays)
    Get-ChildItem -LiteralPath $Directory -File -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match '^(deploy|runtime)-\d{8}-\d{6}\.log$' -and $_.LastWriteTime -lt $cutoff } |
        Remove-Item -Force -ErrorAction SilentlyContinue
}

function ConvertTo-MouseSupportValue {
    param([string]$MouseMode)
    switch ($MouseMode) {
        'Enabled' { return 'enable' }
        'Disabled' { return 'disable' }
        'enable' { return 'enable' }
        'disable' { return 'disable' }
        default { throw "Mouse mode must be Enabled or Disabled. Received '$MouseMode'." }
    }
}

function Set-StagedMouseSupport {
    param([string]$StageRoot, [string]$MouseMode)
    $value = ConvertTo-MouseSupportValue $MouseMode
    $utf8 = New-Object System.Text.UTF8Encoding($false)
    $configPath = Join-Path $StageRoot 'config.xml'
    $config = [System.IO.File]::ReadAllText($configPath)
    if ([regex]::Matches($config, 'pointing-device-support="(?:enable|disable)"').Count -ne 1) {
        throw 'Staged config.xml must contain exactly one pointing-device-support attribute.'
    }
    $config = [regex]::Replace($config, 'pointing-device-support="(?:enable|disable)"', ('pointing-device-support="' + $value + '"'), 1)
    [System.IO.File]::WriteAllText($configPath, $config, $utf8)
    $scriptPath = Join-Path $StageRoot 'js\config.js'
    $script = [System.IO.File]::ReadAllText($scriptPath)
    if ([regex]::Matches($script, "POINTING_DEVICE_SUPPORT:\s*'(?:enable|disable)'").Count -ne 1) {
        throw 'Staged js/config.js must contain exactly one POINTING_DEVICE_SUPPORT value.'
    }
    $script = [regex]::Replace($script, "POINTING_DEVICE_SUPPORT:\s*'(?:enable|disable)'", ("POINTING_DEVICE_SUPPORT: '" + $value + "'"), 1)
    [System.IO.File]::WriteAllText($scriptPath, $script, $utf8)
    return $value
}

function Get-BuildMouseSupport {
    param([string]$BuildResult)
    $path = Join-Path $BuildResult 'config.xml'
    if (-not (Test-Path -LiteralPath $path)) { throw "Built config.xml was not found at $path" }
    [xml]$manifest = Get-Content -Raw -Encoding UTF8 -LiteralPath $path
    $settings = @($manifest.SelectNodes("//*[local-name()='setting']"))
    if ($settings.Count -ne 1) { throw "Built config.xml has $($settings.Count) tizen:setting elements." }
    return [string]$settings[0].GetAttribute('pointing-device-support')
}

function Assert-BuildMouseMode {
    param([string]$BuildResult, [string]$MouseMode)
    $expected = ConvertTo-MouseSupportValue $MouseMode
    $actual = Get-BuildMouseSupport -BuildResult $BuildResult
    if ($actual -ne $expected) {
        throw "Existing build has pointing-device-support=$actual, but -MouseMode $MouseMode requires $expected. Rebuild before installing."
    }
    $script = [System.IO.File]::ReadAllText((Join-Path $BuildResult 'js\config.js'))
    if ($script -notmatch ("POINTING_DEVICE_SUPPORT:\s*'" + [regex]::Escape($expected) + "'")) {
        throw "Existing js/config.js does not match -MouseMode $MouseMode."
    }
}

function Write-DeployBanner {
    param($Config, [string]$TargetLabel, [string]$MouseMode = 'Enabled')
    Write-Host '====================================================' -ForegroundColor Cyan
    Write-Host '        Samsung Smart TV Deployment' -ForegroundColor Cyan
    Write-Host '====================================================' -ForegroundColor Cyan
    Write-Host ("Application       {0}" -f $Config.App.Name)
    Write-Host ("Version           {0}" -f $Config.App.Version)
    Write-Host ("Application ID    {0}" -f $Config.App.Id)
    Write-Host ("Package ID        {0}" -f $Config.App.Package)
    Write-Host ("Target            {0}" -f $TargetLabel)
    Write-Host ("TV IP             {0}" -f $(if ($Config.TvIp) { $Config.TvIp } else { '(not required)' }))
    Write-Host ("Security Profile  {0}" -f $(if ($Config.SecurityProfile) { $Config.SecurityProfile } else { '(not required)' }))
    Write-Host ("Mouse mode        {0}" -f $MouseMode)
    Write-Host ''
}

function Write-DeploySummary {
    param([hashtable]$Status, [TimeSpan]$Elapsed)
    Write-Host '====================================================' -ForegroundColor Cyan
    Write-Host '              Deployment Summary' -ForegroundColor Cyan
    Write-Host '====================================================' -ForegroundColor Cyan
    foreach ($key in @('Configuration','SDK','Certificate','TV Connection','Compatibility','Build','Signing','Installation','Launch')) {
        $value = $Status[$key]
        if (-not $value) { $value = 'SKIPPED' }
        $color = 'Gray'
        if ($value -eq 'PASS') { $color = 'Green' }
        elseif ($value -eq 'FAIL') { $color = 'Red' }
        elseif ($value -eq 'UNKNOWN') { $color = 'Yellow' }
        Write-Host ("{0,-18}{1}" -f $key, $value) -ForegroundColor $color
    }
    Write-Host ("Total Time        {0:hh\:mm\:ss}" -f $Elapsed)
    Write-Host '====================================================' -ForegroundColor Cyan
}
