# SamsungTV feature gap analysis

## Audited target

The starting point is `SamsungTV(1).zip`. Its manifest says v1.2.0. The older README and v1.1 audit describe a different authentication and proxy flow. The current code and the user's successful emulator log take precedence. The earlier working project supplied the IDE nature, application identity and deployment fixes. It did not replace the uploaded app.

The widget already used HTML, plain JavaScript modules attached to `window.NetMirrorTV`, CSS variables and a 1920 × 1080 layout. `config.xml` starts `index.html`. The application routed DOM screens in `app.js`, used `navigation.js` and `remote.js` to process arrows and Enter, maintained preferences and a library in localStorage, and split source, verification, playback and Tizen bridge responsibilities into modules. Browser tests used Playwright. PowerShell called the Tizen CLI and sdb.

The old demo read a local JSON document with five title records, one series, two episodes and remote sample links. Its home, search, title screens, My List, continue and next prompts, fit/fill and exit dialog were useful foundations. Opening the external site replaced the document. The private resolver required the content origin, which a packaged demo did not have. The old audio menu only reported the selection in a toast. AVPlay calls lacked a loaded Samsung API library and full event handling. Existing build folders included development dependencies, documentation and binary outputs.

## Interpretation

The Gap column classifies the uploaded target before this release. The last column states what changed or remains unavailable. A platform-specific feature that has no TV purpose is NOT_APPLICABLE. BLOCKED_BY_PLATFORM concerns an unavailable host facility. REQUIRES_BACKEND denotes information or permission only an operator can provide. Tests and remaining verification are in [TEST_REPORT.md](TEST_REPORT.md).

