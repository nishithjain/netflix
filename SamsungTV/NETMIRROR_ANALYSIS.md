# What NetMirror actually does

Analysis of the supplied archive · 28 December 2026

## Scope and confidence

This is a static trace of the shipped files. A handler wired to a feature is evidence of client behavior. Markup alone establishes only a visual affordance. The remote server, its current pages, subscriber entitlements and device playback results cannot be inferred from this export. No Android binary, WebView payload, reference script, installer or Electron project from the upload was executed. No request was made to a private content endpoint.

The most important distinction for the port is ownership of the document. The Android and desktop shells host the service's own HTML. Their local scripts enhance a page that already has the service's origin and state. The Samsung widget starts from a packaged document. A second document loaded by a website handoff owns the subsequent interface and session.

## Archive inventory

The central directory, entry types, path safety, expanded sizes and relevant text manifests were examined before separate extraction. Reference and target were unpacked under different analysis roots. The working target was copied independently of both inputs. Original archive hashes were rechecked.

| Archive | Entries | Files | Expanded bytes | SHA-256 |
|---|---:|---:|---:|---|
| `Netmirror(1).zip` | 6,356 | 5,794 | 96,181,792 | `57a9a8bc5db2f88b301766a279eb7795a1b630f3384cf9e3f1f7d4c3bbe28eaf` |
| `SamsungTV(1).zip` | 649 | 527 | 89,106,316 | `70e6933624b1f9681b9fd73e1ea5beaff3e541614f66b0a67c00d44c7a58d04f` |

Paths below are relative to the root of the reference. The Android export is decoded APK material with selected higher-level sources and a distinct Electron client. There is no full conventional Gradle and React Native development tree for the released binary.

| Evidence | Findings |
|---|---|
| `apktool.yml` | Apktool 3.0.3, Android minimum API 24, target 35, version 3.9.1, code 391. The recorded input filename contains v3.7.5. |
| `AndroidManifest.xml` | Package `app.netmirror.nmv2` with MainApplication and launcher MainActivity. Permissions and platform components belong to Android. |
| `smali/` and `res/` | 5,059 Smali files, 330 XML files across the export, Android resources, launch metadata and third-party internals. Some names are obfuscated. |
| `lib/` | 44 shared objects. Four ABI directories each contain 11 libraries, including React Native, Hermes and tooling, C++ runtime, JSI, fbjni, app modules, gesture handling, image pipeline and native image helpers. |
| `assets/` | Android bundle, enhancer, intro and offline HTML, hls.min.js, fonts and art. The export has 21 TTF files in total. Presence of a library alone does not establish which formats play on a device. |
| `scripts/v385` and `scripts/v386` | 17 Java files and 12 JavaScript files across the archive. Earlier Windows shell, TV overlay, newer desktop shell, Android settings, file, display, update and font controllers. |
| `scripts/v386/desktop/package.json` | Package 3.8.6, Electron ^45.8.2 and electron-builder ^26.18.0. Windows portable, Linux archive, macOS disk image and ZIP targets. `main.js` is the entry. |
| `README.md`, `docs/`, `art/`, `original/`, `unknown/` | Distribution notes, badges, project site and APK metadata. The README advertises 3.8.6. Mixed version labels make any assertion of a single exact release unreliable. |
| Tests and licensing | `scripts/check_thermal_hygiene.mjs` is a source-pattern check. No complete client functional or device test suite was located. Root LICENSE contains AGPL v3 and desktop package metadata says UNLICENSED. No reference code, private resources, fonts or artwork were transplanted into the target. |

## Entry points and data flow

1. Android starts MainActivity. The React Native bundle and community WebView expose a hosted web surface. `smali/com/reactnativecommunity/webview/i.smali` around lines 341–349 calls UIEnhancer on successful page completion. `UIEnhancer.smali` near 530 loads `assets/enhancer.js`. The enhancer discovers existing elements and listens for changes.
2. Desktop `scripts/v386/desktop/main.js` lines 13 and 132–167 loads the mobile home document. Its navigation callback applies CSS, enhancer, TV controls and renderer bootstrap. `preload.js` exposes a limited NetMirrorNative interface over IPC. Download operations, preferences and update information have different implementations from Android. The desktop pause and resume download methods return a constant, which does not establish working pause or resume.
3. The desktop TV overlay matches `scripts/v385/tv_ui_v385.js`. The two enhancer files differ. Line references below concern the root Android asset unless otherwise indicated. The archive represents a family of clients, so Java controller presence does not prove that the same controller runs in every build.
4. The hosted server supplies document markup, category order, account state, player data and media permissions. DOM helpers reshape that material. Local saved titles and history are distinct from a remote account. A native bridge augments downloads, display settings and updates where the host exposes it.

