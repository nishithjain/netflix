/* global window */
(function (global) {
  'use strict';

  global.NetMirrorTV = global.NetMirrorTV || {};

  global.NetMirrorTV.Config = {
    APP_VERSION: '1.2.0',
    DESIGN_WIDTH: 1920,
    DESIGN_HEIGHT: 1080,
    /** Tizen TV minimum assumed when model is unknown (documented in README). */
    TIZEN_MIN_VERSION: '6.0',
  /** NetMirror online origin pattern (same as desktop main.js TARGET_URL host). */
    CONTENT_ORIGIN: 'https://net89.cc',
    CONTENT_HOME_PATH: '/mobile/home?app=1',
    MOBILE_UA:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    FETCH_HEADERS: {
      'X-Requested-With': 'XMLHttpRequest'
    },
    SEEK_STEP_SEC: 10,
    PROGRESS_SAVE_INTERVAL_MS: 8000,
    RESUME_MIN_SEC: 30,
    RESUME_MAX_PERCENT: 0.92,
    PLAYBACK_RETRY_MAX: 3,
    CONTROL_HIDE_MS: 5000,
    SPLASH_MIN_MS: 1400,
    KEYS: {
      BACK: 10009,
      RETURN: 8,
      ENTER: 13,
      LEFT: 37,
      UP: 38,
      RIGHT: 39,
      DOWN: 40,
      PLAY: 415,
      PAUSE: 19,
      PLAY_PAUSE: 10252,
      STOP: 413,
      FF: 417,
      RW: 412,
      MEDIA_PLAY: 415,
      MEDIA_PAUSE: 19
    },
    DEMO_CATALOG_URL: 'assets/catalog.json',
    POSTER_FALLBACK: 'assets/poster-placeholder.svg',
    STORAGE_KEYS: {
      PREFS: 'nmtv_prefs',
      SESSION: 'nmtv_session',
      MY_LIST: 'nmtv_mylist',
      CONTINUE: 'nmtv_continue',
      AUTH: 'nmtv_auth',
      HISTORY: 'nmtv_history'
    },
    CONTENT_SOURCE: {
      DEMO: 'demo',
      REMOTE: 'remote',
      REMOTE_LIVE: 'remote-live'
    }
  };
})(typeof window !== 'undefined' ? window : this);