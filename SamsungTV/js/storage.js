(function (global) {
  'use strict';

  var KEYS = global.NetMirrorTV.Config.STORAGE_KEYS;

  function read(key, fallback) {
    try {
      var raw = global.localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function write(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (e) {
      return false;
    }
  }

  var Storage = {
    getPrefs: function () {
      return read(KEYS.PREFS, {
        theme: 'default',
        contentOrigin: '',
        playerFitMode: 'fit',
        lastLaunchMode: 'prompt'
      });
    },
    savePrefs: function (prefs) {
      return write(KEYS.PREFS, prefs);
    },
    getMyList: function () {
      return read(KEYS.MY_LIST, []);
    },
    setMyList: function (items) {
      return write(KEYS.MY_LIST, items);
    },
    getContinue: function () {
      return read(KEYS.CONTINUE, []);
    },
    setContinue: function (items) {
      return write(KEYS.CONTINUE, items);
    },
    getHistory: function () {
      return read(KEYS.HISTORY, []);
    },
    addHistory: function (entry) {
      var list = this.getHistory();
      list = list.filter(function (x) { return x.id !== entry.id; });
      list.unshift(entry);
      write(KEYS.HISTORY, list.slice(0, 100));
    },
    setHistory: function (items) {
      write(KEYS.HISTORY, items);
    },
    getSession: function () {
      return read(KEYS.SESSION, { routeStack: [], scrollTops: {} });
    },
    saveSession: function (session) {
      return write(KEYS.SESSION, session);
    },
    getAuth: function () {
      return read(KEYS.AUTH, { verified: false, verifiedAt: 0, mode: 'shell' });
    },
    setAuth: function (auth) {
      return write(KEYS.AUTH, auth);
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Storage = Storage;
})(typeof window !== 'undefined' ? window : this);