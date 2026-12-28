/* Samsung AVPlay accepts milliseconds. Only this adapter touches the native player. */
(function (TV) {
  'use strict';
  var api, session = 0;
  function read(method, fallback) {
    try { return api[method]() || fallback; } catch (_) { return fallback; }
  }
  function close() {
    session++;
    if (!api) return;
    try { api.stop(); } catch (_) {}
    try { api.close(); } catch (_) {}
    api = null;
  }
  function fit(mode) {
    api.setDisplayMethod(mode === 'fill' ? 'PLAYER_DISPLAY_MODE_FULL_SCREEN' : 'PLAYER_DISPLAY_MODE_LETTER_BOX');
  }
  function open(url, mode, events) {
    close();
    var token = session;
    function guard(fn) {
      return function () { if (session === token) fn.apply(null, arguments); };
    }
    api = window.webapis.avplay;
    api.open(url);
    api.setDisplayRect(0,0,1920,1080);
    try { fit(mode); } catch (_) {}
    api.setListener({
      onbufferingstart: guard(function () { events.buffer(true); }),
      onbufferingcomplete: guard(function () { events.buffer(false); }),
      onbufferingprogress: guard(function (n) { events.buffer(true,n); }),
      onstreamcompleted: guard(events.end),
      onerror: guard(events.error),
      oncurrentplaytime: guard(function (ms) { events.time(ms / 1000); }),
      onsubtitlechange: guard(events.cue)
    });
    api.prepareAsync(guard(events.ready), guard(events.error));
  }
  function tracks(type) {
    var active = read('getCurrentStreamInfo', []).filter(function (t) { return t.type === type; })[0];
    return read('getTotalTrackInfo', []).filter(function (t) { return t.type === type; }).map(function (t, n) {
      var info;
      try { info = JSON.parse(t.extra_info || '{}'); } catch (_) { info = {}; }
      return { index:t.index, label:info.language || info.track_lang || info.track_name || (type === 'TEXT' ? 'Subtitle ' : 'Audio ') + (n+1),
        active:active && active.index === t.index };
    });
  }
  TV.AvPlay = {
    open:open, close:close, fit:fit, tracks:tracks,
    duration:function () { return Math.max(0,read('getDuration',0)/1000); },
    play:function () { api.play(); }, pause:function () { api.pause(); },
    seek:function (sec, success, fail) { api.seekTo(Math.round(sec*1000), success, fail); },
    select:function (type, i) {
      if (i >= 0) api.setSelectTrack(type,i);
      if (type === 'TEXT') api.setSilentSubtitle(i < 0);
    }
  };
})(window.NetMirrorTV);
