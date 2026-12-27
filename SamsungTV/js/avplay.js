/* global webapis */
(function (global) {
  'use strict';

  var AvPlay = {
    ready: false,

    init: function () {
      this.ready = global.NetMirrorTV.TizenBridge.isAvPlaySupported();
      return this.ready;
    },

    open: function (url) {
      if (!this.ready) return false;
      try {
        webapis.avplay.stop();
        webapis.avplay.open(url);
        return true;
      } catch (e) {
        global.NetMirrorTV.ErrorHandler.notify(e, 'avplay.open');
        return false;
      }
    },

    prepare: function () {
      if (!this.ready) return;
      try { webapis.avplay.prepare(); } catch (e) { /* ignore */ }
    },

    play: function () {
      if (!this.ready) return;
      try { webapis.avplay.play(); } catch (e) { /* ignore */ }
    },

    pause: function () {
      if (!this.ready) return;
      try { webapis.avplay.pause(); } catch (e) { /* ignore */ }
    },

    stop: function () {
      if (!this.ready) return;
      try { webapis.avplay.stop(); } catch (e) { /* ignore */ }
    },

    close: function () {
      if (!this.ready) return;
      try { webapis.avplay.close(); } catch (e) { /* ignore */ }
    },

    seekTo: function (ms) {
      if (!this.ready) return;
      try { webapis.avplay.seekTo(ms); } catch (e) { /* ignore */ }
    },

    getState: function () {
      if (!this.ready) return 'NONE';
      try { return webapis.avplay.getState(); } catch (e) { return 'NONE'; }
    },

    getDuration: function () {
      if (!this.ready) return 0;
      try { return webapis.avplay.getDuration(); } catch (e) { return 0; }
    },

    getCurrentTime: function () {
      if (!this.ready) return 0;
      try { return webapis.avplay.getCurrentTime(); } catch (e) { return 0; }
    },

    setDisplayRect: function (x, y, w, h) {
      if (!this.ready) return;
      try {
        webapis.avplay.setDisplayRect(x, y, w, h);
      } catch (e) { /* ignore */ }
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.AvPlay = AvPlay;
})(typeof window !== 'undefined' ? window : this);