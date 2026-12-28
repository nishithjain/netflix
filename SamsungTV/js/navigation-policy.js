/* Decides whether this widget may navigate or open a window.
   After location.replace() the remote site owns the document and this code no longer runs. */
(function (TV) {
  'use strict';
  var installed = false;

  function settings() {
    var configured = TV.Config && TV.Config.AD_PROTECTION;
    return configured || { enabled: true, debug: false, blockedHosts: [] };
  }

  function log(channel, message, detail) {
    var prefs = settings();
    var blocked = detail && detail.action === 'block';
    if (!prefs.debug && !blocked) return;
    var host = detail && detail.hostname ? detail.hostname : '';
    var reason = detail && detail.reason ? detail.reason : '';
    console.warn('[SamsungTV][' + channel + '] ' + message +
      (host ? ' host=' + host : '') + (reason ? ' reason=' + reason : ''));
  }

  function hostBlocked(hostname, rules) {
    var host = String(hostname || '').toLowerCase().replace(/\.$/, '');
    if (!host) return false;
    var list = rules || [];
    for (var i = 0; i < list.length; i++) {
      var rule = String(list[i] || '').toLowerCase().replace(/^\*\./, '').replace(/\.$/, '');
      if (!rule) continue;
      if (host === rule || host.slice(-(rule.length + 1)) === '.' + rule) return true;
    }
    return false;
  }

  function decide(value, base) {
    var prefs = settings();
    if (prefs.enabled === false) {
      return { action: 'allow', reason: 'disabled', hostname: '' };
    }
    var raw = value == null ? '' : String(value);
    if (!raw || raw === 'about:blank') {
      return { action: 'block', reason: 'empty-target', hostname: '' };
    }
    var parsed;
    try {
      parsed = new URL(raw, base || 'https://invalid.local/');
    } catch (_) {
      return { action: 'block', reason: 'unparsed-url', hostname: '' };
    }
    var protocol = parsed.protocol;
    var hostname = (parsed.hostname || '').toLowerCase();
    if (protocol !== 'https:' && protocol !== 'http:') {
      return { action: 'block', reason: 'unsupported-protocol', hostname: hostname };
    }
    if (hostBlocked(hostname, prefs.blockedHosts)) {
      return { action: 'block', reason: 'blocked-host', hostname: hostname };
    }
    return { action: 'allow', reason: 'allowed', hostname: hostname };
  }

  function assertLaunchAllowed(url) {
    var decision = decide(url);
    log('Navigation', decision.action, decision);
    if (decision.action === 'block') {
      var err = new Error('This address is blocked.');
      err.code = 'blocked-navigation';
      err.hostname = decision.hostname;
      throw err;
    }
    return decision;
  }

  function installPopupGuard() {
    if (installed || typeof window === 'undefined' || typeof window.open !== 'function') return;
    installed = true;
    var nativeOpen = window.open;
    log('PopupProtection', 'guard-installed', { action: 'allow', reason: 'widget-document' });
    window.open = function (url) {
      var decision = decide(url, window.location && window.location.href);
      if (decision.action === 'block') {
        log('PopupProtection', 'blocked-window', decision);
        return null;
      }
      log('PopupProtection', 'allowed-window', decision);
      return nativeOpen.apply(window, arguments);
    };
  }

  TV.NavigationPolicy = {
    decide: decide,
    hostBlocked: hostBlocked,
    assertLaunchAllowed: assertLaunchAllowed,
    installPopupGuard: installPopupGuard
  };
})(window.NetMirrorTV);
