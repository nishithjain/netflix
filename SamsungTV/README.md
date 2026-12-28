# NetMirror TV for Samsung Tizen

Version 1.3.0 · web widget · minimum Tizen 6.0 · Tizen Studio project `SamsungTVFixed`

Use this source tree for future edits. The archive folder is named `SamsungTV`. Its IDE name and application ID match the project that already launched on the Samsung 10.0 emulator. Keep a backup of the earlier project. Only one project named `SamsungTVFixed` can be imported into a single Tizen Studio workspace. PowerShell can work directly from the new folder with no import.

### Tizen Studio Problems panel

Tizen Studio does **not** read `.jshintrc` or `.jshintignore`. JSHint and CSSLint options live in the **workspace** preference store (this machine: `C:\Users\nrajanna\workspace`):

| Workspace file | What it changes |
|----------------|-----------------|
| `.metadata/.plugins/org.eclipse.core.runtime/.settings/org.tizen.web.jshint.prefs` | `curly=false`, `esversion=11`, exclude `tests` and `*.spec.js` / `*.test.js` |
| `.../org.tizen.web.csslint.prefs` | Turn off `known_properties` and `empty_rules` (validator does not know custom properties, Grid, or `object-fit`) |
| `.../org.tizen.web.webwidget.Validator.prefs` | Same folder/file exclusions for the web-widget checker |

`.jshintrc` is only for `npx jshint`. The Eclipse WST CSS validator is disabled for this project in `.settings/org.eclipse.wst.validation.prefs` because it cannot parse `var(--token)` and then reports false `Expected RBRACE` errors. JSDT exclusions are in `.settings/.jsdtscope`.

These preferences belong to the Tizen Studio workspace, not to a particular project entry. After importing `SamsungTV` again, run **Project → Clean** on that imported project. The folder’s `.project` name is still `SamsungTVFixed`, so a fresh import uses that name. Playwright is unchanged: `cd tests/e2e && npx playwright test`.

## Run on the Windows laptop

