(function (global) {
  'use strict';

  var C = global.NetMirrorTV.Config;
  var Storage = global.NetMirrorTV.Storage;

  /**
   * Server-confirmed verification (enhancer.js pollVerify contract).
   * Only meaningful when document origin matches content origin.
   */
  var VerificationService = {
    isOnContentOrigin: function () {
      try {
        var prefs = Storage.getPrefs();
        var origin = (prefs.contentOrigin || C.CONTENT_ORIGIN).replace(/\/$/, '');
        var o = new URL(origin);
        return global.location.hostname === o.hostname;
      } catch (e) {
        return false;
      }
    },

    getContentEntryUrl: function () {
      var prefs = Storage.getPrefs();
      var base = (prefs.contentOrigin || C.CONTENT_ORIGIN).replace(/\/$/, '');
      return base + C.CONTENT_HOME_PATH;
    },

    /** Full-page navigation — same pattern as Electron loading TARGET_URL in WebView. */
    launchLiveApplication: function () {
      var url = this.getContentEntryUrl();
      Storage.savePrefs(Object.assign(Storage.getPrefs(), { lastLaunchMode: 'live' }));
      global.location.replace(url);
    },

  /**
     * POST verify2.php — call only on content origin. Resolves when server returns All Done.
     */
    pollVerifyOnOrigin: function (addhash) {
      if (!this.isOnContentOrigin()) {
        return Promise.reject(new Error('Verification must run on NetMirror origin'));
      }
      var cfg = this.parseVerifyConfigFromDom();
      var body = 'verify=' + encodeURIComponent(addhash);
      return fetch(cfg.verifyUrl, {
        method: 'POST',
        credentials: 'same-origin',
        cache: 'no-store',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest'
        },
        body: body
      }).then(function (r) {
        if (r.status === 429) throw new Error('Rate limited');
        return r.text();
      }).then(function (txt) {
        var res = null;
        try { res = JSON.parse(txt); } catch (e) { /* ignore */ }
        if (res && res.statusup === 'All Done') {
          return { verified: true, response: res };
        }
        return { verified: false, response: res, raw: txt };
      });
    },

    parseVerifyConfigFromDom: function () {
      var verifyUrl = '/mobile/verify2.php';
      return { verifyUrl: verifyUrl };
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.VerificationService = VerificationService;
})(typeof window !== 'undefined' ? window : this);