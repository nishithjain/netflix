# Report the local Tizen CLI, certificate profile, and Samsung TV emulator.
# Exit 0 when a build and emulator launch are possible. Exit 1 when a required tool is missing.
param(
    [string]$SecurityProfile = $(if ($env:TIZEN_SECURITY_PROFILE) { $env:TIZEN_SECURITY_PROFILE } else { 'SamsungTVDev' }),
    [string]$VmName = 'T-samsung-10.0-x86_64'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

$failed = $false
function Report([string]$Level, [string]$Message) {
    $color = @{ OK = 'Green'; WARN = 'Yellow'; FAIL = 'Red' }[$Level]
    Write-Host "[$Level] $Message" -ForegroundColor $color
    if ($Level -eq 'FAIL') { $script:failed = $true }
}

Write-Host "SamsungTV Tizen diagnosis" -ForegroundColor Cyan
Write-Host "Project: $ProjectRoot"
try {
    $id = Get-TizenApplicationId
    Report OK "Application ID $id (package stays N8tMirr0r1)"
} catch {
    Report FAIL $_.Exception.Message
}

if (Test-Path -LiteralPath $TizenCli) { Report OK "Tizen CLI: $TizenCli" }
else { Report FAIL "Tizen CLI not found. Expected tools\ide\bin\tizen.bat under C:\tizen-studio." }

if (Test-Path -LiteralPath $SdbExe) { Report OK "sdb: $SdbExe" }
else { Report FAIL "sdb not found at $SdbExe" }

$partialManager = 'C:\tizen-studio\tools\emulator\bin\emulator-manager.exe'
if (Test-Path -LiteralPath $partialManager) {
    Report OK "Emulator Manager in the CLI SDK: $partialManager"
} else {
    Report WARN "C:\tizen-studio has no Emulator Manager. The IDE menu fails when it looks only in that tree."
}
if ($EmulatorManager -and (Test-Path -LiteralPath $EmulatorManager)) {
    Report OK "Emulator Manager executable: $EmulatorManager"
} else {
    Report FAIL "Emulator Manager executable was not found. Install the TV emulator image with Package Manager."
}

if (Test-Path -LiteralPath $TizenCli) {
    Write-Host "CLI version: $(& $TizenCli version 2>&1)"
    if (Test-SecurityProfile $SecurityProfile) { Report OK "Certificate profile '$SecurityProfile' is installed." }
    else { Report FAIL "Certificate profile '$SecurityProfile' was not found. Create it in Certificate Manager." }
}

if ($EmulatorCli -and (Test-Path -LiteralPath $EmulatorCli)) {
    Write-Host "Virtual machines:"
    $vms = @(& $EmulatorCli list-vm 2>&1 | ForEach-Object { "$_".Trim() } | Where-Object { $_ })
    $vms | ForEach-Object { Write-Host $_ }
    if ($vms -contains $VmName) { Report OK "Samsung TV emulator VM '$VmName' exists." }
    else { Report FAIL "VM '$VmName' is not installed. Do not substitute T-10.0-x86_64." }
} else {
    Report FAIL "em-cli.bat was not found, so VMs cannot be listed."
}

Write-Host "sdb devices:"
if (Test-Path -LiteralPath $SdbExe) { & $SdbExe devices }

if ($failed) { exit 1 }
exit 0