## Screen and interaction trace

| Surface and purpose | Layout and controls | Action and destination | Data, loading and failure behavior |
|---|---|---|---|
| Startup and recovery | Branded intro and offline surface | Load home or retry the network probe | `nm_intro.html`, `offline.html` and `probeLiveOnline` around 6919. The intro alone is no evidence that a catalog loaded. |
| TV header | Left branding, section navigation and Search or settings controls | Home, Series and Movies change the section. Search invokes the page control or its search route. Profile-like affordances open settings. | TV script 359–407. Uses available page nodes and fallback routes. No independently implemented persistent TV drawer was identified. |
| Home and featured title | Wide spotlight, backdrop, text and primary action over dark gradients | Select the title or play action and continue to the site's detail or player controls | Spotlight selectors and TV CSS 20–352 depend on delivered HTML and images. Sections can be empty if the remote page fails. |
| Category rows and listings | Horizontal trays and enlarged focusable posters with category headings | D-pad selects items. OK invokes the site's click target. Movies and Series switch the page section. | `navigateSectionSpa` around 14253 updates page content and state. The browser/server supply the listing. No independent ranking catalog was found. |
| Search | Search field and website results styled for TV | Open search, type and select a result to reach its details | Uses the hosted search page. The remote navigation handler treats text inputs separately. A search suggestion API, its ordering and exact empty states are unverified. |
| Title information | Modal with title, media actions, metadata, saved state, rating, tabs and close affordance | Play, save, like, share, change tab, browse related titles or open episodes | `getModalCurrentItem`, `syncModalMyListState` and `enhanceModalUI` around 13113–13729. The current modal data and site markup must exist. Cleanup removes stale enhanced state. |
| Seasons and episodes | Season selection, episode lists and rows, separate download picker | Select season, then episode. The player or download flow uses that episode's ID. | `openDownloadModal` around 7731 and episode fetch around 7908. Missing episode data or a failed request can leave a selection unavailable. |
| Library and history | Saved, liked and recent titles, local filters | Toggle membership from details and revisit items. Watch activity updates history. | `NMLibrary` 810–923, library UI near 10540 and filters near 11879. History pruning runs on local data. No cross-device synchronization can be assumed. |
| Online player | Existing page video and JW-style HUD with settings, back and progress controls | Play/pause, seek, change available quality and return to the title | TV script 408–512, `recordWatchHistory` 14089 and `attachPlayerQualityHook` 14117–14170. Playback and buffering ultimately depend on the web player and server. |
| Download selection | Modal with quality, audio, tracks and per-episode choices | Enumerate available options, start a job or return | Enhancer 7264–7908, plus Android NMDownloadManager. Failure, space, quota and job state belong to that optional subsystem. |
| Offline title and player | Cover, cast, resume point, full-screen HTML video, timeline, settings and next action | Play a completed item locally, change speed, subtitles or available audio, seek or advance | Enhancer 8251–8895. Local file availability and HLS or native support determine success. Controls follow actual player events. |
| Settings and profile | Settings sections, quality, themes, platform display options and data controls | Change settings, inspect downloads, open provider or update pages | Enhancer 10819 onward, `NMSettingsController.java`, `NMSettingsStore.java` and `NMDisplayController.java`. Some controls require Android native features. |
| Sign-in and verification | Hosted page with site-managed verification and external-browser fallback | Let the service establish a session, return when the service accepts it | Enhancer around 9744–10305. No public device-code, QR, token-exchange or account management contract was found. |
| Notices, dialogs and empty states | Toast feedback, modal controls, startup and offline messaging | Back dismisses popups and player settings before navigating away | TV overlay near 470–512 and modal cleanup near 13571. Website-specific error text, retry timing and loading indicators remain partly server-defined. |

