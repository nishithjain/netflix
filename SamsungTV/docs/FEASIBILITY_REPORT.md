> **Historical document.** This file describes a previous build. The [current guide](../README.md) and [verified results](../TEST_REPORT.md) supersede older setup, credential and streaming instructions. No cookies or proxies are required for this release.

# NetMirror → Samsung Tizen technical feasibility report

## 1. How the original apps load content

### Android (WebView shell)

| Step | Mechanism | Source |
|------|-----------|--------|
| Host UI | Tizen Live handoff loads `https://net77.cc/` (`assets/start.json`); Android uses `net77`/`net11` + `mobiledetect` | `NMUpdateManager.java` home URL; React Native WebView |
| Enhancement | After `onPageFinished`, native code calls `UIEnhancer.inject(webView)` → `enhancer.js` + TV scripts | `NMDownloadManager.java` ~1851; `assets/enhancer.js` |
| Catalog | HTML trays (`.tray-container`), SPA `fetch` of `/mobile/home`, `/mobile/movies`, etc. | `enhancer.js` `navigateSectionSpa`, `fetch(targetUrl)` ~14119 |
| Playback | Same-origin `fetch` to `/mobile/playlist.php?id=…` → JSON `sources` / `tracks` | `enhancer.js` `loadEpisodeOptionsAndStreams` ~7471 |
| Episode lists | `/mobile/episodes.php` | `getOttEndpoints()` ~7461 |

### Electron (Chromium shell)

| Step | Mechanism | Source |
|------|-----------|--------|
| Load URL | `BrowserWindow.loadURL(TARGET_URL)` | `scripts/v386/desktop/main.js` `TARGET_URL` |
| Inject | `did-finish-load` → `executeJavaScript(enhancer.js)`, `tv_ui_v385.js` | `main.js` ~132–144 |
| Session / UA | `session.webRequest` rewrites UA/Referer for CDN hosts | `main.js` `setupHeaders` |
| Storage | `NetMirrorNative` IPC (`getUiPrefs`, downloads) | `preload.js` |

### SamsungTV (current)

| Step | Mechanism | Limitation |
|------|-----------|--------------|
| Shell UI | Local WGT origin (`widget://` / packaged path) | Not same-origin as `net89.cc` |
| Catalog | `assets/catalog.json` (demo) + optional HTML scrape | Scrape ≠ authorized API; CORS/cookies |
| Playback | Direct MP4 URLs or broken cross-origin `playlist.php` | No shared cookie jar with origin |

## 2. Android WebView / Electron dependencies

| Capability | Android | Electron | Tizen WGT alone |
|------------|---------|----------|-----------------|
| Load third-party site as app document | WebView URL | `loadURL` | **Yes** via `window.location` to HTTPS |
| Inject `enhancer.js` after load | `evaluateJavascript` | `executeJavaScript` | **No** equivalent for cross-origin pages |
| Cookie jar shared with `net89.cc` | `CookieManager` | Chromium session | **Only when document is on that origin** |
| `credentials: 'same-origin'` for `verify2.php` / `playlist.php` | Works in WebView | Works | Works **only on origin**, not from shell |
| Native settings / downloads bridge | `NetMirrorNative` | IPC | Not present unless implemented |
| Open external verification URL | `openVerificationInBrowser` | `shell.openExternal` | TV browser / full navigation |

Functions that **require** injection or native bridge:

- `loadEpisodeOptionsAndStreams` (HLS quality/audio/subtitle probing)
- `checkAndBypassAd` / `pollVerify` (`verify2.php`, `data-addhash`) ~10077–10216
- `NMUpdateManager.prewarmSession` (Cookie headers on home + userver hit) ~149–218

## 3. Standalone catalog / playback API?

**No supported public REST catalog API** was found in the NetMirror tree.

| Endpoint | Role | Auth |
|----------|------|------|
| `/mobile/home`, `/mobile/movies`, … | HTML catalog | Session cookies after verification |
| `/mobile/playlist.php` | Playback JSON | Same-origin session |
| `/mobile/verify2.php` | POST `verify={addhash}` → `{ statusup: "All Done" }` | `addhash` cookie + body |
| `/mobile/post.php`, `episodes.php` | Metadata | Session |

These are **private web APIs** tied to the site origin, not documented for third-party TV widgets.

## 4. Authentication on Tizen (supported path)

Observed flow (`enhancer.js` `checkAndBypassAd`, `pollVerify`):

1. Server renders `body[data-addhash]` on gated home.
2. Client sets `addhash` cookie, hits `userver.{domain}` verification URL (iframe + `fetch`).
3. Client polls `POST /mobile/verify2.php` until JSON `statusup === "All Done"`.
4. Subsequent `playlist.php` calls use session cookies.

**Supported on Tizen only when the application document is served from the NetMirror origin** (full-page navigation inside the TV app’s WebRuntime). It is **not** supported from the packaged shell origin without bypassing browser security (manual cookies, proxies).

No device-code or QR login API was found in:

- `enhancer.js` (search: QR, device_code, oauth)
- `NetMirrorBridge.smali` / Java helpers

Verification fallback uses **external browser** (`openVerificationInBrowser`) — manual user step, not automated device-code pairing.

## 5. Tizen platform restrictions

- **Cross-origin `fetch`** from WGT to `net89.cc` is subject to **CORS**; Set-Cookie does not attach to widget-origin requests.
- **No `executeJavaScript` on cross-origin** documents (unlike Android WebView).
- **AVPlay** for HLS is available on device (`webapis.avplay`); browser simulator differs.
- **Third-party cookie** policies on TV WebKit often block credential bridging from `file:`/widget to CDN.
- **DRM / Widevine** (if used by streams) follows platform player rules — not bypassed.

## 6. Device-code / QR login

**Not available** in NetMirror source as an integrator-facing flow. Session establishment is **addhash + verify2.php + cookies**, sometimes assisted by opening a verification URL in an external browser.

## 7. Recommended architecture for Samsung TV (supported)

| Mode | Purpose | Auth / playback |
|------|---------|------------------|
| **NetMirror Live** | Production streaming | `window.location` → `https://net77.cc/` (packaged `site` + `path` `/`) — site handles redirect, SSO, verify, and player. |
| **Developer demo** | UI/player QA only | Bundled `catalog.json`; labeled **DEMO**; not live integration. |

Optional future (requires NetMirror project support): TV-hosted `enhancer.js` served from `net89.cc` for `?app=1&tv=samsung` without injection.

## 8. Verdict

**Independent native-shell + REST integration for live NetMirror streaming is not feasible** with the current server architecture without either:

1. **First-party navigation** to the NetMirror site inside the TV app runtime (supported; implemented as **NetMirror Live** entry), or  
2. **Official partner API / TV bundle** from the NetMirror operator (not present in repo).

Demo catalog playback does **not** satisfy live streaming integration.