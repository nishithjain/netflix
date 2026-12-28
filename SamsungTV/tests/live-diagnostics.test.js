#!/usr/bin/env node
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const { URL } = require('node:url');

const root = path.join(__dirname, '..');

function loadScripts(sandbox, files) {
  const context = vm.createContext(sandbox);
  for (const file of files) {
    const code = fs.readFileSync(path.join(root, file), 'utf8');
    vm.runInContext(code, context, { filename: file });
  }
  return context;
}

function mockDocument() {
  const panels = new Map([
    ['screen-splash', { hidden: false, classList: { contains: () => false } }],
    ['dialog-overlay', { hidden: true, classList: { contains: () => true } }]
  ]);
  return {
    getElementById: (id) => panels.get(id) || { hidden: true, classList: { contains: () => true } }
  };
}

function run() {
  const store = {};
  const localStorage = {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; }
  };
  const replaceCalls = [];
  const sandbox = {
    URL,
    console,
    localStorage,
    navigator: { onLine: true },
    location: {
      origin: 'file://widget',
      replace: (url) => { replaceCalls.push(url); }
    },
    document: mockDocument()
  };
  sandbox.window = sandbox;

  loadScripts(sandbox, [
    'js/config.js',
    'js/storage.js',
    'js/netmirror-client.js',
    'js/live-diagnostics.js',
    'js/navigation-policy.js',
    'js/live-shell.js',
    'js/verification-service.js'
  ]);

  const TV = sandbox.window.NetMirrorTV;
  TV.Start = { site: 'https://net77.cc', path: '/' };

  const url = TV.VerificationService.getContentEntryUrl();
  assert.equal(url, 'https://net77.cc/');

  TV.Storage.updatePrefs({ liveWebsiteOrigin: 'https://net89.cc' });
  assert.equal(TV.VerificationService.getContentEntryUrl(), 'https://net89.cc/');
  TV.Storage.updatePrefs({ liveWebsiteOrigin: '' });
  assert.equal(TV.VerificationService.getContentEntryUrl(), 'https://net77.cc/');

  TV.LiveDiagnostics.beginSession();
  TV.LiveDiagnostics.record('LIVE_REQUESTED', {});
  TV.LiveDiagnostics.record('LIVE_URL_RESOLVED', { resolvedUrl: url, targetHostname: 'net77.cc' });
  TV.VerificationService.launchLiveApplication();

  assert.equal(replaceCalls.length, 1);
  assert.equal(replaceCalls[0], url);

  const saved = TV.Storage.getLiveDiagnosticSession();
  assert.ok(saved);
  assert.ok(saved.summary);
  assert.equal(saved.summary.resolvedUrl, url);
  assert.equal(saved.summary.leavingWidget, true);
  const names = saved.events.map((e) => e.name);
  assert.ok(names.includes('LIVE_NAVIGATION_REQUESTED'));

  const reloaded = {};
  reloaded.URL = URL;
  reloaded.localStorage = localStorage;
  reloaded.console = console;
  reloaded.navigator = { onLine: false };
  reloaded.location = { origin: 'file://widget', replace: () => {} };
  reloaded.document = mockDocument();
  reloaded.window = reloaded;
  loadScripts(reloaded, ['js/config.js', 'js/storage.js', 'js/live-diagnostics.js']);
  const restored = reloaded.window.NetMirrorTV.LiveDiagnostics.getLastSession();
  assert.equal(restored.summary.resolvedUrl, url);

  try {
    TV.Storage.updatePrefs({ liveWebsiteOrigin: 'https://user@evil.test/' });
    TV.VerificationService.getContentEntryUrl();
    assert.fail('expected invalid origin');
  } catch (err) {
    assert.match(err.message, /HTTPS/i);
  }
  TV.Storage.updatePrefs({ liveWebsiteOrigin: '' });

  TV.Storage.updatePrefs({ liveWebsiteOrigin: 'https://ads.1xbet.com' });
  TV.LiveDiagnostics.beginSession();
  try {
    TV.VerificationService.launchLiveApplication();
    assert.fail('expected advertisement host to be blocked');
  } catch (err) {
    assert.equal(err.code, 'blocked-navigation');
  }
  assert.equal(replaceCalls.length, 1);
  assert.equal(TV.NavigationPolicy.decide('https://1xbet.com.evil.test/').action, 'allow');
  assert.equal(TV.NavigationPolicy.decide('https://not1xbet.com/').action, 'allow');
  assert.equal(TV.NavigationPolicy.decide('javascript:alert(1)').action, 'block');
  TV.Storage.updatePrefs({ liveWebsiteOrigin: '', liveHandoffMode: 'replace' });

  replaceCalls.length = 0;
  var shellRouted = false;
  TV.Storage.updatePrefs({ liveHandoffMode: 'shell' });
  TV.LiveShell.open = function (url) {
    shellRouted = true;
    assert.match(url, /net77\.cc/);
  };
  TV.VerificationService.launchLiveApplication();
  assert.equal(shellRouted, true);
  assert.equal(replaceCalls.length, 0);
  TV.Storage.updatePrefs({ liveHandoffMode: 'replace' });

  sandbox.navigator.onLine = false;
  try {
    TV.VerificationService.launchLiveApplication();
    assert.fail('expected offline throw');
  } catch (err) {
    assert.match(err.message, /internet/i);
  }

  sandbox.navigator.onLine = true;
  TV.LiveDiagnostics.beginSession();
  sandbox.location.replace = () => { throw new Error('replace blocked'); };
  try {
    TV.VerificationService.launchLiveApplication();
    assert.fail('expected sync replace error');
  } catch (err) {
    assert.equal(err.message, 'replace blocked');
  }
  const syncErr = TV.Storage.getLiveDiagnosticSession();
  assert.ok(syncErr.events.some((e) => e.name === 'LIVE_NAVIGATION_ERROR' && /replace blocked/.test(e.message)));

  console.log('live-diagnostics.test.js: all assertions passed');
}

run();