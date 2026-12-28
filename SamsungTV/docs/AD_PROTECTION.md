# Advertisement protection on Samsung TV

## What the app can control

Open NetMirror Live replaces the widget document:

`location.replace(configured https origin)` in `js/verification-service.js`.

After that call, Samsung TV shows the remote website as the page. The widget's JavaScript, CSS, and `MutationObserver` are gone. The Tizen Web Runtime does not provide Android WebView injection, a browser extension, or a request interceptor for that third-party page. A cross-origin iframe would not help: the parent page cannot read or delete nodes inside it.

The Android NetMirror build removes the floating "Trending now" card, `.telemsg` / `.telegram-msg` banners, and similar overlays from inside the page (`enhancer.js`). That script is not part of the TV package and does not run after the handoff.

## Phase 2 (experimental)

Settings → **Live handoff (experimental)** → **Iframe shell (POC)** keeps the widget document loaded and shows the site in a fullscreen iframe (`js/live-shell.js`). This does **not** allow `enhancer.js` or DOM-based ad removal on cross-origin pages. See `docs/PHASE2_ARCHITECTURE.md` for feasibility of shell, DNS, and `allow-navigation` approaches.

## What was implemented

`js/navigation-policy.js` runs only while the widget document is still loaded.

- Live launch refuses a destination whose hostname is `1xbet.com` or a subdomain of it. Matching is the whole hostname, not a substring, so `not1xbet.com` and `1xbet.com.evil.test` are not treated as that host.
- `window.open` on the widget document uses the same rule and also refuses `javascript:` and blank popups. This wrapper is removed with the document when Live opens, so it does not affect Google sign-in on the website.
- Cookies, `localStorage`, and the website session are not cleared.
- `config.xml` does not use `<tizen:allow-navigation>` to ban individual ad hosts. That list cannot say "any HTTPS site the user saved, except these hosts." A short list would block a saved website address and sign-in redirects. Network access stays `origin="*"`, which is required for the site and its video hosts.

`Config.AD_PROTECTION.blockedHosts` is the place to add a hostname after it has actually been seen. Do not add guessed affiliate domains.

## What remains on the website

These are injected by the site after the handoff. This package cannot remove them:

- The bottom "Trending now" floater.
- An "Important Note" banner.
- A Telegram promotional banner.
- A later full-page navigation from the site to an advertisement, including one that does not use the `1xbet.com` hostname.
- Any popup the site opens after the widget has been unloaded.

There is no recovery step the widget can run once it no longer owns the page. Pressing Home on the TV and opening NetMirror TV again returns to the widget.

## Check on a television

1. Put the TV in Developer Mode and note its IP address.
2. From `C:\Personal\NetFlix\SamsungTV`:

```powershell
.\connect-tv.ps1 -TvIp <tv-ip>
.\build.ps1
.\install-tv.ps1 -SecurityProfile SamsungTVDev -TvIp <tv-ip>
.\run-tv.ps1 -TvIp <tv-ip>
```

`install-tv.ps1` updates the existing application id `N8tMirr0r1.SamsungTVFixed` and copies the package to `NetMirrorTV.wgt` for the install. Do not uninstall first if the TV should keep its data.

3. On the TV, set Website address to `https://1xbet.com/` and confirm Open. The widget should stay open and show "This address is blocked." Restore the default address afterward.
4. Open the real NetMirror site and check the home page. The floating banners can still appear. That is a limitation of the handoff, not a failed install.

Logs: `.\collect-logs.ps1 -TvIp <tv-ip>`. Block messages use the prefix `[SamsungTV][Navigation]` or `[SamsungTV][PopupProtection]` and do not include query strings or cookies.
