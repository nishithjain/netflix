# TV input investigation

Version 1.3.1. This note separates what the widget controls from what the external website controls. Desktop checks are not physical TV results.

## Confirmed on the S90D before 1.3.1

Samsung Internet handoff opened the site. USB mouse, remote, the email field, Google login, and playback worked there.

Full page mode opened the same site and showed the login screen. Login with Google, the email field, USB mouse, the virtual keyboard, and remote navigation did not respond.

Those physical results are unchanged until 1.3.1 is installed and tested. Google login in Full page mode is **UNVERIFIED**.

## Application-controlled findings

`config.xml` had one `tizen:setting` element and did not set `pointing-device-support`. Samsung’s mouse guide says pointing devices stay disabled on 2021 and newer TVs unless that attribute is `enable`:

https://developer.samsung.com/smarttv/develop/guides/user-interaction/mouse.html

1.3.1 sets `pointing-device-support="enable"` on the existing element. The widget version is 1.3.1. Whether the S90D then delivers mouse events to the Full page document is **UNVERIFIED**.

`location.replace()` removes the widget document. `js/remote.js`, focus handling, and the startup overlay do not keep running on the external page. The script releases registered Menu and media keys immediately before that replacement. Arrow keys are not registered.

The startup screen now has focusable Open NetMirror Live, Developer demo, Settings, Input diagnostics, My catalog, and Last Live diagnostics when a report exists. The version is printed at the bottom.

Back on the launcher asks before exit. Back on the demo home returns to the launcher. Settings, Input diagnostics, movie details, and the player keep the previous back behavior. Live Shell back returns to the launcher while the shell document is still loaded.

The hostname box on the launcher and in Settings saves `liveWebsiteOrigin`. The older Website address editor remains. A typed path is reduced to the HTTPS origin. Blocked hosts are still refused. The saved value is only the origin.

## External-site limits

After Full page navigation the widget cannot read the login document, inject script, or watch clicks. An iframe shell cannot read a cross-origin login page. Sandbox tokens do not grant Google sign-in. Samsung Internet remains the handoff that is known to work.

The last handoff record stores mode, mouse setting, and whether an app overlay was open. It does not describe events inside the external page.

## What 1.3.1 does not claim

USB mouse, remote, email entry, virtual keyboard, and Google login inside Full page mode are **UNVERIFIED** on the QA65S90DAULXL.
