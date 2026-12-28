# Mouse mode comparison

Version 1.3.1. This experiment checks whether `pointing-device-support` changes native directional navigation on a Samsung TV. It does not change remote-key handling, focus code, or the Live handoff.

## What the S90D already showed

On Tizen 9.0, with mouse support enabled:

- A USB mouse works in NetMirror Live.
- The remote works in Developer Demo.
- In NetMirror Live Full Page mode, Down scrolls the website and Left and Right do not select posters.
- Unplugging the mouse and restarting the application does not restore remote navigation.

Those results are for the Enabled package. The Disabled package has not been tested on the television.

## What each package contains

The source `config.xml` stays at `pointing-device-support="enable"`. A build copies the app into a temporary directory, sets the mouse attribute and `POINTING_DEVICE_SUPPORT` there, and builds from that copy. The source files are not rewritten.

| Command | Package setting | Launcher label |
|---|---|---|
| `.\deploy-tv.ps1` | `enable` | `NetMirror TV 1.3.1 \| Mouse Enabled` |
| `.\deploy-tv.ps1 -MouseMode Enabled` | `enable` | `NetMirror TV 1.3.1 \| Mouse Enabled` |
| `.\deploy-tv.ps1 -MouseMode Disabled` | `disable` | `NetMirror TV 1.3.1 \| Mouse Disabled` |

The label is compiled from the packaged constant. It is not a Settings preference. Samsung Internet, Full page, and Live Shell stay available. The install updates the same application ID. It does not uninstall the app or clear its saved data.

Office builds that must not contact the television:

```powershell
.\deploy-tv.ps1 -BuildOnly -MouseMode Enabled
.\deploy-tv.ps1 -BuildOnly -MouseMode Disabled
```

`.buildResult` holds whichever variant was built last. Confirm `config.xml` in that folder before signing. A signed package is checked with:

```powershell
python .\scripts\validate_wgt.py ".\.buildResult\NetMirror TV.wgt" --mouse enable
python .\scripts\validate_wgt.py ".\.buildResult\NetMirror TV.wgt" --mouse disable
```

Use the value that matches the package. The default check expects `enable`.

## Personal-laptop procedure

Use `D:\GitHub\netflix\SamsungTV` and its existing `config\tv-config.json`. Do not uninstall NetMirror TV.

1. `git pull`.
2. `.\deploy-tv.ps1 -MouseMode Enabled`.
3. Confirm the launcher says `NetMirror TV 1.3.1 | Mouse Enabled`.
4. Open NetMirror Live in Full page mode. Record mouse movement, Down, Left, Right, and whether posters can be selected. Leave Samsung Internet available as the working path.
5. Exit back to the launcher.
6. `.\deploy-tv.ps1 -MouseMode Disabled`.
7. Confirm the launcher now says `NetMirror TV 1.3.1 | Mouse Disabled`. If it still says Enabled, the new package is not the one running.
8. Repeat the same Full page checks. Also try the remote with the USB mouse unplugged.
9. Restore the mouse-enabled package with `.\deploy-tv.ps1` when the comparison is finished.

Record each result as pass, fail, or not tried. A desktop browser run does not answer this comparison.
