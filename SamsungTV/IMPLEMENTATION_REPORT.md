# NetMirror TV 1.3.0 implementation report

Prepared on 28 December 2026 for the supplied SamsungTV Tizen web project.

## Result

The widget has a working local catalog experience. It can also open a compatible authorized JSON catalog via HTTPS or start directly in an operator-supplied catalog packaged at build time. The supplied build defaults to a clearly identified demo. Its titles use one rights-cleared short clip for playback testing.

The existing external website option asks for confirmation and hands control to the website. The widget does not read that document's cookies, inject scripts, automate verification or use the site's private player APIs. Website loading, account access, remote compatibility and playback remain unverified. The operator format in [README.md](README.md) is a project input specification. It does not claim a new NetMirror endpoint exists.

## Architecture and reasons for change

| Layer | Implementation and behavior |
|---|---|
| Tizen entry | Retained `config.xml` and `index.html`. Restored the working identifier `N8tMirr0r1.SamsungTVFixed`, package `N8tMirr0r1`, IDE project name `SamsungTVFixed` and WebNature from the previously successful project. The source folder remains `SamsungTV`. |
| UI lifecycle | `app.js` owns routes, overlays, the navigation stack, loading cancellation, user choices and exit confirmation. `views.js` renders cards, hero, sections, grid, search, keyboard, library, metadata and episodes. The existing global namespace and browser-native APIs are preserved. |
| Focus and input | `navigation.js` uses visible controls within the frontmost overlay. Stable route state and logical focus keys restore a card or control after a rebuild. Rail movement is ordered, vertical movement checks neighbors, and headers and keyboard panels have explicit boundaries. `remote.js` maps Enter, D-pad, media and Back events. |
| Sources | `netmirror-client.js` loads bounded JSON and normalizes addresses. `content-provider.js` builds an ID index, normalizes sources and episodes, performs filtering and identifies related titles. The last usable catalog survives a failed refresh. Canceling invalidates the pending result, including delayed errors. A network request may remain in flight until the timeout. |
| Accounts | `authentication.js` clears the obsolete credential slot without deleting lists. `verification-service.js` checks the selected HTTPS destination before a user-confirmed handoff. Removed unreachable origin-only calls, which could never authenticate the bundled shell. |
| Storage | `storage.js` handles preferences, likes, lists, history, progress and recent queries. The old demo keys and episode record format are read. Other sources use distinct namespaces. A write failure uses an in-memory copy for the remaining session. |
| Player | `player.js` owns one active session and controls. `avplay.js` adapts Samsung methods and milliseconds. HTML media uses seconds. A new attempt invalidates old callbacks, and all close paths release media, timers, subtitles and listeners. |
| Platform | `tizen-bridge.js` registers optional keys, loads the platform-provided Web APIs script on Tizen, centers the scaled TV stage and releases on hidden, pagehide and unload. Return goes to the prior screen. Saved playback can be resumed by the user. |
| Styling | Four existing CSS files supply dark cinema, alternate Nothing and OLED palettes, an optional reduced-motion mode, bundled typography, oversized landscape cards, visible rings and a separate transparent native-player plane. |

## Screen behavior

- **Source selector.** Developer demo starts without a server. Connect catalog accepts a user-supplied public HTTPS JSON address. Live displays a confirmation with the selected hostname. Operator builds bypass the selector entirely.
- **Home.** The selected source supplies the hero, description and rows. Progress appears before category trays. A long shelf includes See all. Additional categories are reachable through the category index. Rows without items disappear. Empty catalogs have a refresh action.
- **Movies and Series.** Data-derived genre chips filter paged cards. The main categories remain visible even when a filtered result is empty.
- **Details.** Show type, year, rating, duration, language, available genres, cast and crew, list and like actions. Long metadata can be read in a scrollable modal. A missing playable source produces an availability message. Explicit related IDs take priority over shared genres, then same-row suggestions.
- **Episodes.** Season chips switch the list. Available episodes show number, title, description, image and saved position. Episode identity uses its series as well as its own ID. Missing sources are labeled unavailable.
- **Search.** The remote keyboard includes letters, digits, space, delete and clear. The catalog editor adds address symbols and uppercase. Searching indexes title, year, people, genres, language and episode names. Multi-word matches require all terms. Type filters, results, prior searches and clear actions are functional.
- **Library.** My List, Liked, Continue watching and History are separate tabs with movie or series filters. Partial entries resume the matching item. Finished entries leave Continue watching. A completed series item opens the parent detail page.
- **Settings.** Theme, reduced motion, picture size, quality policy, captions, auto-next and available sources persist locally. Refresh, change or forget a catalog and clear progress, history or searches from this screen. The Forget action removes the saved launch address. It does not erase source-specific library entries.
- **Playback.** A full-screen HUD shows the title, source, current time, duration, progress, transport, fit/fill and context-dependent track or variant options. Only applicable controls are shown. Back closes an open track chooser first. Pause keeps controls visible. After five seconds of uninterrupted playback controls hide. A direction reveals them.

## Media and resource decisions

The media descriptor is attached to the supplied movie or episode. There is no resolver for restricted content. MP4 uses HTML video. Clear HLS and DASH are routed to Samsung AVPlay when exposed. A browser fallback requires native support for the corresponding MIME type. No runtime streaming library was added.

HTML selection changes the actual source file, restores time and the paused state, and offers six playback speeds. WebVTT is handled through real HTML tracks. HTML alternate audio depends on `audioTracks`. AVPlay uses asynchronous preparation, a 1920 × 1080 display rectangle, buffering and time events, playback completion, error handling and available track IDs. Adaptive quality can stay automatic within a manifest. The manual quality list uses supplied alternatives, without fabricating bitrates or enumerating unavailable player levels.

