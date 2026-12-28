/* global tizen, webapis */
(function (global) {
  'use strict';

  var Bridge = {
    isTizen: function () {
      return typeof tizen !== 'undefined';
    },

    isAvPlaySupported: function () {
      try {
        return typeof webapis !== 'undefined' && !!webapis.avplay;
      } catch (e) {
        return false;
      }
    },

    registerRemoteKeys: function () {
      if (!this.isTizen()) return;
      try {
        var dev = tizen.tvinputdevice;
        var keys = [
          'Menu',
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
      return global.navigator.onLine !== false;
    },

    installLifecycle: function () {
      function release() {
        var player = global.NetMirrorTV.Player;
        if (player && player.isOpen()) player.close();
      }
      global.addEventListener('pagehide', release);
      global.addEventListener('beforeunload', release);
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) release();
      });
      if (this.isTizen() && !this.isAvPlaySupported()) {
        var api = document.createElement('script');
        api.src = '$WEBAPIS/webapis/webapis.js';
        document.head.appendChild(api);
      }
    },

    scaleViewport: function (designW, designH) {
      var el = document.getElementById('app-scale');
      if (!el) return;
      var w = global.innerWidth;
      var h = global.innerHeight;
      var scale = Math.min(w / designW, h / designH);
      el.style.transform = 'translate(' + (w-designW*scale)/2 + 'px,' + (h-designH*scale)/2 + 'px) scale(' + scale + ')';
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.TizenBridge = Bridge;

  global.addEventListener('resize', function () {
    var C = global.NetMirrorTV.Config;
    if (C) Bridge.scaleViewport(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
  });
})(typeof window !== 'undefined' ? window : this);