(function (global) {
  'use strict';

  var C = global.NetMirrorTV.Config;
  var Nav = global.NetMirrorTV.Navigation;

  function isTyping() {
    var tag = document.activeElement && document.activeElement.tagName;
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
  }

  function keyToArrow(keyCode, key) {
    if (key === 'ArrowUp' || keyCode === C.KEYS.UP) return 'ArrowUp';
    if (key === 'ArrowDown' || keyCode === C.KEYS.DOWN) return 'ArrowDown';
    if (key === 'ArrowLeft' || keyCode === C.KEYS.LEFT) return 'ArrowLeft';
    if (key === 'ArrowRight' || keyCode === C.KEYS.RIGHT) return 'ArrowRight';
    return null;
  }

  var Remote = {
    handlers: { onBack: null, onMedia: null },

    init: function () {
      var self = this;
      global.NetMirrorTV.TizenBridge.registerRemoteKeys();

      document.addEventListener('keydown', function (e) {
        if (global.NetMirrorTV.App && global.NetMirrorTV.App.handleRemoteKey) {
          var consumed = global.NetMirrorTV.App.handleRemoteKey(e);
          if (consumed) {
            e.preventDefault();
            return;
          }
        }

        var code = e.keyCode;
        var arrow = keyToArrow(code, e.key);
        if (!isTyping() && arrow) {
          e.preventDefault();
          Nav.move(arrow);
          return;
        }

        if (!isTyping() && (e.key === 'Enter' || code === C.KEYS.ENTER || e.key === 'Select')) {
          e.preventDefault();
          Nav.activateFocused();
          return;
        }

        if (code === C.KEYS.BACK || code === C.KEYS.RETURN || e.key === 'Escape' || e.key === 'Backspace') {
          if (isTyping()) return;
          e.preventDefault();
          if (typeof self.handlers.onBack === 'function') self.handlers.onBack();
          return;
        }

        if (typeof self.handlers.onMedia === 'function') {
          if (
            code === C.KEYS.PLAY || code === C.KEYS.PAUSE || code === C.KEYS.PLAY_PAUSE ||
            code === C.KEYS.FF || code === C.KEYS.RW || code === C.KEYS.STOP ||
            e.key === 'MediaPlayPause' || e.key === 'MediaFastForward' || e.key === 'MediaRewind'
          ) {
            e.preventDefault();
            self.handlers.onMedia(e);
          }
        }
      }, true);
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Remote = Remote;
})(typeof window !== 'undefined' ? window : this);