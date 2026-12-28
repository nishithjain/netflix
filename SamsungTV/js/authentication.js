(function (TV) {
  'use strict';
  // Purge the old shell credential slot, including unparseable values. A device
  // profile or a saved catalog is never proof of a remote session.
  TV.Authentication = {
    purgeLegacyCredentials: function () {
      try { localStorage.removeItem(TV.Config.STORAGE_KEYS.AUTH); } catch (_) {}
    },
    getStatusLabel: function () { return 'Sign-in is managed by the external site.'; }
  };
  TV.Authentication.purgeLegacyCredentials();
})(window.NetMirrorTV);
