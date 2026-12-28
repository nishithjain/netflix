# Phase 2: Architectural feasibility for live advertisement control

Date: 2026-12-28 · Project: SamsungTV (`N8tMirr0r1.SamsungTVFixed`)

This report compares approaches to control **in-website** advertisements (Trending now, banners, 1xBet-style redirects) without breaking the shipping **Full page** Live handoff.

## Executive summary

| Approach | Feasible on Tizen TV? | Stops in-page floaters/banners? | Stops post-load redirects? |
|----------|---------------------|--------------------------------|-----------------------------|
| **1. Direct `location.replace` (current default)** | Yes | **No** — widget JS ends | **No** — only pre-launch URL blocklist |
| **2. Persistent iframe shell (POC implemented)** | Partial | **No** — cross-origin DOM | **Partial** — sandbox may block `top` navigation; site may refuse framing |
| **3. `<tizen:allow-navigation>` allowlist** | Partial | **No** | **Partial** — applies to widget top-level navigation, not remote document after replace; see POC manifest |
| **4. DNS-level filtering** | Yes (home network) | **Partial** | **Partial** — hostname blocks only; no DOM control |
| **5. Application-owned frontend + authorized APIs** | **No** (today) | N/A | N/A |

**Nothing in this workspace replaces Android `UIEnhancer.inject(enhancer.js)` on TV without the NetMirror site serving that script or a first-party TV API.**

---

## 1. Android NetMirror (reference)

| Mechanism | Location | Reusable on Tizen? |
|-----------|----------|-------------------|
| Remote site as app document | React Native WebView `loadUrl` | Similar to **`location.replace`** |
| Post-load inject | `UIEnhancer.inject` → `evaluateJavascript(enhancer.js)` | **No** equivalent for cross-origin after handoff |
| In-page ad UI | `enhancer.js`: `dismissTrendingFloater`, `cleanupTelegramBanner`, `dismissSiteBlockers`, `MutationObserver` | **Only if script runs inside the page** |
| Verify / addhash bypass | `checkAndBypassAd`, iframe + `fetch` to `userver.*` | Needs **same-origin document + cookies** |
| URL policy | `shouldOverrideUrlLoading`, `nmopen://` → Chrome | Tizen: partial pre-launch policy + no Chrome handoff parity |
| Pop-ups | `onCreateWindow` → RN | Widget `window.open` guard only until handoff |
| Network ad block | None (fonts only in `shouldInterceptRequest`) | Same limitation on TV |

**Reusable ideas (logic only):** hostname blocklists, bounded subdomain matching, diagnostic event names — already in `js/navigation-policy.js`.

**Not portable:** `evaluateJavascript`, `CookieManager`, `JavascriptInterface`, custom `shouldOverrideUrlLoading`.

---

## 2. Persistent iframe shell (experimental POC)

**Implemented (optional):**

- Settings → **Live handoff (experimental)** → `Iframe shell (POC)` (`liveHandoffMode: 'shell'`).
- `js/live-shell.js` keeps the widget loaded; site opens in `#live-shell-frame`.
- Default sandbox: `allow-scripts allow-same-origin allow-forms` — **no** `allow-top-navigation` (Samsung TV supports only a subset of sandbox flags).
- Parent retains: `NavigationPolicy` on initial `src`, `window.open` guard, Back → `LiveShell.close()`, diagnostics `LIVE_SHELL_*`.
- Controlled pages: `assets/poc/harness.html` (no gambling URLs in tests).

### Technical feasibility

| Topic | Assessment |
|-------|------------|
| Cross-origin iframe | Supported for many HTTPS origins |
| **X-Frame-Options / CSP `frame-ancestors`** | NetMirror production origin may **deny embedding** — must be validated on device; blank iframe if denied |
| DOM access to remote page | **Blocked** — cannot run `enhancer.js` cleanup from parent |
| Inject script into iframe | **Blocked** cross-origin |
| Cookies / session | **Separate** nested context; Google SSO and `verify2.php` may break vs full-page handoff |
| Fullscreen video | Often **broken or degraded** inside iframe on TV; AVPlay object is outside iframe |
| Remote focus | Focus stays on widget chrome unless browser delegates into iframe; needs TV validation |
| Sandbox without `allow-top-navigation` | May **contain** some `top.location` escapes; **not** a complete redirect firewall |

### Capability vs original ads

| Requirement | Shell POC |
|-------------|-----------|
| Remove Trending now / Telegram / Important Note | **No** — parent cannot see cross-origin DOM |
| Block 1xBet after user is browsing | **Only** if redirect targets widget top-level or blocked initial `src`; in-frame navigations to new hosts are **not** visible to parent |
| Authentication / SSO | **High risk of regression** — test before any production default |

**Default remains `replace`.** Shell is opt-in only.

---

