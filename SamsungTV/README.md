# NetMirror TV (Samsung Tizen)

Standalone Samsung Smart TV web application inspired by the NetMirror TV layout and spatial navigation in `Netmirror/scripts/v385/tv_ui_v385.js`. All new code lives in `SamsungTV/`; `Netmirror/` and `Catflix/` are untouched.

**v1.1.0** — Demo content is clearly labeled; live NetMirror requires optional session cookie + proxy. See [`docs/COMPLETION_REPORT.md`](docs/COMPLETION_REPORT.md) and [`docs/FUNCTIONAL_AUDIT.md`](docs/FUNCTIONAL_AUDIT.md).

## Workspace layout

```
c:\Personal\NetFlix\
  Catflix\
  Netmirror\
  SamsungTV\          ← this project
```

Open **`c:\Personal\NetFlix`** in the IDE if you need all three siblings visible.

## Assumed Tizen baseline

- **Profile:** `tv-samsung`
- **Minimum Tizen:** **6.0** (2021 TVs and later). Samsung model was not detected from this PC; AVPlay + HLS paths target Tizen 6+.
- **CLI verified:** Tizen CLI **2.5.25** at `C:\tizen-studio\tools\ide\bin\tizen.bat`

## Features

- 1920×1080 scaled UI, dark + red accent theme (optional “nothing” theme in Settings)
- Screens: Splash, Home, Movies, Series, Search, Detail, Seasons/Episodes, My List, Continue Watching, Settings, Player, Offline/Error
- Remote: D-pad spatial focus (`findNext` / `getFocusable` pattern from NetMirror), Back **10009**, media keys via `tizen.tvinputdevice`
- Player: HTML5 MP4 + Samsung **AVPlay** for HLS (`.m3u8`)
- Desktop keyboard: arrows, Enter, Escape/Backspace for testing in a browser
- Catalog: bundled `assets/catalog.json` + optional NetMirror HTML tray merge (`net89.cc`) when online

## Local browser test

Serve the folder (required for `fetch` of `catalog.json`):

```powershell
cd c:\Personal\NetFlix\SamsungTV
python -m http.server 8080
```

Open `http://localhost:8080/` and use arrow keys + Enter.

## Certificate profile (required for device install)

No author certificate was found on this machine (`tizen security-profiles list` was empty). Create one in **Tizen Studio → Tools → Certificate Manager** (Samsung TV extension), then:

```powershell
$C = "C:\tizen-studio\tools\ide\bin\tizen.bat"
& $C security-profiles add -n NetMirrorTV -p <path-to-author.p12> -a <author-password>
```

## Build package (.wgt)

```powershell
cd c:\Personal\NetFlix\SamsungTV
$C = "C:\tizen-studio\tools\ide\bin\tizen.bat"
& $C package -t wgt -s NetMirrorTV -- .
```

Output: `NetMirror TV.wgt` (name from `config.xml`).

## Install on TV (example)

Enable developer mode on the TV, connect IP, then:

```powershell
& "C:\tizen-studio\tools\sdb.exe" connect <TV_IP>
& $C install -n "NetMirror TV.wgt" -t <TV_IP>
```

## Architecture notes (vs NetMirror)

| NetMirror (Electron/Android) | SamsungTV |
|------------------------------|-----------|
| Injects `enhancer.js` into `net89.cc` | Native screens + `content-provider.js` |
| `NetMirrorNative` IPC | `tizen-bridge.js` + `localStorage` |
| JW Player / page DOM | `player.js` + `avplay.js` |
| `buildTvTopBar()` on live site | Static top bar in `index.html` + `app.js` |

Remote catalog mode reuses NetMirror-style `User-Agent` and `X-Requested-With` headers; full playback for scraped IDs depends on reachable stream URLs from the origin.

## Project structure

See repository tree under `SamsungTV/` (`config.xml`, `index.html`, `css/`, `js/`, `assets/`, `tests/`).

## License

MIT (see `config.xml` metadata).