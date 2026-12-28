/* JSON transport. Site sessions stay in the browser that owns them. */
(function (TV) {
  'use strict';
  var LIMIT = 6 * 1024 * 1024;
  var packed;
  function embedded(path) {
    if (/^https?:$/.test(location.protocol)) return '';
    if (!packed) {
      var node = document.getElementById('package-data');
      packed = node ? JSON.parse(node.textContent) : {};
      if (node) node.remove();
    }
    return Object.prototype.hasOwnProperty.call(packed,path) ? packed[path] : '';
  }
  function subtitleUrl(url) {
    var absolute = new URL(url,document.baseURI).href;
    var prefix = new URL('assets/',document.baseURI).href;
    if (absolute.indexOf(prefix) !== 0) return url;
    var data;
    try { data = embedded('assets/' + decodeURIComponent(absolute.slice(prefix.length))); }
    catch (_) { return url; }
    return data ? 'data:text/vtt;base64,' + data : url;
  }
  function publicAddress(value, originOnly) {
    var u = new URL(String(value).trim());
    if (u.protocol !== 'https:' || u.username || u.password || u.search || u.hash ||
        (originOnly && u.pathname !== '/')) {
      throw new Error('Use a public HTTPS address without credentials, parameters or fragments.');
    }
    return originOnly ? u.origin : u.href;
  }

  function resource(value, base) {
    if (!value || typeof value !== 'string') return '';
    try {
      // Only local assets of this package or HTTPS resources from an authorized feed.
      var u = new URL(value, base);
      if (u.username || u.password) return '';
      if (u.protocol === 'https:') return u.href;
      var assets = new URL('assets/', document.baseURI).href;
      if (base === document.baseURI && u.href.indexOf(assets) === 0 &&
          !/[%](2f|5c|2e)|\\/i.test(u.pathname)) return u.href;
    } catch (_) { /* Ignore malformed optional resources. */ }
    return '';
  }

  function readJSON(path) {
    var local = path.indexOf('assets/') === 0;
    var url = local ? path : publicAddress(path);
    return new Promise(function (resolve, reject) {
      function parse(txt) {
        if (txt.length > LIMIT) return reject(new Error('The catalog exceeds 6 MB.'));
        try { resolve(JSON.parse(txt)); }
        catch (_) { reject(new Error('The catalog is not readable JSON.')); }
      }
      function xhrText(getUrl, badStatusMsg, unavailableMsg) {
        var x = new XMLHttpRequest();
        x.open('GET', getUrl, true);
        x.timeout = 12000;
        x.onload = function () {
          if (x.status === 0 || x.status === 200) parse(x.responseText);
          else reject(new Error(badStatusMsg));
        };
        x.onerror = x.ontimeout = function () { reject(new Error(unavailableMsg)); };
        x.send();
      }
      if (local && location.protocol !== 'https:' && location.protocol !== 'http:') {
        var bundled = embedded(path);
        if (bundled) { parse(bundled); return; }
        xhrText(url, 'The bundled catalog could not be opened.', 'The bundled catalog is unavailable.');
        return;
      }
      var AC = typeof window.AbortController === 'function' ? window.AbortController : null;
      if (!AC || typeof fetch !== 'function') {
        xhrText(url, 'Catalog returned HTTP error.', 'Catalog request timed out.');
        return;
      }
      var ac = new AC();
      var timer = setTimeout(function () { ac.abort(); }, 12000);
      fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error',
        cache: 'no-cache', signal: ac.signal }).then(function (r) {
        if (!r.ok) throw new Error('Catalog returned HTTP ' + r.status + '.');
        if (Number(r.headers.get('Content-Length')) > LIMIT) throw new Error('The catalog exceeds 6 MB.');
        return r.text();
      }).then(parse).catch(function (err) {
        if (err.name === 'AbortError') reject(new Error('Catalog request timed out.'));
        else if (err.name === 'TypeError') reject(new Error('Check the connection, HTTPS address and catalog permissions.'));
        else reject(err);
      }).finally(function () { clearTimeout(timer); });
    });
  }
  TV.NetMirrorClient = { readJSON: readJSON, publicAddress: publicAddress, resource: resource, subtitleUrl: subtitleUrl };
})(window.NetMirrorTV);
