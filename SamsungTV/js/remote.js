(function (TV) {
  'use strict';
  var N = TV.Navigation;
  var keyNames = {8:'Backspace',13:'Enter',18:'Menu',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',
    40:'ArrowDown',10009:'Back',415:'MediaPlay',19:'MediaPause',10252:'MediaPlayPause',
    417:'MediaFastForward',412:'MediaRewind',413:'MediaStop'};
  function keydown(e) {
    var key = keyNames[e.keyCode] || e.key;
    if (e.isComposing) return;
    var menuKey = key === 'Menu' || e.keyCode === 18;
    var back = ['Escape','Back','GoBack','BrowserBack','Backspace'].indexOf(key) >= 0;
    if (TV.LiveShell && TV.LiveShell.isOpen()) {
      if (menuKey) {
        e.preventDefault();
        if (!e.repeat) TV.App.toggleOptionsMenu();
      } else if (back) {
        e.preventDefault();
        if (!e.repeat) TV.LiveShell.close();
      }
      return;
    }
    if (menuKey) {
      e.preventDefault();
      if (!e.repeat) TV.App.toggleOptionsMenu();
      return;
    }
    var target = e.target;
    var input = target && target.tagName === 'INPUT';
    var nativeField = target && target.hasAttribute && target.hasAttribute('data-native-field');
    if (nativeField && !back && !menuKey) {
      if ((key === 'Enter' || key === 'Select') && !e.repeat) TV.App.inputEnter(target);
      return;
    }
    var rootId = N.root().id;
    var spaceActivate = key === ' ' && !input && N.curFocus && N.curFocus.matches('[data-focusable]') &&
      !N.curFocus.hasAttribute('data-char') && rootId !== 'screen-player';
    var ok = key === 'Enter' || key === 'Select' || spaceActivate;
    if (input && key === 'Backspace' && target.value) return;
    var arrow = /^Arrow/.test(key);
    if (input && (key === 'ArrowLeft' || key === 'ArrowRight') && target.value) return;
    if (!back && !ok && !arrow && !/^Media/.test(key) && !(key === ' ' && TV.Player.isOpen())) return;
    e.preventDefault();
    if (e.repeat && (ok || back)) return;
    if (back) { TV.App.handleBack(); return; }
    if (N.root().classList.contains('reading') && (key === 'ArrowUp' || key === 'ArrowDown')) {
      document.getElementById('dialog-message').scrollTop += key === 'ArrowUp' ? -260 : 260;
      return;
    }
    if (N.root().id === 'screen-player' && TV.Player.handleKey(key)) return;
    if (ok && input) { TV.App.inputEnter(target); return; }
    if (ok) {
      if (TV.InputDiagnostics && TV.InputDiagnostics.handleKey('Enter')) return;
      if (TV.InputDiagnostics) TV.InputDiagnostics.markEnter();
      N.activateFocused();
    }
    else if (arrow) {
      if (TV.InputDiagnostics && TV.InputDiagnostics.handleKey(key)) return;
      if (TV.InputDiagnostics) TV.InputDiagnostics.markRemote(key);
      N.move(key);
    }
  }
  TV.Remote = {
    init:function () {
      TV.TizenBridge.registerRemoteKeys();
      if (TV.TizenBridge.isTizen()) {
        document.addEventListener('tizenhwkey', function (e) {
          if (e.keyName === 'menu') {
            e.preventDefault();
            TV.App.toggleOptionsMenu();
          }
        });
      }
      document.addEventListener('keydown',keydown,true);
      document.addEventListener('focusin', function (e) {
        if (e.target.matches('[data-focusable]') && e.target !== N.curFocus) N.setFocus(e.target);
      });
    }
  };
})(window.NetMirrorTV);
