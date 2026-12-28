(function (TV) {
  'use strict';
  // This is a document handoff. The widget has no authority to verify a site user.
  TV.VerificationService = {
    getDefaultLiveSite: function () {
      var s = TV.Start || {};
      if (s.site) return s.site;
      return (TV.Config && TV.Config.DEFAULT_LIVE_SITE) || 'https://net77.cc';
    },
    getConfiguredLiveSite: function () {
      var saved = TV.Storage.getPrefs().liveWebsiteOrigin;
      if (saved) return saved;
      return this.getDefaultLiveSite();
    },
    getLiveEntryDisplay: function () {
      try {
        return this.getContentEntryUrl();
      } catch (_) {
        return this.getConfiguredLiveSite().replace(/\/?$/, '/') ;
      }
    },
    getContentEntryUrl: function () {
      if (typeof window !== 'undefined' && window.__NMTV_TEST_SHELL_ENTRY__) {
        return String(window.__NMTV_TEST_SHELL_ENTRY__);
      }
      var origin = TV.NetMirrorClient.publicAddress(this.getConfiguredLiveSite(), true);
      var path = (TV.Start && TV.Start.path) || '/';
      var u = new URL(path, origin);
      if (u.origin !== origin || u.username || u.password) throw new Error('Invalid site address.');
      return u.href;
    },
    launchLiveApplication: function () {
      var url = this.getContentEntryUrl();
      var diag = TV.LiveDiagnostics;
      if (!url || navigator.onLine === false) {
        throw new Error('The site needs an internet connection.');
      }
      if (TV.NavigationPolicy) TV.NavigationPolicy.assertLaunchAllowed(url);
      var host = '';
      try { host = new URL(url).hostname; } catch (_) { /* validated above */ }
      var prefs = TV.Storage.getPrefs();
      var overlayOpen = 'no';
      try {
        ['dialog-overlay','busy','editor','options-menu'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el && !el.classList.contains('hidden')) overlayOpen = id;
        });
      } catch (_) { overlayOpen = 'unknown'; }
      diag.writePreNavigationSummary({
        resolvedUrl: url,
        targetHostname: host,
        widgetOrigin: location.origin,
        handoffMode: prefs.liveHandoffMode || 'replace',
        mouseSupport: (TV.Config && TV.Config.POINTING_DEVICE_SUPPORT) || '',
        overlayOpen: overlayOpen
      });
      diag.record('LIVE_NAVIGATION_REQUESTED', {
        resolvedUrl: url,
        targetHostname: host,
        widgetOrigin: location.origin,
        message: 'Handoff ' + (prefs.liveHandoffMode || 'replace') + ' requested'
      });
      TV.Storage.updatePrefs({ lastLaunchMode: 'live' });
      try {
        var handoff = prefs.liveHandoffMode;
        if (handoff === 'browser' && TV.TizenBridge && TV.TizenBridge.openExternalPage) {
          diag.record('LIVE_BROWSER_REQUESTED', {
            resolvedUrl: url,
            targetHostname: host,
            message: 'Opening the TV browser. The widget keeps running.'
          });
          TV.TizenBridge.openExternalPage(url);
          return;
        }
        if (handoff === 'shell' && TV.LiveShell) {
          diag.record('LIVE_SHELL_REQUESTED', {
            resolvedUrl: url,
            targetHostname: host,
            message: 'Widget retains document; site shown in iframe (experimental)'
          });
          TV.LiveShell.open(url);
          return;
        }
        if (typeof window !== 'undefined' && typeof window.__NMTV_TEST_LIVE_REPLACE__ === 'function') {
          window.__NMTV_TEST_LIVE_REPLACE__(url);
          return;
        }
        if (TV.TizenBridge) TV.TizenBridge.unregisterRemoteKeys();
        location.replace(url);
      } catch (err) {
        diag.record('LIVE_NAVIGATION_ERROR', {
          targetHostname: host,
          message: err && err.message ? err.message : String(err)
        });
        throw err;
      }
    }
  };
})(window.NetMirrorTV);