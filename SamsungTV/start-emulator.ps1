# Launch the Samsung TV 10.0 emulator. Does not start the generic T-10.0 image.
param(
    [string]$VmName = 'T-samsung-10.0-x86_64',
    [int]$TimeoutSec = 180
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

if ($VmName -eq 'T-10.0-x86_64') {
    throw 'Refusing the generic T-10.0-x86_64 emulator. Use T-samsung-10.0-x86_64.'
}
if (-not $EmulatorCli -or -not (Test-Path -LiteralPath $EmulatorCli)) {
    throw "Emulator CLI not found. C:\tizen-studio has no tools\emulator. The installed emulator tools are expected beside a full SDK such as C:\tizen-studio1."
}

$vms = @(& $EmulatorCli list-vm 2>&1 | ForEach-Object { "$_".Trim() } | Where-Object { $_ -and $_ -notmatch '^Usage:' })
if ($vms -notcontains $VmName) {
    throw "VM '$VmName' is not installed. Package Manager: install the Samsung TV 10.0 emulator image. Do not select T-10.0-x86_64."
}

$already = @(Get-CimInstance Win32_Process -ErrorAction SilentlyContinue | Where-Object {
    $_.CommandLine -and $_.CommandLine -like "*$VmName*"
})
$online = @(Get-SdbOnlineSerials)
if ($already.Count -gt 0 -and $online.Count -gt 0) {
    Write-Host "[OK] $VmName is already running: $($online -join ', ')" -ForegroundColor Green
    exit 0
}

Write-Host "Launching $VmName ..." -ForegroundColor Cyan
& $EmulatorCli launch -n $VmName
if ($LASTEXITCODE -ne 0) { throw "em-cli launch exited with $LASTEXITCODE" }

$deadline = (Get-Date).AddSeconds($TimeoutSec)
do {
    Start-Sleep -Seconds 5
    $online = @(Get-SdbOnlineSerials)
    if ($online.Count -gt 0) {
        Write-Host "[OK] Emulator is online: $($online -join ', ')" -ForegroundColor Green
        exit 0
    }
    Write-Host "Waiting for sdb ($([int]($deadline - (Get-Date)).TotalSeconds)s left)..."
} while ((Get-Date) -lt $deadline)

throw "Timed out after $TimeoutSec seconds waiting for $VmName. sdb devices did not show a device."
