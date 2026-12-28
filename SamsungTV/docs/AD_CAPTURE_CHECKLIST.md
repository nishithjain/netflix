# Capturing advertisement destinations on Samsung TV

Use this checklist on a **physical TV** or **Samsung TV 10.0 emulator** with Web Inspector enabled. Do not log passwords, tokens, full cookie values, or sensitive query parameters.

## Connect Web Inspector

1. Enable **Developer Mode** on the TV and note its IP address.
2. From the project folder:

```powershell
.\connect-tv.ps1 -TvIp <tv-ip>
.\run-tv.ps1 -TvIp <tv-ip>
```

3. On the development computer, open **Chrome** or **Samsung TV Web Inspector** and attach to the running **NetMirror TV** application (`N8tMirr0r1.SamsungTVFixed`).

4. Reproduce the issue with **default Live handoff** (Settings → Live handoff → **Full page**).

## What to record

| Observation | Where to look | Record |
|-------------|---------------|--------|
| Floating “Trending now” | **Elements** inside the live document | Tag name, `id`, `class`, inline styles, parent container |
| Important Note / Telegram banners | **Elements** | Same; note classes such as `.telemsg`, `.telegram-msg` if present |
| Full-page gambling redirect | **Network** tab at redirect time | Final URL hostname, redirect chain status codes |
| Advertisement scripts | **Network** → filter JS | Initiator, hostname only (not full URL with tokens) |
| Advertisement iframes | **Elements** → `iframe` | `src` hostname |
| `window.open` / pop-up | **Console** if instrumented; otherwise Network | Target hostname |
| JavaScript navigation | **Debugger** on `location.assign/replace` if allowed | Stack is optional; hostname is enough |

## Verified vs guessed domains

- Add a hostname to `Config.AD_PROTECTION.blockedHosts` only after it appears in captured logs.
- `1xbet.com` is listed because the user reported that brand; affiliates often use **other** hostnames.
- Distinguish **NetMirror** hosts (`net77.cc`, `net11.cc`, CDN hosts) from **advertisement-only** hosts before blocking.

## Iframe shell POC (optional)

When testing **Settings → Live handoff → Iframe shell (POC)**:

- Parent widget logs `[SamsungTV][LiveShell]` and `LIVE_SHELL_POC_EVENT` diagnostics for `assets/poc/harness.html` only.
- Cross-origin pages do not expose DOM or final URLs to the parent; capture must still use Inspector attached to the **iframe** browsing context when the runtime allows.

## Export safely

- Use `.\collect-logs.ps1 -TvIp <tv-ip>` for platform logs.
- Redact user email, session cookies, and `verify=` query values before sharing log excerpts.