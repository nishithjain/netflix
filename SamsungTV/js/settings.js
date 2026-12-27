(function (global) {
  'use strict';

  var Storage = global.NetMirrorTV.Storage;
  var C = global.NetMirrorTV.Config;
  var Auth = global.NetMirrorTV.Authentication;
  var Verify = global.NetMirrorTV.VerificationService;

  var Settings = {
    applyTheme: function (theme) {
      document.documentElement.setAttribute('data-theme', theme || 'default');
    },

    loadAndApply: function () {
      var prefs = Storage.getPrefs();
      this.applyTheme(prefs.theme);
      return prefs;
    },

    render: function (container) {
      var prefs = Storage.getPrefs();
      var meta = global.NetMirrorTV.ContentProvider.getMeta();

      container.innerHTML =
        '<h1 class="row-title">Settings</h1>' +
        '<div class="settings-list">' +
        this._row('App version', C.APP_VERSION) +
        this._row('Shell mode', meta.mode + ' — ' + (meta.note || '')) +
        this._row('Auth', Auth.getStatusLabel()) +
        '<button type="button" class="btn btn-primary" data-focusable data-setting="live">Open NetMirror Live</button>' +
        '<label class="settings-row"><span class="settings-label">Content origin (HTTPS)</span>' +
        '<input class="settings-input" data-focusable data-setting="origin" value="' +
        (prefs.contentOrigin || C.CONTENT_ORIGIN) + '"/></label>' +
        '<button type="button" class="btn btn-secondary" data-focusable data-setting="theme">Theme: ' +
        (prefs.theme || 'default') + '</button>' +
        '<button type="button" class="btn btn-secondary" data-focusable data-setting="clear-continue">Clear Continue Watching</button>' +
        '<button type="button" class="btn btn-secondary" data-focusable data-setting="clear-history">Clear watch history</button>' +
        '</div>';

      var self = this;
      container.querySelectorAll('[data-setting]').forEach(function (el) {
        if (el.tagName === 'INPUT') {
          el.addEventListener('change', function () {
            prefs.contentOrigin = el.value.trim();
            Storage.savePrefs(prefs);
          });
          return;
        }
        el.addEventListener('click', function () {
          self._handleAction(container, el.getAttribute('data-setting'), prefs);
        });
      });
    },

    _handleAction: function (container, key, prefs) {
      if (key === 'live') {
        Verify.launchLiveApplication();
      } else if (key === 'theme') {
        prefs.theme = prefs.theme === 'nothing' ? 'default' : 'nothing';
        Storage.savePrefs(prefs);
        this.applyTheme(prefs.theme);
        this.render(container);
        global.NetMirrorTV.App.refocus();
      } else if (key === 'clear-continue') {
        Storage.setContinue([]);
        global.NetMirrorTV.App.toast('Continue Watching cleared');
      } else if (key === 'clear-history') {
        Storage.setHistory([]);
        global.NetMirrorTV.App.toast('History cleared');
      }
    },

    _row: function (label, value) {
      return '<div class="settings-row"><span class="settings-label">' + label +
        '</span><span class="settings-value">' + value + '</span></div>';
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Settings = Settings;
})(typeof window !== 'undefined' ? window : this);