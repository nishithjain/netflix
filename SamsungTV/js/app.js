(function (global) {
  'use strict';

  var C = global.NetMirrorTV.Config;
  var Nav = global.NetMirrorTV.Navigation;
  var Remote = global.NetMirrorTV.Remote;
  var Player = global.NetMirrorTV.Player;
  var Storage = global.NetMirrorTV.Storage;
  var Content = global.NetMirrorTV.ContentProvider;
  var Settings = global.NetMirrorTV.Settings;
  var Bridge = global.NetMirrorTV.TizenBridge;
  var Verify = global.NetMirrorTV.VerificationService;

  var routeStack = [];
  var currentRoute = 'home';
  var catalog = null;
  var selectedItem = null;
  var dialogResolve = null;

  function $(id) { return document.getElementById(id); }

  var App = {
    init: function () {
      var self = this;
      Bridge.scaleViewport(C.DESIGN_WIDTH, C.DESIGN_HEIGHT);
      Bridge.installLifecycle();
      Settings.loadAndApply();

      Remote.handlers.onBack = function () { self.handleBack(); };
      Remote.handlers.onMedia = function (e) { Player.handleMediaKey(e); };
      Remote.init();
      Player.bindUi();
      this.bindTopBar();
      this.bindDialog();
      this.bindPosterFallback();
      this.bindSplash();

      global.NetMirrorTV.ErrorHandler.onError(function (err, ctx) {
        if (ctx === 'catalog') self.showOffline();
      });

      window.addEventListener('online', function () { self.hideOffline(); });
      window.addEventListener('offline', function () { self.showOffline(); });

      requestAnimationFrame(function () { Nav.focusFirst(); });
    },

    bindSplash: function () {
      var self = this;
      $('btn-live').addEventListener('click', function () {
        Verify.launchLiveApplication();
      });
      $('btn-demo').addEventListener('click', function () {
        self.enterDemoShell();
      });
    },

    enterDemoShell: function () {
      var self = this;
      $('splash-loader').classList.remove('hidden');
      var splashStart = Date.now();
      Content.loadCatalog()
        .then(function (cat) {
          catalog = cat;
          var delay = Math.max(0, C.SPLASH_MIN_MS - (Date.now() - splashStart));
          setTimeout(function () { self.finishBoot(); }, delay);
        })
        .catch(function () {
          setTimeout(function () {
            self.finishBoot();
            self.showError('Could not load demo catalog');
          }, C.SPLASH_MIN_MS);
        });
    },

    finishBoot: function () {
      $('screen-splash').classList.remove('screen-active');
      $('screen-splash').classList.add('hidden');
      $('app-shell').classList.remove('hidden');
      if (!Bridge.getNetworkConnected()) this.showOffline();
      this.updateContentBanner();
      this.navigate('home', { replace: true });
    },

    updateContentBanner: function () {
      var el = $('content-source-banner');
      if (!el) return;
      var meta = Content.getMeta();
      var auth = global.NetMirrorTV.Authentication.getStatusLabel();
      el.textContent = 'Shell: ' + (meta.note || 'developer demo') + ' | ' +
        global.NetMirrorTV.Authentication.getStatusLabel();
      el.classList.remove('hidden');
    },

    bindTopBar: function () {
      var self = this;
      $('nm-tv-topbar').addEventListener('click', function (e) {
        var btn = e.target.closest('[data-nav]');
        if (!btn) return;
        self.navigate(btn.getAttribute('data-nav'));
      });
    },

    bindPosterFallback: function () {
      var fallback = C.POSTER_FALLBACK;
      document.getElementById('app-scale').addEventListener('error', function (e) {
        var img = e.target;
        if (!img || !img.classList) return;
        if (!img.classList.contains('poster-img') && !img.classList.contains('detail-poster')) return;
        if (img.dataset.fallbackApplied) return;
        img.dataset.fallbackApplied = '1';
        img.src = fallback;
      }, true);
    },

    bindDialog: function () {
      var self = this;
      $('dialog-confirm').addEventListener('click', function () {
        self.closeDialog(true);
      });
      $('dialog-cancel').addEventListener('click', function () {
        self.closeDialog(false);
      });
    },

    navigate: function (route, opts) {
      opts = opts || {};
      route = route || 'home';
      if (!opts.replace && currentRoute !== route) {
        Nav.rememberScroll('screen-' + currentRoute);
        routeStack.push({ route: currentRoute, focus: Nav.curFocus });
      }

      currentRoute = route;
      this.setActiveNav(route);
      this.renderRoute(route);
      this.showScreen(route);

      requestAnimationFrame(function () {
        Nav.restoreScroll('screen-' + route);
        App.refocus();
      });
    },

    setActiveNav: function (route) {
      document.querySelectorAll('.tv-nav-btn').forEach(function (btn) {
        btn.classList.toggle('active', btn.getAttribute('data-nav') === route);
      });
    },

    showScreen: function (route) {
      var map = {
        home: 'screen-home',
        movies: 'screen-movies',
        series: 'screen-series',
        search: 'screen-search',
        detail: 'screen-detail',
        seasons: 'screen-seasons',
        mylist: 'screen-mylist',
        continue: 'screen-continue',
        settings: 'screen-settings',
        error: 'screen-error',
        offline: 'screen-offline'
      };
      document.querySelectorAll('.main-viewport > .screen').forEach(function (el) {
        el.hidden = true;
      });
      var id = map[route] || map.home;
      var screen = $(id);
      if (screen) screen.hidden = false;
    },

    renderRoute: function (route) {
      switch (route) {
        case 'home':
          this.renderHome($('screen-home'));
          break;
        case 'movies':
          this.renderCategory($('screen-movies'), 'movies');
          break;
        case 'series':
          this.renderCategory($('screen-series'), 'series');
          break;
        case 'search':
          this.renderSearch($('screen-search'));
          break;
        case 'detail':
          this.renderDetail($('screen-detail'), selectedItem);
          break;
        case 'seasons':
          this.renderSeasons($('screen-seasons'), selectedItem);
          break;
        case 'mylist':
          this.renderMyList($('screen-mylist'));
          break;
        case 'continue':
          this.renderContinue($('screen-continue'));
          break;
        case 'settings':
          Settings.render($('screen-settings'));
          break;
        default:
          this.renderHome($('screen-home'));
      }
    },

    renderHome: function (el) {
      if (!catalog) return;
      var hero = catalog.hero;
      var rows = catalog.rows || [];
      el.innerHTML =
        this.heroHtml(hero) +
        rows.map(function (row) { return App.rowHtml(row); }).join('');
      this.bindItemClicks(el);
    },

    renderCategory: function (el, type) {
      if (!catalog) return;
      var row = (catalog.rows || []).find(function (r) { return r.id === type; });
      el.innerHTML = '<h1 class="row-title">' + (type === 'movies' ? 'Movies' : 'Series') + '</h1>' +
        (row ? this.rowHtml(row) : '<p class="empty-state">Nothing here yet.</p>');
      this.bindItemClicks(el);
    },

    heroHtml: function (hero) {
      if (!hero) return '';
      var bg = hero.backdrop || hero.poster || '';
      return '<section class="hero">' +
        '<div class="hero-bg" style="background-image:url(\'' + bg + '\')"></div>' +
        '<div class="hero-content">' +
        '<h1 class="hero-title">' + this.esc(hero.title) + '</h1>' +
        '<p class="hero-meta">' + (hero.year || '') + ' · ' + (hero.rating || '') + '</p>' +
        '<p class="hero-desc detail-desc">' + this.esc(hero.description || '') + '</p>' +
        '<div class="hero-actions">' +
        '<button class="btn btn-primary" data-focusable data-action="play" data-id="' + hero.id + '">▶ Play</button>' +
        '<button class="btn btn-secondary" data-focusable data-action="detail" data-id="' + hero.id + '">Details</button>' +
        '</div></div></section>';
    },

    rowHtml: function (row) {
      var items = row.items || [];
      if (!items.length) return '';
      return '<section class="content-row"><h2 class="row-title">' + this.esc(row.title) + '</h2>' +
        '<div class="row-scroller">' +
        items.map(function (item) {
          return '<button type="button" class="poster-card" data-focusable data-id="' + item.id + '">' +
            '<img class="poster-img" src="' + (item.poster || C.POSTER_FALLBACK) + '" alt="" loading="lazy" referrerpolicy="no-referrer"/>' +
            '<p class="poster-title">' + App.esc(item.title) + '</p></button>';
        }).join('') +
        '</div></section>';
    },

    renderDetail: function (el, item) {
      if (!item) {
        el.innerHTML = '<p class="empty-state">Select a title.</p>';
        return;
      }
      var inList = Storage.getMyList().some(function (x) { return x.id === item.id; });
      el.innerHTML =
        '<div class="detail-layout">' +
        '<img class="detail-poster" src="' + (item.poster || C.POSTER_FALLBACK) + '" alt="" referrerpolicy="no-referrer"/>' +
        '<div><h1 class="detail-title">' + this.esc(item.title) + '</h1>' +
        '<p class="detail-desc">' + this.esc(item.description || '') + '</p>' +
        '<div class="detail-actions">' +
        (item.type === 'series'
          ? '<button class="btn btn-primary" data-focusable data-action="seasons" data-id="' + item.id + '">Episodes</button>'
          : '<button class="btn btn-primary" data-focusable data-action="play" data-id="' + item.id + '">▶ Play</button>') +
        '<button class="btn btn-secondary" data-focusable data-action="mylist" data-id="' + item.id + '">' +
        (inList ? '✓ In My List' : '+ My List') + '</button>' +
        '</div></div></div>';
      this.bindItemClicks(el);
    },

    renderSeasons: function (el, item) {
      if (!item || !item.seasons) {
        el.innerHTML = '<p class="empty-state">No seasons.</p>';
        return;
      }
      var season = item.seasons[0];
      el.innerHTML =
        '<h1 class="detail-title">' + this.esc(item.title) + '</h1>' +
        '<div class="season-tabs" id="season-tabs"></div>' +
        '<div id="episode-host" class="episode-grid"></div>';
      var tabs = el.querySelector('#season-tabs');
      item.seasons.forEach(function (s, idx) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'btn btn-secondary season-tab' + (idx === 0 ? ' active' : '');
        b.textContent = s.name || ('Season ' + s.id);
        b.setAttribute('data-focusable', 'true');
        b.setAttribute('data-season-idx', String(idx));
        tabs.appendChild(b);
      });
      this.renderEpisodes(el.querySelector('#episode-host'), season);
      var self = this;
      tabs.addEventListener('click', function (e) {
        var t = e.target.closest('[data-season-idx]');
        if (!t) return;
        tabs.querySelectorAll('.season-tab').forEach(function (x) { x.classList.remove('active'); });
        t.classList.add('active');
        var idx = parseInt(t.getAttribute('data-season-idx'), 10);
        self.renderEpisodes(el.querySelector('#episode-host'), item.seasons[idx]);
        self.bindItemClicks(el);
        self.refocus();
      });
      this.bindItemClicks(el);
    },

    renderEpisodes: function (host, season) {
      host.innerHTML = (season.episodes || []).map(function (ep) {
        return '<button type="button" class="episode-card" data-focusable data-action="play-ep" data-ep-id="' +
          ep.id + '"><strong>E' + ep.episode + '</strong> — ' + App.esc(ep.title) +
          '<p class="detail-desc">' + App.esc(ep.description || '') + '</p></button>';
      }).join('');
    },

    renderSearch: function (el) {
      el.innerHTML =
        '<h1 class="row-title">Search</h1>' +
        '<div class="search-field-wrap">' +
        '<input id="search-input" class="search-input" type="search" placeholder="Search movies and series" />' +
        '</div>' +
        '<div id="search-results" class="row-scroller" style="flex-wrap:wrap;max-height:720px"></div>';
      var input = el.querySelector('#search-input');
      var results = el.querySelector('#search-results');
      var debounce;
      input.addEventListener('input', function () {
        clearTimeout(debounce);
        debounce = setTimeout(function () {
          Content.search(input.value).then(function (items) {
            results.innerHTML = items.map(function (item) {
              return '<button type="button" class="poster-card" data-focusable data-id="' + item.id + '">' +
                '<img class="poster-img" src="' + (item.poster || C.POSTER_FALLBACK) + '" alt="" referrerpolicy="no-referrer"/>' +
                '<p class="poster-title">' + App.esc(item.title) + '</p></button>';
            }).join('');
            App.bindItemClicks(el);
          });
        }, 280);
      });
      this.bindItemClicks(el);
    },

    renderMyList: function (el) {
      var items = Storage.getMyList();
      el.innerHTML = '<h1 class="row-title">My List</h1>' + (items.length
        ? '<div class="row-scroller">' + items.map(function (item) {
          return '<button type="button" class="poster-card" data-focusable data-id="' + item.id + '">' +
            '<img class="poster-img" src="' + (item.poster || C.POSTER_FALLBACK) + '" alt="" referrerpolicy="no-referrer"/>' +
            '<p class="poster-title">' + App.esc(item.title) + '</p></button>';
        }).join('') + '</div>'
        : '<p class="empty-state">Add titles from Details.</p>');
      this.bindItemClicks(el);
    },

    renderContinue: function (el) {
      var items = Storage.getContinue();
      el.innerHTML = '<h1 class="row-title">Continue Watching</h1>' + (items.length
        ? '<div class="episode-grid">' + items.map(function (entry) {
          var pct = entry.duration ? Math.round((entry.position / entry.duration) * 100) : 0;
          return '<button type="button" class="episode-card" data-focusable data-action="resume" data-id="' +
            entry.id + '" data-parent="' + entry.parentId + '">' +
            App.esc(entry.title) + '<p class="detail-desc">' + pct + '% watched</p></button>';
        }).join('') + '</div>'
        : '<p class="empty-state">Nothing in progress.</p>');
      this.bindItemClicks(el);
    },

    bindItemClicks: function (root) {
      var self = this;
      root.querySelectorAll('[data-id]').forEach(function (node) {
        if (node.__nmBound) return;
        node.__nmBound = true;
        node.addEventListener('click', function (e) {
          var t = e.currentTarget;
          var id = t.getAttribute('data-id');
          var action = t.getAttribute('data-action') || 'detail';
          if (action === 'play-ep') {
            var epId = t.getAttribute('data-ep-id');
            self.playEpisode(selectedItem, epId);
            return;
          }
          if (action === 'resume') {
            var parentId = t.getAttribute('data-parent');
            var parent = Content.getItemById(parentId);
            var cont = Storage.getContinue().find(function (x) { return x.id === id; });
            self.startPlayback(parent, null, cont && cont.position);
            return;
          }
          var item = Content.getItemById(id);
          if (!item) return;
          if (action === 'play') self.startPlayback(item);
          else if (action === 'seasons') {
            selectedItem = item;
            self.navigate('seasons');
          } else if (action === 'mylist') self.toggleMyList(item);
          else {
            selectedItem = item;
            self.navigate('detail');
          }
        });
      });
    },

    playEpisode: function (series, epId) {
      if (!series || !series.seasons) return;
      var ep = null;
      series.seasons.forEach(function (s) {
        (s.episodes || []).forEach(function (e) {
          if (e.id === epId) ep = e;
        });
      });
      if (ep) this.startPlayback(series, ep);
    },

    startPlayback: function (item, episode, startAt, skipResumePrompt) {
      var self = this;
      var playTarget = episode || item;
      if (!Bridge.getNetworkConnected() && !playTarget.streamUrl) {
        this.toast('Offline — cannot play stream');
        return;
      }

      var resumePromise = Promise.resolve(startAt || 0);
      if (!skipResumePrompt && startAt == null) {
        var contId = episode ? episode.id : item.id;
        var cont = Storage.getContinue().find(function (x) { return x.id === contId; });
        if (cont && cont.position >= C.RESUME_MIN_SEC &&
            cont.duration > 0 && (cont.position / cont.duration) < C.RESUME_MAX_PERCENT) {
          resumePromise = this.showDialog(
            'Resume playback?',
            'Continue from ' + Math.floor(cont.position / 60) + ' min or start over?',
            'Resume',
            'Start over'
          ).then(function (yes) { return yes ? cont.position : 0; });
        }
      }

      resumePromise.then(function (at) {
        return Player.open(item, episode, at, function () {
          self.onPlaybackEnded(item, episode);
        });
      }).then(function () {
        Nav.trapSelector = '#screen-player';
        Nav.focusFirst();
      }).catch(function (err) {
        self.toast(err.message || 'Playback failed');
      });
    },

    onPlaybackEnded: function (item, episode) {
      var self = this;
      Player.close();
      var next = episode ? Content.getNextEpisode(item, episode) : null;
      if (next) {
        this.showDialog('Next episode', 'Play “' + next.title + '”?', 'Play', 'No').then(function (yes) {
          if (yes) self.startPlayback(item, next, null, true);
          else self.onPlayerClosed();
        });
        return;
      }
      this.onPlayerClosed();
    },

    toggleMyList: function (item) {
      var list = Storage.getMyList();
      var exists = list.some(function (x) { return x.id === item.id; });
      if (exists) list = list.filter(function (x) { return x.id !== item.id; });
      else list.unshift({ id: item.id, title: item.title, poster: item.poster, type: item.type });
      Storage.setMyList(list);
      this.toast(exists ? 'Removed from My List' : 'Added to My List');
      if (currentRoute === 'detail') this.renderDetail($('screen-detail'), item);
    },

    handleBack: function () {
      if (Player.isOpen()) {
        Player.close();
        this.onPlayerClosed();
        return;
      }
      if (!$('dialog-overlay').classList.contains('hidden')) {
        this.closeDialog(false);
        return;
      }
      if (currentRoute === 'home') {
        this.confirmExit();
        return;
      }
      if (routeStack.length) {
        var prev = routeStack.pop();
        currentRoute = prev.route;
        this.setActiveNav(currentRoute);
        this.showScreen(currentRoute);
        this.renderRoute(currentRoute);
        requestAnimationFrame(function () {
          if (prev.focus && document.contains(prev.focus)) Nav.setFocus(prev.focus);
          else Nav.focusFirst();
        });
        return;
      }
      this.navigate('home', { replace: true });
    },

    handleRemoteKey: function (e) {
      if (Player.handleMediaKey(e)) return true;
      return false;
    },

    onPlayerClosed: function () {
      Nav.trapSelector = null;
      this.refocus();
    },

    confirmExit: function () {
      var self = this;
      this.showDialog('Exit NetMirror TV?', 'Press OK to leave the app.', 'Exit', 'Stay').then(function (ok) {
        if (ok) Bridge.exitApp();
      });
    },

    showDialog: function (title, message, confirmLabel, cancelLabel) {
      $('dialog-title').textContent = title;
      $('dialog-message').textContent = message;
      $('dialog-confirm').textContent = confirmLabel || 'OK';
      $('dialog-cancel').textContent = cancelLabel || 'Cancel';
      $('dialog-overlay').classList.remove('hidden');
      document.body.classList.add('modal-open');
      Nav.trapSelector = '#dialog-overlay';
      Nav.focusFirst();
      var self = this;
      return new Promise(function (resolve) {
        dialogResolve = resolve;
      });
    },

    closeDialog: function (result) {
      $('dialog-overlay').classList.add('hidden');
      document.body.classList.remove('modal-open');
      Nav.trapSelector = null;
      if (dialogResolve) dialogResolve(!!result);
      dialogResolve = null;
      this.refocus();
    },

    showError: function (msg) {
      $('screen-error').innerHTML = '<div class="state-panel"><h1>Something went wrong</h1><p>' +
        this.esc(msg) + '</p><button class="btn btn-primary" data-focusable id="err-retry">Retry</button></div>';
      this.showScreen('error');
      var btn = $('err-retry');
      if (btn) {
        btn.onclick = function () {
          location.reload();
        };
      }
      this.refocus();
    },

    showOffline: function () {
      if (currentRoute === 'offline') return;
      $('screen-offline').innerHTML = '<div class="state-panel"><h1>You are offline</h1><p>Check your network. Demo catalog and saved lists still work when data is cached.</p>' +
        '<button class="btn btn-primary" data-focusable id="offline-ok">OK</button></div>';
      routeStack.push({ route: currentRoute, focus: Nav.curFocus });
      this.showScreen('offline');
      var self = this;
      var ok = $('offline-ok');
      if (ok) ok.onclick = function () { self.hideOffline(); };
      this.refocus();
    },

    hideOffline: function () {
      if ($('screen-offline').hidden !== false) return;
      if (routeStack.length) {
        var prev = routeStack.pop();
        currentRoute = prev.route;
        this.setActiveNav(currentRoute);
        this.showScreen(currentRoute);
      } else {
        this.navigate('home', { replace: true });
      }
    },

    refocus: function () {
      Nav.focusFirst();
    },

    toast: function (msg) {
      var t = $('global-toast');
      t.textContent = msg;
      t.classList.remove('hidden');
      clearTimeout(t._timer);
      t._timer = setTimeout(function () { t.classList.add('hidden'); }, 2600);
    },

    esc: function (s) {
      return String(s || '').replace(/[&<>"']/g, function (c) {
        return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
      });
    }
  };

  global.NetMirrorTV.App = App;

  document.addEventListener('DOMContentLoaded', function () {
    App.init();
  });
})(typeof window !== 'undefined' ? window : this);