(function (TV) {
  'use strict';
  var K = TV.Config.STORAGE_KEYS;
  var suffix = '', memory = Object.create(null);
  var defaults = {
    theme: 'default', contentOrigin: '', liveWebsiteOrigin: '', liveHandoffMode: 'replace',
    liveShellSandbox: true, playerFitMode: 'fit', lastLaunchMode: 'prompt',
    quality: 'auto', captions: false, autoNext: false, reduceMotion: false, demoSource: 'local'
  };
  function read(key, fallback) {
    try {
      var value = memory[key] || localStorage.getItem(key);
      return value ? JSON.parse(value) : fallback;
    } catch (_) { return fallback; }
  }
  function write(key, value) {
    var raw = JSON.stringify(value);
    memory[key] = raw;
    try { localStorage.setItem(key, raw); return true; }
    catch (_) {
      if (TV.App) TV.App.toast('Storage unavailable. Changes last until you close the app.');
      return false;
    }
  }
  function items(key) {
    var raw = read(key + suffix, []);
    return Array.isArray(raw) ? raw.filter(function (x) { return x && x.id != null; }) : [];
  }
  function match(x, id, ep) {
    var p = String(x.parentId || x.id);
    var e = x.episodeId != null ? x.episodeId : (p === String(x.id) ? '' : x.id);
    return p === String(id) && String(e || '') === String(ep || '');
  }
  function history() {
    var cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 14);
    var all = items(K.HISTORY);
    var live = all.filter(function (x) { return (x.watchedAt || x.updatedAt || 0) >= cutoff.getTime(); });
    if (live.length !== all.length) write(K.HISTORY + suffix, live);
    return live;
  }
  function getPrefs() {
    var obj = read(K.PREFS, {}), p = {};
    Object.keys(defaults).forEach(function (k) {
      p[k] = obj && typeof obj[k] === typeof defaults[k] ? obj[k] : defaults[k];
    });
    return p;
  }
  function position(item, ep) {
    return items(K.CONTINUE).find(function (x) { return match(x, item.id, ep && ep.id); });
  }
  TV.Storage = {
    useSource: function (id) { suffix = id === 'demo' ? '' : ':' + id; },
    getPrefs: getPrefs,
    savePrefs: function (p) { write(K.PREFS, p); },
    updatePrefs: function (p) { write(K.PREFS, Object.assign(getPrefs(), p)); },
    getMyList: function () { return items(K.MY_LIST); },
    setMyList: function (list) { write(K.MY_LIST + suffix, list); },
    getLikes: function () { return items('nmtv_likes'); },
    toggle: function (key, item) {
      var k = key === 'like' ? 'nmtv_likes' : K.MY_LIST;
      var list = items(k), result = list.filter(function (x) { return String(x.id) !== item.id; });
      var added = list.length === result.length;
      if (added) result.unshift({ id: item.id, title: item.title, type: item.type });
      write(k + suffix, result.slice(0, 500));
      return added;
    },
    getContinue: function () { return items(K.CONTINUE); },
    setContinue: function (list) { write(K.CONTINUE + suffix, list); },
    getHistory: history,
    setHistory: function (list) { write(K.HISTORY + suffix, list); },
    progress: position,
    savePlayback: function (item, ep, at, duration, ended) {
      if (!item || !isFinite(at) || (!ended && at <= 0)) return;
      var now = Date.now(), len = isFinite(duration) && duration > 0 ? duration : 0;
      var record = { id: ep ? ep.id : item.id, parentId: item.id, episodeId: ep ? ep.id : '',
        title: item.title + (ep ? ' · ' + ep.title : ''), position: at, duration: len,
        watchedAt: now, updatedAt: now, completed: !!ended };
      function different(x) { return !match(x, item.id, record.episodeId); }
      var list = items(K.CONTINUE).filter(different);
      if (!ended && len && at / len < TV.Config.RESUME_MAX_PERCENT &&
          at >= Math.min(TV.Config.RESUME_MIN_SEC, len * 0.1)) list.unshift(record);
      write(K.CONTINUE + suffix, list.slice(0, 40));
      write(K.HISTORY + suffix, [record].concat(history().filter(different)).slice(0, 100));
    },
    getRecent: function () {
      var v = read('nmtv_search' + suffix, []);
      return Array.isArray(v) ? v.filter(function (t) { return typeof t === 'string'; }).slice(0, 6) : [];
    },
    rememberQuery: function (query) {
      var q = query.trim().slice(0, 80);
      if (q) write('nmtv_search' + suffix, [q].concat(this.getRecent().filter(function (x) {
        return x.toLowerCase() !== q.toLowerCase();
      })).slice(0, 6));
    },
    clearRecent: function () { write('nmtv_search' + suffix, []); },
    // Only public, validated feed addresses are eligible for this preference.
    feed: function () {
      try { return TV.NetMirrorClient.publicAddress(read('nmtv_catalog', '')); }
      catch (_) { return ''; }
    },
    setFeed: function (url) { write('nmtv_catalog', url); },
    getLiveDiagnosticSession: function () { return read(K.LIVE_DIAG, null); },
    saveLiveDiagnosticSession: function (session) { write(K.LIVE_DIAG, session); }
  };
})(window.NetMirrorTV);
