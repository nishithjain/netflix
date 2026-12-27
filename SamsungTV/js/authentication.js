(function (global) {
  'use strict';

  var Storage = global.NetMirrorTV.Storage;
  var KEYS = global.NetMirrorTV.Config.STORAGE_KEYS;

  /**
   * Auth state is server-driven only. No manual cookies or synthetic tokens.
   */
  var Authentication = {
    purgeLegacyCredentials: function () {
      try {
        var auth = Storage.getAuth();
        var cleaned = {
          verified: false,
          verifiedAt: 0,
          mode: 'shell'
        };
        if (auth && auth.verified && !auth.sessionCookie) {
          cleaned.verified = !!auth.verified;
          cleaned.verifiedAt = auth.verifiedAt || 0;
        }
        Storage.setAuth(cleaned);
      } catch (e) { /* ignore */ }
      try {
        var raw = global.localStorage.getItem(KEYS.AUTH);
        if (raw && /sessionCookie/i.test(raw)) {
          var a = JSON.parse(raw);
          delete a.sessionCookie;
          delete a.token;
          delete a.user;
          a.verified = false;
          global.localStorage.setItem(KEYS.AUTH, JSON.stringify(a));
        }
      } catch (e2) { /* ignore */ }
    },

    markServerVerified: function () {
      Storage.setAuth({ verified: true, verifiedAt: Date.now(), mode: 'live-origin' });
    },

    clearVerification: function () {
      Storage.setAuth({ verified: false, verifiedAt: 0, mode: 'shell' });
    },

    isServerVerified: function () {
      var auth = Storage.getAuth();
      return !!(auth && auth.verified);
    },

    getStatusLabel: function () {
      if (global.NetMirrorTV.VerificationService &&
          global.NetMirrorTV.VerificationService.isOnContentOrigin()) {
        return this.isServerVerified() ? 'Verified by server' : 'Awaiting NetMirror verification';
      }
      return 'Use NetMirror Live for streaming (server session on site origin)';
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Authentication = Authentication;

  Authentication.purgeLegacyCredentials();
})(typeof window !== 'undefined' ? window : this);