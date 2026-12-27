(function (global) {
  'use strict';

  var C = global.NetMirrorTV.Config;
  var AvPlay = global.NetMirrorTV.AvPlay;
  var Storage = global.NetMirrorTV.Storage;
  var Nav = global.NetMirrorTV.Navigation;
  var Content = global.NetMirrorTV.ContentProvider;

  var state = {
    item: null,
    episode: null,
    descriptor: null,
    mode: 'html5',
    hideTimer: null,
    progressTimer: null,
    retryCount: 0,
    fitMode: 'fit',
    activeSubtitle: null,
    onEnded: null
  };

  function $(id) { return document.getElementById(id); }

  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    var m = Math.floor(sec / 60);
    var s = sec % 60;
    return m + ':' + String(s).padStart(2, '0');
  }

  function showControls() {
    var screen = $('screen-player');
    if (screen) screen.classList.remove('controls-hidden');
    clearTimeout(state.hideTimer);
    state.hideTimer = setTimeout(function () {
      if (screen && !document.getElementById('player-track-menu').classList.contains('hidden')) return;
      if (screen) screen.classList.add('controls-hidden');
    }, C.CONTROL_HIDE_MS);
  }

  function applyFitMode() {
    var v = $('html5-video');
    if (v) v.style.objectFit = state.fitMode === 'fill' ? 'cover' : 'contain';
  }

  function updateProgressUI(current, duration) {
    var fill = $('player-progress-fill');
    var cur = $('player-time-current');
    var tot = $('player-time-total');
    if (cur) cur.textContent = fmt(current);
    if (tot) tot.textContent = fmt(duration || 0);
    if (fill && duration > 0) fill.style.width = Math.min(100, (current / duration) * 100) + '%';
  }

  function saveProgress(current, duration) {
    if (!state.item || duration <= 0) return;
    var id = state.episode ? state.episode.id : state.item.id;
    var title = state.episode
      ? state.item.title + ' · ' + state.episode.title
      : state.item.title;
    var entry = {
      id: id,
      parentId: state.item.id,
      title: title,
      poster: state.item.poster,
      position: current,
      duration: duration,
      updatedAt: Date.now(),
      contentSource: state.descriptor && state.descriptor.contentSource
    };
    var list = Storage.getContinue().filter(function (x) { return x.id !== id; });
    list.unshift(entry);
    Storage.setContinue(list.slice(0, 40));
    Storage.addHistory(Object.assign({}, entry, { watchedAt: Date.now() }));
  }

  function setBadge(descriptor) {
    var el = $('player-source-badge');
    if (!el) return;
    var src = descriptor.contentSource || 'demo';
    el.textContent = src === C.CONTENT_SOURCE.DEMO ? 'DEMO' : 'LIVE';
    el.className = 'player-badge ' + (src === C.CONTENT_SOURCE.DEMO ? 'badge-demo' : 'badge-live');
  }

  function clearSubtitleOverlay() {
    var old = document.getElementById('player-subtitle-overlay');
    if (old) old.remove();
    state.activeSubtitle = null;
  }

  function attachTextTracks(html5, subtitles) {
    clearSubtitleOverlay();
    var overlay = document.createElement('div');
    overlay.id = 'player-subtitle-overlay';
    overlay.className = 'player-subtitle-overlay';
    $('player-video-host').appendChild(overlay);

    // Prefer native VTT tracks on the element
    while (html5.firstChild) html5.removeChild(html5.firstChild);
    (subtitles || []).forEach(function (sub, i) {
      if (!sub.uri) return;
      var track = document.createElement('track');
      track.kind = 'subtitles';
      track.label = sub.label || ('Sub ' + (i + 1));
      track.srclang = sub.lang || 'en';
      track.src = sub.uri;
      if (i === 0) track.default = true;
      html5.appendChild(track);
    });

    html5.textTracks && html5.addEventListener('cuechange', function () {
      var lines = [];
      for (var i = 0; i < html5.textTracks.length; i++) {
        var tt = html5.textTracks[i];
        if (tt.mode === 'showing' && tt.activeCues) {
          for (var j = 0; j < tt.activeCues.length; j++) {
            lines.push(tt.activeCues[j].text);
          }
        }
      }
      overlay.textContent = lines.join('\n');
    });
  }

  function loadStream(url, type, startAt) {
    var html5 = $('html5-video');
    var avObj = $('avplay-object');
    var useAv = (type === 'hls' || /\.m3u8/i.test(url)) && AvPlay.init();

    if (useAv) {
      state.mode = 'avplay';
      html5.classList.add('hidden');
      avObj.classList.remove('hidden');
      if (AvPlay.open(url)) {
        AvPlay.setDisplayRect(0, 0, 1920, 1080);
        AvPlay.prepare();
        if (startAt) AvPlay.seekTo(startAt * 1000);
        AvPlay.play();
      }
      return Promise.resolve();
    }

    state.mode = 'html5';
    avObj.classList.add('hidden');
    html5.classList.remove('hidden');
    applyFitMode();
    html5.src = url;
    if (startAt) html5.currentTime = startAt;
    return html5.play();
  }

  var Player = {
    isOpen: function () {
      var el = $('screen-player');
      return el && !el.classList.contains('hidden');
    },

    open: function (item, episode, startAt, onEnded) {
      var self = this;
      state.onEnded = onEnded || null;
      state.retryCount = 0;
      state.fitMode = Storage.getPrefs().playerFitMode || 'fit';

      return Content.resolvePlayback(item, episode).then(function (descriptor) {
        state.item = item;
        state.episode = episode || null;
        state.descriptor = descriptor;

        $('player-title').textContent = episode
          ? item.title + ' — ' + episode.title
          : item.title;
        setBadge(descriptor);

        $('screen-player').classList.remove('hidden');
        document.body.classList.add('player-active');
        $('player-buffering').classList.remove('hidden');
        showControls();

        var html5 = $('html5-video');
        attachTextTracks(html5, descriptor.subtitles);

        return loadStream(descriptor.streamUrl, descriptor.streamType, startAt).catch(function (err) {
          return self.recoverFromNetworkError(err);
        });
      });
    },

    recoverFromNetworkError: function (err) {
      var self = this;
      if (state.retryCount >= C.PLAYBACK_RETRY_MAX || !state.descriptor) {
        global.NetMirrorTV.ErrorHandler.notify(err, 'player.network');
        throw err;
      }
      state.retryCount++;
      $('player-buffering').classList.remove('hidden');
      global.NetMirrorTV.App && global.NetMirrorTV.App.toast('Retrying… (' + state.retryCount + ')');
      return new Promise(function (resolve) {
        setTimeout(resolve, 1500 * state.retryCount);
      }).then(function () {
        return loadStream(
          state.descriptor.streamUrl,
          state.descriptor.streamType,
          0
        );
      }).catch(function (e2) {
        return self.recoverFromNetworkError(e2);
      });
    },

    close: function () {
      var html5 = $('html5-video');
      if (state.mode === 'avplay') {
        try { AvPlay.stop(); AvPlay.close(); } catch (e) { /* ignore */ }
      } else if (html5) {
        html5.pause();
        html5.removeAttribute('src');
        while (html5.firstChild) html5.removeChild(html5.firstChild);
        html5.load();
      }
      clearSubtitleOverlay();
      $('player-track-menu').classList.add('hidden');
      $('screen-player').classList.add('hidden');
      $('player-buffering').classList.add('hidden');
      document.body.classList.remove('player-active');
      clearTimeout(state.hideTimer);
      state.item = null;
      state.episode = null;
      state.descriptor = null;
      state.onEnded = null;
      global.NetMirrorTV.TizenBridge.releasePlaybackResources();
    },

    togglePlay: function () {
      if (state.mode === 'avplay') {
        var st = AvPlay.getState();
        if (st === 'PAUSED' || st === 'READY') AvPlay.play();
        else AvPlay.pause();
        showControls();
        return;
      }
      var v = $('html5-video');
      if (!v) return;
      if (v.paused) v.play(); else v.pause();
      showControls();
    },

    seekRelative: function (deltaSec) {
      if (state.mode === 'avplay') {
        var cur = AvPlay.getCurrentTime() / 1000;
        var dur = AvPlay.getDuration() / 1000;
        AvPlay.seekTo(Math.max(0, Math.min(dur || 1e9, cur + deltaSec)) * 1000);
        showControls();
        return;
      }
      var v = $('html5-video');
      if (!v) return;
      v.currentTime = Math.max(0, Math.min(v.duration || 1e9, v.currentTime + deltaSec));
      showControls();
    },

    cycleFit: function () {
      state.fitMode = state.fitMode === 'fit' ? 'fill' : 'fit';
      var prefs = Storage.getPrefs();
      prefs.playerFitMode = state.fitMode;
      Storage.savePrefs(prefs);
      applyFitMode();
      global.NetMirrorTV.App && global.NetMirrorTV.App.toast(state.fitMode === 'fit' ? 'Fit (letterbox)' : 'Fill (crop)');
      showControls();
    },

    showTrackMenu: function (kind) {
      var menu = $('player-track-menu');
      var desc = state.descriptor;
      if (!desc) return;
      var list = kind === 'quality' ? desc.qualities
        : kind === 'audio' ? desc.audios
          : desc.subtitles;
      if (!list || !list.length) {
        global.NetMirrorTV.App && global.NetMirrorTV.App.toast('No ' + kind + ' options');
        return;
      }
      menu.innerHTML = list.map(function (opt, i) {
        return '<button type="button" class="player-btn track-opt" data-focusable data-track-kind="' + kind +
          '" data-track-idx="' + i + '">' + (opt.label || opt.uri || ('Option ' + (i + 1))) + '</button>';
      }).join('');
      menu.classList.remove('hidden');
      showControls();
      Nav.focusFirst();
    },

    applyTrackSelection: function (kind, idx) {
      var desc = state.descriptor;
      if (!desc) return;
      var list = kind === 'quality' ? desc.qualities : kind === 'audio' ? desc.audios : desc.subtitles;
      var opt = list && list[idx];
      if (!opt) return;
      var html5 = $('html5-video');
      if (kind === 'quality' && opt.uri) {
        var pos = html5.currentTime || 0;
        loadStream(opt.uri, /\.m3u8/i.test(opt.uri) ? 'hls' : 'mp4', pos);
        desc.streamUrl = opt.uri;
      } else if (kind === 'subs' && html5.textTracks) {
        for (var i = 0; i < html5.textTracks.length; i++) {
          html5.textTracks[i].mode = i === idx ? 'showing' : 'disabled';
        }
      } else if (kind === 'audio') {
        global.NetMirrorTV.App && global.NetMirrorTV.App.toast('Audio: ' + (opt.label || 'track'));
      }
      $('player-track-menu').classList.add('hidden');
      showControls();
    },

    handleMediaKey: function (e) {
      if (!this.isOpen()) return false;
      showControls();
      var code = e.keyCode;
      if (code === C.KEYS.PLAY || code === C.KEYS.PAUSE || code === C.KEYS.PLAY_PAUSE ||
        e.key === 'MediaPlayPause' || e.key === ' ') {
        this.togglePlay();
        return true;
      }
      if (code === C.KEYS.FF || e.key === 'MediaFastForward') {
        this.seekRelative(C.SEEK_STEP_SEC);
        return true;
      }
      if (code === C.KEYS.RW || e.key === 'MediaRewind') {
        this.seekRelative(-C.SEEK_STEP_SEC);
        return true;
      }
      if (code === C.KEYS.STOP) {
        this.close();
        return true;
      }
      return false;
    },

    bindUi: function () {
      var self = this;
      var html5 = $('html5-video');

      document.getElementById('player-controls').addEventListener('click', function (e) {
        var trackBtn = e.target.closest('[data-track-kind]');
        if (trackBtn) {
          self.applyTrackSelection(
            trackBtn.getAttribute('data-track-kind'),
            parseInt(trackBtn.getAttribute('data-track-idx'), 10)
          );
          return;
        }
        var btn = e.target.closest('[data-player-action]');
        if (!btn) return;
        showControls();
        var action = btn.getAttribute('data-player-action');
        if (action === 'back') {
          self.close();
          global.NetMirrorTV.App && global.NetMirrorTV.App.onPlayerClosed();
        } else if (action === 'playpause') self.togglePlay();
        else if (action === 'forward') self.seekRelative(C.SEEK_STEP_SEC);
        else if (action === 'rewind') self.seekRelative(-C.SEEK_STEP_SEC);
        else if (action === 'quality') self.showTrackMenu('quality');
        else if (action === 'audio') self.showTrackMenu('audio');
        else if (action === 'subs') self.showTrackMenu('subs');
        else if (action === 'fit') self.cycleFit();
      });

      $('screen-player').addEventListener('mousemove', showControls);
      $('screen-player').addEventListener('click', function (e) {
        if (e.target.closest('#player-controls') || e.target.closest('#player-track-menu')) return;
        showControls();
      });

      if (html5) {
        html5.addEventListener('timeupdate', function () {
          updateProgressUI(html5.currentTime, html5.duration);
        });
        html5.addEventListener('loadedmetadata', function () {
          $('player-buffering').classList.add('hidden');
        });
        html5.addEventListener('waiting', function () {
          $('player-buffering').classList.remove('hidden');
        });
        html5.addEventListener('playing', function () {
          $('player-buffering').classList.add('hidden');
        });
        html5.addEventListener('error', function () {
          if (!html5.error || html5.error.code === 1) return;
          self.recoverFromNetworkError(new Error('Media element error')).catch(function () {});
        });
        html5.addEventListener('ended', function () {
          saveProgress(html5.duration, html5.duration);
          if (typeof state.onEnded === 'function') {
            state.onEnded();
          } else {
            self.close();
            global.NetMirrorTV.App && global.NetMirrorTV.App.onPlayerClosed();
          }
        });
      }

      if (!state.progressTimer) {
        state.progressTimer = setInterval(function () {
          if (!self.isOpen()) return;
          if (state.mode === 'avplay') {
            var c = AvPlay.getCurrentTime() / 1000;
            var d = AvPlay.getDuration() / 1000;
            updateProgressUI(c, d);
            saveProgress(c, d);
          } else if (html5 && !html5.paused) {
            saveProgress(html5.currentTime, html5.duration);
          }
        }, C.PROGRESS_SAVE_INTERVAL_MS);
      }
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.Player = Player;
})(typeof window !== 'undefined' ? window : this);