# Open SamsungTV in Tizen Studio

The source folder is `C:\Personal\NetFlix\SamsungTV`. The IDE project name is `SamsungTV`. The application that the emulator already knows is still `N8tMirr0r1.SamsungTVFixed`, package `N8tMirr0r1`. Do not change those IDs and do not make a second copy of the folder.

## Import without duplicating files

1. Quit Tizen Studio.
2. If the old `SamsungTVFixed` entry is still listed, right-click it and choose **Delete**. When asked, do **not** delete the contents on disk.
3. **File → Import → Tizen → Tizen Project** (or **General → Existing Projects into Workspace**).
4. Choose **Select root directory** and browse to `C:\Personal\NetFlix\SamsungTV`.
5. Confirm the project name shown is `SamsungTV`. Leave **Copy projects into workspace** unchecked.
6. Finish, then **Project → Clean** on `SamsungTV`.

The workspace that last contained this tree is `C:\Users\nrajanna\workspace`. `workspace1` has no project. Use the workspace you actually open. The validator settings were copied into `workspace`, `workspace1`, and `tizen-workspace`.

## What this computer has installed

| Piece | Location | Status on this PC |
|-------|----------|-------------------|
| Tizen CLI 2.5.25 and sdb | `C:\tizen-studio` | Present. Certificate data is `C:\tizen-studio-data`. |
| SamsungTVDev profile | Certificate Manager store | Present and active. Author and distributor certificates are Samsung certificates. |
| Emulator Manager and TV images | `C:\tizen-studio1` | Present. VMs: `T-samsung-10.0-x86_64` and `T-10.0-x86_64`. |
| Emulator under `C:\tizen-studio\tools\emulator` | — | **Not installed.** Tools → Emulator Manager fails when the IDE looks only in that tree. |

Launch Emulator Manager directly with:

```powershell
& "C:\tizen-studio1\tools\emulator\bin\emulator-manager.exe"
```

That executable stayed running when started from PowerShell. Use the VM **T-samsung-10.0-x86_64** (platform `tv-samsung-10.0-x86_64`, 1920x1080). Do not use `T-10.0-x86_64`.

To put the emulator into the `C:\tizen-studio` tree as well, open `C:\tizen-studio\package-manager\package-manager.exe`, select the Samsung TV extension and the Samsung TV 10.0 emulator image, and install them into that SDK. Do not uninstall the copy under `C:\tizen-studio1`.

## Build and install from PowerShell

From `C:\Personal\NetFlix\SamsungTV`:

```powershell
.\diagnose-tizen.ps1
.\start-emulator.ps1
.\deploy-emulator.ps1 -SecurityProfile SamsungTVDev
```

`deploy-emulator.ps1` builds, signs with the SamsungTVDev profile, copies the package to a temporary `NetMirrorTV.wgt` (the emulator rejects the spaced name `NetMirror TV.wgt`), installs it, and launches `N8tMirr0r1.SamsungTVFixed`.

## Run from Tizen Studio

Right-click `SamsungTV` → **Run As → Tizen Web Application**. The active certificate profile must be SamsungTVDev, and the target must be the Samsung TV 10.0 emulator.

## Physical TV

1. On the TV, enable Developer Mode and note its IP address.
2. `.\connect-tv.ps1 -TvIp <tv-ip>`
3. `.\install-tv.ps1 -SecurityProfile SamsungTVDev -TvIp <tv-ip>`
4. `.\run-tv.ps1 -TvIp <tv-ip>`

The same Samsung distributor certificate must include that TV. This session did not install onto a physical TV.
