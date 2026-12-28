(function (TV) {
  'use strict';
  var Store = TV.Storage, Content = TV.ContentProvider;
  var icons = {
    home: 'M3 10.5L12 3l9 7.5V21h-6v-7H9v7H3z',
    movies: 'M3 9h18v11H3z M3 9L2 5l18-3 1 4z M7 4l3 3m4-4 3 3',
    series: 'M4 6h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M8 2l4 4 4-4 M9 23h6',
    mylist: 'M6 3h12v18l-6-4-6 4z',
    search: 'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0 M15.5 15.5L21 21',
    history: 'M3.5 9a9 9 0 1 1 0 6M3 4v5h5 M12 7v5l3.5 2.5',
    settings: 'M9 4l1-2h4l1 2 2 1 2-.2 2.2 3.6L20 10v4l1.2 1.6-2.2 3.6-2-.2-2 1-1 2h-4l-1-2-2-1-2 .2-2.2-3.6L4 14v-4L2.8 8.4 5 4.8l2 .2z M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    play: 'M6 3l15 9-15 9z', pause: 'M5 4h5v16H5z M14 4h5v16h-5z',
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0 M12 11v6M12 7v.3',
    add: 'M4 12h16M12 4v16', check: 'M3 12l6 6L21 6',
    like: 'M12 21L3.8 13A5.8 5.8 0 1 1 12 5.4 5.8 5.8 0 1 1 20.2 13z',
    back: 'M21 12H3M11 4l-8 8 8 8', next: 'M9 5l7 7-7 7', enter:'M4 12h16m-8-8 8 8-8 8',
    delete:'M2 12l7-8h13v16H9z M12 9l6 6m0-6-6 6',
    rewind:'M4 10a9 9 0 1 1 1 8 M3 4v6h6', forward:'M20 10a9 9 0 1 0-1 8 M21 4v6h-6',
    browse:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z'
  };
  function icon(k, fill) {
    return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" fill="' +
      (fill || k === 'play' || k === 'pause' ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' + icons[k] + '"/></svg>';
  }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (x) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x];
    });
  }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(Number.isFinite(sec) ? sec : 0));
    var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60;
    return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(sec % 60).padStart(2, '0');
  }
  function btn(action, label, cls, attrs) {
    return '<button type="button" class="' + (cls || 'btn glass') + '" data-focusable data-action="' +
      action + '" ' + (attrs || '') + '>' + label + '</button>';
  }
  function image(src, cls, eager) {
    return '<img alt="" class="' + cls + '" src="' + esc(src || TV.Config.POSTER_FALLBACK) +
      '" referrerpolicy="no-referrer" ' + (eager ? '' : 'loading="lazy"') + '>';
  }
  function header(name) {
    function nav(route, label, compact) {
      return '<button class="tv-nav-btn' + (compact ? ' round' : '') + '" aria-label="' + label +
        '" data-focusable data-nav="' + route + '">' + icon(route) + (compact ? '' : label) + '</button>';
    }
    return '<div class="brand"><span>N</span>etMirror</div><nav aria-label="Browse">' +
      nav('home','Home') + nav('series','Series') + nav('movies','Movies') + nav('mylist','My List') +
      '</nav><div class="utilities"><span class="pill" id="content-source-banner">' + esc(name) +
      '</span>' + nav('search','Search', true) + nav('history','History',true) + nav('settings','Settings',true) + '</div>';
  }
  function progress(entry) {
    if (!entry || !(entry.duration > 0)) return '';
    var n = Math.max(0, Math.min(100, Math.round(entry.position * 100 / entry.duration))) || 0;
    return '<span class="watch-bar"><i style="width:' + n + '%"></i></span>';
  }
  function card(value) {
    var it = value.item || value, ep = value.ep, rec = value.rec, title = it.title;
    if (rec && rec.position == null) rec = null;
    var isSeries = it.type === 'series';
    var sub = ep ? ep.season + ' · ' + ep.episode + '. ' + ep.title :
      [(isSeries ? 'Series' : 'Movie'), it.year].filter(Boolean).join('  ·  ');
    var attrs = 'data-id="' + esc(it.id) + '" aria-label="' + esc(title + ', ' + sub) + '"';
    if (ep) attrs += ' data-ep="' + esc(ep.id) + '"';
    var badge = rec ? '<span class="badge">' + (rec.completed ? 'Watched' : fmt(rec.position)) + '</span>' : '';
    var p = rec || (!isSeries && Store.progress(it));
    return btn(rec && !rec.completed ? 'resume' : 'detail',
      '<span class="art">' + image((ep && ep.poster) || it.backdrop || it.poster, 'poster-img') +
      badge + progress(p) + '</span><strong>' + esc(title) + '</strong><small>' + esc(sub) + '</small>',
      'poster-card', attrs);
  }
  function empty(title, message) {
    return '<div class="empty-state"><h2>' + esc(title) + '</h2><p>' + esc(message) + '</p></div>';
  }
  function row(title, list, code) {
    if (!list || !list.length) return '';
    var more = list.length > 12;
    return '<section class="content-row"><h2 class="row-title">' + esc(title) +
      (more ? btn('all', 'See all ' + icon('next'), 'link', 'data-value="' + esc(code) + '"') : '') +
      '</h2><div class="rail">' + list.slice(0,12).map(card).join('') +
      (more ? btn('all','See all ' + icon('next'),'more-card','data-value="' + esc(code) + '"') : '') + '</div></section>';
  }
  function grid(list, count) {
    return '<div class="grid">' + list.slice(0,count).map(card).join('') + '</div>' +
      (list.length > count ? btn('more', 'Show more ' + icon('add')) : '');
  }
  function toggle(it, like) {
    var on = (like ? Store.getLikes() : Store.getMyList()).some(function (x) { return x.id === it.id; });
    var title = like ? (on ? 'Unlike' : 'Like') : (on ? 'Remove from My List' : 'Add to My List');
    return btn(like ? 'like' : 'mylist', icon(like ? 'like' : (on ? 'check' : 'add'), on && like),
      'circle' + (on ? ' marked' : ''), 'data-id="' + esc(it.id) + '" aria-pressed="' + on + '" aria-label="' + title + '" title="' + title + '"');
  }
  function hero(it, detail) {
    var series = it.type === 'series', demo = Content.get().demo;
    var type = series ? 'Series' : 'Movie', attrs = 'data-id="' + esc(it.id) + '"';
    var items = [it.year, it.rating, series ? (it.seasons.length ? it.seasons.length +
      (it.seasons.length === 1 ? ' season' : ' seasons') : '') : it.duration ? fmt(it.duration) : '', it.language].concat(it.genres.slice(0,3));
    var resume = series ? null : Store.progress(it);
    var first = '';
    if (series && it.seasons.length) {
      first = btn('seasons', icon('series') + 'Episodes', 'btn light', attrs);
    } else if (it.qualities.length) {
      first = btn('play', icon('play') + (resume ? 'Resume ' + fmt(resume.position) : (demo ? 'Play sample' : 'Play')), 'btn light', attrs);
    } else if (detail) {
      first = '<span class="unavailable">No media provided</span>';
    }
    var art = image(it.backdrop || it.poster, 'feature-image', true);
    return '<section class="hero' + (detail ? ' detail' : '') + '">' + art +
      '<div class="hero-copy"><div class="eyebrow"><i></i>' + (detail ? '' : 'Featured ') + type + '</div>' +
      '<h1 class="hero-title' + (it.title.length > 26 ? ' long' : it.title.length > 17 ? ' medium' : '') + '">' + esc(it.title) + '</h1>' +
      '<div class="meta">' + items.filter(Boolean).map(function (v) {
        return '<span' + (v === it.rating ? ' class="rating"' : '') + '>' + esc(v) + '</span>';
      }).join('') + '</div><p class="synopsis">' + esc(it.description) + '</p>' +
      '<div class="actions">' + first + (!detail ? btn('detail', icon('info') + 'More info','btn glass',attrs) : '') +
      toggle(it,false) + (detail ? toggle(it,true) : '') +
      (detail && (it.description.length > 85 || it.cast.length || it.crew.length || it.title.length > 26 || it.genres.length > 3) ?
       btn('about','Read more','btn glass',attrs) : '') + '</div></div></section>';
  }
  function historyItems(list) { return list.map(Content.resolveRecord).filter(Boolean); }
  function home(cat) {
    if (!cat.hero) return '<div class="page">' + empty('Your catalog is empty', 'Refresh or change the source in Settings.') +
      btn('refresh', 'Refresh') + '</div>';
    function extra(kind) {
      var list = Content.list(kind);
      return list.length <= 12 ? list.filter(function (it) { return it !== cat.hero; }) : list;
    }
    return hero(cat.hero, false) + '<div class="shelves">' +
      row('Continue watching', historyItems(Store.getContinue()), 'continue') +
      cat.rows.slice(0,12).map(function (r,i) { return row(r.title, r.items, 'row-' + i); }).join('') +
      (cat.rows.length > 12 ? btn('categories','All categories ' + icon('next')) : '') +
      row('Movies', extra('movie'), 'movies') + row('Series',extra('series'),'series') + '</div>';
  }
  function detail(it) {
    var similar = Content.related(it);
    var info = '';
    if (it.cast.length) info += '<p><b>Cast</b> ' + esc(it.cast.join(', ')) + '</p>';
    if (it.crew.length) info += '<p><b>Crew</b> ' + esc(it.crew.join(', ')) + '</p>';
    return hero(it, true) + '<div class="shelves">' +
      (info ? '<div class="credits">' + info + '</div>' : '') +
      (similar ? row(similar.title, similar.items, 'related') : '') + '</div>';
  }
  function chip(action, label, val, on) {
    return btn(action, esc(label), 'chip' + (on ? ' chosen' : ''),
      'data-value="' + esc(val) + '" aria-pressed="' + !!on + '"');
  }
  function seasons(it, r) {
    var season = it.seasons[r.season || 0];
    return '<div class="page"><h1>' + esc(it.title) + '</h1><div class="rail filters">' +
      it.seasons.map(function (s, i) { return chip('season', s.name, i, season === s); }).join('') +
      '</div><div class="episodes">' + season.episodes.slice(0,r.limit).map(function (e) {
        var p = Store.progress(it,e);
        var summary = '<div class="episode-img">' + image(e.poster || it.backdrop || it.poster, 'poster-img') + progress(p) +
          '</div><div class="episode-text"><strong>' + esc(e.episode) + '. ' + esc(e.title) + '</strong><p>' +
          esc(e.description) + '</p><small>' + (p ? 'Resume ' + fmt(p.position) : Content.get().demo ?
          'Demo sample' : e.duration ? fmt(e.duration) : '') + '</small></div>';
        if (!e.qualities.length) return '<div class="episode-card disabled">' + summary + 'Unavailable</div>';
        return btn('play-ep', summary + icon('play'), 'episode-card','data-id="' + esc(it.id) + '" data-ep="' + esc(e.id) + '"');
      }).join('') + '</div>' + (season.episodes.length > r.limit ? btn('more','Show more episodes') : '') + '</div>';
  }
  function browse(r) {
    var kind = r.name === 'movies' ? 'movie' : 'series';
    var all = Content.list(kind), genres = new Set();
    all.forEach(function (it) { it.genres.forEach(function (g) { genres.add(g); }); });
    var list = r.genre ? Content.list(kind, r.genre) : all;
    return '<div class="page"><h1>' + (kind === 'movie' ? 'Movies' : 'Series') + '</h1>' +
      (genres.size ? '<div class="rail filters">' + chip('genre','All','',!r.genre) +
      Array.from(genres).sort().map(function (g) { return chip('genre', g, g, r.genre === g); }).join('') + '</div>' : '') +
      (list.length ? grid(list, r.limit) : empty('No titles here', 'Try a different selection.')) + '</div>';
  }
  var tabs = { mylist: 'My List', likes: 'Liked', continue: 'Continue watching', history: 'History' };
  function library(r) {
    var items = r.tab === 'history' ? historyItems(Store.getHistory()) : r.tab === 'continue' ?
      historyItems(Store.getContinue()) : historyItems(r.tab === 'likes' ? Store.getLikes() : Store.getMyList());
    var active = r.kind ? items.filter(function (x) { return x.item.type === r.kind; }) : items;
    var tip = r.tab === 'mylist' ? 'Use + on a title to add it here.' : r.tab === 'likes' ?
      'Choose the heart in More info to like a title.' : r.tab === 'history' ?
      'The past 15 days of playback appear here.' : 'Titles you pause partway through will appear here.';
    return '<div class="page"><h1>Library</h1><div class="filters rail">' +
      Object.keys(tabs).map(function (k) { return chip('tab',tabs[k],k,r.tab === k); }).join('') +
      '</div>' + (items.length ? '<div class="filters rail small-filters">' +
      chip('kind','All','',!r.kind) + chip('kind','Movies','movie',r.kind === 'movie') +
      chip('kind','Series','series',r.kind === 'series') + '</div>' : '') +
      (active.length ? grid(active,r.limit) : empty('No titles here', items.length ? 'Try another filter.' : tip)) + '</div>';
  }
  function keyboard(editor, shift) {
    var alpha = 'abcdefghijklmnopqrstuvwxyz0123456789';
    var chars = editor ? (shift ? alpha.toUpperCase() : alpha) + ':/.-_~%+@=' : alpha.toUpperCase();
    return '<div class="keyboard">' + chars.split('').map(function (c) { return btn('type',esc(c),'key','data-char="' + c + '"'); }).join('') +
      '</div><div class="keyboard-tools">' + (editor ? btn('shift',shift ? 'abc' : 'ABC','key') : btn('space','Space','key')) +
      btn('erase',icon('delete'),'key','aria-label="Delete last character"') + btn('clear','Clear','key') + '</div>';
  }
  function results(r) {
    var list = Content.list(r.kind, '', r.query);
    return '<h2>' + (r.query.trim() ? 'Results' : 'Browse all') + ' <small>' + list.length + '</small></h2>' +
      (list.length ? grid(list,r.limit) : empty('No matches','Try a title, year, genre or cast member.'));
  }
  function search(r) {
    return '<div class="page search-page"><h1>Search</h1><div class="search-layout"><div class="key-column">' +
      '<label class="field">' + icon('search') + '<input id="search-input" maxlength="80" placeholder="Titles, cast, genres" aria-label="Search" value="' + esc(r.query) +
      '" autocomplete="off" data-focusable></label>' + keyboard(false) +
      '<div class="recent">' + Store.getRecent().map(function (q) { return chip('recent',q,q,false); }).join('') + '</div></div>' +
      '<div class="result-column"><div class="filters">' + chip('search-kind','All','',!r.kind) +
      chip('search-kind','Movies','movie',r.kind==='movie') + chip('search-kind','Series','series',r.kind==='series') +
      '</div><div id="results">' + results(r) + '</div></div></div></div>';
  }
  TV.Views = { esc:esc, fmt:fmt, btn:btn, icon:icon, header:header, home:home, detail:detail, browse:browse,
    seasons:seasons, library:library, keyboard:keyboard, results:results, search:search, grid:grid, empty:empty };
})(window.NetMirrorTV);
