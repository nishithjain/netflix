/* Experimental Live handoff: keep the widget document loaded and show the site in a fullscreen iframe.
   Cannot access cross-origin DOM, inject enhancer.js, or read iframe navigation URLs. */
(function (TV) {
  'use strict';
  var openUrl = '';
  var messageHandler = null;

  function $(id) { return document.getElementById(id); }

  function setVisible(id, open) {
    var el = $(id);
    if (!el) return;
    el.classList.toggle('hidden', !open);
  }

  function sandboxValue() {
    var prefs = TV.Storage.getPrefs();
    if (prefs.liveShellSandbox === false) return null;
    return 'allow-scripts allow-same-origin allow-forms allow-popups';
  }

  function log(channel, message, detail) {
    var debug = TV.Config.AD_PROTECTION && TV.Config.AD_PROTECTION.debug;
    if (!debug && (!detail || detail.action !== 'block')) return;
    console.warn('[SamsungTV][' + channel + '] ' + message);
  }

  function onPocMessage(event) {
    var data = event.data;
    if (!data || data.source !== 'nmtv-poc') return;
    log('LiveShell', 'poc-event=' + (data.event || ''), { action: 'allow' });
    if (TV.LiveDiagnostics) {
      TV.LiveDiagnostics.record('LIVE_SHELL_POC_EVENT', {
        event: data.event || '',
        detail: data.detail || {}
      });
    }
  }

  function showShell() {
    setVisible('screen-splash', false);
    setVisible('app-shell', false);
    setVisible('screen-live-shell', true);
    var frame = $('live-shell-frame');
    if (frame) {
      frame.tabIndex = 0;
      frame.focus();
    }
  }

  function hideShell() {
    var frame = $('live-shell-frame');
    if (frame) {
      frame.removeAttribute('src');
      frame.src = 'about:blank';
    }
    setVisible('screen-live-shell', false);
    openUrl = '';
  }

  TV.LiveShell = {
    isOpen: function () {
      var shell = $('screen-live-shell');
      return shell && !shell.classList.contains('hidden');
    },
    open: function (url) {
      if (TV.NavigationPolicy) TV.NavigationPolicy.assertLaunchAllowed(url);
      openUrl = url;
      var frame = $('live-shell-frame');
      if (!frame) throw new Error('Live shell frame is missing.');
      var sb = sandboxValue();
      if (sb) frame.setAttribute('sandbox', sb);
      else frame.removeAttribute('sandbox');
      if (!messageHandler) {
        messageHandler = onPocMessage;
        window.addEventListener('message', messageHandler);
      }
      var status = $('live-shell-status');
      if (status) status.textContent = 'Loading…';
      showShell();
      frame.onload = function () {
        if (status) status.textContent = 'Shell mode · remote site only';
      };
      frame.onerror = function () {
        if (status) status.textContent = 'Iframe load error';
      };
      frame.src = url;
      log('LiveShell', 'iframe-src-set', { action: 'allow' });
    },
    close: function () {
      if (messageHandler) {
        window.removeEventListener('message', messageHandler);
        messageHandler = null;
      }
      hideShell();
      if (TV.App && typeof TV.App.showLauncher === 'function') TV.App.showLauncher();
      else setVisible('screen-splash', true);
      if (TV.LiveDiagnostics) TV.LiveDiagnostics.record('LIVE_SHELL_CLOSED', {});
      return true;
    },
    getOpenUrl: function () { return openUrl; }
  };
})(window.NetMirrorTV);