| Feature | Netmirror | Existing SamsungTV | Gap | Implementation |
|---|---|---|---|---|
| Home screen | Hosted spotlight and trays | Demo hero and rows | PARTIALLY_IMPLEMENTED | Dynamic hero, ordered operator shelves, recent progress and separate type rows |
| Header | TV section buttons and search | Navigation buttons | ALREADY_IMPLEMENTED | Kept header navigation, added active page, icons, history and focus rings |
| Drawer | No separate TV drawer established | None | NOT_APPLICABLE | No duplicate menu |
| Startup and branding | Intro and site loading | Live or developer demo | PARTIALLY_IMPLEMENTED | Source selector, status, catalog-only boot, explicit external confirmation |
| Cards and art | Server images, focus and labels | External demo images | PARTIALLY_IMPLEMENTED | Local demo art, real catalog images, fallback, title, type, year and progress |
| Navigation | Directional selection and modal handling | Spatial scoring and Back | PARTIALLY_IMPLEMENTED | Scoped focus, adjacent rows, header transitions, scroll restoration and dialog stack |
| Remote support | Arrow/Enter handlers, player shortcuts | Samsung key registration | PARTIALLY_IMPLEMENTED | Return 10009, arrows, OK, media transport and remote text entry. Physical keys pending |
| Movies and series | Separate sections | Demo grouping | ALREADY_IMPLEMENTED | Retain both, add grid paging and genre filters |
| Categories | Delivered site sections | Fixed trays | PARTIALLY_IMPLEMENTED | Respect supplied row order and titles, See all, category index for larger feeds |
| Trending, popular and recent | Depends on provider data | Trending demo label | REQUIRES_BACKEND | Render provided rows only. No popularity or recency invented |
| Search | Hosted input and results | Title substring with keyboard | PARTIALLY_IMPLEMENTED | On-screen keyboard, live multi-term search, title, episode, year, genre, language and people fields |
| Search history | Server suggestions unconfirmed | Absent from widget | MISSING | Six local recent queries plus result count and empty state |
| Search suggestions | No verified suggestion engine | None | REQUIRES_BACKEND | No predictive service claimed |
| Filtering | Library filters and provider categories | Type sections only | PARTIALLY_IMPLEMENTED | Genre, type, search and library filters derived from records |
| Content details | Modal with play, list, feedback and tabs | Basic detail | PARTIALLY_IMPLEMENTED | TV page with actions, cast, crew, scrollable description and recommendations |
| Related content | More Like This tab | No related rail | MISSING | Explicit related IDs first, then visibly labeled shared genre or row |
| Personalized ranking | Site-owned logic, unverified | None | REQUIRES_BACKEND | No behavioral ranking or profile sync |
| Seasons and episodes | Season metadata and selectable episodes | Basic episode list | PARTIALLY_IMPLEMENTED | Season chips, episode numbering, availability, position and cross-season next |
| Saved library | Local saved titles | My List | ALREADY_IMPLEMENTED | Preserved old key and separated other catalog libraries |
| Likes | Local rating interaction | Absent | MISSING | Heart toggle and Liked tab. No server rating submitted |
| History | Pruned watch activity | Local history | PARTIALLY_IMPLEMENTED | Fifteen calendar days, 100 entries, title filters and clear controls |
| Continue watching | Persisted position | Episode identity could be lost | PARTIALLY_IMPLEMENTED | Composite title/episode lookup, legacy IDs, saved duration, progress and direct resume |
| Next episode | Offline next action | Dialog | PARTIALLY_IMPLEMENTED | Prompt with explicit cancellation, optional automatic next, suppress the prompt for an unavailable next source |
| Source selection | Site resolves entitlements and files | Demo or document handoff | REQUIRES_BACKEND | Public HTTPS feed or prepackaged authorized sources, separate from site |
| Playback | Site player and offline video | HTML video and AVPlay skeleton | PARTIALLY_IMPLEMENTED | Decoded HTML video and event-driven AVPlay adapter |
| MP4 | Explicit file handling | Browser demo sample | ALREADY_IMPLEMENTED | Actual H.264 samples at 540p and 360p. Original links selectable |
| HLS | HLS.js or native for local files, site player online | AVPlay entry only | PARTIALLY_IMPLEMENTED | Prepare asynchronously, handle events, native HTML fallback where available. Decoder pending |
| DASH | Reference support unproven | Absent | MISSING | Route supplied clear MPD to AVPlay or native capability check. Device pending |
| Quality | Requested quality and player levels | Menu using descriptor | PARTIALLY_IMPLEMENTED | Switch real variants while retaining time and pause, honor high/low preferences |
| Subtitles | Tracks and VTT | Basic HTML tracks | PARTIALLY_IMPLEMENTED | WebVTT off/on, default preference, AVPlay text track IDs where available |
| Audio tracks | Media-dependent selection | Toast without track switch | PARTIALLY_IMPLEMENTED | Select detected HTML audio tracks or native AUDIO IDs. Real multi-track test pending |
| Speed | Six rates on offline HTML video | Absent | MISSING | 0.5×–2× on HTML video, hidden in AVPlay |
| Controls and fullscreen | HUD, seeking, current and total | Basic HUD, fit/fill and hiding | ALREADY_IMPLEMENTED | Preserve controls and five-second hide, add menu focus, scrub bar and media key feedback |
| Buffering and recovery | Site and local handling differ | Retry timer | PARTIALLY_IMPLEMENTED | Stall timeout, bounded retries on selected failures, manual retry, canceled event guards |
| Lifecycle | Host and player cleanup | Limited unload handling | PARTIALLY_IMPLEMENTED | Save and release on hidden, pagehide, unload, Back, end and stop |
| Settings | Local, server and OS preferences | Theme, origin, history | PARTIALLY_IMPLEMENTED | Theme, motion, media choices, captions, auto-next, sources, history and privacy |
| Loading, empty, error | Offline shell, dialogs and toast | Basic screens | PARTIALLY_IMPLEMENTED | Cancelable busy state, retry/edit controls, offline notice, contextual empty results |
| External login | Hosted first-party web session | Document redirect | PARTIALLY_IMPLEMENTED | Keep optional, confirm hostname, no widget success claim, no cookie entry |
| Native account or QR login | No supported device API found | Absent | REQUIRES_BACKEND | Needs documented authentication and authorization |
| Live catalog and playback parity | Private, session-dependent website | Resolver unreachable from packaged origin | REQUIRES_BACKEND | Requires operator contract, authorized URLs and TV-compatible media |
| DOM injection and IPC | Android WebView or Electron host | Tizen web widget | BLOCKED_BY_PLATFORM | No code injection or privately bridged third-party pages |
| Downloads and offline jobs | Android local server, queue and file storage | Absent | BLOCKED_BY_PLATFORM | No Android service. Authorized media can be included by the operator at build time |
| Offline startup | Intro, offline screen and completed downloads | Local UI, remote video | PARTIALLY_IMPLEMENTED | Offline demo and operator-packaged MP4 playback |
| Device display controls | Android refresh, orientation and native settings | None | NOT_APPLICABLE | TV handles panel configuration. App controls layout and picture fit |
| Group Enjoy | Future feature information only | None | NOT_APPLICABLE | No inactive buttons |
| Android updates and desktop actions | Platform-specific release and IPC code | Tizen packages | NOT_APPLICABLE | Tizen signs and installs widget updates |
| Backend lock or DRM | No reusable TV entitlement contract supplied | None | REQUIRES_BACKEND | No DRM integration, subscription automation or credential transport |
| Project identity and packaging | Android/Electron builds | Legacy IDE nature, nine-character package string, stale WGT files | PARTIALLY_IMPLEMENTED | Working TV identity and builder, allowlisted staging, signed copy with a space-free filename |
| Test coverage | Static hygiene script | Four browser regressions and a manual spatial check | PARTIALLY_IMPLEMENTED | Regression, remote, catalog, lifecycle, package and adapter tests |

## Priority and platform decisions

1. **Core experience.** Preserve the Tizen web widget and working identity, restore predictable focus and make every screen reflect the selected source.
2. **Discovery.** Treat title IDs as stable keys, paginate large rows and provide a remote keyboard, genre and metadata search. Show recommendation provenance.
3. **Playback.** Use HTML video for MP4 and prefer the TV player for adaptive streams. Container, codec, maximum resolution, alternate tracks and hardware acceleration depend on the target model and firmware. A declared minimum version alone cannot certify them.
4. **Recovery.** Persist progress locally, guard old asynchronous callbacks, recover focus after errors and keep the user in control of leaving the widget.
5. **Resource use.** Limit catalog size, search result batches, retained route snapshots and artwork loaded into Home. Avoid a resident player for cards. Profile memory and key repeat on a low-end TV before shipping.

The emulator target selected by the user was `T-samsung-10.0-x86_64`. The Tizen Studio project records TV Samsung 10.0, while the manifest still requires 6.0. The older successful launch supports the choice of identifier. It supplies no device result for the new version.

