/**
 * Lightweight spatial navigation scoring tests (run in browser console or Node with mock DOM).
 * Open index.html, then paste this file into devtools, or serve tests via a static server.
 */
(function () {
  'use strict';

  function assert(name, cond) {
    if (!cond) throw new Error('FAIL: ' + name);
    console.log('PASS:', name);
  }

  if (!window.NetMirrorTV || !window.NetMirrorTV.Navigation) {
    console.warn('Load app scripts before running navigation.test.js');
    return;
  }

  var Nav = window.NetMirrorTV.Navigation;
  var a = document.createElement('button');
  var b = document.createElement('button');
  a.setAttribute('data-focusable', 'true');
  b.setAttribute('data-focusable', 'true');
  a.getBoundingClientRect = function () {
    return { left: 100, top: 100, width: 40, height: 40, right: 140, bottom: 140 };
  };
  b.getBoundingClientRect = function () {
    return { left: 200, top: 100, width: 40, height: 40, right: 240, bottom: 140 };
  };
  a.offsetParent = document.body;
  b.offsetParent = document.body;

  Nav.curFocus = a;
  var orig = Nav.getFocusable;
  Nav.getFocusable = function () { return [a, b]; };
  var next = Nav.findNext('ArrowRight');
  Nav.getFocusable = orig;
  assert('findNext prefers element to the right', next === b);

  console.log('All navigation tests passed');
})();