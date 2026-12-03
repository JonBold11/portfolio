/**
 * Loaded in <head>, before the page's own scripts. Lets layer-nav.js swap pages without a reload:
 * - each page's timers, animation frames, and window/document listeners are tagged with a page generation;
 *   after a swap, callbacks from the old page stop running (they're skipped, and intervals are cleared);
 * - page scripts run inside their own function scope, so a revisited page can declare the same names again.
 * Only code that runs while a page script is executing is tagged, so the concierge widget is never affected.
 * The page calls __cPage.end() after its own scripts (layer-nav.js does this for swapped-in pages).
 */
(function () {
  'use strict';
  var W = window, cur = null;
  var page = W.__cPage = { gen: 1 };
  function guard(fn, args) {
    var g = cur;
    if (g === null || typeof fn !== 'function') return fn;
    return function () {
      if (g !== page.gen) return;
      var prev = cur; cur = g;
      try { return fn.apply(this, args && args.length ? args : arguments); } finally { cur = prev; }
    };
  }
  var si = W.setInterval, st = W.setTimeout, raf = W.requestAnimationFrame, ci = W.clearInterval;
  W.setInterval = function (fn, ms) {
    var args = [].slice.call(arguments, 2), g = cur, id;
    if (g === null || typeof fn !== 'function') return si.apply(W, arguments);
    id = si.call(W, function () {
      if (g !== page.gen) { ci.call(W, id); return; }
      var prev = cur; cur = g;
      try { fn.apply(W, args); } finally { cur = prev; }
    }, ms);
    return id;
  };
  W.setTimeout = function (fn, ms) { return st.call(W, guard(fn, [].slice.call(arguments, 2)), ms); };
  if (raf) W.requestAnimationFrame = function (fn) { return raf.call(W, guard(fn)); };
  [W, document].forEach(function (target) {
    var add = target.addEventListener;
    target.addEventListener = function (type, fn, opts) { return add.call(target, type, guard(fn), opts); };
  });
  page.begin = function () { cur = page.gen; };
  page.end = function () { cur = null; };
  page.next = function () { page.gen++; cur = null; };
  page.begin(); // the initial page's own scripts follow in the body
})();
