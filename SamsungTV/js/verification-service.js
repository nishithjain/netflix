(function (TV) {
  'use strict';
  // This is a document handoff. The widget has no authority to verify a site user.
  TV.VerificationService = {
    getContentEntryUrl: function () {
      var s = TV.Start || {};
      if (!s.site) return '';
      var origin = TV.NetMirrorClient.publicAddress(TV.Storage.getPrefs().contentOrigin || s.site, true);
      var u = new URL(s.path || '/', origin);
      if (u.origin !== origin || u.username || u.password) throw new Error('Invalid site address.');
      return u.href;
    },
    launchLiveApplication: function () {
      var url = this.getContentEntryUrl();
      if (!url || navigator.onLine === false) throw new Error('The site needs an internet connection.');
      TV.Storage.updatePrefs({ lastLaunchMode: 'live' });
      location.replace(url);
    }
  };
})(window.NetMirrorTV);
