(function (TV) {
  'use strict';
  var attached = false;
  var cursorOn = false;
  var presses = 0;
  var x = 960;
  var y = 540;
  var lines = [];
  var lastSource = 'none';
  var checks = {};
  var NAMES = ['mousemove', 'mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup', 'remote', 'enter', 'back', 'focus', 'input', 'blur'];

  function $(id) { return document.getElementById(id); }
  function resetChecks() {
    NAMES.forEach(function (name) { checks[name] = 'idle'; });
  }
  resetChecks();

  var paintQueued = false;
  function note(kind, text) {
    lines.unshift(new Date().toISOString().slice(11, 23) + ' ' + text);
    lines = lines.slice(0, 10);
    if (checks[kind] !== undefined) checks[kind] = 'pass';
    if (paintQueued) return;
    paintQueued = true;
    var run = function () { paintQueued = false; paint(); };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(run);
    else setTimeout(run, 16);
  }
  function pill(state) {
    var label = state === 'pass' ? 'PASS' : state === 'fail' ? 'FAIL' : state === 'unknown' ? 'UNKNOWN' : 'NOT TESTED';
    return '<span class="diag-pill ' + (state || 'idle') + '">' + label + '</span>';
  }
  function row(label, state) {
    return '<div class="diag-row"><span>' + label + '</span>' + pill(state) + '</div>';
  }
  function paint() {
    var box = $('diag-status');
    if (!box) return;
    var prefs = TV.Storage.getPrefs();
    var platform = 'UNKNOWN';
    try {
      if (window.tizen && tizen.systeminfo) platform = 'Tizen API present';
    } catch (_) { platform = 'UNKNOWN'; }
    box.innerHTML =
      row('Mouse support setting', TV.Config.POINTING_DEVICE_SUPPORT === 'enable' ? 'pass' : 'unknown') +
      row('Mouse movement', checks.mousemove) +
      row('Mouse down', checks.mousedown) +
      row('Mouse up', checks.mouseup) +
      row('Click', checks.click) +
      row('Pointer down', checks.pointerdown) +
      row('Pointer up', checks.pointerup) +
      row('Remote key', checks.remote) +
      row('Enter', checks.enter) +
      row('Back', checks.back) +
      row('Focus', checks.focus) +
      row('Text input', checks.input) +
      row('Blur', checks.blur) +
      '<p class="diag-log">Pointer ' + x + ',' + y + ' · source ' + lastSource +
      '<br>Screen input-diag · version ' + TV.Config.APP_VERSION +
      '<br>Runtime ' + (TV.TizenBridge && TV.TizenBridge.isTizen() ? 'Tizen' : 'browser') +
      ' · platform ' + platform +
      '<br>Handoff ' + (prefs.liveHandoffMode || 'replace') +
      '<br>Focus ' + focusName() + '<br>' + lines.join('<br>') + '</p>';
  }
  function focusName() {
    var el = document.activeElement;
    if (!el || el === document.body) return 'none';
    return el.id || el.getAttribute('data-action') || el.tagName;
  }
  function render() {
    var cards = '';
    var i;
    for (i = 1; i <= 6; i++) cards += '<button class="btn glass diag-card" data-focusable data-action="diag-card">Focusable card ' + i + '</button>';
    return '<h1>Input diagnostics</h1>' +
      '<div class="diag-grid"><div class="diag-controls">' +
      '<button id="diag-button" class="btn light" data-focusable data-action="diag-press">Test button · ' + presses + '</button>' +
      '<label for="diag-email">Email</label><input id="diag-email" class="field" data-native-field type="email" autocomplete="off">' +
      '<label for="diag-password">Password</label><input id="diag-password" class="field" data-native-field type="password" autocomplete="off">' +
      '<label for="diag-text">Text</label><input id="diag-text" class="field" data-native-field type="text" autocomplete="off">' +
      '<label for="diag-choice">Choice</label><select id="diag-choice" class="field" data-native-field><option>One</option><option>Two</option></select>' +
      '<label class="diag-check"><input id="diag-check" data-focusable type="checkbox"> Checkbox</label>' +
      '<div class="diag-scroll" tabindex="0" data-focusable>' + cards + '</div>' +
      '<button class="btn glass" data-focusable data-action="diag-cursor">' + (cursorOn ? 'Hide virtual cursor' : 'Show virtual cursor') + '</button>' +
      '<button class="btn glass" data-focusable data-action="diag-reset">Reset diagnostics</button>' +
      '<button class="btn glass" data-focusable data-action="diag-home">Return to launcher</button>' +
      '</div><div id="diag-status" class="diag-status"></div></div>' +
      '<div id="input-cursor" hidden><small>virtual</small></div>';
  }
  function mount() {
    listen();
    paint();
    var first = $('diag-button');
    if (first && TV.Navigation) TV.Navigation.setFocus(first);
  }
  function listen() {
    if (attached) return;
    attached = true;
    ['mousemove', 'mousedown', 'mouseup', 'click', 'pointerdown', 'pointerup'].forEach(function (type) {
      document.addEventListener(type, function (event) {
        if (!$('screen-input-diag')) return;
        if (!event.isTrusted) {
          lastSource = 'virtual-cursor';
          if (type === 'click') note('click', 'virtual cursor click');
          return;
        }
        x = Math.round(event.clientX || x);
        y = Math.round(event.clientY || y);
        lastSource = 'mouse';
        note(type, type + ' ' + x + ',' + y);
        moveCursor();
      }, true);
    });
    document.addEventListener('focusin', function (event) {
      if (!$('screen-input-diag')) return;
      note('focus', 'focus ' + ((event.target && (event.target.id || event.target.tagName)) || 'unknown'));
    }, true);
    document.addEventListener('focusout', function () {
      if (!$('screen-input-diag')) return;
      note('blur', 'blur');
    }, true);
    document.addEventListener('input', function (event) {
      if (!$('screen-input-diag')) return;
      var field = event.target;
      if (!field || field.type === 'password') note('input', 'password length changed');
      else note('input', (field.id || 'field') + ' length ' + String(field.value || '').length);
    }, true);
  }
  function moveCursor() {
    var cursor = $('input-cursor');
    if (!cursor) return;
    cursor.hidden = !cursorOn;
    cursor.style.left = x + 'px';
    cursor.style.top = y + 'px';
  }
  function handleKey(key) {
    if (!$('screen-input-diag') || !cursorOn) return false;
    var step = 48;
    if (key === 'ArrowLeft') x -= step;
    else if (key === 'ArrowRight') x += step;
    else if (key === 'ArrowUp') y -= step;
    else if (key === 'ArrowDown') y += step;
    else if (key === 'Enter') {
      lastSource = 'virtual-cursor';
      note('enter', 'virtual cursor enter');
      var hit = document.elementFromPoint(x, y);
      if (hit && hit.click) hit.click();
      return true;
    } else return false;
    x = Math.max(0, Math.min(1920, x));
    y = Math.max(0, Math.min(1080, y));
    lastSource = 'virtual-cursor';
    note('remote', 'virtual cursor ' + key);
    moveCursor();
    return true;
  }
  function markEnter() {
    if ($('screen-input-diag')) note('enter', 'enter');
  }
  function markBack() {
    if ($('screen-input-diag')) note('back', 'back');
  }
  function markRemote(key) {
    if ($('screen-input-diag') && !cursorOn) note('remote', 'remote ' + key);
  }
  function onAction(action) {
    if (action === 'diag-press') {
      presses += 1;
      var button = $('diag-button');
      if (button) button.textContent = 'Test button · ' + presses;
      note('click', 'test button ' + presses);
      return true;
    }
    if (action === 'diag-card') {
      note('click', 'card');
      return true;
    }
    if (action === 'diag-cursor') {
      cursorOn = !cursorOn;
      moveCursor();
      note('remote', cursorOn ? 'virtual cursor on' : 'virtual cursor off');
      return true;
    }
    if (action === 'diag-reset') {
      presses = 0;
      lines = [];
      lastSource = 'none';
      resetChecks();
      ['diag-email', 'diag-password', 'diag-text'].forEach(function (id) { if ($(id)) $(id).value = ''; });
      if ($('diag-check')) $('diag-check').checked = false;
      var resetButton = $('diag-button');
      if (resetButton) resetButton.textContent = 'Test button · 0';
      paint();
      return true;
    }
    return false;
  }
  TV.InputDiagnostics = {
    render: render,
    mount: mount,
    handleKey: handleKey,
    onAction: onAction,
    markBack: markBack,
    markEnter: markEnter,
    markRemote: markRemote
  };
}(window.NetMirrorTV));
