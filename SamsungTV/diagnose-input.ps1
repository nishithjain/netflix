# Collect a non-sensitive input diagnostic report for the personal laptop.
# Does not print passwords, cookies, tokens, or certificate keys.
# A television connection is attempted only when this computer's config has an IP.
param(
    [string]$ConfigPath,
    [switch]$SkipTv
)

$ErrorActionPreference = 'Continue'
. "$PSScriptRoot\scripts\tv-deploy.ps1"

function Redact-Text {
    param([string]$Text)
    if (-not $Text) { return '' }
    $clean = $Text
    $clean = [regex]::Replace($clean, '(?i)(password|passwd|token|cookie|secret|authorization|private[_ ]?key)\s*[=:]\s*\S+', '$1=[redacted]')
    $clean = [regex]::Replace($clean, '(?i)(Bearer)\s+\S+', '$1 [redacted]')
    return $clean
}

function Add-ReportLine {
    param($Lines, [string]$Text)
    [void]$Lines.Add((Redact-Text $Text))
}

function Read-MouseSupport {
    param([string]$Path)
    if (-not (Test-Path -LiteralPath $Path)) { return 'MISSING FILE' }
    try {
        [xml]$xml = Get-Content -Raw -Encoding UTF8 -LiteralPath $Path
        $settings = @($xml.SelectNodes("//*[local-name()='setting']"))
        if ($settings.Count -ne 1) { return "INVALID setting count $($settings.Count)" }
        $value = $settings[0].GetAttribute('pointing-device-support')
        if ($value -eq 'enable') { return 'enable' }
        if (-not $value) { return 'MISSING' }
        return $value
    } catch {
        return "INVALID XML $($_.Exception.Message)"
    }
}

$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$logDir = Join-Path $PSScriptRoot 'logs'
if (-not (Test-Path -LiteralPath $logDir)) { New-Item -ItemType Directory -Path $logDir | Out-Null }
$reportPath = Join-Path $logDir "input-diagnostics-$stamp.txt"
$lines = New-Object System.Collections.Generic.List[string]
Add-ReportLine $lines "NetMirror TV input diagnostic report"
Add-ReportLine $lines "Generated: $(Get-Date -Format o)"
Add-ReportLine $lines "Computer: $env:COMPUTERNAME"
Add-ReportLine $lines "PowerShell: $($PSVersionTable.PSVersion)"
Add-ReportLine $lines ""

$sourceConfig = Join-Path $PSScriptRoot 'config.xml'
$mouse = Read-MouseSupport $sourceConfig
Add-ReportLine $lines "Source config.xml mouse support: $mouse"
try {
    $meta = Get-WidgetMetadata -ManifestPath $sourceConfig
    Add-ReportLine $lines "Application version: $($meta.Version)"
    Add-ReportLine $lines "Application ID: $($meta.Id)"
    Add-ReportLine $lines "Package ID: $($meta.Package)"
    Add-ReportLine $lines "Required Tizen: $($meta.RequiredVersion)"
} catch {
    Add-ReportLine $lines "Application identity: UNAVAILABLE $($_.Exception.Message)"
}

$cfg = $null
try {
    $cfg = Get-SamsungTvDeploymentConfig -ConfigPath $ConfigPath -RequireSdk
    Add-ReportLine $lines "SDK path: $($cfg.SdkPath)"
    Add-ReportLine $lines "Tizen CLI: $($cfg.TizenCli)"
    Add-ReportLine $lines "SDB: $($cfg.SdbExe)"
    Add-ReportLine $lines "Security profile name: $($cfg.SecurityProfile)"
} catch {
    Add-ReportLine $lines "SDK: UNAVAILABLE $($_.Exception.Message)"
}

if ($cfg -and $cfg.TizenCli -and (Test-Path -LiteralPath $cfg.TizenCli)) {
    $version = Invoke-NativeCommand -FilePath $cfg.TizenCli -CommandArguments @('version')
    Add-ReportLine $lines "Tizen CLI version: $(Redact-Text $version.Output)"
    Add-ReportLine $lines "Tizen CLI command checked: version. This SDK has no cli-version command."
} else {
    Add-ReportLine $lines "Tizen CLI version: UNAVAILABLE"
}

