/* global window */
(function (global) {
  'use strict';

  global.NetMirrorTV = global.NetMirrorTV || {};

  global.NetMirrorTV.Config = {
    APP_VERSION: '1.3.0',
    DESIGN_WIDTH: 1920,
    DESIGN_HEIGHT: 1080,
    /** Tizen TV minimum assumed when model is unknown (documented in README). */
    TIZEN_MIN_VERSION: '6.0',
    START_FILE: "assets/start.json",
    SEEK_STEP_SEC: 10,
    PROGRESS_SAVE_INTERVAL_MS: 8000,
    RESUME_MIN_SEC: 5,
    RESUME_MAX_PERCENT: 0.92,
    PLAYBACK_RETRY_MAX: 3,
    CONTROL_HIDE_MS: 5000,
    PAGE_SIZE: 24,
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
      HISTORY: 'nmtv_history',
      LIVE_DIAG: 'nmtv_live_diag'
    },
    CONTENT_SOURCE: {
      DEMO: 'demo',
      LIBRARY: 'library'
    },
    /**
     * Controlled Live entry experiment (Android reference). Set enabled to false to
     * restore packaged assets/start.json Live URL (site + path).
     */
    LIVE_ENTRY_EXPERIMENT: {
      enabled: true,
      label: 'Experimental Live entry (Android reference)',
      site: 'https://net77.cc',
      path: '/',
      ignoreContentOrigin: true,
      restoreReference: {
        site: 'https://net89.cc',
        path: '/mobile/home?app=1'
      }
    }
  };
})(typeof window !== 'undefined' ? window : this);