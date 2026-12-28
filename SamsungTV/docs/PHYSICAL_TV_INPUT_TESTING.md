# Physical TV input testing

Use the personal laptop, in `D:\GitHub\netflix\SamsungTV`, after the 1.3.1 changes are present. Do not copy `config\tv-config.json` from the office laptop. The television address and certificate profile stay in the personal copy.

The office laptop must not run `.\deploy-tv.ps1`, `.\deploy-tv.ps1 -CheckOnly`, or `.\connect-tv.ps1`.

## Transfer

From the office clone, review and commit only the SamsungTV changes you intend to move. Do not commit `config\tv-config.json`, `logs\`, `.buildResult\`, `*.wgt`, certificates, or `profiles.xml`.

```powershell
git status
git diff -- SamsungTV
git add SamsungTV
git commit -m "Enable TV mouse support and add input diagnostics."
git push
```

On the personal laptop:

```powershell
cd D:\GitHub\netflix\SamsungTV
git pull
```

Confirm the bottom of the launcher will show `NetMirror TV 1.3.1` after install. Confirm `config.xml` contains `pointing-device-support="enable"` and `version="1.3.1"`.

## Install

```powershell
cd D:\GitHub\netflix\SamsungTV
.\deploy-tv.ps1
```

That uses the personal `config\tv-config.json`, builds, signs, installs, and launches. If the signed package should be checked before install:

```powershell
.\deploy-tv.ps1 -PackageOnly
python .\scripts\validate_wgt.py ".\.buildResult\NetMirror TV.wgt"
.\deploy-tv.ps1 -SkipBuild
```

The validator must print `pointing-device-support=enable`.

## Checks on the television

1. Launcher shows `NetMirror TV 1.3.1`.
2. Settings and Input diagnostics open with the remote and a USB mouse.
3. Input diagnostics starts with grey NOT TESTED rows. Move the physical mouse and press the test button. Green means that event arrived. Grey means it was not tried.
4. Type a test value in the email field. The log may show a length. It must not show the characters.
5. Change the NetMirror hostname, press Save, then Open NetMirror Live.
6. Repeat Full page, Live Shell, and Samsung Internet. Samsung Internet is the known-good path and must remain available.
7. From Developer demo home, Back returns to the launcher. From the launcher, Back asks before exit.

Record Full page mouse, remote, email, virtual keyboard, and Google login as pass or fail. Do not treat a desktop browser run as a television result.

## Diagnostics to bring back

```powershell
cd D:\GitHub\netflix\SamsungTV
.\diagnose-input.ps1
.\debug-tv.ps1
```

`diagnose-input.ps1` writes `logs\input-diagnostics-YYYYMMDD-HHMMSS.txt`. `debug-tv.ps1` prints a `http://127.0.0.1` Web Inspector address when the TV returns a port. Open that address in Chrome on the personal laptop. Do not copy cookies, passwords, or tokens out of the inspector.

`sdb help` on this SDK lists `connect`, `shell`, and `forward`. The inspector command used after connect is `sdb -s <serial> shell 0 debug <application id>`, then `forward` for the port in that output. Plugin commands such as capability are available only after a serial is selected. The scripts refuse an emulator serial.
