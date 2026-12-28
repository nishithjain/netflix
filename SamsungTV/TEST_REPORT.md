# SamsungTV 1.3.0 verification

Run on 28 December 2026. **20 of 20 Playwright tests passed.** Both Tizen CLI builds succeeded. The packaged web entry was launched from extracted WGT contents in Chrome. This release has **not** been installed or run in Samsung's Tizen Web Runtime here.

## Build and package record

| Check | Outcome |
|---|---|
| Input integrity | Both named input ZIPs passed CRC checks. Original SHA-256 values matched after analysis and implementation. See [inventory](NETMIRROR_ANALYSIS.md). |
| Toolchain | Linux x64, PowerShell 7.5.9, Tizen CLI 2.5.25, Node.js 24.24.0, Playwright 1.66.1 and Chrome Headless Shell 135.0.7049.114. The CLI components were extracted into isolated build tooling. |
| Static checks | All 15 production JS files, test Node entry scripts and specs passed Node syntax checks. All seven PowerShell files parsed. The build script ran under PowerShell. Windows-specific installation, logging and launch commands were not executed against a device. |
| Packaging | `build.ps1` called `tizen build-web`. `tizen package -t wgt` created the WGT in `SamsungTV/.buildResult/NetMirror TV.wgt`. A byte-identical copy named `NetMirrorTV.wgt` is the delivered build. |
| Manifest | Version 1.3.0, app `N8tMirr0r1.SamsungTVFixed`, package `N8tMirr0r1`, profile `tv-samsung`, required version 6.0, `index.html` entry and bundled icon. |
| Default demo build | **2,188,791 bytes**, 40 entries, 38 author and 39 distributor file digests matched. No nested WGTs, dependency tree, docs, private keys or test files. |
| Separate operator build | Passed `-CatalogPath` and `-MediaDirectory` with one real CC0 clip and local VTT. 34 entries, 32 author and 33 distributor file digests matched. No demo catalog, hero, demo clip paths or site launcher. A QA-only intermediate, excluded from delivery. |
| Installation profile | Default Tizen SDK test signing only. No user certificate was accessed. CRC, manifest, referenced files, embedded data and file digests were checked. Device certificate trust and full signature-chain acceptance remain unverified. |

**SHA-256 of the delivered NetMirrorTV.wgt**

```text
f389f3577b4fe0adaa3252768cb8ba8b3fc411a2e628d519784a2d6b14eb8d03
```

Rebuilds can have a different hash because of signing data and archive timestamps. Use the source archive and your local `SamsungTVDev` profile for the Samsung TV emulator. A new signed WGT replaces the generic test signature. Samsung's [TV emulator certificate policy](https://developer.samsung.com/smarttv/develop/getting-started/using-sdk/tv-emulator/application-install-policy.html) explains this requirement.

## Browser tests

Final suite command inside `tests/e2e` with `TV_CHROME` pointing to the test browser was `npm test -- --workers=2 --timeout=35000`. Elapsed time reported by Playwright was 1.7 minutes. No skips. The original four app tests are byte-identical to the upload. The additional standalone navigation assertion runs within the launcher test after repairing its attempt to assign a read-only browser property.

| Suite and exercise | Result |
|---|---|
| Original 1 · Splash, Home, source banner, title and console | Pass |
| Original 2 · Movies, Series, Search, My List, Settings | Pass |
| Original 3 · Play, advancing playback time and DEMO label | Pass |
| Original 4 · Search, details and My List | Pass |
| Remote 1 · Directional launcher, external confirmation cancel, catalog keyboard, Back 10009, exit default, spatial unit check | Pass |
| Remote 2 · 1280 × 720 search using on-screen letters, pages, likes, list, history, recent query and return focus | Pass |
| Remote 3 · Settings, preference persistence, cross-column movement and safe confirmation cancel | Pass |
| Remote 4 · Actual H.264 decode, media keys, pause, two VTT cues, switch 540p to 360p at retained time, fit/fill, seek, rewind, play and stop | Pass |
| Remote 5 · Episode-specific resume, Back through details, return to original shelf, natural end, next prompt and episode history | Pass |
| Remote 6 · Connectivity notification, simulated document hide, resource release, resume and nested menu Back | Pass |
| Remote 7 · 3840 × 2160 stage scaling, speed 0.5×, five-second timeout, reveal and stop | Pass |
| Remote 8 · Simulated storage quota, stale watch history and legacy episode IDs | Pass |
| Catalog 1 · Packaged-mode isolation, credits, related IDs, genres, local media and unavailable items | Pass |
| Catalog 2 · Escaped titles, rejected unsafe resource schemes, missing image, duplicate IDs and 24-card paging | Pass |
| Catalog 3 · Malformed JSON, empty catalog, retry and refresh | Pass |
| Catalog 4 · HTTPS address validation, saved source, cancellation and stale failure suppression | Pass |
| Catalog 5 · Unsupported adaptive source, retry and restored focus | Pass |
| Catalog 6 · AVPlay interface calls, display rect, track-ID mapping in the adapter, milliseconds, stale callbacks, retry and close | Pass using a test double. No native decoding |
| Catalog 7 · Remote season switching, natural completion and automatic next across seasons | Pass |
| Catalog 8 · Long credits and description, scroll dialog and Back | Pass |

