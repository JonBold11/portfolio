/**
 * Seamless navigation between the portfolio layers, so the concierge widget never unloads and a voice
 * conversation continues while the visitor reads another page.
 *
 * Clicks on links to another layer (same origin, /portfolio/ or /portfolio-visual/) fetch that page and swap the
 * head styles and body content in place, keeping elements marked data-concierge-keep and the widget itself.
 * Works on GitHub Pages because both layers share the jonbold11.github.io origin. Back and forward buttons work.
 */
(function () {
  'use strict';
  var LIVE = 'https://jonbold11.github.io';
  var LAYER = /^\/(portfolio|portfolio-visual)\//;
  var ranScripts = {};

  function toLocal(href) {
    var u = new URL(href, location.href);
    if (u.origin === LIVE && location.origin !== LIVE) u = new URL(u.pathname + u.search + u.hash, location.origin);
    return u;
  }

  function isKept(node) {
    return node.nodeType === 1 && (node.hasAttribute('data-concierge-keep') || node.tagName === 'ELEVENLABS-CONVAI');
  }

  function swap(doc) {
    if (window.__cPage) window.__cPage.next(); // retire the old page's timers and listeners
    document.title = doc.title;
    Array.prototype.forEach.call(document.head.querySelectorAll('style, link[rel="stylesheet"]'), function (n) { n.remove(); });
    Array.prototype.forEach.call(doc.head.querySelectorAll('style, link[rel="stylesheet"]'), function (n) {
      document.head.appendChild(document.importNode(n, true));
    });
    Array.prototype.slice.call(document.body.childNodes).forEach(function (n) { if (!isKept(n)) n.remove(); });
    var anchor = document.body.firstChild;
    Array.prototype.slice.call(doc.body.childNodes).forEach(function (n) {
      if (isKept(n) || (n.tagName === 'SCRIPT' && (n.src || '').indexOf('convai-widget') >= 0)) return;
      if (n.tagName === 'SCRIPT') {
        var s = document.createElement('script');
        // Own scope per run, so revisiting a page can redeclare its names; tag its timers to this page.
        s.textContent = '(function(){ if (window.__cPage) window.__cPage.begin(); try {\n' + n.textContent +
          '\n} finally { if (window.__cPage) window.__cPage.end(); } })();';
        document.body.insertBefore(s, anchor);
        return;
      }
      document.body.insertBefore(document.importNode(n, true), anchor);
    });
    Array.prototype.forEach.call(doc.body.attributes, function (a) { document.body.setAttribute(a.name, a.value); });
  }

  function go(url, push) {
    var fetchUrl = url.pathname + (url.search ? url.search + '&' : '?') + 'raw=1';
    return fetch(fetchUrl, { credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.text();
    }).then(function (html) {
      // Change the address first, so the new page's relative links (images, style.css) resolve against it.
      if (push) history.pushState({ concierge: true }, '', url.pathname + url.hash);
      swap(new DOMParser().parseFromString(html, 'text/html'));
      var target = url.hash && document.getElementById(url.hash.slice(1));
      if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
      document.dispatchEvent(new CustomEvent('concierge:navigated', { detail: { path: url.pathname } }));
    }).catch(function () { location.href = url.href; });
  }

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || a.hasAttribute('download')) return;
    var url = toLocal(a.getAttribute('href'));
    if (url.origin !== location.origin || !LAYER.test(url.pathname)) return;
    if (url.pathname === location.pathname) return; // same-page anchor: let the browser scroll
    e.preventDefault();
    go(url, true);
  });

  window.addEventListener('popstate', function () { go(new URL(location.href), false); });
})();
