(function (TV) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  function root() {
    var order = ['dialog-overlay','busy','editor','player-track-menu','screen-live-shell','screen-player','options-menu','screen-splash','app-shell'];
    for (var i=0; i<order.length; i++) {
      var x = $(order[i]);
      if (x && !x.hidden && !x.classList.contains('hidden')) return x;
    }
    return document;
  }
  function visible(el) {
    return !!el && !el.disabled && !el.hidden && el.offsetParent !== null && el.getBoundingClientRect().width > 2;
  }
  // Keep stable logical positions when a row is rebuilt, never detached DOM nodes.
  function stamp(el) {
    if (!el) return null;
    var d = el.dataset;
    return [d.nav, d.action, d.id, d.ep, d.value, d.char, d.setting, d.playerAction, el.id,
      el.closest('.content-row') ? el.closest('.content-row').querySelector('h2').textContent : ''].join('|');
  }
  function reveal(el) {
    var s = $('app-scale').getBoundingClientRect().width / 1920 || 1;
    var r = el.getBoundingClientRect(), box;
    var rail = el.closest('.rail');
    if (rail) {
      box = rail.getBoundingClientRect();
      if (r.right > box.right - 10*s) rail.scrollLeft += (r.right - box.right) / s + 16;
      if (r.left < box.left + 10*s) rail.scrollLeft -= (box.left - r.left) / s + 16;
    }
    var scroll = el.closest('.track-list, #main-viewport');
    if (!scroll || el.closest('.key-column')) return;
    box = scroll.getBoundingClientRect();
    var top = (scroll.id === 'main-viewport' ? 136 : 14) * s, bottom = 48*s;
    if (el.closest('.hero')) scroll.scrollTop = 0;
    else if (r.top < box.top + top) scroll.scrollTop -= (box.top + top - r.top) / s + 18;
    else if (r.bottom > box.bottom - bottom) scroll.scrollTop += (r.bottom - box.bottom + bottom) / s + 12;
  }
  var Nav = {
    curFocus:null, root:root, stamp:stamp, isVisible:visible,
    getFocusable:function () {
      return Array.from(root().querySelectorAll('[data-focusable]')).filter(visible);
    },
    setFocus:function (el) {
      if (!visible(el) || !root().contains(el)) return;
      if (this.curFocus && this.curFocus !== el) this.curFocus.classList.remove('nm-tv-focus');
      this.curFocus = el;
      el.classList.add('nm-tv-focus');
      if (el !== document.activeElement) {
        try { el.focus({preventScroll:true}); } catch (_) { el.focus(); }
      }
      reveal(el);
      if (root().id === 'screen-splash') TV.App.sourceHint(el.id);
    },
    restore:function (key, fallback) {
      var all = this.getFocusable();
      var hit = key && all.find(function (el) { return stamp(el) === key; });
      this.setFocus(hit || (visible(fallback) && root().contains(fallback) && fallback) || all[0]);
    },
    findNext:function (dir) {
      var list = this.getFocusable(), cur = this.curFocus;
      if (!list.length) return null;
      if (!cur || !document.contains(cur) || !visible(cur)) return list[0];
      var nav = cur.closest('header'), viewport = $('main-viewport');
      var horiz = dir === 'ArrowRight' || dir === 'ArrowLeft';
      var positive = dir === 'ArrowRight' || dir === 'ArrowDown';
      var rail = cur.closest('.rail');
      if (nav && !horiz) {
        return (positive && (viewport.querySelector('.key-column [data-char]') || viewport.querySelector('[data-focusable]'))) || cur;
      }
      if (rail && horiz) {
        var siblings = Array.from(rail.querySelectorAll('[data-focusable]')).filter(visible);
        return siblings[siblings.indexOf(cur) + (positive ? 1 : -1)] || cur;
      }
      var cr = cur.getBoundingClientRect();
      var cx = cr.left + cr.width / 2, cy = cr.top + cr.height / 2;
      // A short shelf must remain reachable even from the far end of a longer one.
      var row = cur.closest('.content-row'), neighbor;
      if (!horiz && row && rail) {
        neighbor = positive ? row.nextElementSibling : row.previousElementSibling;
        if (neighbor && !neighbor.matches('.content-row')) neighbor = null;
      }
      var best, score = Infinity;
      list.forEach(function (el) {
        var elInHeader = !!el.closest('header');
        var curInHeader = !!nav;
        if (cur === el || elInHeader !== curInHeader) return;
        if (neighbor && (!neighbor.contains(el) || !el.closest('.rail'))) return;
        var r = el.getBoundingClientRect();
        var dx = r.left + r.width/2 - cx, dy = r.top + r.height/2 - cy;
        var primary = horiz ? dx : dy, cross = Math.abs(horiz ? dy : dx);
        if ((positive ? primary : -primary) < 3) return;
        if (horiz && (r.bottom <= cr.top || r.top >= cr.bottom)) return;
        if (!horiz && Math.min(cr.bottom,r.bottom) > Math.max(cr.top,r.top) + 2) return;
        // Do not skip rows while moving vertically over a horizontally scrolling rail.
        if (!horiz && el.closest('.rail')) {
          var bounds = el.closest('.rail').getBoundingClientRect();
          if (r.right < bounds.left || r.left > bounds.right) return;
        }
        if (!horiz && cur.closest('.search-layout, .settings-layout') &&
            cur.closest('.key-column,.result-column,.settings-layout > div') !==
            el.closest('.key-column,.result-column,.settings-layout > div')) return;
        var overlap = horiz ? Math.min(cr.bottom,r.bottom) - Math.max(cr.top,r.top) :
          Math.min(cr.right,r.right) - Math.max(cr.left,r.left);
        var rank = Math.abs(primary) + Math.max(0,-overlap)*2.1 + cross*0.4;
        if (rank < score) { best = el; score = rank; }
      });
      if (!best && dir === 'ArrowUp' && root().id === 'app-shell') {
        return document.querySelector('header .active') || list[0];
      }
      return best || cur;
    },
    move:function (dir) { this.setFocus(this.findNext(dir)); },
    activateFocused:function () {
      if (visible(this.curFocus) && root().contains(this.curFocus)) this.curFocus.click();
      else this.restore();
    }
  };
  TV.Navigation = Nav;
})(window.NetMirrorTV);
