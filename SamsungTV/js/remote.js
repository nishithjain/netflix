(function (TV) {
  'use strict';
  var N = TV.Navigation;
  var keyNames = {8:'Backspace',13:'Enter',27:'Escape',37:'ArrowLeft',38:'ArrowUp',39:'ArrowRight',
    40:'ArrowDown',10009:'Back',415:'MediaPlay',19:'MediaPause',10252:'MediaPlayPause',
    417:'MediaFastForward',412:'MediaRewind',413:'MediaStop'};
  function keydown(e) {
    var key = keyNames[e.keyCode] || e.key;
    if (e.isComposing) return;
    var back = ['Escape','Back','GoBack','BrowserBack','Backspace'].indexOf(key) >= 0;
    var ok = key === 'Enter' || key === 'Select';
    var target = e.target;
    var input = target && target.tagName === 'INPUT';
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
    if (ok) N.activateFocused();
    else if (arrow) N.move(key);
  }
  TV.Remote = {
    init:function () {
      TV.TizenBridge.registerRemoteKeys();
      document.addEventListener('keydown',keydown,true);
      document.addEventListener('focusin', function (e) {
        if (e.target.matches('[data-focusable]') && e.target !== N.curFocus) N.setFocus(e.target);
      });
    }
  };
})(window.NetMirrorTV);
