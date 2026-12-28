(function (TV) {
  'use strict';
  var V = TV.Views, N = TV.Navigation, A = TV.AvPlay, S = TV.Storage, C = TV.Config, P = TV.ContentProvider;
  var $ = function (id) { return document.getElementById(id); };
  var button = function (name) { return document.querySelector('[data-player-action="' + name + '"]'); };
  var state, video, menu, attempt = 0, retryTimer, hideTimer, waitTimer, cueTimer;
  var hint = function (text) { TV.App.toast(text); };
  function show(id, open) { $(id).classList.toggle('hidden', !open); }
  function reveal() {
    if (!state) return;
    show('player-controls',true);
    clearTimeout(hideTimer);
    if (state.ready && !state.paused && !menu) {
      hideTimer = setTimeout(function () { show('player-controls',false); },C.CONTROL_HIDE_MS);
    }
  }
  function buffer(on, label) {
    clearTimeout(waitTimer);
    $('buffer-note').textContent = label || '';
    show('player-buffering',on);
    if (on) waitTimer = setTimeout(function () { failure('Media took too long to load.',true); },20000);
  }
  function paused(value) {
    state.paused = value;
    button('playpause').innerHTML = V.icon(value ? 'play' : 'pause');
    button('playpause').setAttribute('aria-label',value ? 'Play' : 'Pause');
    reveal();
  }
  function save(ended) {
    if (state && state.ready) {
      S.savePlayback(state.it,state.ep,state.time,state.duration,ended);
      state.saved = Date.now();
    }
  }
  function time(t) {
    if (!state || !isFinite(t)) return;
    state.time = Math.max(0,t);
    if (state.native && !state.duration) state.duration = A.duration();
    var p = state.duration ? Math.min(100,Math.round(1000*t/state.duration)/10) : 0;
    $('player-time-current').textContent = V.fmt(t);
    $('player-time-total').textContent = state.duration ? V.fmt(state.duration) : '–:––';
    $('player-progress-fill').style.width = p + '%';
    $('player-progress').setAttribute('aria-valuenow', String(p));
    if (Date.now() - state.saved >= C.PROGRESS_SAVE_INTERVAL_MS) save(false);
  }
  function tracks(type) {
    if (state.native) return A.tracks(type);
    var audio = type === 'AUDIO', list = audio ? video.audioTracks : video.textTracks;
    return Array.prototype.map.call(list || [], function (t,i) {
      return { index:i, label:t.label || t.language || (audio ? 'Audio ' : 'Subtitle ') + (i+1),
        active:audio ? !!t.enabled : t.mode === 'showing' };
    });
  }
  function select(type,index) {
    if (state.native) A.select(type,index);
    else if (type === 'TEXT') {
      for (var i=0; i<video.textTracks.length; i++) video.textTracks[i].mode = index === i ? 'showing' : 'disabled';
    } else {
      for (var j=0; j<video.audioTracks.length; j++) video.audioTracks[j].enabled = index === j;
    }
    if (type === 'TEXT') {
      state.subtitle = index;
      $('player-cue').textContent = '';
    }
  }
  function options() {
    var next = state.ep && P.getNextEpisode(state.it,state.ep);
    button('speed').hidden = state.native || !('playbackRate' in video);
    button('speed').textContent = 'Speed ' + state.speed + '×';
    button('next').hidden = !next || !next.qualities.length;
    button('quality').hidden = state.media.qualities.length < 2;
    button('audio').hidden = tracks('AUDIO').length < 2;
    button('subs').hidden = !tracks('TEXT').length;
    button('fit').textContent = state.fit === 'fit' ? 'Fit' : 'Fill';
  }
  function controls() {
    var subs = tracks('TEXT');
    if (subs.length) {
      var idx = state.subtitle;
      if (idx === null) idx = S.getPrefs().captions ? subs[0].index : -1;
      try { select('TEXT',idx); } catch (_) { hint('This subtitle track is unavailable.'); }
    }
    options();
  }
  function closeMenu(restore) {
    if (!menu) return;
    var owner = button(menu);
    menu = null;
    show('player-track-menu',false);
    $('player-track-menu').innerHTML = '';
    if (restore) {
      reveal();
      N.setFocus(N.isVisible(owner) ? owner : button('playpause'));
    }
  }
  function openMenu(name) {
    var choices;
    if (name === 'speed') {
      choices = [0.5,0.75,1,1.25,1.5,2].map(function (speed) {
        return {index:speed,label:speed === 1 ? 'Normal' : speed + '×',active:speed === state.speed};
      });
    } else if (name === 'quality') {
      choices = state.media.qualities.map(function (q,i) { return {label:q.label,index:i,active:state.media.index===i}; });
    } else {
      choices = tracks(name === 'audio' ? 'AUDIO' : 'TEXT');
      if (name === 'subs') {
        choices.forEach(function (t) { t.active = state.subtitle === t.index; });
        choices.unshift({index:-1,label:'Off',active:state.subtitle === -1});
      }
    }
    if (!choices.length) return;
    menu = name;
    reveal();
    var el = $('player-track-menu');
    el.innerHTML = '<div class="panel"><h2>' + button(name).textContent + '</h2><div class="track-list">' +
      choices.map(function (choice) {
        return '<button class="setting' + (choice.active ? ' chosen' : '') + '" data-focusable data-track="' +
          Number(choice.index) + '">' + V.esc(choice.label) + (choice.active ? V.icon('check') : '') + '</button>';
      }).join('') + '</div></div>';
    show('player-track-menu',true);
    N.setFocus(el.querySelector('.chosen') || el.querySelector('button'));
  }
  function choose(i) {
    var name = menu;
    closeMenu(true);
    if (name === 'speed') {
      try {
        video.playbackRate = i;
        state.speed = video.playbackRate;
        options();
      } catch (_) { hint('Playback speed is unavailable for this video.'); }
    } else if (name === 'quality') {
      if (state.media.index === i) return;
      state.media.index = i;
      state.tries = 0;
      start();
    } else {
      try { select(name === 'subs' ? 'TEXT' : 'AUDIO',i); }
      catch (_) { hint('The device could not switch tracks.'); }
    }
  }
  function release() {
    attempt++;
    clearTimeout(retryTimer);
    clearTimeout(hideTimer);
    clearTimeout(cueTimer);
    buffer(false);
    closeMenu(false);
    $('player-cue').textContent = '';
    if (state.native) A.close();
    document.documentElement.classList.remove('av-plane');
    video.onerror = video.onended = video.onloadedmetadata = video.ontimeupdate = null;
    video.onplaying = video.onpause = video.onwaiting = video.oncanplay = video.ondurationchange = null;
    video.pause();
    video.innerHTML = '';
    video.removeAttribute('src');
    video.removeAttribute('crossorigin');
    video.load();
    state.ready = false;
  }
  function finish(ended) {
    if (!state) return;
    var done = state.done;
    if (!state.native && state.ready && video.currentTime > 0) state.time = video.currentTime;
    save(ended);
    release();
    state = null;
    show('screen-player',false);
    document.body.classList.remove('playing');
    if (ended) done();
    else TV.App.onPlayerClosed();
  }
  function close() { finish(false); }
  function failure(message,retry) {
    if (!state) return;
    save(false);
    if (retry && state.tries < C.PLAYBACK_RETRY_MAX) {
      release();
      var n = ++state.tries;
      buffer(true,'Retrying ' + n + ' of ' + C.PLAYBACK_RETRY_MAX);
      retryTimer = setTimeout(start, n*750);
    } else {
      var old = state;
      close();
      TV.App.ask('Playback unavailable',message,'Retry','Back',function (answer) {
        if (answer) open(old.it,old.ep,old.time,old.done);
      });
    }
  }
  function clamp(t) { return Math.max(0,Math.min(t,Math.max(0,state.duration - 0.15))); }
  function seek(where) {
    if (!state.ready || !state.duration) return hint('Seeking is unavailable for this source.');
    var t = clamp(where), current = attempt;
    function fail() { if (current === attempt) hint('Could not seek on this source.'); }
    try {
      if (state.native) A.seek(t,function () { if (current === attempt) time(t); },fail);
      else video.currentTime = t;
    } catch (_) { fail(); }
  }
  function setPlay(on) {
    if (!state.ready) return;
    var current = attempt;
    try {
      if (state.native) {
        if (on === state.paused) {
          if (on) A.play(); else A.pause();
        }
        paused(!on);
      } else if (on) {
        var p = video.play();
        if (p) p.catch(function (e) {
          if (current !== attempt || e.name === 'AbortError') return;
          if (e.name === 'NotAllowedError') {
            buffer(false);
            paused(true);
            hint('Press Play to start.');
          } else failure('Check the video format and access to this source.',false);
        });
      } else { video.pause(); paused(true); }
    } catch (_) { hint('This playback command is unavailable.'); }
  }
  function start() {
    if (!state) return;
    save(false);
    release();
    var token = attempt, q = state.media.qualities[state.media.index], at = state.time, hold = state.paused;
    function safe(fn) {
      return function () { if (state && attempt === token) fn.apply(null,arguments); };
    }
    state.native = q.type !== 'mp4' && TV.TizenBridge.isAvPlaySupported();
    show('html5-video',!state.native);
    show('avplay-object',state.native);
    document.documentElement.classList.toggle('av-plane',state.native);
    state.saved = Date.now();
    state.duration = 0;
    time(at);
    ['quality','audio','subs','next','speed'].forEach(function (k) { button(k).hidden = true; });
    N.setFocus(button('playpause'));
    buffer(true);
    paused(hold);
    if (state.native) {
      try {
        A.open(q.uri,state.fit,{
          buffer:safe(function (on,n) { buffer(on,n ? n + '%' : ''); }),
          end:safe(function () { finish(true); }),
          error:safe(function (err) {
            failure('Check network access, media permissions and TV format support.',/NETWORK|CONNECTION|TIMEOUT/i.test(String(err)));
          }),
          time:safe(time),
          cue:safe(function (ms,text) {
            if (state.subtitle === -1) return;
            $('player-cue').textContent = String(text || '');
            clearTimeout(cueTimer);
            cueTimer = setTimeout(function () { $('player-cue').textContent = ''; },Number(ms)||3000);
          }),
          ready:safe(function () {
            try {
              state.duration = A.duration();
              state.ready = true;
              A.play();
              paused(false);
              controls();
              if (at > 0) seek(at);
              if (hold) setPlay(false);
              buffer(false);
            } catch (_) { failure('This stream could not start on the TV.',false); }
          })
        });
      } catch (_) { failure('The TV could not open this stream.',false); }
      return;
    }
    if ((q.type === 'hls' && !video.canPlayType('application/vnd.apple.mpegurl')) ||
        (q.type === 'dash' && !video.canPlayType('application/dash+xml'))) {
      failure('This adaptive stream needs Samsung AVPlay or native browser support.',false);
      return;
    }
    video.style.objectFit = state.fit === 'fit' ? 'contain' : 'cover';
    video.onerror = safe(function () {
      var code = video.error && video.error.code;
      failure('Check media availability, cross-origin permissions and codec support.',code === 2);
    });
    video.ondurationchange = safe(function () { state.duration = isFinite(video.duration) ? video.duration : 0; });
    video.onloadedmetadata = safe(function () {
      state.duration = isFinite(video.duration) ? video.duration : 0;
      state.ready = true;
      if ('playbackRate' in video) {
        try { video.playbackRate = state.speed; } catch (_) { state.speed = 1; }
      }
      if (state.duration && at > 0) video.currentTime = clamp(at);
      time(at);
      controls();
      if (hold) { paused(true); buffer(false); }
      else setPlay(true);
    });
    video.onplaying = safe(function () { buffer(false); paused(false); options(); });
    video.onwaiting = safe(function () { if (!state.paused) buffer(true); });
    video.oncanplay = safe(function () { buffer(false); });
    video.onpause = safe(function () { if (state.ready) { time(video.currentTime); paused(true); save(false); } });
    video.ontimeupdate = safe(function () { if (state.ready) time(video.currentTime); });
    video.onended = safe(function () { finish(true); });
    if (state.media.subtitles.length && /^https:/.test(q.uri)) video.crossOrigin = 'anonymous';
    state.media.subtitles.forEach(function (sub) {
      var t = document.createElement('track');
      t.kind = 'subtitles';
      t.label = sub.label;
      t.srclang = sub.lang;
      t.src = TV.NetMirrorClient.subtitleUrl(sub.uri);
      t.onerror = safe(function () { hint('Subtitles unavailable. Check the WebVTT file and permissions.'); });
      video.appendChild(t);
    });
    video.src = q.uri;
    video.load();
  }
  function open(it,ep,at,done) {
    var media;
    try { media = P.resolvePlayback(it,ep); }
    catch (err) { hint(err.message); return; }
    state = { it:it, ep:ep, media:media, done:done, tries:0, time:at||0, paused:false, speed:1,
      native:false, ready:false, fit:S.getPrefs().playerFitMode, subtitle:null };
    document.body.classList.add('playing');
    show('screen-player',true);
    $('player-title').textContent = it.title + (ep ? ' · ' + ep.season + ' · ' + ep.episode + '. ' + ep.title : '');
    $('player-source-badge').textContent = media.demo ? 'DEMO' : P.get().name;
    start();
  }
  function act(name,e) {
    if (name === 'back') return close();
    if (!state.ready) return;
    reveal();
    switch (name) {
      case 'playpause': setPlay(state.paused); break;
      case 'rewind': case 'forward': seek(state.time + (name === 'forward' ? 1 : -1)*C.SEEK_STEP_SEC); break;
      case 'seek':
        if (e && e.detail && state.duration) {
          var r = $('player-progress').getBoundingClientRect();
          seek((e.clientX - r.left) / r.width * state.duration);
        } else setPlay(state.paused);
        break;
      case 'next': finish(true); break;
      case 'speed': case 'quality': case 'audio': case 'subs': openMenu(name); break;
      case 'fit':
        var mode = state.fit === 'fit' ? 'fill' : 'fit';
        try {
          if (state.native) A.fit(mode); else video.style.objectFit = mode === 'fit' ? 'contain' : 'cover';
          state.fit = mode;
          S.updatePrefs({playerFitMode:mode});
          button('fit').textContent = mode === 'fit' ? 'Fit' : 'Fill';
        } catch (_) { hint('This TV does not support that picture size.'); }
        break;
    }
  }
  function handleKey(key) {
    var hidden = $('player-controls').classList.contains('hidden');
    reveal();
    if (key === 'MediaStop') close();
    else if (key === 'MediaPlay' || key === 'MediaPause') setPlay(key === 'MediaPlay');
    else if (key === 'MediaPlayPause' || key === ' ') act('playpause');
    else if (key === 'MediaFastForward') act('forward');
    else if (key === 'MediaRewind') act('rewind');
    else if (hidden) {
      N.setFocus(button('playpause'));
      if (key === 'Enter') act('playpause');
    } else if (key === 'ArrowDown' && N.curFocus && N.curFocus.closest('.player-top')) {
      N.setFocus(button('playpause'));
    } else if (key === 'ArrowUp' && N.curFocus && N.curFocus.closest('.player-center')) {
      N.setFocus(button('back'));
    } else if (N.curFocus === $('player-progress') && (key === 'ArrowLeft' || key === 'ArrowRight')) {
      act(key === 'ArrowRight' ? 'forward' : 'rewind');
    } else return false;
    return true;
  }
  function bindUi() {
    video = $('html5-video');
    ['back','rewind','forward'].forEach(function (name) {
      button(name).innerHTML = V.icon(name) + (name === 'back' ? '' : '<span>10</span>');
    });
    $('screen-player').addEventListener('click',function (e) {
      if (!state || !N.root().contains(e.target)) return;
      var b = e.target.closest('[data-focusable]');
      e.stopPropagation();
      if (b && b.hasAttribute('data-track')) choose(Number(b.dataset.track));
      else if (b && b.dataset.playerAction) act(b.dataset.playerAction,e);
      else reveal();
    });
  }
  TV.Player = { open:open, close:close, isOpen:function () { return !!state; },
    back:function () { if (menu) closeMenu(true); else close(); },
    handleKey:handleKey, bindUi:bindUi };
})(window.NetMirrorTV);
