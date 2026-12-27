(function (global) {
  'use strict';

  var C = global.NetMirrorTV.Config;
  var NM = function () { return global.NetMirrorTV.NetMirrorClient; };
  var Verify = function () { return global.NetMirrorTV.VerificationService; };

  var cache = { catalog: null, byId: {}, meta: { mode: 'demo', note: '' } };

  function tagDemo(item) {
    return Object.assign({}, item, { contentSource: C.CONTENT_SOURCE.DEMO });
  }

  function indexCatalog(catalog) {
    cache.byId = {};
    if (!catalog) return;
    if (catalog.hero && catalog.hero.id) cache.byId[catalog.hero.id] = catalog.hero;
    (catalog.rows || []).forEach(function (row) {
      (row.items || []).forEach(function (item) { cache.byId[item.id] = item; });
    });
  }

  function splitCatalogRows(catalog) {
    var movies = [];
    var series = [];
    (catalog.rows || []).forEach(function (row) {
      (row.items || []).forEach(function (item) {
        if (item.type === 'series') series.push(item);
        else if (item.type === 'movie') movies.push(item);
      });
    });
    var rows = (catalog.rows || []).filter(function (r) {
      return r.id !== 'movies' && r.id !== 'series';
    });
    rows.push({ id: 'movies', title: 'Movies (Demo)', items: movies });
    rows.push({ id: 'series', title: 'Series (Demo)', items: series });
    catalog.rows = rows;
    return catalog;
  }

  var ContentProvider = {
    getMeta: function () { return cache.meta; },
    getItemById: function (id) { return cache.byId[id] || null; },
    invalidate: function () { cache.catalog = null; cache.byId = {}; },

    loadCatalog: function () {
      if (cache.catalog) return Promise.resolve(cache.catalog);

      cache.meta.mode = 'demo';
      cache.meta.note = 'Developer demo only. Use NetMirror Live on splash for real streaming.';

      return fetch(C.DEMO_CATALOG_URL, { cache: 'no-store' })
        .then(function (r) { return r.json(); })
        .then(function (cat) {
          cat.hero = tagDemo(cat.hero);
          cat.rows = (cat.rows || []).map(function (row) {
            return {
              id: row.id,
              title: row.title || row.id,
              items: (row.items || []).map(tagDemo)
            };
          });
          cat = splitCatalogRows(cat);
          cache.catalog = cat;
          indexCatalog(cat);
          return cat;
        });
    },

    resolvePlayback: function (item, episode) {
      var playTarget = episode || item;
      if (!item) return Promise.reject(new Error('No item'));

      if (Verify().isOnContentOrigin() && playTarget.remoteId) {
        return NM().resolvePlaylist(playTarget.remoteId, item.title);
      }

      if (playTarget.streamUrl && item.contentSource === C.CONTENT_SOURCE.DEMO) {
        return Promise.resolve({
          streamUrl: playTarget.streamUrl,
          streamType: playTarget.streamType || 'mp4',
          qualities: [{ label: 'Auto', uri: playTarget.streamUrl }],
          audios: [],
          subtitles: [],
          contentSource: C.CONTENT_SOURCE.DEMO
        });
      }

      return Promise.reject(new Error('Live titles require NetMirror Live mode'));
    },

    search: function (query) {
      query = String(query || '').trim().toLowerCase();
      return this.loadCatalog().then(function () {
        var all = Object.keys(cache.byId).map(function (k) { return cache.byId[k]; });
        if (!query) return all.slice(0, 40);
        return all.filter(function (item) {
          return (item.title || '').toLowerCase().indexOf(query) >= 0;
        });
      });
    },

    getNextEpisode: function (series, currentEp) {
      if (!series || !series.seasons || !currentEp) return null;
      var flat = [];
      series.seasons.forEach(function (s) {
        (s.episodes || []).forEach(function (ep) { flat.push(ep); });
      });
      var idx = flat.findIndex(function (e) { return e.id === currentEp.id; });
      return idx >= 0 && idx < flat.length - 1 ? flat[idx + 1] : null;
    }
  };

  global.NetMirrorTV = global.NetMirrorTV || {};
  global.NetMirrorTV.ContentProvider = ContentProvider;
})(typeof window !== 'undefined' ? window : this);