The TV overlay scores candidates in the requested direction using primary distance and a 2.1 multiplier for cross-axis distance. Hidden elements are filtered. Enter activates the current control. In a player context, arrows can seek ten seconds. This logic informed the target's focus behavior. Dark surfaces, bright red accents, compact blue or light focus highlights and the alternate Nothing treatment are documented by the TV stylesheet. Blur and repeated animation effects are poor fits for the TV performance budget.

## Discovery evidence

| Capability | Confidence and limits |
|---|---|
| Trending, popular movies or series, recently added | Host trays can represent all of these. Their existence for a given region, labels, ranking, popularity and freshness calculations are unverified. No local ranking engine was identified. |
| Genre, category and type | Spotlight genres, category DOM, section navigation and library filtering are present. A complete server genre taxonomy is unavailable. |
| Search, suggestions and recommendations | Search navigation and a More Like This tab are wired. Server suggestion behavior and personalized recommendations cannot be established from the local scripts. |
| Details, cast, crew and related items | Post data, casting fields and related/detail tabs are referenced. Crew completeness, artwork formats and related-item logic vary with the provider. |
| Episodes and progress | Season/episode IDs, next-item controls, saved positions and local history have concrete code. An end-to-end authenticated online resume test was unavailable. |
| Group Enjoy | The subpage near line 12245 describes future room synchronization. Its handlers only open and close that page. A functional watch-party backend is unconfirmed. |

## Playback workflow

1. A home card or search item opens the current post. The site's detail UI and episode selector establish a title or episode ID.
2. The site can launch its own player. For the separate file workflow, `loadEpisodeOptionsAndStreams` around 7471 resolves a media descriptor. The latter is a download-oriented code path. Its presence does not grant the widget streaming access.
3. Manifest parsing and source enumeration around 7482–7660 collect sources, variant descriptions, audio and subtitle tracks. HLS playlists and MP4 files have explicit handling. There is no verified DASH player initialization in the inspected reference path. A quality preference can select a level only when the current player exposes that level.
4. On a hosted video, the enhancer attaches playback history and preferred-quality hooks to the existing JW-style runtime. Its network behavior remains partly outside the archive. On a downloaded item, the local player uses HTML video with native playback or bundled HLS support when available. The Java download manager handles local serving, jobs and storage. See `scripts/v386/java/com/reactnativecommunity/webview/NMDownloadManager.java` around 377, 1023–1052 and 1766.
5. The offline HUD implements VTT selection, supported audio tracks, speed from 0.5× to 2× near 8696, seek steps near 8785, progress and fullscreen. Resume and next controls are connected to local item state. The exact behavior of the online service after completion is unverified.
6. The player owns buffering, cleanup and error paths. Offline handling, retries of some source requests, quality changes and close handlers occur in different modules. No universal retry count for hosted playback was established.

## Network and storage boundaries

These routes describe observations from source. They are private implementation details. The target neither calls these PHP endpoints nor copies site credentials.

| Observed operation | Request and returned data | Consumer and ownership |
|---|---|---|
| Homepage and sections | GET of `/mobile/home?app=1`, `/mobile/series`, `/mobile/movies` or `/mobile/search`. Responses are site documents. | Host loads the document. Site scripts and the overlay browse DOM sections. |
| Title metadata | GET `/mobile/post.php` with a post identifier and time parameter. JSON post metadata. | Downloader modal near 7768. Title, cast and season data depend on the service. |
| Episodes | GET `/mobile/episodes.php` with season and series identifiers plus request time. JSON episode information. | Season UI around 7908. |
| Stream descriptors | GET `/mobile/playlist.php` with content ID, title and request context. JSON object or first element of an array. | Same-origin resolver around 7471. Source and text track schemas vary. Provider-specific paths include pv and hs variants. |
| Preferences | Form POST `/mobile/setting.php` for supported quality or provider preferences. | Enhancer around 7574, 9558 and 12760. Server-side selection is separate from the client's own settings. |
| Session | Site-owned verification POST under `/mobile/verify2.php` and browser-origin session cookies. | Service confirms or refuses access. No session creation or reproduction was attempted. |
| Updates | GitHub release metadata referenced by the desktop main process and updater code. | Android or desktop updater only. Tizen uses signed deployment. |

The client combines in-memory page state, web storage, native preference files and optional offline media. Local library helpers prune history to approximately 15 days and cap collections. The Java and desktop bridges offer different persistence and caching behavior. There is no evidence of an authorized standalone catalog export service in this archive. The target's operator catalog is documented separately in [README.md](README.md).
