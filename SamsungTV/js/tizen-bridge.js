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

    remoteKeyNames: [
      'Menu',
      'MediaPlay',
      'MediaPause',
      'MediaPlayPause',
      'MediaStop',
      'MediaFastForward',
      'MediaRewind'
    ],

    registerRemoteKeys: function () {
      this.eachRemoteKey('registerKey');
    },

    unregisterRemoteKeys: function () {
      this.eachRemoteKey('unregisterKey');
    },

    eachRemoteKey: function (method) {
      if (!this.isTizen() || !tizen.tvinputdevice || !tizen.tvinputdevice[method]) return;
      this.remoteKeyNames.forEach(function (name) {
        try { tizen.tvinputdevice[method](name); } catch (err) { /* optional key */ }
      });
    },

    openExternalPage: function (url) {
      if (this.isTizen() && tizen.ApplicationControl && tizen.application && tizen.application.launchAppControl) {
        var control = new tizen.ApplicationControl('http://tizen.org/appcontrol/operation/view', url);
        tizen.application.launchAppControl(control, null, function () {}, function () {
          console.warn('[SamsungTV][Navigation] TV browser did not open');
        });
        return;
      }
      location.href = url;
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