Progress is saved on pause, session changes, exit and periodically at eight seconds. Resume begins at the smaller of five seconds and ten percent of the running time, before 92 percent completion. History retains up to 100 entries for 15 calendar days. Continue watching holds 40 entries, saved and liked lists up to 500 each, recent queries six and the route stack 20. No cloud sync is assumed.

Network catalog requests use credential omission, no redirects, a 12-second timeout and an advertised size check. Parsed text is checked against a limit of 6,291,456 JavaScript characters. Unannounced or incorrectly reported response lengths can still occupy memory before the post-read check. Catalog normalization limits unique titles to 5,000. Home displays up to 12 supplied shelves initially, with 12 cards per shelf. Grids add 24 at a time. Images are lazy when supported. The in-memory index lives for the active source. Refresh reads the source again. Network media is not cached by a custom download service.

Selected connection errors and stalls can retry up to three times with increasing delays. Unsupported playback and terminal errors offer Retry or Back. The visible offline status is advisory. The signed widget includes local startup and catalog data as inert, escaped JSON plus local VTT data. This allows local media to work on runtimes that reject file-origin XHR. Developer source served over HTTP continues to load the individual asset files.

## File changes

All target paths below are relative to `SamsungTV/`.

| Status | Paths |
|---|---|
| Added application code | `js/views.js`, `assets/start.json` |
| Added assets | `assets/signal.jpg`, `assets/bunny.jpg`, `assets/dream.jpg`, `assets/harbor.jpg`, `assets/sintel.jpg`, `assets/flower.mp4`, `assets/flower-360.mp4`, `assets/flower.vtt`, three TTF files and two OFL notices under `assets/fonts/` |
| Added tests and validation | `scripts/validate_wgt.py`, `tests/e2e/server.cjs`, `tests/e2e/check-package.cjs`, `tests/e2e/specs/remote.spec.js`, `tests/e2e/specs/catalog.spec.js` |
| Added reports | `NETMIRROR_ANALYSIS.md`, `SAMSUNGTV_GAP_ANALYSIS.md`, `IMPLEMENTATION_REPORT.md`, `TEST_REPORT.md` |
| Modified project | `.project`, `.tproject`, `.gitignore`, `config.xml`, `index.html`, `README.md`, `assets/catalog.json` |
| Modified JS | `app.js`, `authentication.js`, `avplay.js`, `config.js`, `content-provider.js`, `navigation.js`, `netmirror-client.js`, `player.js`, `remote.js`, `settings.js`, `storage.js`, `tizen-bridge.js` and `verification-service.js` under `js/` |
| Modified presentation | `css/main.css`, `css/player.css`, `css/television.css`, `css/themes.css` |
| Modified tools | `build.ps1`, `check-environment.ps1`, `connect-tv.ps1`, `install-tv.ps1`, `run-tv.ps1`, `scripts/tizen-config.ps1`, `tests/e2e/playwright.config.js` and `tests/navigation.test.js` |
| Preserved | Original application icon, fallback SVG, error handler, log capture, Playwright dependency files and all four original end-to-end tests. The five pre-release documents under `docs/` are marked as historical. |
| Excluded generated material | Old WGT files, signatures, manifests, dependency trees, screenshots, transient test results and previous build outputs. Neither uploaded ZIP was overwritten. |

## Dependencies and deployment

No npm runtime dependency was added. The existing Playwright lockfile drives development tests. The loopback preview uses Node's standard library and supports byte ranges. The optional WGT checker uses Python 3 standard libraries. Samsung Web APIs come from the device.

The build is staged from runtime files before Tizen compilation. `-CatalogPath` replaces developer launch data and omits the demo catalog, demo images and sample media. `-MediaDirectory` adds an explicit folder of allowed media. No certificate or security profile is packaged in source. The installer signs locally, copies the WGT as `NetMirrorTV.wgt` to a unique temporary directory, checks the copy's hash and installs on the selected target. This preserves the previous successful transfer workaround.

The original demo titles are unchanged. New illustrative demo artwork was generated for this app. It does not represent the contents of the short clip. The media uses the [MDN CC0 flower sample](https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4) already referenced by the target, a smaller derivative and two original descriptive captions. The local clip is silent. Inter and Bebas Neue are packaged with their OFL notices. The uploaded project icon and widget metadata were retained. Review branding, content rights, data access domains and distribution metadata before a public release.

## Release limits

- A connected Samsung device or TV emulator with local Samsung signing is still required to verify installation, launch, real remote keys, decoder support, track selection, AVPlay rendering, suspension and memory behavior.
- External site operation, first-party authentication and production catalog rights were unavailable. Browser checks cannot establish these.
- The default demo and catalog connector accept multiple operator-controlled origins. A production distributor should restrict manifest access to its actual permitted hosts. No account credentials or private keys should enter the WGT.
- Download queues, provider authentication, Android-only display settings, subscription enforcement services, DRM license clients, device pairing and group synchronization are outside the supplied TV integration. No placeholder screens were added for them.

## Platform references

[Samsung AVPlay usage](https://developer.samsung.com/smarttv/develop/guides/multimedia/media-playback/using-avplay.html) · [AVPlay API](https://developer.samsung.com/smarttv/develop/api-references/samsung-product-api-references/avplay-api.html) · [TV remote control](https://developer.samsung.com/smarttv/develop/guides/user-interaction/remote-control.html) · [Multitasking](https://developer.samsung.com/smarttv/develop/guides/fundamentals/multitasking.html) · [TV web configuration](https://developer.samsung.com/smarttv/develop/guides/fundamentals/configuring-tv-applications.html)

