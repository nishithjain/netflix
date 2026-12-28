(function (TV) {
  'use strict';
  var S = TV.Storage, V = TV.Views;
  var selectors = {
    theme: [['default','Cinema'],['nothing','Nothing'],['oled','OLED']],
    playerFitMode: [['fit','Fit'],['fill','Fill']],
    quality: [['auto','Source default'],['high','Highest available'],['low','Lowest available']],
    demoSource: [['local','Offline sample'],['original','Original sample links']],
    liveHandoffMode: [['replace','Full page'],['shell','Iframe shell (POC)'],['browser','Samsung Internet']]
  };
  function apply() {
    var p = S.getPrefs();
    document.documentElement.setAttribute('data-theme',p.theme);
    document.documentElement.classList.toggle('still',!!p.reduceMotion);
  }
  function change(key) {
    var p = S.getPrefs(), choices = selectors[key];
    if (choices) {
      var i = choices.findIndex(function (x) { return x[0] === p[key]; });
      p[key] = choices[(i+1) % choices.length][0];
    } else if (typeof p[key] === 'boolean') p[key] = !p[key];
    S.savePrefs(p);
    apply();
  }
  function currentHost() {
    try { return new URL(TV.VerificationService.getConfiguredLiveSite()).hostname; }
    catch (_) { return ''; }
  }
  function render() {
    var p = S.getPrefs(), cat = TV.ContentProvider.get();
    function row(key, name, value) {
      if (selectors[key]) value = (selectors[key].find(function (x) { return x[0] === p[key]; }) || selectors[key][0])[1];
      else if (typeof p[key] === 'boolean') value = p[key] ? 'On' : 'Off';
      return V.btn('setting','<span>' + name + '</span><small>' + V.esc(value || '') + '</small>' + V.icon('next'),
        'setting', 'data-setting="' + key + '"');
    }
    return '<div class="page settings"><h1>Settings</h1><div class="settings-layout"><div>' +
      '<h2>Appearance &amp; playback</h2>' + row('theme','Theme') + row('reduceMotion','Reduce motion') +
      row('playerFitMode','Picture size') + row('quality','Video quality') + row('captions','Subtitles when available') +
      row('autoNext','Play next episode') + (cat.demo ? row('demoSource','Demo media') : '') +
      row('input-diag','Input diagnostic','Open') +
      (TV.Start.site ? '<label class="host-label" for="settings-live-host">NetMirror hostname</label>' +
        '<input id="settings-live-host" class="host-input" data-native-field data-focusable type="text" maxlength="253" spellcheck="false" autocomplete="off" autocapitalize="off" value="' +
        V.esc(currentHost()) + '">' +
        V.btn('save-host','Save hostname','', 'data-host-input="settings-live-host"') : '') +
      '</div><div><h2>Sources</h2>' + row('refresh','Refresh catalog',cat.name) +
      (TV.Start.mode === 'demo' ? row('sources','Change source') + row('catalog','Connect a catalog','HTTPS') +
      (S.feed() ? row('forget','Forget catalog address') : '') : '') +
      (TV.Start.site ? row('live-website','Website address', TV.VerificationService.getLiveEntryDisplay()) +
      row('liveHandoffMode','Live handoff (experimental)') + row('liveShellSandbox','Iframe sandbox (POC)') +
      row('live','Open NetMirror Live') +
      (S.getLiveDiagnosticSession() ? row('live-diag','Last Live diagnostics','View report') : '') : '') +
      '<h2>Privacy</h2>' + row('clear-continue','Clear Continue watching') + row('clear-history','Clear history') +
      row('clear-search','Clear recent searches') + '</div></div><p class="footnote">NetMirror TV ' + TV.Config.APP_VERSION +
      ' · ' + (TV.TizenBridge.isAvPlaySupported() ? 'AVPlay + HTML5' : 'HTML5') + ' · ' +
      (cat.demo ? 'Demo titles use sample clips. ' : '') + (TV.Start.site ? TV.Authentication.getStatusLabel() : 'Playback data stays on this device.') +
      '</p></div>';
  }
  TV.Settings = { render: render, change: change, loadAndApply: apply };
})(window.NetMirrorTV);
