> **Historical document.** This file describes a previous build. The [current guide](../README.md) and [verified results](../TEST_REPORT.md) supersede older setup, credential and streaming instructions. No cookies or proxies are required for this release.

# Playback verification matrix

## Browser / Playwright (developer demo shell)

| Capability | Verified | Method |
|------------|----------|--------|
| HTML5 MP4 playback | **Yes** | `tests/e2e/specs/app.spec.js` — hero play, `currentTime > 0.2` |
| Full-screen player UI | **Yes** | `#screen-player` visible, manual QA |
| Resume dialog | **Manual** | Requires prior progress in `localStorage` |
| Network retry | **Code path** | `player.js` `recoverFromNetworkError` — not fault-injected in CI |
| Resource cleanup | **Partial** | `beforeunload` / `Player.close()` — not Playwright-asserted |
| Subtitle / audio / quality menus | **UI only** on demo (single stream) | Live multi-track needs `playlist.php` on origin |
| Authorized live MP4/HLS | **Not in shell** | By design — use NetMirror Live |

Run: `cd tests/e2e && npm test`

## Physical Samsung TV only

| Capability | Notes |
|------------|--------|
| AVPlay HLS | `webapis.avplay` — `js/avplay.js`; not available in desktop Chrome |
| Hardware media keys | `tizen.tvinputdevice` — `remote.js` |
| NetMirror Live streaming | Full navigation to configured Live root (`liveWebsiteOrigin` pref or `assets/start.json` default `https://net77.cc/`); site handles SSO, verify, and player |
| Authorized `playlist.php` in shell player | **Not supported** without same-origin document |
| DRM / Widevine streams | Platform policy — not bypassed |

## NetMirror Live (production path)

1. Splash → **Open NetMirror Live** or Settings → same.
2. TV WebRuntime loads NetMirror **first-party** (equivalent to Android WebView URL load without enhancer inject).
3. Server handles `data-addhash` / `verify2.php` / `playlist.php` inside that document.

No successful login state is shown in the shell unless `verify2.php` returns `All Done` on the **content origin** (`verification-service.js`).