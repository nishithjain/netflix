(function (TV) {
  'use strict';
  // This is a document handoff. The widget has no authority to verify a site user.
  TV.VerificationService = {
    isLiveEntryExperiment: function () {
      var exp = TV.Config && TV.Config.LIVE_ENTRY_EXPERIMENT;
      return !!(exp && exp.enabled && exp.site);
    },
    getLiveEntryLabel: function () {
      var exp = TV.Config && TV.Config.LIVE_ENTRY_EXPERIMENT;
      return exp && exp.enabled && exp.label ? String(exp.label) : '';
    },
    liveEntrySource: function () {
      var exp = TV.Config && TV.Config.LIVE_ENTRY_EXPERIMENT;
      if (exp && exp.enabled && exp.site) {
        return { site: exp.site, path: exp.path || '/', experimental: true };
      }
      var s = TV.Start || {};
      return { site: s.site, path: s.path || '/', experimental: false };
    },
    getContentEntryUrl: function () {
      var src = this.liveEntrySource();
      if (!src.site) return '';
      var exp = TV.Config && TV.Config.LIVE_ENTRY_EXPERIMENT;
      var originInput = (src.experimental && exp && exp.ignoreContentOrigin) ?
        src.site : (TV.Storage.getPrefs().contentOrigin || src.site);
      var origin = TV.NetMirrorClient.publicAddress(originInput, true);
      var u = new URL(src.path || '/', origin);
      if (u.origin !== origin || u.username || u.password) throw new Error('Invalid site address.');
      return u.href;
    },
    launchLiveApplication: function () {
      var url = this.getContentEntryUrl();
      var diag = TV.LiveDiagnostics;
      if (!url || navigator.onLine === false) {
        throw new Error('The site needs an internet connection.');
      }
      var host = '';
      try { host = new URL(url).hostname; } catch (_) { /* validated above */ }
      diag.writePreNavigationSummary({
        resolvedUrl: url,
        targetHostname: host,
        widgetOrigin: location.origin
      });
      diag.record('LIVE_NAVIGATION_REQUESTED', {
        resolvedUrl: url,
        targetHostname: host,
        widgetOrigin: location.origin,
        message: 'Leaving widget document via location.replace'
      });
      TV.Storage.updatePrefs({ lastLaunchMode: 'live' });
      try {
        if (typeof window !== 'undefined' && typeof window.__NMTV_TEST_LIVE_REPLACE__ === 'function') {
          window.__NMTV_TEST_LIVE_REPLACE__(url);
          return;
        }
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