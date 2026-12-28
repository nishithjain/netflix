# Build, sign, install, and launch on the Samsung TV 10.0 emulator.
param(
    [string]$SecurityProfile = $(if ($env:TIZEN_SECURITY_PROFILE) { $env:TIZEN_SECURITY_PROFILE } else { 'SamsungTVDev' }),
    [string]$VmName = 'T-samsung-10.0-x86_64'
)

$ErrorActionPreference = 'Stop'
. "$PSScriptRoot\scripts\tizen-config.ps1"

if ($VmName -eq 'T-10.0-x86_64') {
    throw 'Refusing the generic T-10.0-x86_64 emulator. Use T-samsung-10.0-x86_64.'
}

& "$PSScriptRoot\start-emulator.ps1" -VmName $VmName
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

& "$PSScriptRoot\install-tv.ps1" -SecurityProfile $SecurityProfile -DeviceName $VmName
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

& "$PSScriptRoot\run-tv.ps1" -DeviceName $VmName
exit $LASTEXITCODE
