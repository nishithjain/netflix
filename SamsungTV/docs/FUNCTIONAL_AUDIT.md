> **Historical document.** This file describes a previous build. The [current guide](../README.md) and [verified results](../TEST_REPORT.md) supersede older setup, credential and streaming instructions. No cookies or proxies are required for this release.

# SamsungTV functional audit (source-evidence)

| Question | Verdict | Evidence |
|----------|---------|----------|
| **1. Demo-only display?** | **Default yes**; optional remote merge when setting on | `content-provider.js` always `fetch(DEMO_CATALOG_URL)` (`config.js` → `assets/catalog.json`). Remote only if `prefs.useRemoteCatalog` (`storage.js` defaults). |
| **2. Remote catalog functional?** | **Partial / usually blocked** | `fetchRemoteTray()` uses cross-origin `fetch` without cookies (`credentials: 'omit'`, lines 70–85). No public JSON catalog API in NetMirror; HTML scrape of `[data-post]`. Requires CORS + TLS from origin — **not testable as integrated live** from standalone WGT. |
| **3. Remote movie → authorized playback?** | **No** (not authorized) | `resolvePlayback()` for `remote` items uses HTML regex on `/mobile/post/{id}` without session (`content-provider.js` 146–161). NetMirror uses **`/mobile/playlist.php?id=…`** with **same-origin cookies** after **`verify2.php`** (`enhancer.js` ~7476–7482, ~10203). |
| **4. Authentication implemented?** | **Stub only** (pre-work) | `authentication.js`: `loginWithCode()` writes fake `local-{timestamp}` token; no `verify2.php` / `setting.php`. |
| **5. Login persists across restarts?** | **Local stub only** | `Storage.setAuth()` / `getAuth()` in `localStorage` (`storage.js`). Not a NetMirror server session. |
| **6. Feature matrix** | See below | — |
| **7. Localhost after TV install?** | **No** | Static WGT; `file://` or app widget URI. `catalog.json` bundled. Demo stream URLs are HTTPS CDN only — not localhost. |

## Feature matrix (before completion pass)

| Feature | Status |
|---------|--------|
| TV UI / navigation | **Full** — `navigation.js`, `remote.js`, `tv_ui` parity |
| Demo playback (MP4) | **Full** — `catalog.json` + `player.js` HTML5 |
| HLS / AVPlay | **Partial** — `avplay.js`; needs physical TV |
| Remote catalog | **Simulated** — merge + scrape; CORS/session gaps |
| NetMirror auth | **Missing** |
| Subtitles / audio / quality | **Missing** (player) |
| Resume confirm | **Missing** |
| Next episode | **Missing** |
| Watch history | **Missing** (continue only) |
| Fit/Fill | **Missing** |
| Control auto-hide | **Partial** — 5s timer in `player.js` |
| Network retry | **Missing** |
| App exit cleanup | **Partial** — `player.close()` only |

## NetMirror architecture (catalog vs playback)

| Layer | NetMirror | SamsungTV |
|-------|-----------|-------------|
| **Catalog** | Live: external site after handoff to `net77.cc`; demo: local JSON | Demo JSON; optional HTML scrape |
| **Authorization** | `verify2.php` + cookies on origin | Not same-origin → **no supported authorized API** in standalone app without proxy/WebView |
| **Playback** | `playlist.php` JSON (`sources`, `tracks`) | Demo direct MP4 URLs; remote HTML guess |

**Conclusion:** There is **no documented public REST catalog API**. Playback is **origin-bound JSON** after verification. This project keeps **demo** and **live** visibly separated and documents **`contentProxyUrl` / session cookie** as optional advanced wiring — not claimed as working live integration without same-origin access.