(function (global) {
  'use strict';

  var handlers = [];

  function notify(err, context) {
    console.error('[NetMirrorTV]', context || 'error', err);
    handlers.forEach(function (h) {
      try {
        h(err, context);
      } catch (e) { /* ignore */ }
    });
  }

  global.addEventListener('error', function (ev) {
    notify(ev.error || ev.message, 'window.error');
  });

  global.addEventListener('unhandledrejection', function (ev) {
    notify(ev.reason, 'unhandledrejection');
  });

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.ErrorHandler = {
    onError: function (fn) {
      handlers.push(fn);
    },
    notify: notify
  };
})(typeof window !== 'undefined' ? window : this);