The Playwright catalog suite uses intercepted local fixtures to exercise error and metadata branches. The AVPlay double exists only in a test file. Neither fixtures nor any test runtime are in the WGT. The media checks use actual decoded video. The five-second file is shorter than the ten-second seek interval, so the tests check clamping at the start and end. The separate native adapter test checks a 17 to 27 second seek as 27,000 ms. An actual long-form seek on a TV is pending.

## Additional end-to-end checks

- **Offline demo package.** Extracted the delivered WGT into an isolated directory. A new browser context was put offline, then opened `index.html` by file URL. D-pad actions reached Home, started 540p playback, paused, enabled two WebVTT cues and returned to Play. Zero HTTP requests were made. No file-origin override was used.
- **Offline operator mode.** Extracted the separately built operator WGT and launched it offline. Home loaded the provided title immediately. The local 960 × 540 file advanced to 0.677 seconds, reported 5.005 seconds total, paused, exposed two cues and returned to Play. This verifies local packaging mechanics with a small authorized sample.
- **Network connector.** Launched the extracted demo widget and connected through the UI to a temporary HTTPS server on loopback. A dedicated temporary browser profile trusted the local test CA. The server received actual requests for `/feed.json`, `/flower.mp4` and `/flower.vtt`. The chosen library badge, cross-origin media playback, captions and Back passed. This separate check used no Playwright route interception and did not contact NetMirror. No local certificates are distributed.
- **Visual review.** Inspected the rendered 1920 × 1080 Home view and adjusted action icon spacing. Browser simulations exercised 720p and 4K viewports. These checks establish layout scaling, without establishing physical 4K playback or hardware overscan.

## Issues found and corrected

| Reproduction | Correction and recheck |
|---|---|
| Initial standalone Studio 6.1 CLI failed at 80 percent with a missing Eclipse runtime Plugin class. | Updated the isolated toolchain's official new-common-cli and new-web-cli components to package revision 2.5.106. The CLI still reports 2.5.25. Both builds passed. |
| The original selection test found the hero again in the derived Movies shelf. | Removed the redundant hero on short generated rows. All four original tests then passed. |
| Moving up from the third card skipped a short Continue watching row. | Prioritized visible candidates on the adjacent shelf. The episode test passed. |
| The initial preview server only sent full HTTP 200 responses. A paused quality change could return to zero. | Added a local test server with HTTP byte ranges, captured the live pause position and verified resolution, pause and time after changing files. |
| Chrome refused local XHR for the unpacked file entry. | The build embeds escaped inert startup, catalog and VTT data. Both WGT variants subsequently passed offline startup. |
| Some original sample hosts were unavailable in this environment. | Retained original links as an opt-in choice and used a short CC0 local video for repeatable tests. |

## Reproduce package checks

From the project root, after running the installer's build/sign step or a separate local package operation, use Python 3.9 or newer and the Playwright dependencies installed per [README.md](README.md).

```powershell
$wgt = Join-Path $PWD ".buildResult\NetMirror TV.wgt"
python .\scripts\validate_wgt.py $wgt
$folder = Join-Path $env:TEMP ("NMTV-Check-" + [guid]::NewGuid().ToString("N"))
New-Item -ItemType Directory -Path $folder | Out-Null
python -m zipfile -e $wgt $folder
node .\tests\e2e\check-package.cjs $folder
```

The last command is for the developer demo build. Use a fresh directory and only unpack a trusted WGT. The validation tool checks the file coverage of the normal two-signature layout. It does not assert a trusted chain.

## Remaining release checks

| Required environment | Pending action and pass condition |
|---|---|
| User's Samsung certificate profile and TV emulator | Rebuild and sign, verify the correct target in sdb, install, launch and see the source selector. The earlier v1.2-era success was on a different build. |
| Physical Samsung TV | Check actual remote key registration, long presses, Return, sleep/resume, cold relaunch, process exit, safe margins, background resource release, low-memory behavior and persistent storage. |
| Authorized clear HLS and DASH | Confirm AVPlay library access, prepare, display plane, real audio, subtitle language changes, seeking, fit/fill, stall recovery, completion and cleanup on the selected TV. |
| Production operator catalog | Check real access policy, CORS, TLS, codecs, entitlement requirements, catalog size, latency and rights. No production service was provided. |
| External site | Verify only with the service's permitted login flow. Navigation, session persistence, site playback and its own D-pad behavior remain unknown. No endpoint bypass, credential replay or service availability claim is made. |