## 3. Tizen `<tizen:allow-navigation>`

Production `config.xml` has `<access origin="*">` and **no** `allow-navigation`.

Samsung / Tizen documentation states that when `allow-navigation` is present, **main resource navigation** (`window.open`, hyperlinks at widget top level) is restricted to listed hosts.

### What it does **not** do

- Does **not** apply CSP to arbitrary third-party HTML after **`location.replace`** — the widget configuration is no longer the active app policy for that document.
- Does **not** provide per-host deny while allowing “any HTTPS URL the user typed in Settings.”
- Does **not** intercept arbitrary JavaScript inside a cross-origin iframe child.

### POC artifact

`config.poc-allow-navigation.xml` — example allowlist (`localhost`, `example.com`, `net77.cc`, `net11.cc`) for lab builds. **Not** used in production `config.xml` until TV-tested.

**Trade-off:** A short allowlist **blocks** user-configured Live origins and unknown CDN/auth hosts. A wildcard allowlist **does not** block advertisement hosts.

**Physical validation required:** whether blocked navigation fails closed, opens Samsung browser, or breaks OAuth return URLs.

---

## 4. Capturing real advertisement destinations

No live capture was performed in this session (no attached TV Inspector session).

Procedure: `docs/AD_CAPTURE_CHECKLIST.md`.

Until hostnames are captured, only `1xbet.com` (suffix match) is on the widget blocklist — **not** guessed affiliate domains.

---

## 5. DNS-level protection

Independent of the widget. Suitable for **home/router** deployment.

| Option | Blocks ad hostnames | Stops in-page DOM ads | HTTPS caveats |
|--------|--------------------|-----------------------|---------------|
| **AdGuard DNS** (public or custom) | Often | No | No interception; NXDOMAIN or sinkhole IP |
| **AdGuard Home** | Yes, configurable | No | Query logging for diagnostics |
| **Router DNS filtering** | Depends on firmware | No | Same |

**Can help:** full-page navigation to known gambling/ad domains if hostname is on the list.

**Cannot help:** same-origin promotional HTML, first-party “Trending now” card, redirects to **uncategorized** hosts, or TLS to IPs not on the blocklist.

**Must not:** HTTPS MITM, certificate bypass, or blocking auth/CDN hosts without testing.

---

## 6. Application-owned frontend

Current repo: **no** documented public REST catalog for third-party TV widgets. Android uses same-origin `/mobile/*` endpoints with session cookies after `verify2.php`.

SamsungTV demo mode uses `assets/catalog.json` — not NetMirror live catalog.

**Verdict:** A full native TV UI for live NetMirror content requires **operator-provided API or site-hosted TV bundle** (`?tv=samsung` + `enhancer.js` from origin). Reverse-engineering `playlist.php` / DRM is out of scope and unsupported.

---

## 7. Preserved shipping behavior

| Item | Status |
|------|--------|
| Default Live = `location.replace` | Unchanged |
| `js/navigation-policy.js` pre-launch blocklist | Unchanged default |
| Demo, catalog, signing IDs | Unchanged |
| Experimental shell | Opt-in via Settings |
| WGT backup | `scripts/backup-wgt.ps1` → `releases/` |

---

## 8. Tests performed (this session)

| Scenario | Environment | Result |
|----------|-------------|--------|
| Default Live replace | Playwright + replace seam | Pass |
| Shell loads POC harness | Playwright | Pass |
| Shell + sandbox top breakout | Playwright (simulated) | Widget URL unchanged |
| Blocked host in shell mode | Playwright | Pass |
| Unit: shell routing vs replace | Node VM | Pass |
| Physical TV / emulator Web Inspector | — | **Not run** |
| net77.cc in iframe on real TV | — | **Not run** |

---

## 9. Recommendation path

1. **Short term (supported today):** Keep **Full page** Live; use **navigation policy** + DNS at home for known bad hostnames; capture real redirect hostnames via TV Inspector.
2. **Medium term (requires site cooperation):** NetMirror serves **TV mode** on origin (`enhancer.js` or slim `tv-samsung.js` without APK inject) when `User-Agent` or query indicates Samsung TV.
3. **Do not** make iframe shell the default until framing, SSO, verify2, and playback are verified on **physical TV**.
4. **Do not** tighten `allow-navigation` in production without a complete host inventory including user-configured origins and all auth/CDN flows.

---

## Related files

| Path | Purpose |
|------|---------|
| `js/live-shell.js` | Iframe shell POC |
| `assets/poc/*` | Controlled navigation test pages |
| `config.poc-allow-navigation.xml` | Lab-only allow-navigation sample |
| `docs/AD_PROTECTION.md` | Phase 1 widget limits |
| `docs/AD_CAPTURE_CHECKLIST.md` | TV Inspector capture steps |
| `scripts/backup-wgt.ps1` | Preserve signed builds |