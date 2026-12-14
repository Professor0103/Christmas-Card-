/*
  The pop-up landscape behind the book: paper snow, animals peeking out of the scenery and
  a constellation that gains one star for each day opened. Decorative only — nothing here
  can change progress, and every motion is switched off by the reduced-motion setting.
*/
(function (root) {
  'use strict';

  var SVGNS = 'http://www.w3.org/2000/svg';
  // A hyrax in profile, nose first. Stars join up in this order, one per day.
  var STARS = [[22, 96, 5], [46, 68, 4.5], [70, 50, 5.5], [96, 58, 4], [134, 40, 6.5], [176, 46, 5],
    [210, 76, 6], [198, 118, 4.5], [150, 126, 4], [86, 124, 4.5], [56, 112, 4], [34, 106, 4.5]];
  var EYE = [50, 84, 3];
  var ROOMY = 180;

  function create(gift) {
    var doc = document;
    var scene = doc.getElementById('scene');
    var noop = { sync: function () {}, reveal: function () {}, turn: function () {}, hello: function () {} };
    if (!scene || !gift) return noop;

    var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
    var days = gift.mainCards.slice().sort(function (a, b) { return a.day - b.day; });
    var count = Math.min(STARS.length, days.length);
    var rambo = days.filter(function (c) { return c.name === 'Rambo'; })[0];
    var pans = Array.prototype.slice.call(scene.querySelectorAll('.scene__pan'));
    var snow = doc.getElementById('snow');
    var stars = [];
    var lines = [];
    var eye = null;
    var helloTimer = 0;

    function moving() { return !reduced.matches; }

    function svgEl(tag, attrs) {
      var node = doc.createElementNS(SVGNS, tag);
      Object.keys(attrs || {}).forEach(function (k) { node.setAttribute(k, attrs[k]); });
      return node;
    }

    function star(x, y, r, cls) {
      var g = svgEl('g', { class: 'cstar' + (cls ? ' ' + cls : ''), transform: 'translate(' + x + ' ' + y + ')' });
      g.appendChild(svgEl('circle', { class: 'cstar__ghost', r: '1.3' }));
      g.appendChild(svgEl('circle', { class: 'cstar__ring', r: String(r + 3) }));
      var glyph = svgEl('g', { class: 'cstar__glyph' });
      glyph.appendChild(svgEl('use', { href: '#cs-star', transform: 'scale(' + r + ')' }));
      g.appendChild(glyph);
      return g;
    }

    function buildConstellation() {
      var svg = svgEl('svg', { class: 'constellation', viewBox: '0 0 240 150', 'aria-hidden': 'true', focusable: 'false' });
      var defs = svgEl('defs');
      defs.appendChild(svgEl('path', { id: 'cs-star', d: 'M0-1L.22-.22 1 0 .22.22 0 1-.22.22-1 0-.22-.22Z' }));
      svg.appendChild(defs);
      var lineGroup = svgEl('g', { class: 'constellation__lines' });
      var starGroup = svgEl('g', { class: 'constellation__stars' });
      for (var i = 0; i < count; i++) {
        var a = STARS[i], b = STARS[(i + 1) % count];
        var line = svgEl('line', { class: 'cline', x1: a[0], y1: a[1], x2: b[0], y2: b[1] });
        lineGroup.appendChild(line);
        lines.push(line);
        var s = star(a[0], a[1], a[2]);
        s.style.setProperty('--twinkle-delay', (-((i * 1.37) % 6)).toFixed(2) + 's');
        starGroup.appendChild(s);
        stars.push(s);
      }
      eye = star(EYE[0], EYE[1], EYE[2], 'cstar--eye');
      starGroup.appendChild(eye);
      svg.appendChild(lineGroup);
      svg.appendChild(starGroup);
      var moon = scene.querySelector('.scene__moon');
      scene.insertBefore(svg, moon ? moon.nextSibling : scene.firstChild);
    }

    function makeSnow() {
      if (!snow) return;
      var wide = window.innerWidth;
      var total = wide < 600 ? 10 : wide < 1100 ? 16 : 22;
      var frag = doc.createDocumentFragment();
      for (var i = 0; i < total; i++) {
        var paperStar = i % 4 === 3;
        var size = paperStar ? 9 + Math.random() * 6 : 3 + Math.random() * 5;
        var duration = 16 + Math.random() * 14;
        var flake = doc.createElement('i');
        flake.className = 'flake' + (paperStar ? ' flake--star' : '');
        flake.style.cssText =
          '--x:' + (Math.random() * 100).toFixed(1) + '%;' +
          '--size:' + size.toFixed(1) + 'px;' +
          '--fall:' + duration.toFixed(1) + 's;' +
          '--start:' + (-Math.random() * duration).toFixed(1) + 's;' +
          '--drift:' + ((Math.random() - 0.5) * 120).toFixed(0) + 'px;' +
          '--alpha:' + (0.7 + Math.random() * 0.3).toFixed(2);
        var inner = doc.createElement('b');
        if (paperStar) inner.innerHTML = '<svg viewBox="-10 -10 20 20" focusable="false"><use href="#i-flake"/></svg>';
        flake.appendChild(inner);
        frag.appendChild(flake);
      }
      snow.appendChild(frag);
    }

    // Wide margins hold the constellation beside the book; otherwise it sits in the top bar.
    function measure() {
      var book = doc.getElementById('book');
      var margin = book ? (window.innerWidth - book.offsetWidth) / 2 : 0;
      scene.classList.toggle('is-roomy', margin >= ROOMY);
    }

    function followPointer() {
      var frame = 0, x = 0, y = 0;
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse' || !moving()) return;
        x = (e.clientX / window.innerWidth) * 2 - 1;
        y = (e.clientY / window.innerHeight) * 2 - 1;
        if (frame) return;
        frame = window.requestAnimationFrame(function () {
          frame = 0;
          scene.style.setProperty('--px', x.toFixed(3));
          scene.style.setProperty('--py', y.toFixed(3));
        });
      }, { passive: true });
    }

    function sync(state) {
      var opened = Math.min(state.opened.length, count);
      var complete = opened >= count;
      stars.forEach(function (s, i) { s.classList.toggle('is-lit', i < opened); });
      lines.forEach(function (l, i) { l.classList.toggle('is-on', i < count - 1 ? i + 1 < opened : complete); });
      eye.classList.toggle('is-lit', complete);
      scene.classList.toggle('is-complete', complete);
      scene.classList.toggle('has-rambo', !!rambo && state.opened.indexOf(rambo.id) !== -1);
    }

    function flash(node) {
      if (!node || !moving()) return;
      node.classList.remove('is-new');
      void node.getBoundingClientRect();
      node.classList.add('is-new');
      window.setTimeout(function () { node.classList.remove('is-new'); }, 1400);
    }

    function shootingStar() {
      if (!moving()) return;
      var streak = doc.createElement('span');
      streak.className = 'shooting-star';
      streak.addEventListener('animationend', function () { if (streak.parentNode) streak.parentNode.removeChild(streak); });
      scene.appendChild(streak);
    }

    // A newly opened day pricks its star into the sky.
    function reveal(day, state) {
      sync(state);
      flash(stars[day - 1]);
      if (state.opened.length >= count && day === count) {
        flash(eye);
        shootingStar();
      }
    }

    // Turning a page gives the paper scenery a little nudge and the snow a gust.
    function turn(direction) {
      if (!moving() || !Element.prototype.animate) return;
      var options = { duration: 1300, easing: 'cubic-bezier(0.3, 0, 0.25, 1)', composite: 'add' };
      pans.forEach(function (pan, i) {
        var shift = -direction * (i + 1) * 7;
        pan.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + shift + 'px)', offset: 0.35 }, { transform: 'translateX(0)' }], options);
      });
      if (snow) {
        snow.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(' + (-direction * 44) + 'px)', offset: 0.3 }, { transform: 'translateX(0)' }],
          { duration: 1700, easing: 'cubic-bezier(0.2, 0, 0.2, 1)', composite: 'add' });
      }
    }

    // Opening the book brings everyone up for a look.
    function hello() {
      if (!moving()) return;
      window.clearTimeout(helloTimer);
      scene.classList.remove('is-hello');
      void scene.offsetWidth;
      scene.classList.add('is-hello');
      helloTimer = window.setTimeout(function () { scene.classList.remove('is-hello'); }, 3600);
    }

    buildConstellation();
    makeSnow();
    measure();
    var pending = 0;
    window.addEventListener('resize', function () {
      if (pending) return;
      pending = window.requestAnimationFrame(function () { pending = 0; measure(); });
    });
    if (finePointer.matches) followPointer();

    return { sync: sync, reveal: reveal, turn: turn, hello: hello };
  }

  root.HyraxScene = { create: create };
})(typeof self !== 'undefined' ? self : this);
