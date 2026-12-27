/* global tizen, webapis */
(function (global) {
  'use strict';

  var Bridge = {
    isTizen: function () {
      return typeof tizen !== 'undefined';
    },

    isAvPlaySupported: function () {
      try {
        return typeof webapis !== 'undefined' && webapis.avplay;
      } catch (e) {
        return false;
      }
    },

    registerRemoteKeys: function () {
      if (!this.isTizen()) return;
      try {
        var dev = tizen.tvinputdevice;
        var keys = [
          'MediaPlay',
          'MediaPause',
          'MediaPlayPause',
          'MediaStop',
          'MediaFastForward',
          'MediaRewind'
        ];
        keys.forEach(function (k) {
          try {
            dev.registerKey(k);
          } catch (err) { /* optional key */ }
        });
      } catch (e) {
        console.warn('tvinputdevice.registerKey failed', e);
      }
    },

    exitApp: function () {
      if (this.isTizen()) {
        try {
          tizen.application.getCurrentApplication().exit();
          return;
        } catch (e) { /* fallthrough */ }
      }
      global.close();
    },

    getNetworkConnected: function () {
      if (!this.isTizen()) {
        return global.navigator.onLine !== false;
      }
      try {
        var conn = tizen.systeminfo.getCapability('http://tizen.org/feature/network.internet');
        if (!conn) return false;
        return tizen.network !== undefined ? true : global.navigator.onLine !== false;
      } catch (e) {
        return global.navigator.onLine !== false;
      }
    },

    releasePlaybackResources: function () {
      if (global.NetMirrorTV.Player && global.NetMirrorTV.Player.isOpen()) {
        try { global.NetMirrorTV.Player.close(); } catch (e) { /* ignore */ }
      }
    },

    installLifecycle: function () {
      var self = this;
      global.addEventListener('beforeunload', function () {
        self.releasePlaybackResources();
      });
      if (this.isTizen()) {
        try {
          document.addEventListener('visibilitychange', function () {
            if (document.hidden) self.releasePlaybackResources();
          });
        } catch (e) { /* ignore */ }
      }
    },

    scaleViewport: function (designW, designH) {
      var el = document.getElementById('app-scale');
      if (!el) return;
      var w = global.innerWidth;
      var h = global.innerHeight;
      var scale = Math.min(w / designW, h / designH);
      el.style.transform = 'scale(' + scale + ')';
      document.documentElement.style.background = '#000';
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.TizenBridge = Bridge;

  global.addEventListener('resize', function () {
    var C = global.NetMirrorTV.Config;
    if (C) Bridge.scaleViewport(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
  });
})(typeof window !== 'undefined' ? window : this);