Add-ReportLine $lines ""
Add-ReportLine $lines "Build output config.xml: $(Read-MouseSupport (Join-Path $PSScriptRoot '.buildResult\config.xml'))"
$wgtFiles = @()
$wgtFiles += @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot '.buildResult') -Filter '*.wgt' -ErrorAction SilentlyContinue)
$wgtFiles += @(Get-ChildItem -LiteralPath (Join-Path $PSScriptRoot 'releases') -Filter '*.wgt' -ErrorAction SilentlyContinue)
if (-not $wgtFiles) {
    Add-ReportLine $lines "Signed WGT: none found. Package on the personal laptop with .\deploy-tv.ps1 -PackageOnly or .\deploy-tv.ps1."
} else {
    $python = Get-Command python -ErrorAction SilentlyContinue
    foreach ($wgt in $wgtFiles) {
        Add-ReportLine $lines "WGT: $($wgt.Name)"
        if (-not $python) {
            Add-ReportLine $lines "  validator: python unavailable"
            continue
        }
        $validator = Join-Path $PSScriptRoot 'scripts\validate_wgt.py'
        $proc = New-Object System.Diagnostics.Process
        $proc.StartInfo.FileName = $python.Source
        $proc.StartInfo.Arguments = '"' + $validator + '" "' + $wgt.FullName + '"'
        $proc.StartInfo.UseShellExecute = $false
        $proc.StartInfo.RedirectStandardOutput = $true
        $proc.StartInfo.RedirectStandardError = $true
        $proc.StartInfo.CreateNoWindow = $true
        [void]$proc.Start()
        $stdOutText = $proc.StandardOutput.ReadToEnd()
        $stdErrText = $proc.StandardError.ReadToEnd()
        $proc.WaitForExit()
        if ($proc.ExitCode -eq 0) {
            foreach ($row in @($stdOutText -split "`r?`n")) { if ($row.Trim()) { Add-ReportLine $lines "  $($row.Trim())" } }
        } elseif ($stdErrText -match 'Mouse support is not explicitly enabled') {
            Add-ReportLine $lines "  FAIL pointing-device-support is not enable. This package predates 1.3.1."
        } else {
            Add-ReportLine $lines "  validator exit $($proc.ExitCode)"
            $brief = @($stdErrText -split "`r?`n" | Where-Object { $_.Trim() } | Select-Object -Last 2)
            foreach ($row in $brief) { Add-ReportLine $lines "  $($row.Trim())" }
        }
    }
}

Add-ReportLine $lines ""
Add-ReportLine $lines "Television"
if ($SkipTv -or -not $cfg -or -not $cfg.TvIp) {
    Add-ReportLine $lines "Connected TV: not attempted. Configure config\tv-config.json on the personal laptop, then run .\diagnose-input.ps1 there."
    Add-ReportLine $lines "Platform version: UNKNOWN"
    Add-ReportLine $lines "Installation status: UNKNOWN"
    Add-ReportLine $lines "Debugging availability: UNKNOWN until .\debug-tv.ps1 runs on the personal laptop."
} else {
    Add-ReportLine $lines "Configured TV endpoint: $($cfg.TvIp):$($cfg.Port)"
    $open = Test-TcpEndpoint -Ip $cfg.TvIp -Port $cfg.Port -TimeoutSeconds $cfg.TimeoutSec
    Add-ReportLine $lines "TCP open: $open"
    if (-not $open) {
        Add-ReportLine $lines "Connected TV: no"
        Add-ReportLine $lines "Platform version: UNKNOWN"
        Add-ReportLine $lines "Installation status: UNKNOWN"
    } else {
        try {
            $connected = Connect-PhysicalSamsungTv -Config $cfg
            if ($connected.Serial -match '^(emulator-\d+|T-\d|T-samsung)') {
                Add-ReportLine $lines "Refused emulator serial $($connected.Serial)"
            } else {
                Add-ReportLine $lines "Connected serial: $($connected.Serial)"
                $cap = Invoke-NativeCommand -FilePath $cfg.SdbExe -CommandArguments @('-s', $connected.Serial, 'capability')
                Add-ReportLine $lines "Capability:"
                foreach ($row in @($cap.Output -split "`r?`n")) { if ($row.Trim()) { Add-ReportLine $lines "  $($row.Trim())" } }
                $list = Invoke-NativeCommand -FilePath $cfg.SdbExe -CommandArguments @('-s', $connected.Serial, 'shell', '0', 'vd_applist')
                $installed = @(($list.Output -split "`r?`n") | Where-Object { $_ -match [regex]::Escape($cfg.App.Id) })
                if ($installed) {
                    Add-ReportLine $lines "Installation status: present"
                    foreach ($row in $installed) { Add-ReportLine $lines "  $row" }
                } else {
                    Add-ReportLine $lines "Installation status: application id not listed"
                }
                Add-ReportLine $lines "Debugging: run .\debug-tv.ps1 and open the printed http://127.0.0.1 port in Chrome."
            }
        } catch {
            Add-ReportLine $lines "Connected TV: FAILED $($_.Exception.Message)"
            Add-ReportLine $lines "Platform version: UNKNOWN"
            Add-ReportLine $lines "Installation status: UNKNOWN"
        }
    }
}

Add-ReportLine $lines ""
Add-ReportLine $lines "Recent deployment logs"
$recent = @(Get-ChildItem -LiteralPath $logDir -File -ErrorAction SilentlyContinue |
    Where-Object { $_.Name -notlike 'input-diagnostics-*' } |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 3)
if (-not $recent) {
    Add-ReportLine $lines "No deployment logs on this computer."
} else {
    foreach ($file in $recent) {
        Add-ReportLine $lines "Log: $($file.Name)"
        $content = Get-Content -LiteralPath $file.FullName -Tail 40 -ErrorAction SilentlyContinue
        foreach ($row in @($content)) {
            if ($row -match '(?i)\.(p12|pfx|pem|key)|certificate password|private key') { continue }
            Add-ReportLine $lines "  $row"
        }
    }
}

Add-ReportLine $lines ""
Add-ReportLine $lines "Desktop browser results are not physical TV results."
Add-ReportLine $lines "Full page login, USB mouse, and Google sign-in remain UNVERIFIED until this build is installed on the television."
$lines | Set-Content -LiteralPath $reportPath -Encoding UTF8
Write-Host "Report: $reportPath"
