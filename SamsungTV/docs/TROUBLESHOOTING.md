# Troubleshooting

## Emulator Manager does not open from the IDE

`C:\tizen-studio` is the CLI and certificate SDK. It has `tools\ide\bin\tizen.bat` and `tools\sdb.exe`, and its data directory is `C:\tizen-studio-data`. It does **not** contain `tools\emulator\bin\emulator-manager.exe`, and it has no `platforms` directory.

The emulator program, skins, and both virtual machines are installed under `C:\tizen-studio1`. Starting `C:\tizen-studio1\tools\emulator\bin\emulator-manager.exe` succeeded: the process stayed running (PID recorded during diagnosis).

The IDE menu fails when its install root is `C:\tizen-studio` and it looks for Emulator Manager relative to that root. Use the direct executable above, or install the Samsung TV emulator package into `C:\tizen-studio` with that tree's Package Manager. Do not delete the existing VMs.

## Stale SamsungTVFixed project

The IDE name used to be `SamsungTVFixed`. It is now `SamsungTV` in `.project`. The widget identity is unchanged:

- Application ID: `N8tMirr0r1.SamsungTVFixed`
- Package ID: `N8tMirr0r1`

Delete only the old IDE entry. Do not delete the folder and do not create another project beside it.

## Hundreds of JavaScript or CSS problems

Tizen Studio's JSHint does not read `.jshintrc`. It reads the workspace file:

`C:\Users\nrajanna\workspace\.metadata\.plugins\org.eclipse.core.runtime\.settings\org.tizen.web.jshint.prefs`

That file sets `curly=false` and `esversion=11`, and it excludes file names containing `spec` or `.test` plus the `tests` folder. CSSLint's `known_properties` rule is off because it does not know custom properties, Grid, or `object-fit`. The obsolete Eclipse CSS parser is turned off for this project only, in `.settings/org.eclipse.wst.validation.prefs`. JSHint, CSSLint, and the widget checker stay enabled.

After importing, use **Project → Clean**. If Eclipse was open while those preference files were written, quit it and confirm `curly=false` is still in the file before starting it again. A running IDE rewrites the file from memory on exit.

## Install fails with a certificate chain error

The generic Tizen distributor certificate is rejected by the Samsung emulator. Use `-SecurityProfile SamsungTVDev`. `tizen security-profiles list` shows that profile as active.

## Install fails on `NetMirror TV.wgt`

`install-tv.ps1` copies the signed package to a temporary `NetMirrorTV.wgt` and installs that name. Do not rename the signed file inside `.buildResult`.

## Command-line checks

```powershell
.\diagnose-tizen.ps1
& "C:\tizen-studio1\tools\emulator\bin\em-cli.bat" list-vm
& "C:\tizen-studio\tools\sdb.exe" devices
```
