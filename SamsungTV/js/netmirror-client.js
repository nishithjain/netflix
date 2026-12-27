(function (global) {
  'use strict';

  /**
   * Live NetMirror JSON endpoints — only valid on the content origin (same as enhancer.js).
   * Not used from the packaged shell (cross-origin + no session).
   */
  var C = global.NetMirrorTV.Config;
  var Verify = function () { return global.NetMirrorTV.VerificationService; };

  var NetMirrorClient = {
    resolvePlaylist: function (postId, title) {
      if (!Verify().isOnContentOrigin()) {
        return Promise.reject(new Error('Live playlist requires NetMirror Live (site origin)'));
      }
      var url = '/mobile/playlist.php?id=' + encodeURIComponent(postId) +
        '&t=' + encodeURIComponent(title || '') +
        '&tm=' + Math.floor(Date.now() / 1000) + '&hd=1';
      return fetch(url, {
        method: 'GET',
        credentials: 'same-origin',
        headers: {
          'X-Requested-With': 'XMLHttpRequest',
          Accept: 'application/json'
        }
      }).then(function (r) {
        if (!r.ok) throw new Error('Playlist HTTP ' + r.status);
        return r.json();
      }).then(function (data) {
        var entry = Array.isArray(data) ? data[0] : data;
        var sources = (entry && entry.sources) || [];
        var tracks = (entry && entry.tracks) || [];
        if (!sources.length) throw new Error('No sources (not authorized or title unavailable)');
        return mapPlaylist(sources, tracks);
      });
    }
  };

  function mapPlaylist(sources, tracks) {
    var qualities = sources.map(function (s, i) {
      var file = s.file || '';
      return {
        label: s.label || ('Stream ' + (i + 1)),
        uri: file,
        isHls: /\.m3u8/i.test(file)
      };
    });
    var pick = qualities[0];
    return {
      streamUrl: pick.uri,
      streamType: pick.isHls ? 'hls' : 'mp4',
      qualities: qualities,
      audios: (tracks || []).filter(function (t) { return String(t.kind).toLowerCase() === 'audio'; }),
      subtitles: (tracks || []).filter(function (t) {
        var k = String(t.kind || '').toLowerCase();
        return k === 'subtitles' || k === 'captions';
      }),
      contentSource: C.CONTENT_SOURCE.REMOTE_LIVE
    };
  }

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.NetMirrorClient = NetMirrorClient;
})(typeof window !== 'undefined' ? window : this);