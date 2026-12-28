(function (TV) {
  'use strict';
  var C = TV.Config, V = TV.Views, S = TV.Storage, P = TV.ContentProvider, N = TV.Navigation;
  var Player = TV.Player, Bridge = TV.TizenBridge, Verify = TV.VerificationService;
  var $ = function (id) { return document.getElementById(id); };
  var route, stack = [], dialog = null, editor = null, busyCancel, toastTimer, playFocus;
  var optionsOpen = false, optionsPrevious = null;
  var OPTION_GUIDES = {
    'user-guide': ['User guide',
      'Navigate with the directional pad. Press OK or Enter to choose a focused control.\n\n' +
      'Menu opens this options panel from the splash screen or while browsing the demo catalog.\n\n' +
      'Open NetMirror Live hands off to the configured website. Developer demo plays local sample titles.\n\n' +
      'Back closes overlays, leaves playback, or returns to the previous screen. Back on the demo home returns to this launcher. Back on the launcher asks before exit.'],
    'connection-guide': ['Connection Guide',
      'NetMirror Live needs an internet connection. The TV browser handles sign-in and playback on the site.\n\n' +
      'Connect a catalog with a public HTTPS JSON feed, or use the offline demo package.\n\n' +
      'The NetMirror hostname box saves the current site address on this device. Settings can change it too.\n\n' +
      'If playback stalls, check the network status on the TV and reopen the app.']
  };
  var first = function (sel) { return document.querySelector(sel); };
  function show(id, open) { $(id).classList.toggle('hidden', !open); }
  function toast(text) {
    clearTimeout(toastTimer);
    $('global-toast').textContent = text;
    show('global-toast',true);
    toastTimer = setTimeout(function () { show('global-toast',false); },3100);
  }
  function busy(label, cancel) {
    busyCancel = cancel;
    show('busy',!!label);
    if (label) $('loading-label').textContent = label;
  }
  function ask(title, message, yes, no, fn, safe) {
    dialog = { callback:fn, previous:N.stamp(N.curFocus) };
    $('dialog-title').textContent = title;
    $('dialog-message').textContent = message;
    $('dialog-confirm').textContent = yes;
    $('dialog-cancel').hidden = !no;
    $('dialog-cancel').textContent = no;
    $('dialog-overlay').classList.toggle('reading',!no);
    $('dialog-message').scrollTop = 0;
    show('dialog-overlay',true);
    N.setFocus($(safe ? 'dialog-cancel' : 'dialog-confirm'));
  }
  function answer(value) {
    if (!dialog) return;
    var state = dialog;
    dialog = null;
    show('dialog-overlay',false);
    N.restore(state.previous);
    state.callback(value);
  }
  function exit() {
    ask('Exit NetMirror TV?', 'You can come back to your list on this device.', 'Exit','Stay',function (yes) {
      if (yes) {
        if (Bridge.isTizen()) Bridge.exitApp();
        else launcher();
      }
    },true);
  }
  function boot() {
    busy('Opening NetMirror');
    TV.NetMirrorClient.readJSON(C.START_FILE).then(function (settings) {
      if (!settings || ['demo','package'].indexOf(settings.mode) < 0) throw new Error('Invalid source configuration.');
      TV.Start = settings;
      busy();
      if (settings.mode === 'package') openSource('package');
      else launcher();
    }).catch(function () {
      busy();
      ask('Cannot open the app','Check the installed source configuration.','Retry','Exit',function (yes) {
        if (yes) boot(); else Bridge.exitApp();
      });
    });
  }
  function launcher() {
    if (TV.Start.mode === 'package') { openSource('package'); return; }
    stack = [];
    $('screen-splash').classList.add('welcome');
    route = null;
    P.invalidate();
    $('main-viewport').innerHTML = '';
    show('app-shell',false);
    show('screen-splash',true);
    $('btn-live').hidden = !TV.Start.site;
    $('btn-demo').hidden = false;
    $('btn-catalog').hidden = false;
    $('btn-catalog').textContent = S.feed() ? 'Open my catalog' : 'Connect catalog';
    $('btn-settings').hidden = false;
    $('btn-input-diag').hidden = false;
    $('btn-live-diag').hidden = !TV.LiveDiagnostics.getLastSession();
    var mouseLabel = C.POINTING_DEVICE_SUPPORT === 'disable' ? 'Mouse Disabled' : 'Mouse Enabled';
    $('splash-version').textContent = 'NetMirror TV ' + C.APP_VERSION + ' | ' + mouseLabel;
    syncLiveHost();
    N.setFocus($(S.feed() ? 'btn-catalog' : 'btn-demo'));
  }
  function showLiveDiagnosticReport() {
    var report = TV.LiveDiagnostics.formatSession(TV.LiveDiagnostics.getLastSession());
    ask('Last Live diagnostics', report, 'Done', '', function () {});
  }
  function canOpenOptions() {
    return !dialog && !editor && !busyCancel && !Player.isOpen();
  }
  function closeOptionsMenu() {
    if (!optionsOpen) return;
    optionsOpen = false;
    show('options-menu', false);
    N.restore(optionsPrevious);
    optionsPrevious = null;
  }
  function toggleOptionsMenu(force) {
    if (!canOpenOptions()) return;
    if (typeof force === 'boolean') {
      if (force) {
        if (optionsOpen) return;
      } else {
        closeOptionsMenu();
        return;
      }
    } else if (optionsOpen) {
      closeOptionsMenu();
      return;
    }
    optionsPrevious = N.stamp(N.curFocus);
    optionsOpen = true;
    show('options-menu', true);
    N.setFocus(first('#options-menu [data-focusable]'));
  }
  function runOption(name) {
    var splashReturnKey = optionsPrevious || N.stamp(N.curFocus);
    closeOptionsMenu();
    if (OPTION_GUIDES[name]) {
      var g = OPTION_GUIDES[name];
      ask(g[0], g[1], 'Done', '', function () {});
      return;
    }
    if (name === 'settings') openStackedScreen('settings', splashReturnKey);
  }
  function openStackedScreen(name, splashReturnKey) {
    function enterScreen(fromSplash) {
      if (route && route.name === name) return;
      if (fromSplash) stack.push({ route: null, key: splashReturnKey, scroll: 0 });
      go(name);
    }
    if (P.get()) {
      var fromSplash = !route;
      if (fromSplash) {
        $('nm-tv-topbar').innerHTML = V.header(P.get().name);
        show('screen-splash', false);
        show('app-shell', true);
      }
      enterScreen(fromSplash);
      return;
    }
    busy('Loading settings');
    Promise.resolve(P.loadCatalog('demo')).then(function (cat) {
      busy();
      if (!cat) {
        toast('Could not open Settings');
        return;
      }
      $('nm-tv-topbar').innerHTML = V.header(cat.name);
      show('screen-splash', false);
      show('app-shell', true);
      stack.push({ route: null, key: splashReturnKey, scroll: 0 });
      enterScreen(false);
    }).catch(function () {
      busy();
      toast('Could not open Settings');
    });
  }
  function sourceHint(id) {
    $('source-hint').textContent = id === 'btn-live' ? 'Opens the external website. Sign-in and playback are handled there.' :
      id === 'btn-catalog' ? 'Browse an authorized catalog from your own HTTPS address.' :
      id === 'btn-settings' ? 'Theme, website address, and live handoff.' :
      id === 'btn-input-diag' ? 'Check remote, mouse, and text input inside this app.' :
      'Explore the TV controls with demo titles and a short sample clip.';
  }
  function live() {
    var diag = TV.LiveDiagnostics;
    diag.beginSession();
    diag.record('LIVE_REQUESTED', {});
    var url;
    try {
      url = Verify.getContentEntryUrl();
      diag.record('LIVE_URL_RESOLVED', {
        resolvedUrl: url,
        targetHostname: new URL(url).hostname
      });
    } catch (err) {
      diag.record('LIVE_NAVIGATION_ERROR', {
        message: err && err.message ? err.message : String(err)
      });
      TV.ErrorHandler.notify(err, 'live.url_resolve');
      toast('Could not resolve the Live website address.');
      return;
    }
    if (!url) {
      diag.record('LIVE_NAVIGATION_ERROR', { message: 'Resolved URL is empty.' });
      return;
    }
    var host = new URL(url).hostname;
    diag.record('LIVE_NETWORK_CHECK', {
      targetHostname: host,
      message: 'Bridge.getNetworkConnected=' + (Bridge.getNetworkConnected() ? 'true' : 'false') +
        '; navigator.onLine=' + diag.onlineState()
    });
    if (!Bridge.getNetworkConnected()) {
      diag.record('LIVE_NAVIGATION_ERROR', { message: 'Network gate reported offline.' });
      toast('Reconnect to the internet to open the website.');
      return;
    }
    ask('Open the external site?', host + ' will handle sign-in and playback. Reopen this app to return to your local library.',
      'Open site','Stay',function (yes) {
        if (!yes) return;
        diag.record('LIVE_CONFIRMATION_ACCEPTED', { targetHostname: host });
        diag.record('LIVE_LAUNCH_STARTED', { targetHostname: host, resolvedUrl: url });
        try {
          Verify.launchLiveApplication();
        } catch (err) {
          diag.record('LIVE_NAVIGATION_ERROR', {
            targetHostname: host,
            message: err && err.message ? err.message : String(err)
          });
          TV.ErrorHandler.notify(err, 'live.launch');
          toast(err && err.code === 'blocked-navigation' ?
            'This address is blocked.' : 'Could not open the website on this device.');
        }
      },true);
  }
  function openSource(source) {
    var prev = N.stamp(N.curFocus), external = source !== 'demo' && source !== 'package';
    function returnToSource() {
      if (P.get()) N.restore(prev);
      else if (TV.Start.mode === 'demo') launcher();
      else Bridge.exitApp();
    }
    busy('Loading titles', function () { P.cancel(); busy(); returnToSource(); });
    Promise.resolve().then(function () { return P.loadCatalog(source); }).then(function (cat) {
      if (!cat) return;
      if (external) S.setFeed(source);
      busy();
      route = null;
      $('nm-tv-topbar').innerHTML = V.header(cat.name);
      show('screen-splash',false);
      show('app-shell',true);
      go('home');
    }).catch(function (err) {
      busy();
      ask('Catalog unavailable', err.message, 'Retry', external ? 'Edit address' :
        (TV.Start.mode === 'package' && !P.get() ? 'Exit' : 'Back'),function (yes) {
          if (yes) openSource(source);
          else if (external && yes === false) edit('catalog',source);
          else returnToSource();
        });
    });
  }
  function currentSnapshot() {
    return { route:route, key:N.stamp(N.curFocus), scroll:$('main-viewport').scrollTop };
  }
  function go(name, opts) {
    if (name === 'home') stack = [];
    else if (route && (route.name !== name || (name === 'detail' && opts && route.id !== opts.id))) {
      stack.push(currentSnapshot());
      if (stack.length > 20) stack.shift();
    }
    route = Object.assign({name:name, limit:C.PAGE_SIZE, query:'', tab:'mylist'}, opts || {});
    render(false);
  }
  function pop() {
    if (!stack.length) return go('home');
    var prev = stack.pop();
    if (!prev.route) {
      launcher();
      if (prev.key) N.restore(prev.key);
      return;
    }
    route = prev.route;
    render(false,prev);
  }
  function rowItems() {
    var code = route.code, cat = P.get();
    if (code === 'related') return P.related(P.getItemById(route.id));
    return cat.rows[Number(code.slice(4))];
  }
  function html() {
    var cat = P.get();
    switch (route.name) {
      case 'home': return V.home(cat);
      case 'movies': case 'series': return V.browse(route);
      case 'detail': return V.detail(P.getItemById(route.id));
      case 'seasons': return V.seasons(P.getItemById(route.id),route);
      case 'search': return V.search(route);
      case 'library': return V.library(route);
      case 'settings': return TV.Settings.render();
      case 'input-diag': return TV.InputDiagnostics.render();
      case 'categories':
        return '<div class="page"><h1>Categories</h1><div class="category-grid">' +
          cat.rows.slice(0,route.limit).map(function (r,i) {
            return V.btn('all',V.esc(r.title),'btn glass','data-value="row-' + i + '"');
          }).join('') + '</div>' + (cat.rows.length > route.limit ? V.btn('more','Show more') : '') + '</div>';
      case 'collection':
        var row = rowItems();
        return '<div class="page"><h1>' + V.esc(row.title) + '</h1>' + V.grid(row.items,route.limit) + '</div>';
    }
    throw new Error('Unknown view');
  }
  function render(keep, saved) {
    var viewport = $('main-viewport'), state = keep ? currentSnapshot() : saved;
    var page = document.createElement('section');
    page.id = 'screen-' + route.name;
    page.className = (keep ? 'screen refresh' : 'screen') + (route.name === 'input-diag' ? ' input-diag' : '');
    page.innerHTML = html();
    viewport.innerHTML = '';
    viewport.appendChild(page);
    viewport.scrollTop = state ? state.scroll : 0;
    var nav = route.name === 'library' ? (route.tab === 'history' ? 'history' : 'mylist') : route.name;
    if (['detail','seasons','categories','collection'].indexOf(nav) >= 0) nav = route.parentNav || 'home';
    $('nm-tv-topbar').querySelectorAll('[data-nav]').forEach(function (el) {
      el.classList.toggle('active', el.dataset.nav === nav);
      if (el.dataset.nav === nav) el.setAttribute('aria-current','page');
      else el.removeAttribute('aria-current');
    });
    $('app-shell').classList.toggle('cinematic',!!page.querySelector('.hero'));
    var initial = route.name === 'search' ? page.querySelector('[data-char]') :
      page.querySelector('[data-action=tab].chosen, [data-action=season].chosen');
    N.restore(state && state.key, initial || page.querySelector('[data-focusable]') || first('header .active'));
    if (route.name === 'input-diag' && TV.InputDiagnostics) TV.InputDiagnostics.mount(page);
    updateTop();
  }
  function updateTop() { $('nm-tv-topbar').classList.toggle('solid',$('main-viewport').scrollTop > 48); }
  function navigate(page) {
    if (page === 'mylist' || page === 'history') go('library',{ tab:page });
    else go(page);
  }
  function openAll(code) {
    if (code === 'continue') go('library',{tab:code});
    else if (code === 'movies' || code === 'series') go(code);
    else go('collection',{code:code,id:route.id,parentNav:route.parentNav});
  }
  function edit(kind, value) {
    editor = {kind:kind, shift:false, prev:N.stamp(N.curFocus)};
    var isLive = kind === 'live-website';
    $('editor').innerHTML = '<div class="panel edit-panel"><h2>' + (isLive ? 'Website address' : 'Connect a catalog') +
      '</h2><p id="editor-note">' + (isLive ?
      'Enter the HTTPS website root for NetMirror Live. Sign-in stays on that site.' :
      'Enter a public HTTPS catalog URL. Use only content you are authorized to play.') + '</p>' +
      '<input class="field" data-focusable id="address" aria-label="HTTPS address" maxlength="500" spellcheck="false" autocomplete="off">' +
      '<div id="editor-keys">' + V.keyboard(true,false) + '</div><div class="actions">' +
      V.btn('save', isLive ? 'Save' : 'Connect', 'btn light') +
      (isLive ? V.btn('restore-default', 'Restore Default') : '') +
      V.btn('cancel','Cancel') + '</div></div>';
    $('address').value = value || 'https://';
    if (isLive) $('address').setAttribute('data-native-field', '');
    show('editor',true);
    N.setFocus(isLive ? $('address') : first('#editor [data-char]'));
  }
  function closeEdit() {
    show('editor',false);
    $('editor').innerHTML = '';
    N.restore(editor.prev);
    editor = null;
  }
  function submit() {
    if (!editor) return;
    var type = editor.kind, url;
    try {
      url = TV.NetMirrorClient.publicAddress($('address').value, type === 'live-website');
    } catch (_) {
      $('editor-note').textContent = type === 'live-website' ?
        'Use a public HTTPS origin without a password, query, path or fragment.' :
        'Use HTTPS without a password, query or fragment.';
      return;
    }
    closeEdit();
    if (type === 'live-website') {
      S.updatePrefs({ liveWebsiteOrigin: url });
      toast('Website address saved');
      if (route && route.name === 'settings') render(true);
      return;
    }
    openSource(url);
  }
  function currentLiveHost() {
    try { return new URL(Verify.getConfiguredLiveSite()).hostname; }
    catch (_) { return ''; }
  }
  function syncLiveHost() {
    var row = $('live-host-row');
    if (row) row.hidden = !TV.Start.site;
    var host = currentLiveHost();
    ['live-host', 'settings-live-host'].forEach(function (id) {
      var el = $(id);
      if (el && document.activeElement !== el) el.value = host;
    });
  }
  function saveLiveHost(raw) {
    var value = String(raw || '').trim();
    if (!value) { toast('Enter the current NetMirror hostname'); return; }
    if (!/^https?:\/\//i.test(value)) value = 'https://' + value.replace(/^\/+/, '');
    var origin;
    try {
      var parsed = new URL(value);
      origin = TV.NetMirrorClient.publicAddress(parsed.origin, true);
    } catch (_) {
      toast('Use a hostname such as example.net');
      return;
    }
    try {
      if (TV.NavigationPolicy) TV.NavigationPolicy.assertLaunchAllowed(origin + '/');
    } catch (err) {
      toast(err && err.message ? err.message : 'This address is blocked.');
      return;
    }
    S.updatePrefs({ liveWebsiteOrigin: origin });
    syncLiveHost();
    toast('Hostname saved');
    if (route && route.name === 'settings') render(true);
  }
  function restoreLiveWebsiteDefault() {
    if (!editor || editor.kind !== 'live-website') return;
    S.updatePrefs({ liveWebsiteOrigin: '' });
    closeEdit();
    syncLiveHost();
    toast('Default website address restored');
    if (route && route.name === 'settings') render(true);
  }
  function searchInput() {
    route.query = $('search-input').value.slice(0,80);
    route.limit = C.PAGE_SIZE;
    $('results').innerHTML = V.results(route);
    $('main-viewport').scrollTop = 0;
  }
  function editText(action, data) {
    var input = editor ? $('address') : $('search-input');
    if (!input) return;
    if (action === 'clear') input.value = editor ? 'https://' : '';
    else if (action === 'erase') input.value = Array.from(input.value).slice(0,-1).join('');
    else if (action === 'recent') input.value = data.value;
    else if (action === 'shift') {
      editor.shift = !editor.shift;
      $('editor-keys').innerHTML = V.keyboard(true,editor.shift);
      N.setFocus(first('#editor [data-action=shift]'));
    } else input.value = (input.value + (action === 'space' ? ' ' : data.char)).slice(0,input.maxLength);
    input.scrollLeft = input.scrollWidth;
    if (!editor) searchInput();
  }
  function setting(k) {
    if (k === 'sources') return launcher();
    if (k === 'live-website') {
      return edit('live-website', Verify.getConfiguredLiveSite().replace(/\/?$/, '/'));
    }
    if (k === 'catalog') return edit(k, S.feed());
    if (k === 'live') return live();
    if (k === 'live-diag') return showLiveDiagnosticReport();
    if (k === 'input-diag') return go('input-diag');
    if (k === 'refresh') return openSource(P.get().source);
    var clears = {
      'clear-continue':['Continue watching',function () { S.setContinue([]); }],
      'clear-history':['watch history',function () { S.setHistory([]); }],
      'clear-search':['recent searches',function () { S.clearRecent(); }],
      'forget':['the saved catalog address',function () { S.setFeed(''); }]
    };
    if (clears[k]) {
      ask('Clear ' + clears[k][0] + '?','This affects only this device.','Clear','Keep',function (yes) {
        if (yes) { clears[k][1](); render(true); toast('Cleared'); }
      },true);
    } else {
      TV.Settings.change(k);
      render(true);
    }
  }
  function playbackEnd(it, ep) {
    var next = ep && P.getNextEpisode(it, ep);
    playbackClosed();
    if (!next || !next.qualities.length) return;
    if (S.getPrefs().autoNext) play(it,next,true);
    else ask('Next episode', next.season + ' · ' + next.title, 'Play next', 'Back',function (yes) {
      if (yes) play(it,next,true);
    });
  }
  function playbackClosed() {
    if (!route) return;
    render(false, playFocus);
  }
  function play(it, ep, direct) {
    var resume = S.progress(it,ep);
    function start(at) {
      playFocus = currentSnapshot();
      Player.open(it,ep,at,function () { playbackEnd(it,ep); });
    }
    if (resume && !direct) {
      ask('Resume playback?', 'Continue from ' + V.fmt(resume.position) + ' or start from the beginning?',
        'Resume','Start over',function (yes) { if (yes !== null) start(yes ? resume.position : 0); });
    } else start(resume ? resume.position : 0);
  }
  function click(e) {
    var b = e.target.closest('[data-focusable]');
    if (!b || !N.root().contains(b)) return;
    N.setFocus(b);
    if (dialog) { answer(b.id === 'dialog-confirm'); return; }
    if (Player.isOpen()) return;
    var data = b.dataset, action = data.action;
    if (data.nav) { navigate(data.nav); return; }
    var item = data.id && P.getItemById(data.id);
    var ep = item && data.ep && item.episodes.find(function (x) { return x.id === data.ep; });
    var active = first('header .active');
    var parent = active && active.dataset.nav;
    switch (action) {
      case 'demo': openSource('demo'); break;
      case 'settings': openStackedScreen('settings', N.stamp(N.curFocus)); break;
      case 'input-diag': openStackedScreen('input-diag', N.stamp(N.curFocus)); break;
      case 'diag-home': launcher(); break;
      case 'save-host':
        var hostInput = $(b.getAttribute('data-host-input') || 'live-host');
        saveLiveHost(hostInput ? hostInput.value : '');
        break;
      case 'catalog': if (S.feed()) openSource(S.feed()); else edit('catalog'); break;
      case 'live': live(); break;
      case 'live-shell-back': if (TV.LiveShell) TV.LiveShell.close(); break;
      case 'live-diag': showLiveDiagnosticReport(); break;
      case 'option': runOption(data.option); break;
      case 'refresh': openSource(P.get().source); break;
      case 'all': openAll(data.value); break;
      case 'categories': go('categories'); break;
      case 'setting': setting(data.setting); break;
      case 'diag-press': case 'diag-card': case 'diag-cursor': case 'diag-reset':
        if (TV.InputDiagnostics) TV.InputDiagnostics.onAction(action); break;
      case 'about':
        var text = [item.title,item.genres.join(' · '),item.description,
          item.cast.length ? 'Cast   ' + item.cast.join(', ') : '',
          item.crew.length ? 'Crew   ' + item.crew.join(', ') : ''].filter(Boolean);
        ask('About this title',text.join('\n\n'),'Done','',function () {});
        break;
      case 'detail':
        if (route.name === 'search') S.rememberQuery(route.query);
        go('detail',{id:item.id,parentNav:parent}); break;
      case 'seasons': go('seasons',{id:item.id,parentNav:parent}); break;
      case 'season': route.season = Number(data.value); route.limit = C.PAGE_SIZE; render(true); break;
      case 'resume': case 'play-ep': case 'play': play(item,ep,action === 'resume'); break;
      case 'mylist': case 'like':
        var added = S.toggle(action,item);
        toast(action === 'like' ? (added ? 'Added to Liked' : 'Removed from Liked') :
          (added ? 'Added to My List' : 'Removed from My List'));
        render(true); break;
      case 'genre': case 'kind': case 'tab': case 'search-kind':
        if (action === 'tab') route.kind = '';
        route[action === 'search-kind' ? 'kind' : action] = data.value;
        route.limit = C.PAGE_SIZE;
        render(true); break;
      case 'more':
        var n = route.limit;
        route.limit += C.PAGE_SIZE;
        render(true);
        N.setFocus($('main-viewport').querySelectorAll('.poster-card,.episode-card[data-focusable],.category-grid > button')[n]);
        break;
      case 'space': case 'type': case 'shift': case 'clear': case 'erase': case 'recent': editText(action,data); break;
      case 'save': submit(); break;
      case 'restore-default': restoreLiveWebsiteDefault(); break;
      case 'cancel': closeEdit(); break;
    }
  }
  function back() {
    if (dialog) return answer(null);
    if (optionsOpen) return closeOptionsMenu();
    if (busyCancel) return busyCancel();
    if (N.root().id === 'busy') return;
    if (editor) return closeEdit();
    if (Player.isOpen()) return Player.back();
    if (TV.LiveShell && TV.LiveShell.isOpen()) return TV.LiveShell.close();
    if (route && route.name === 'input-diag' && TV.InputDiagnostics) TV.InputDiagnostics.markBack();
    if (!route) return exit();
    if (route.name === 'home' && TV.Start && TV.Start.mode === 'demo') return launcher();
    if (route.name === 'home') return exit();
    pop();
  }
  function init() {
    Bridge.scaleViewport(C.DESIGN_WIDTH,C.DESIGN_HEIGHT);
    Bridge.installLifecycle();
    TV.Settings.loadAndApply();
    if (TV.NavigationPolicy) TV.NavigationPolicy.installPopupGuard();
    TV.Remote.init();
    Player.bindUi();
    document.addEventListener('click',click);
    $('main-viewport').addEventListener('scroll',updateTop);
    document.addEventListener('error',function (e) {
      if (e.target.tagName === 'IMG' && !e.target.dataset.fallback) {
        e.target.dataset.fallback = 'true';
        e.target.src = C.POSTER_FALLBACK;
      }
    },true);
    document.addEventListener('input',function (e) { if (e.target.id === 'search-input') searchInput(); });
    window.addEventListener('offline',function () { toast('Offline · Local media is still available'); });
    window.addEventListener('online',function () { toast('Connected'); });
    boot();
  }
  TV.App = { init:init, handleBack:back, showLauncher:launcher, toggleOptionsMenu:toggleOptionsMenu, toast:toast, ask:ask, sourceHint:sourceHint,
    onPlayerClosed:playbackClosed, inputEnter:function (input) {
      if (input.id === 'address') return submit();
      if (input.id === 'live-host' || input.id === 'settings-live-host') return saveLiveHost(input.value);
      if (input.id !== 'search-input') return;
      S.rememberQuery(input.value);
      N.setFocus(first('#results .poster-card') || first('.key-column [data-char]'));
    } };
  document.addEventListener('DOMContentLoaded',init);
})(window.NetMirrorTV);
