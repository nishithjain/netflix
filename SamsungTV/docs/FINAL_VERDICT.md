> **Historical document.** This file describes a previous build. The [current guide](../README.md) and [verified results](../TEST_REPORT.md) supersede older setup, credential and streaming instructions. No cookies or proxies are required for this release.

# Final verdict — Samsung TV independent streaming

## Can this app work as intended?

**Yes for end-user streaming**, if **NetMirror Live** (first-party site inside the TV app WebRuntime) is the primary mode — equivalent to loading `TARGET_URL` in Android WebView / Electron without requiring a separate public API.

**No for the original goal** of a **custom native shell** that calls NetMirror `playlist.php` from the packaged widget origin with the same capabilities as Android — **not without** operator-provided TV API or on-domain script bundle (`?app=1&tv=samsung`).

## What was removed (security)

- Manual session cookie UI and `localStorage` cookie storage
- Synthetic `loginWithCode` / fake tokens
- Cross-origin HTML scrape presented as live catalog
- `contentProxyUrl` bypass path

Legacy credentials are purged on load (`authentication.purgeLegacyCredentials`) without deleting **favorites** (`nmtv_mylist`) or **watch history** (`nmtv_history`).

## What to use

| Goal | Action |
|------|--------|
| Watch NetMirror on TV | **Open NetMirror Live** |
| Test shell player / D-pad | **Developer demo** (labeled; not live integration) |

## Device deployment

```powershell
cd C:\Personal\NetFlix\SamsungTV
.\check-environment.ps1
.\build.ps1
.\connect-tv.ps1 -TvIp <TV_IP>
.\install-tv.ps1 -SecurityProfile <SamsungTVProfile>
.\run-tv.ps1 -TvIp <TV_IP>
```

## Demo playback ≠ completion

Passing Playwright demo playback validates **player mechanics only**, not live NetMirror integration. Live integration is **NetMirror Live** navigation, verified on physical TV with a real account/session.