(function (global) {
  'use strict';

  /**
   * Spatial D-Pad engine ported from NetMirror tv_ui_v385.js (getFocusable / findNext / setTvFocus).
   */
  var Navigation = {
    curFocus: null,
    trapSelector: null,
    scrollRestore: {},

    isVisible: function (el) {
      if (!el || el.offsetParent === null) return false;
      var r = el.getBoundingClientRect();
      return r.width > 12 && r.height > 12;
    },

    getFocusable: function () {
      var trap = this.trapSelector;
      var root = trap ? document.querySelector(trap) : document;
      if (!root) root = document;

      var player = document.getElementById('screen-player');
      var playerOpen = player && !player.classList.contains('hidden');
      if (playerOpen) {
        return Array.from(root.querySelectorAll('#player-controls [data-focusable]')).filter(this.isVisible);
      }

      var dialog = document.getElementById('dialog-overlay');
      if (dialog && !dialog.classList.contains('hidden')) {
        return Array.from(dialog.querySelectorAll('[data-focusable]')).filter(this.isVisible);
      }

      var screen = document.querySelector('.main-viewport > .screen:not([hidden])');
      var q = '#nm-tv-topbar [data-focusable], .main-viewport > .screen:not([hidden]) [data-focusable]';
      return Array.from(document.querySelectorAll(q)).filter(this.isVisible);
    },

    setFocus: function (el) {
      if (this.curFocus && this.curFocus.classList) {
        this.curFocus.classList.remove('nm-tv-focus');
      }
      this.curFocus = el;
      if (el) {
        el.classList.add('nm-tv-focus');
        if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');
        try { el.focus({ preventScroll: true }); } catch (e) { /* ignore */ }
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        } catch (e2) { /* ignore */ }
      }
    },

    findNext: function (dir) {
      var list = this.getFocusable();
      if (!list.length) return null;
      if (!this.curFocus || !document.contains(this.curFocus) || !this.isVisible(this.curFocus)) {
        return list[0];
      }
      var cr = this.curFocus.getBoundingClientRect();
      var cx = cr.left + cr.width / 2;
      var cy = cr.top + cr.height / 2;
      var best = null;
      var bestScore = Infinity;
      var keyMap = {
        ArrowRight: 'ArrowRight',
        ArrowLeft: 'ArrowLeft',
        ArrowDown: 'ArrowDown',
        ArrowUp: 'ArrowUp'
      };
      var direction = keyMap[dir] || dir;
      for (var i = 0; i < list.length; i++) {
        var el = list[i];
        if (el === this.curFocus) continue;
        var r = el.getBoundingClientRect();
        var ex = r.left + r.width / 2;
        var ey = r.top + r.height / 2;
        var dx = ex - cx;
        var dy = ey - cy;
        var valid = false;
        var primary = 0;
        var secondary = 0;
        if (direction === 'ArrowRight' && dx > 10) {
          valid = true; primary = dx; secondary = Math.abs(dy);
        } else if (direction === 'ArrowLeft' && dx < -10) {
          valid = true; primary = -dx; secondary = Math.abs(dy);
        } else if (direction === 'ArrowDown' && dy > 10) {
          valid = true; primary = dy; secondary = Math.abs(dx);
        } else if (direction === 'ArrowUp' && dy < -10) {
          valid = true; primary = -dy; secondary = Math.abs(dx);
        }
        if (!valid) continue;
        var score = primary + secondary * 2.1;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
      return best || this.curFocus;
    },

    move: function (dir) {
      var next = this.findNext(dir);
      if (next) this.setFocus(next);
    },

    activateFocused: function () {
      if (!this.curFocus) return;
      try {
        this.curFocus.click();
      } catch (e) { /* ignore */ }
    },

    focusFirst: function () {
      var list = this.getFocusable();
      if (list[0]) this.setFocus(list[0]);
    },

    rememberScroll: function (screenId) {
      var el = document.getElementById(screenId);
      if (el) this.scrollRestore[screenId] = el.scrollTop;
    },

    restoreScroll: function (screenId) {
      var el = document.getElementById(screenId);
      var y = this.scrollRestore[screenId];
      if (el && typeof y === 'number') el.scrollTop = y;
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Navigation = Navigation;
})(typeof window !== 'undefined' ? window : this);