(function (TV) {
  'use strict';

  var session = null;

  function onlineState() {
    try {
      if (typeof navigator === 'undefined' || !('onLine' in navigator)) return 'unavailable';
      return navigator.onLine ? 'true' : 'false';
    } catch (_) {
      return 'unavailable';
    }
  }

  function visiblePanel(id) {
    try {
      var el = document.getElementById(id);
      return !!(el && !el.hidden && !el.classList.contains('hidden'));
    } catch (_) {
      return false;
    }
  }

  function applicationState() {
    if (visiblePanel('dialog-overlay')) return 'live_confirm_dialog';
    if (visiblePanel('busy')) return 'busy';
    if (visiblePanel('editor')) return 'editor';
    if (visiblePanel('screen-player')) return 'player';
    if (visiblePanel('app-shell')) return 'catalog_shell';
    if (visiblePanel('screen-splash')) return 'splash';
    return 'unknown';
  }

  function hostnameFrom(url) {
    try { return new URL(url).hostname; } catch (_) { return ''; }
  }

  function persist() {
    if (!session || !TV.Storage || !TV.Storage.saveLiveDiagnosticSession) return;
    try { TV.Storage.saveLiveDiagnosticSession(session); }
    catch (err) { console.error('[NetMirrorTV Live] persist failed', err); }
  }

  function beginSession() {
    session = {
      startedAt: new Date().toISOString(),
      widgetOrigin: typeof location !== 'undefined' ? location.origin : '',
      events: [],
      summary: null
    };
    return session;
  }

  function record(eventName, detail) {
    if (!session) beginSession();
    var info = detail || {};
    var entry = {
      ts: new Date().toISOString(),
      name: eventName,
      state: applicationState(),
      targetHostname: info.targetHostname || (info.resolvedUrl ? hostnameFrom(info.resolvedUrl) : ''),
      onLine: onlineState()
    };
    if (info.message) entry.message = String(info.message).slice(0, 500);
    if (info.resolvedUrl) entry.resolvedUrl = info.resolvedUrl;
    if (info.widgetOrigin) entry.widgetOrigin = info.widgetOrigin;
    session.events.push(entry);
    console.info('[NetMirrorTV Live]', eventName, entry);
    persist();
    return entry;
  }

  function writePreNavigationSummary(detail) {
    if (!session) beginSession();
    session.summary = {
      ts: new Date().toISOString(),
      resolvedUrl: detail.resolvedUrl || '',
      targetHostname: detail.targetHostname || hostnameFrom(detail.resolvedUrl),
      widgetOrigin: detail.widgetOrigin || (typeof location !== 'undefined' ? location.origin : ''),
      onLine: onlineState(),
      leavingWidget: true,
      handoffMode: detail.handoffMode || '',
      mouseSupport: detail.mouseSupport || '',
      overlayOpen: detail.overlayOpen || 'no'
    };
    persist();
  }

  function formatSession(sess) {
    if (!sess) return 'No Live diagnostic session is stored on this device.';
    var lines = [
      'Live diagnostic session',
      'Started: ' + (sess.startedAt || 'unknown'),
      'Widget origin: ' + (sess.widgetOrigin || 'unknown'),
      ''
    ];
    if (sess.summary) {
      lines.push('Last navigation summary');
      lines.push('  Time: ' + sess.summary.ts);
      lines.push('  URL: ' + (sess.summary.resolvedUrl || ''));
      lines.push('  Hostname: ' + (sess.summary.targetHostname || ''));
      lines.push('  navigator.onLine: ' + sess.summary.onLine);
      lines.push('  Leaving widget: ' + (sess.summary.leavingWidget ? 'yes' : 'no'));
      lines.push('  Handoff: ' + (sess.summary.handoffMode || 'unknown'));
      lines.push('  Mouse support setting: ' + (sess.summary.mouseSupport || 'unknown'));
      lines.push('  App overlay open: ' + (sess.summary.overlayOpen || 'unknown'));
      lines.push('');
    }
    lines.push('Events (' + (sess.events ? sess.events.length : 0) + ')');
    (sess.events || []).forEach(function (ev, i) {
      var row = (i + 1) + '. ' + ev.ts + ' ' + ev.name +
        ' | state=' + ev.state + ' | host=' + (ev.targetHostname || '-') +
        ' | onLine=' + ev.onLine;
      if (ev.message) row += ' | ' + ev.message;
      if (ev.resolvedUrl) row += ' | url=' + ev.resolvedUrl;
      lines.push(row);
    });
    return lines.join('\n');
  }

  TV.LiveDiagnostics = {
    onlineState: onlineState,
    applicationState: applicationState,
    beginSession: beginSession,
    record: record,
    writePreNavigationSummary: writePreNavigationSummary,
    getCurrentSession: function () { return session; },
    getLastSession: function () {
      return TV.Storage && TV.Storage.getLiveDiagnosticSession ?
        TV.Storage.getLiveDiagnosticSession() : null;
    },
    formatSession: formatSession
  };
})(window.NetMirrorTV);