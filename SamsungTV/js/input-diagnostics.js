/* Optional screen for checking remote, mouse, and text input inside this application. */
(function (TV) {
  'use strict';
  var presses = 0;
  var cursorOn = false;
  var cursor = { x: 960, y: 540 };
  var listening = false;

  function root() { return document.getElementById('input-diag-root'); }
  function setText(id, text) {
    var el = document.getElementById(id);
    if (el) el.textContent = text;
  }
  function noteFocus() {
    var el = document.activeElement;
    var name = el && el.id ? el.id : (el ? el.tagName : 'none');
    setText('diag-focus', name);
  }
  function onKey(e) {
    if (!root()) return;
    setText('diag-key', (e.key || 'key') + ' / ' + e.keyCode);
  }
  function onPointer(e) {
    if (!root()) return;
    setText('diag-pointer', e.type + ' ' + Math.round(e.clientX) + ',' + Math.round(e.clientY));
  }
  function onInput(e) {
    if (!root() || !e.target || !e.target.hasAttribute('data-native-field')) return;
    setText('diag-input', e.target.id + ' length ' + String(e.target.value || '').length);
  }
  function placeCursor() {
    var mark = document.getElementById('input-cursor');
    if (!mark) return;
    mark.hidden = !cursorOn;
    mark.style.left = cursor.x + 'px';
    mark.style.top = cursor.y + 'px';
  }

  TV.InputDiagnostics = {
    render: function () {
      return '<div class="page input-diag" id="input-diag-root"><h1>Input diagnostic</h1>' +
        '<button type="button" class="btn light" data-focusable data-action="diag-press" id="diag-button">Test button</button>' +
        '<label for="diag-email">Email</label><input class="field" id="diag-email" data-focusable data-native-field type="email" autocomplete="off">' +
        '<label for="diag-password">Password</label><input class="field" id="diag-password" data-focusable data-native-field type="password" autocomplete="off">' +
        '<label for="diag-choice">Choice</label><select id="diag-choice" data-focusable data-native-field><option>One</option><option>Two</option></select>' +
        '<button type="button" class="btn glass" data-focusable data-action="diag-cursor" id="diag-cursor">Cursor off</button>' +
        '<div class="diag-log"><div>Focus: <span id="diag-focus">none</span></div>' +
        '<div>Key: <span id="diag-key">none</span></div>' +
        '<div>Pointer: <span id="diag-pointer">none</span></div>' +
        '<div>Field: <span id="diag-input">none</span></div>' +
        '<div>Button presses: <span id="diag-presses">0</span></div></div>' +
        '<div id="input-cursor" hidden></div></div>';
    },
    mount: function () {
      presses = 0;
      cursorOn = false;
      noteFocus();
      if (listening) return;
      listening = true;
      document.addEventListener('keydown', onKey, true);
      document.addEventListener('keyup', onKey, true);
      document.addEventListener('focusin', noteFocus);
      document.addEventListener('pointerdown', onPointer, true);
      document.addEventListener('click', onPointer, true);
      document.addEventListener('input', onInput, true);
    },
    press: function () {
      presses += 1;
      setText('diag-presses', String(presses));
    },
    toggleCursor: function () {
      cursorOn = !cursorOn;
      var button = document.getElementById('diag-cursor');
      if (button) button.textContent = cursorOn ? 'Cursor on' : 'Cursor off';
      placeCursor();
    },
    handleKey: function (key) {
      if (!cursorOn || !root()) return false;
      var step = 40;
      if (key === 'ArrowLeft') cursor.x -= step;
      else if (key === 'ArrowRight') cursor.x += step;
      else if (key === 'ArrowUp') cursor.y -= step;
      else if (key === 'ArrowDown') cursor.y += step;
      else return false;
      cursor.x = Math.max(0, Math.min(window.innerWidth, cursor.x));
      cursor.y = Math.max(0, Math.min(window.innerHeight, cursor.y));
      placeCursor();
      return true;
    }
  };
})(window.NetMirrorTV);
