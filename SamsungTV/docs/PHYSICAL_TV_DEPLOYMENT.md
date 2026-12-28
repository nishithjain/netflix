# Physical Samsung TV deployment

Daily command, from `C:\Personal\NetFlix\SamsungTV`:

```powershell
.\deploy-tv.ps1
```

That reads `config\tv-config.json`, builds, signs, installs, and launches. You do not pass the TV address on later runs.

## Prerequisites

- Tizen Studio with the CLI at `tools\ide\bin\tizen.bat`. The usual path is `C:\tizen-studio`.
- Samsung TV Extension and Samsung Certificate Extension, installed with Tizen Package Manager.
- A Samsung TV certificate profile. The example file uses the name `SamsungTVPhysical`. The emulator profile `SamsungTVDev` can be entered instead if that profile's distributor certificate includes this television.
- Developer Mode on the TV.

This workflow does not start Emulator Manager and does not uninstall an existing application.

## Developer Mode

1. On the TV, open **Apps** and enter **12345** on the remote.
2. Turn **Developer mode** on.
3. Set **Host PC IP** to this computer's IPv4 address, then restart the TV.
4. On a computer, `ipconfig` shows the laptop address. Use the address on the same network as the TV, not a VPN or virtual adapter.
5. On the TV, **Settings → Network → Network Status** shows the TV address.

## Local configuration

`config\tv-config.example.json` is the tracked template. The first script run creates `config\tv-config.json` when that file is absent and never replaces it afterward.

Set `tv.ip` to the television address. Optionally change `tizen.securityProfile` and `tizen.sdkPath`. Do not put certificate passwords, keys, or account tokens in the file.

Value order:

1. Parameters such as `-TvIp` and `-SecurityProfile`
2. `SAMSUNG_TV_IP`, `SAMSUNG_TV_PORT`, `TIZEN_SECURITY_PROFILE`, `TIZEN_SDK_PATH` (and `TIZEN_STUDIO` for the SDK)
3. `config\tv-config.json`
4. Built-in defaults for optional limits

`TIZEN_TARGET_DEVICE` is not used. An emulator target has to be passed explicitly to `install-tv.ps1 -DeviceName`.

## Certificate and DUID

Tizen Studio → **Tools** → **Certificate Manager** → **Samsung** → **TV**.

1. Keep the existing author certificate. Do not create a second author identity if this application is already installed.
2. Create or edit the **Samsung distributor** certificate with **Public** privilege.
3. Connect the TV (`.\connect-tv.ps1`) and add its **DUID** to that distributor certificate.
4. The profile name must match `tizen.securityProfile`.

A generic Tizen distributor certificate is rejected by Samsung TVs. These scripts can see that a profile name exists. They cannot see whether the DUID was added. That remains **UNKNOWN** until an install on that TV succeeds.

## Commands

| Command | Result |
|---|---|
| `.\deploy-tv.ps1` | Build, sign, install, and launch |
| `.\deploy-tv.ps1 -CheckOnly` | SDK, profile, and TV connection only |
| `.\deploy-tv.ps1 -BuildOnly` | Build without a TV or certificate |
| `.\deploy-tv.ps1 -PackageOnly` | Build and sign, no TV |
| `.\deploy-tv.ps1 -SkipBuild` | Sign and install the current `.buildResult` |
| `.\deploy-tv.ps1 -SkipLaunch` | Install without launching |
| `.\deploy-tv.ps1 -Logs` | Also save a short runtime log |
| `.\deploy-tv.ps1 -TvIp 192.168.1.105` | Use this address once |
| `.\deploy-tv.ps1 -SecurityProfile SamsungTVDev` | Use this profile once |
| `.\deploy-tv.ps1 -ConfigPath .\config\tv-config.json` | Use another config file |

`.\check-environment.ps1`, `.\connect-tv.ps1`, `.\install-tv.ps1`, `.\run-tv.ps1`, and `.\collect-logs.ps1` read the same file. `.\build.ps1` still builds without a television.

The signed archive remains `.buildResult\NetMirror TV.wgt`. Install copies it to a temporary `NetMirrorTV.wgt`, checks the SHA-256 hash, and deletes only that temporary copy. The installed application id stays `N8tMirr0r1.SamsungTVFixed`.

## Updates and rollback

Run `.\deploy-tv.ps1` again after editing the application. Installation updates the existing package and does not clear application data.

These scripts never uninstall the application. If the signature does not match, fix the distributor certificate and install again. Keep an older signed `.wgt` yourself if you want a manual rollback.

## Logs

Deployment transcripts go to `logs\deploy-*.log`. `.\collect-logs.ps1` writes `logs\runtime-*.log` until you press Ctrl+C. Files older than `logging.retentionDays` are removed only when the name matches those two patterns.

## Troubleshooting

| What you see | What to change |
|---|---|
| Configure your Samsung TV IP address | Fill `tv.ip` |
| TCP port closed | Developer Mode, host PC IP, same subnet, TV restarted |
| Unauthorized or offline | Accept the TV prompt; reconnect |
| Another SDB device listed | The script uses only the configured address |
| Profile was not found | Certificate Manager profile name |
| Certificate or signature error | Samsung distributor certificate and this TV's DUID |
| Platform older than 6.0 | `config.xml` `required_version` is 6.0; install stops when the TV reports an older version |
| Version UNKNOWN | The TV did not report a platform version; install is not blocked for that alone |
| Package contains private files | The package is rejected. `config\tv-config.json` is not part of the web build |

## What stays out of Git and out of the WGT

`config\tv-config.json`, `logs\`, `.buildResult\`, `*.wgt`, `*.p12`, `*.pfx`, and `*.key` are gitignored. The web build copies the application files it needs rather than the whole folder. `scripts\validate_wgt.py` and the install step both reject a package that contains the personal config or signing material.
