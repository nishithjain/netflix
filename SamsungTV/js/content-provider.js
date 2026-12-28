(function (TV) {
  'use strict';
  var C = TV.Config, net = TV.NetMirrorClient, cache = null, generation = 0;
  function array(v) { return Array.isArray(v) ? v : []; }
  function clean(v, max) { return typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, max || 200) : ''; }
  function words(v) {
    var list = typeof v === 'string' ? v.split(',') : array(v);
    return list.map(function (x) { return clean(x, 80); }).filter(Boolean).slice(0, 50);
  }
  function mediaType(url, type) {
    if (type === 'hls' || /\.m3u8($|\?)/i.test(url)) return 'hls';
    if (type === 'dash' || /\.mpd($|\?)/i.test(url)) return 'dash';
    return 'mp4';
  }
  function media(raw, base) {
    var sources = array(raw.qualities || raw.sources).slice(0, 32).map(function (src, i) {
      if (!src) return null;
      var uri = net.resource(src.uri || src.file, base);
      return uri && { uri: uri, label: clean(src.label, 40) || ('Source ' + (i + 1)),
        height: Number(src.height) || parseInt(src.label, 10) || 0, type: mediaType(uri, src.type) };
    }).filter(Boolean);
    var main = net.resource(raw.streamUrl, base);
    if (main && !sources.some(function (x) { return x.uri === main; })) {
      sources.unshift({ uri: main, label: 'Default', type: mediaType(main, raw.streamType), height: 0 });
    }
    var subs = array(raw.subtitles).slice(0, 32).map(function (s, i) {
      if (!s) return null;
      var uri = net.resource(s.uri || s.file, base);
      return uri && { uri: uri, lang: clean(s.lang, 24) || 'und', label: clean(s.label, 50) || ('Track ' + (i + 1)) };
    }).filter(Boolean);
    return { qualities: sources, subtitles: subs };
  }
  function valid(raw) { return raw && clean(raw.id) && clean(raw.title); }
  function normalize(raw, base, demo) {
    if (!raw || !Array.isArray(raw.rows)) throw new Error('Expected a catalog with a rows array.');
    var index = Object.create(null), all = [], rows = [];
    function title(v) {
      if (!valid(v)) return null;
      var id = clean(v.id);
      if (index[id]) return index[id];
      if (all.length >= 5000) throw new Error('Catalog exceeds 5,000 titles. Split it into smaller catalogs.');
      var item = Object.assign(media(v, base), { id: id, title: clean(v.title), type: v.type === 'series' ? 'series' : 'movie',
        rating: clean(v.rating, 20), year: clean(v.year, 10), duration: Number(v.duration) || 0,
        poster: net.resource(v.poster, base), backdrop: net.resource(v.backdrop, base),
        description: clean(v.description, 2400), cast: words(v.cast), crew: words(v.crew || v.director),
        genres: words(v.genres || v.genre), language: clean(v.language, 35),
        relatedIds: array(v.relatedIds).map(function (x) { return clean(x); }),
        contentSource: demo ? C.CONTENT_SOURCE.DEMO : C.CONTENT_SOURCE.LIBRARY,
        episodes: [], seasons: [] });
      var seen = Object.create(null);
      array(v.seasons).forEach(function (s, n) {
        if (!s) return;
        var season = { name: clean(s.name) || ('Season ' + (n + 1)), episodes: [] };
        array(s.episodes).forEach(function (e, k) {
          if (!valid(e) || seen[clean(e.id)]) return;
          seen[clean(e.id)] = true;
          var ep = Object.assign(media(e, base), { id: clean(e.id), title: clean(e.title),
            episode: clean(e.episode, 6) || String(k + 1), season: season.name,
            duration: Number(e.duration) || 0, description: clean(e.description, 1000),
            poster: net.resource(e.poster || e.backdrop, base) });
          season.episodes.push(ep);
          item.episodes.push(ep);
        });
        if (season.episodes.length) item.seasons.push(season);
      });
      item.searchText = [item.title, item.year, item.language].concat(item.genres, item.cast, item.crew,
        item.episodes.map(function (e) { return e.title; })).join(' ').toLowerCase();
      all.push(item);
      index[id] = item;
      return item;
    }
    var hero = title(raw.hero);
    raw.rows.forEach(function (row) {
      if (!row) return;
      var seen = new Set();
      var items = array(row.items).map(title).filter(function (x) {
        if (!x || seen.has(x.id)) return false;
        seen.add(x.id);
        return true;
      });
      if (items.length) rows.push({ id: clean(row.id) || String(rows.length), title: clean(row.title) || 'Browse', items: items });
    });
    if (!all.length && (raw.hero || raw.rows.some(function (r) { return r && array(r.items).length; }))) {
      throw new Error('No valid titles. Each title needs an ID and a title.');
    }
    return { hero: hero || all[0], rows: rows, byId: index, all: all, demo: demo,
      name: demo ? 'Demo' : clean(raw.name, 36) || 'Library' };
  }

  function pickQuality(list) {
    var pref = TV.Storage.getPrefs().quality;
    if (pref === 'auto') return 0;
    var ranked = list.filter(function (q) { return q.height > 0; }).sort(function (a,b) { return a.height - b.height; });
    return ranked.length ? list.indexOf(pref === 'low' ? ranked[0] : ranked[ranked.length - 1]) : 0;
  }
  TV.ContentProvider = {
    get: function () { return cache; },
    getItemById: function (id) { return cache && cache.byId[id]; },
    invalidate: function () { generation++; cache = null; },
    cancel: function () { generation++; },
    loadCatalog: function (source) {
      var seq = ++generation;
      var demo = source === 'demo', bundled = source === 'package';
      var addr = demo ? C.DEMO_CATALOG_URL : (bundled ? 'assets/library.json' : net.publicAddress(source));
      return net.readJSON(addr).then(function (raw) {
        if (seq !== generation) return null;
        var next = normalize(raw, demo || bundled ? document.baseURI : addr, demo);
        next.source = source;
        TV.Storage.useSource(bundled ? 'package:' + clean(raw.id || raw.name || 'local') : source);
        cache = next;
        return cache;
      }, function (err) {
        if (seq !== generation) return null;
        throw err;
      });
    },
    list: function (kind, genre, query) {
      var q = String(query || '').trim().toLowerCase().split(/\s+/);
      return cache.all.filter(function (x) {
        return (!kind || x.type === kind) && (!genre || x.genres.indexOf(genre) !== -1) &&
          q.every(function (part) { return x.searchText.indexOf(part) !== -1; });
      });
    },
    related: function (item) {
      var explicit = item.relatedIds.map(function (id) { return cache.byId[id]; })
        .filter(function (v) { return v && v !== item; });
      if (explicit.length) return { title: 'More like this', items: explicit };
      var same = cache.all.filter(function (x) {
        return x !== item && x.genres.some(function (g) { return item.genres.indexOf(g) !== -1; });
      });
      if (same.length) return { title: 'Similar genres', items: same };
      var row = cache.rows.find(function (r) { return r.items.indexOf(item) >= 0; });
      return row ? { title: 'More from ' + row.title, items: row.items.filter(function (x) { return x !== item; }) } : null;
    },
    getNextEpisode: function (item, ep) {
      var i = item.episodes.indexOf(ep);
      return i >= 0 ? item.episodes[i + 1] : null;
    },
    resolveRecord: function (rec) {
      var item = cache.byId[rec.parentId || rec.id];
      if (!item) return null;
      var epId = rec.episodeId || (rec.parentId && rec.parentId !== rec.id ? rec.id : '');
      var ep = epId && item.episodes.find(function (e) { return e.id === String(epId); });
      if (epId && !ep) return null;
      return { item: item, ep: ep || null, rec: rec };
    },
    resolvePlayback: function (item, ep) {
      var target = ep || item;
      var sources = target.qualities, subs = target.subtitles;
      if (cache.demo && TV.Storage.getPrefs().demoSource === 'local') {
        sources = [
          { uri: 'assets/flower.mp4', label: '540p', height: 540, type: 'mp4' },
          { uri: 'assets/flower-360.mp4', label: '360p', height: 360, type: 'mp4' }
        ];
        subs = [{ uri: 'assets/flower.vtt', label: 'English · Description', lang: 'en' }];
      }
      if (!sources.length) throw new Error('No playable source was supplied for this title.');
      return { qualities: sources, index: pickQuality(sources), subtitles: subs, demo: cache.demo };
    }
  };
})(window.NetMirrorTV);