If your existing setup already launched the app, keep it. For a new Windows x64 machine using Studio 6.1, choose the [Web IDE installer](https://download.tizen.org/sdk/Installer/tizen-studio_6.1/web-ide_Tizen_Studio_6.1_windows-64.exe) and install Samsung TV Extensions, the desired TV emulator image and Samsung Certificate Extension in Package Manager. See [Samsung TV SDK setup](https://developer.samsung.com/smarttv/develop/getting-started/setting-up-sdk/installing-tv-sdk.html).

Extract `SamsungTV_1.3.0.zip` to a fresh folder. Start the Samsung TV emulator. For the machine and profile in the earlier successful launch, open PowerShell in the extracted `SamsungTV` folder, beside `build.ps1`.

```powershell
.\check-environment.ps1 -SecurityProfile "SamsungTVDev"
.\install-tv.ps1 -SecurityProfile "SamsungTVDev" -DeviceName "T-samsung-10.0-x86_64"
```

After a successful installation, launch the app.

```powershell
.\run-tv.ps1 -DeviceName "T-samsung-10.0-x86_64"
```

The install script builds from this folder, signs with your local profile and checks a temporary copy named `NetMirrorTV.wgt` before transfer. Your signed file stays in `.buildResult\NetMirror TV.wgt`. Do not pass `-SkipBuild` on the first run. The separate WGT provided with the handoff is an SDK test build. It does not carry your Samsung certificate. Samsung's [emulator installation policy](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-emulator/application-install-policy.html) applies.

Use `TIZEN_STUDIO` if the SDK is installed outside `C:\tizen-studio`. On a physical TV, enable developer mode, authorize that TV in the Samsung distributor profile and use the TV's local IP. Choose this device in place of an emulator target.

```powershell
$tv = Read-Host "TV address"
.\connect-tv.ps1 -TvIp $tv
.\install-tv.ps1 -TvIp $tv -DeviceName "" -SecurityProfile "SamsungTVDev"
```

After installation run `.\run-tv.ps1 -TvIp $tv -DeviceName ""`. A certificate profile that worked on the emulator may need an updated distributor certificate for a physical TV. Keep the author identity for upgrades. Keep certificate files, keys and passwords outside the repository.

## Choose a source

| Option | What opens |
|---|---|
| Developer demo | Five titles from the uploaded project with new illustrative artwork. Every Play sample action uses the same roughly five-second silent flower clip. The local clip is available at two actual resolutions with descriptive English WebVTT. |
| Connect catalog | A public, operator-authorized HTTPS JSON document in the format below. A successful connection is remembered on this device. Refresh or forget it in Settings. |
| Open NetMirror Live | A confirmation followed by a request to open the existing external site. Its availability, sign-in, remote control and playback depend on the website and TV. Reopen the widget to return. |
| Operator build | Starts directly in the supplied catalog. Omits demo titles, sample files, demo images and the external site launcher. |

The original public demo links can be enabled in Settings for compatibility checks. Availability varies. The default local clip avoids an external dependency. Nothing in this widget signs in to a content service on your behalf.

## Use the remote

Move with the D-pad. OK activates the focused control. Up from the first row of controls reaches the header. Search supports letters, numbers, Space, Delete and Clear. Selecting a result opens its details. A plus saves to My List and the heart toggles Liked.

Back closes the current overlay, leaves playback or returns to the previous screen. Back on Home asks before exiting. Escape emulates Back in a desktop browser. The transport keys and on-screen controls support play/pause, stop, fast-forward and rewind when the device sends those keys. Focus the timeline and press Left or Right to seek ten seconds. Speed is available for HTML video. Quality, subtitle and audio menus depend on the supplied media and player capabilities.

## Catalog specification

This is an input format implemented by this project. It is independent of the external website. Supply public media you have permission to distribute. No operator catalog or credentials were included with the request.

| Scope | Fields |
|---|---|
| Document | Required `rows` array. Optional `id`, `name` and full `hero` title. The first valid title becomes the hero when omitted. Give packaged libraries a distinct stable ID. |
| Row | `title` and `items` array of complete title records. Optional `id`. The first occurrence of each title ID provides its metadata. Reuse an ID across rows only for the same title. |
| Title | Required `id` and `title`. Use `type` of `movie` or `series`. Optional `year`, `rating`, `duration` in seconds, `language`, `poster`, `backdrop`, `description`, `genres`, `cast`, `crew` and `relatedIds`. Supply lists as string arrays. |
| Series | `seasons` array of objects with `name` and `episodes`. Each episode needs its own stable `id`, unique within the series, and `title`. Optional `episode`, `description`, `poster` and `duration`. Order determines the next episode across seasons. |
| Movie or episode | `streamUrl` and optional `streamType` of `mp4`, `hls` or `dash`. Alternatively provide `qualities` with `uri`, `label`, optional numeric `height` and `type`. A supplied default URL is considered first. Missing playback data produces an unavailable item. |
| Subtitles | For HTML video use `subtitles` entries with `uri`, `label` and `lang`. Files must be WebVTT. AVPlay uses tracks exposed in the stream. Audio menus require alternate tracks reported by the player. |

The feed's address must be HTTPS without user information, queries or fragments. Use public HTTPS URLs or relative paths for resources. A connected catalog resolves relative paths against the feed URL. Serve the JSON without redirects and allow the widget origin through CORS. Media serving should support byte-range requests. Provide CORS for external WebVTT and its accompanying media. Never put private keys, access tokens, login URLs or session material in this input. Anyone holding a WGT can read its contents.

### Create a catalog-only build

Keep the operator file outside this source tree. You can supply HTTPS resources exclusively or package authorized media in one flat folder. For the latter, use references such as `assets/media/<filename>` in the catalog. Only plain MP4, VTT, JPG, PNG and WebP files with simple filenames are accepted by the media-folder option. Omit the media argument for HTTPS-only catalogs.

```powershell
$catalog = Read-Host "Full path to your catalog JSON"
.\build.ps1 -CatalogPath $catalog
.\install-tv.ps1 -SkipBuild -SecurityProfile "SamsungTVDev" -DeviceName "T-samsung-10.0-x86_64"
```

For local files add `-MediaDirectory` and the folder path to the build command. Use `-SkipBuild` only after a successful custom build so the installer signs its output. An ordinary build returns to the default developer configuration. Each successful build replaces the generated `.buildResult` directory. Keep original media elsewhere. The packager accepts up to 6 MiB of JSON and 2 MiB of bundled VTT in total.

## Browser preview and verification

Use Node.js 20 or newer. From the source folder run `node tests/e2e/server.cjs`. Open [the loopback preview](http://127.0.0.1:8765/) and choose Developer demo. Stop the preview before the tests, which manage their own server on port 8765.

```powershell
Set-Location .\tests\e2e
npm ci --ignore-scripts
npx playwright install chromium
npm test -- --workers=1
```

Alternatively set `TV_CHROME` to the full path of an installed H.264-capable Chrome executable. A build of Chromium without H.264 support cannot complete the real MP4 checks. The scripts for package validation are documented in [TEST_REPORT.md](TEST_REPORT.md).

## Reports

- [Reference behavior and archive inventory](NETMIRROR_ANALYSIS.md)
- [Feature comparison and platform gaps](SAMSUNGTV_GAP_ANALYSIS.md)
- [Implementation and file changes](IMPLEMENTATION_REPORT.md)
- [Build, regression, playback and device test results](TEST_REPORT.md)

Files under `docs/` describe older releases. Follow this README for 1.3.0.

