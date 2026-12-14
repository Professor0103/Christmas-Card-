(function () {
  'use strict';

  var gift = window.HYRAX_GIFT;
  var credits = window.HYRAX_CREDITS || [];
  var P = window.HyraxProgress;
  if (!gift || !P || !window.HyraxIncidents || !window.HyraxSound) return;

  var doc = document;
  var html = doc.documentElement;
  var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var spreadQuery = window.matchMedia('(min-width: 900px) and (min-aspect-ratio: 6/5)');

  var problems = P.validateGift(gift);
  if (problems.length && window.console) console.warn('12 days of Hyrax: please check js/content.js\n- ' + problems.join('\n- '));

  var mainCards = gift.mainCards.slice().sort(function (a, b) { return a.day - b.day; });
  var store = P.createStore(gift);
  var state = store.load();
  var scheduler = window.HyraxIncidents.createScheduler(gift);
  var sound = window.HyraxSound.createSound(gift.sounds, { onError: soundFailed, music: gift.music });
  sound.setEnabled(state.sound);
  var scene = window.HyraxScene ? window.HyraxScene.create(gift) : null;
  if (!scene) scene = { sync: function () {}, reveal: function () {}, turn: function () {}, hello: function () {} };

  // The book, front to back.
  var sequence = [{ type: 'title', id: 'title' }]
    .concat(mainCards.map(function (c) { return { type: 'main', id: c.id, card: c }; }))
    .concat(gift.extras.map(function (e) { return { type: 'extra', id: e.id, card: e }; }))
    .concat([{ type: 'end', id: 'end' }]);

  var book = byId('book');
  var pages = byId('pages');
  var leftSlot = byId('page-left');
  var rightSlot = byId('page-right');
  var cover = byId('cover');
  var coverFront = q('.cover-face--front');
  var openButton = byId('open-scrapbook');
  var prevButton = byId('nav-prev');
  var nextButton = byId('nav-next');
  var contents = byId('contents');
  var contentsToggle = byId('contents-toggle');

  var current = 0;
  var turning = null;
  var visitor = null;
  var visitorTimer = 0;
  var statusTimer = 0;
  var contentsItems = {};

  // ------------------------------------------------------------------ helpers

  function byId(id) { return doc.getElementById(id); }
  function q(sel, root) { return (root || doc).querySelector(sel); }
  function qa(sel, root) { return Array.prototype.slice.call((root || doc).querySelectorAll(sel)); }
  function save() { store.save(state); }
  function spread() { return spreadQuery.matches; }
  function animated() { return !reducedMotion.matches; }

  function el(tag, attrs, children) {
    var node = doc.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v === true ? '' : v);
    });
    [].concat(children === undefined ? [] : children).forEach(function (c) {
      if (c === null || c === undefined || c === false) return;
      node.appendChild(typeof c === 'string' ? doc.createTextNode(c) : c);
    });
    return node;
  }

  function svg(markup) {
    var holder = doc.createElement('span');
    holder.innerHTML = markup;
    return holder.firstChild;
  }

  function icon(id, cls) {
    return svg('<svg class="icon ' + (cls || '') + '" aria-hidden="true" focusable="false"><use href="#' + id + '"/></svg>');
  }

  function image(src, w, h, cls, alt) {
    var img = el('img', { class: cls, src: src, width: w, height: h, alt: alt || '', decoding: 'async' });
    img.addEventListener('error', function () {
      if (img.parentNode && img.parentNode.classList) img.parentNode.classList.add('art__piece--missing');
    });
    return img;
  }

  function focusQuietly(node) {
    if (!node) return;
    try { node.focus({ preventScroll: true }); } catch (e) { node.focus(); }
  }

  function announce(message) {
    var region = byId('announcer');
    region.textContent = '';
    window.setTimeout(function () { region.textContent = message; }, 60);
  }

  function setInert(node, on) {
    if (on) { node.setAttribute('inert', ''); node.setAttribute('aria-hidden', 'true'); }
    else { node.removeAttribute('inert'); node.removeAttribute('aria-hidden'); }
  }

  // --------------------------------------------------------------- artwork

  var SPEAKER =
    '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<path d="M3.5 9.4h3.3L11.6 5.5v13L6.8 14.6H3.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>' +
    '<path class="icon-waves" d="M15 9.1c1.3 1.7 1.3 4.1 0 5.8M17.8 6.8c2.5 3 2.5 7.4 0 10.4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '<path class="icon-mute" d="M15.6 9.6l4.8 4.8M20.4 9.6l-4.8 4.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
    '</svg>';

  var PENCIL_CIRCLE =
    '<svg class="pencil-mark pencil-mark--circle" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
    '<path d="M55 5C26 2 8 26 10 54c2 28 24 43 47 40 26-4 37-28 32-52C85 18 66 6 40 10" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>';

  function buildArt(art) {
    var root = el('span', { class: 'art art--' + art.kind });
    var source = art.kind === 'collage' ? art.base : art;
    var piece = el('span', { class: 'art__piece' });
    piece.style.setProperty('--ratio', (source.w / source.h).toFixed(4));
    piece.style.setProperty('--tilt', (art.tilt || 0) + 'deg');
    piece.appendChild(image(source.src, source.w, source.h, 'art__img', art.alt));
    if (art.kind === 'collage') {
      art.layers.forEach(function (layer) {
        var img = image(layer.src, layer.w, layer.h, 'art__layer', '');
        img.style.left = layer.x + '%';
        img.style.top = layer.y + '%';
        img.style.width = layer.width + '%';
        img.style.setProperty('--tilt', (layer.tilt || 0) + 'deg');
        piece.appendChild(img);
      });
    }
    (art.tape || []).forEach(function (pos) {
      piece.appendChild(el('span', { class: 'tape tape--' + pos, 'aria-hidden': 'true' }));
    });
    if (art.mark === 'circle') piece.appendChild(svg(PENCIL_CIRCLE));
    root.appendChild(piece);
    if (art.stamp) root.appendChild(el('span', { class: 'stamp art__stamp', 'aria-hidden': 'true', text: art.stamp }));
    return root;
  }

  // ------------------------------------------------------------ page content

  function numberLabel(page) {
    var c = page.card;
    return page.type === 'main'
      ? el('p', { class: 'no-label' }, ['No.', el('b', { text: String(c.day) })])
      : el('p', { class: 'no-label' }, ['Extra', el('b', { text: c.label })]);
  }

  function species(card, cls) {
    var second = [];
    if (card.common) second.push(el('span', { class: 'species__common', text: card.common }));
    if (card.name) second.push(el('span', { class: 'species__name', text: (card.common ? ' ' : '') + '‘' + card.name + '’' }));
    return el('div', { class: 'species ' + cls }, [
      el('span', { class: 'species__latin', text: card.latin }),
      second.length ? el('span', null, second) : null,
    ]);
  }

  function noteBody(page) {
    var text = page.card.note;
    var body = el('div', { class: 'note-body' });
    if (!text || !String(text).trim()) {
      body.appendChild(el('p', { class: 'note-placeholder', text: 'Note not written yet.' }));
      return body;
    }
    String(text).replace(/\r\n?/g, '\n').trim().split(/\n\s*\n/).forEach(function (para) {
      body.appendChild(el('p', { text: para }));
    });
    return body;
  }

  function replayButton(card) {
    if (!card.sound || !gift.sounds[card.sound]) return null;
    var button = el('button', { type: 'button', class: 'link-button replay', 'data-sound': card.sound, hidden: !state.sound });
    button.appendChild(svg(SPEAKER));
    button.appendChild(doc.createTextNode('Play again'));
    return button;
  }

  function heading(text, cls) {
    return el('h2', { class: cls || 'page-title', tabindex: '-1', text: text });
  }

  function plate(page) {
    var c = page.card;
    return el('div', { class: 'plate' }, [
      el('div', { class: 'plate__no' }, [numberLabel(page)]),
      el('figure', { class: 'plate__art' }, [buildArt(c.art)]),
      el('div', null, [
        species(c, 'plate__species'),
        c.art.caption ? el('p', { class: 'plate__caption', text: c.art.caption }) : null,
      ]),
    ]);
  }

  function notePage(page) {
    return el('div', { class: 'note-page' }, [
      page.type === 'extra' ? el('p', { class: 'note-page__kicker', text: gift.extrasTitle }) : null,
      heading(page.card.title),
      noteBody(page),
      replayButton(page.card),
    ]);
  }

  function singlePage(page) {
    var c = page.card;
    return el('div', { class: 'single' }, [
      el('div', { class: 'single__head' }, [numberLabel(page), species(c, 'single__species')]),
      el('figure', { class: 'single__art' }, [buildArt(c.art)]),
      c.art.caption ? el('p', { class: 'single__caption', text: c.art.caption }) : null,
      page.type === 'extra' ? el('p', { class: 'note-page__kicker', text: gift.extrasTitle }) : null,
      heading(c.title),
      noteBody(page),
      replayButton(c),
    ]);
  }

  function titlePage() {
    var title = el('h2', { class: 'title-page__title', tabindex: '-1' }, [
      el('span', { class: 'title-a', text: '12 days of' }),
      el('span', { class: 'title-b', text: 'Hyrax' }),
      el('span', { class: 'title-c', text: '(and extras)' }),
    ]);
    return el('div', { class: 'title-page' }, [
      image('assets/illustrations/hyrax-woodcut-1835.webp', 780, 687, 'title-page__engraving', ''),
      title,
      gift.greeting ? el('p', { class: 'title-page__greeting', text: gift.greeting }) : null,
      gift.instruction ? el('p', { class: 'title-page__instruction', text: gift.instruction }) : null,
      icon('i-holly', 'title-page__holly'),
    ]);
  }

  function creditsBlock() {
    var block = el('div', { class: 'credits' }, [heading('Credits', 'credits__title')]);
    credits.forEach(function (group) {
      var ul = el('ul');
      group.items.forEach(function (item) {
        var li = el('li', null, [el('span', { class: 'credits__what', text: item.what }), ' — ' + item.who + '. ']);
        li.appendChild(item.licenceUrl ? el('a', { href: item.licenceUrl, rel: 'noreferrer', target: '_blank', text: item.licence }) : doc.createTextNode(item.licence));
        if (item.source) {
          li.appendChild(doc.createTextNode(', '));
          li.appendChild(el('a', { href: item.source, rel: 'noreferrer', target: '_blank', text: 'source' }));
        }
        if (item.changes) li.appendChild(doc.createTextNode(' (' + item.changes + ')'));
        ul.appendChild(li);
      });
      block.appendChild(el('div', { class: 'credits__group' }, [el('h3', { text: group.group }), ul]));
    });
    return block;
  }

  function endActions() {
    return el('div', { class: 'end-page__actions' }, [
      el('button', { type: 'button', class: 'link-button', 'data-action': 'reset', text: 'Start again' }),
    ]);
  }

  function endLeft() {
    return el('div', { class: 'end-page end-page--vignette' }, [
      image('assets/illustrations/hyrax-woodcut-1835.webp', 780, 687, 'end-page__woodcut', ''),
      icon('i-holly', 'title-page__holly'),
      gift.signOff ? el('p', { class: 'sign-off', text: gift.signOff }) : null,
    ]);
  }

  function endRight() {
    return el('div', { class: 'end-page' }, [creditsBlock(), endActions()]);
  }

  function endSingle() {
    return el('div', { class: 'end-page single' }, [
      icon('i-holly', 'title-page__holly'),
      gift.signOff ? el('p', { class: 'sign-off', text: gift.signOff }) : null,
      creditsBlock(),
      endActions(),
    ]);
  }

  function content(page, side) {
    if (page.type === 'title') return side === 'left' ? null : titlePage();
    if (page.type === 'end') return side === 'left' ? endLeft() : side === 'right' ? endRight() : endSingle();
    if (side === 'left') return plate(page);
    if (side === 'right') return notePage(page);
    return singlePage(page);
  }

  function wrap(node) { return node ? el('div', { class: 'page__inner' }, [node]) : null; }

  // `settled` pages appear already popped up: they replace a leaf that has just shown the pop.
  function fill(slot, page, side, settled) {
    slot.textContent = '';
    var inner = wrap(content(page, side));
    slot.classList.toggle('is-endpaper', !inner);
    if (!inner) return;
    if (settled) inner.classList.add('is-settled');
    slot.appendChild(inner);
  }

  function renderPages() {
    var page = sequence[current];
    if (spread()) {
      fill(leftSlot, page, 'left');
      fill(rightSlot, page, 'right');
    } else {
      leftSlot.textContent = '';
      fill(rightSlot, page, 'single');
    }
  }

  function pageHeading() {
    return q('.page-title, .title-page__title, .credits__title', rightSlot);
  }

  // -------------------------------------------------------------- page turn

  function face(side, which, inner, sourceInner) {
    var node = el('div', { class: 'paper paper--' + side + ' leaf__face leaf__face--' + which });
    if (inner) {
      // The face is only on screen for the turn. Waiting on decode leaves it blank, and the page behind shows through.
      qa('img', inner).forEach(function (img) { img.decoding = 'sync'; });
      node.appendChild(inner);
    }
    node.appendChild(el('span', { class: 'leaf__shade' }));
    if (inner && sourceInner) node._scroll = sourceInner.scrollTop;
    return node;
  }

  function cloneSlot(slot) {
    var inner = slot.querySelector('.page__inner');
    if (!inner) return null;
    var copy = inner.cloneNode(true);
    copy.classList.add('is-settled');
    // An async-decoded clone paints blank for a few frames, right when the leaf lifts.
    qa('img', copy).forEach(function (img) { img.decoding = 'sync'; });
    return copy;
  }

  function finishTurn() { if (turning) turning(); }

  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }

  // The leaf's angle about the spine and its opacity at points along a turn (0 to 1). A single
  // page has nowhere to land on the left, so it fades as it passes edge-on.
  var POSES = {
    spreadForward: [{ at: 0, angle: 0, opacity: 1 }, { at: 1, angle: -180, opacity: 1 }],
    spreadBack: [{ at: 0, angle: -180, opacity: 1 }, { at: 1, angle: 0, opacity: 1 }],
    singleForward: [{ at: 0, angle: 0, opacity: 1 }, { at: 0.55, angle: -62, opacity: 1 }, { at: 1, angle: -100, opacity: 0 }],
    singleBack: [{ at: 0, angle: -100, opacity: 0 }, { at: 0.45, angle: -62, opacity: 1 }, { at: 1, angle: 0, opacity: 1 }],
  };

  function posesFor(direction) {
    return POSES[(spread() ? 'spread' : 'single') + (direction > 0 ? 'Forward' : 'Back')];
  }

  // The paper darkens as it stands up off the page.
  function poseAt(poses, p) {
    var i = 1;
    while (i < poses.length - 1 && p > poses[i].at) i++;
    var a = poses[i - 1];
    var b = poses[i];
    var k = clamp((p - a.at) / (b.at - a.at), 0, 1);
    return { angle: a.angle + (b.angle - a.angle) * k, opacity: a.opacity + (b.opacity - a.opacity) * k, shade: 1 - Math.abs(2 * p - 1) };
  }

  function progressAtAngle(poses, angle) {
    for (var i = 1; i < poses.length; i++) {
      var a = poses[i - 1];
      var b = poses[i];
      if ((angle - a.angle) * (angle - b.angle) <= 0) return a.at + (b.at - a.at) * (angle - a.angle) / (b.angle - a.angle);
    }
    return 0;
  }

  // Keyframes for the leaf and its shading over part of a turn, in either direction.
  function stretch(poses, from, to) {
    var points = [from, to];
    poses.concat({ at: 0.5 }).forEach(function (pose) {
      if ((pose.at - from) * (pose.at - to) < 0) points.push(pose.at);
    });
    points.sort(function (x, y) { return (x - y) * (to - from); });
    var frames = { leaf: [], shade: [] };
    // Animating opacity, even while it stays fully opaque, flattens the leaf and the back of
    // the page never appears — the old page shows through on the left instead.
    var fades = poses.some(function (pose) { return pose.opacity < 1; });
    points.forEach(function (p, i) {
      var pose = poseAt(poses, p);
      var offset = to === from ? i / (points.length - 1) : (p - from) / (to - from);
      var frame = { transform: 'rotateY(' + pose.angle + 'deg)', offset: offset };
      if (fades) frame.opacity = pose.opacity;
      frames.leaf.push(frame);
      frames.shade.push({ opacity: pose.shade, offset: offset });
    });
    return frames;
  }

  function setPose(node, shades, pose) {
    node.style.transform = 'rotateY(' + pose.angle + 'deg)';
    node.style.opacity = pose.opacity;
    shades.forEach(function (s) { s.style.opacity = pose.shade; });
  }

  // Sets a slot's page aside, so it can be put back if a turn is abandoned.
  function keep(slot) {
    var nodes = Array.prototype.slice.call(slot.childNodes);
    var endpaper = slot.classList.contains('is-endpaper');
    var inner = slot.querySelector('.page__inner');
    var scroll = inner ? inner.scrollTop : 0;
    return function () {
      slot.textContent = '';
      nodes.forEach(function (n) { slot.appendChild(n); });
      slot.classList.toggle('is-endpaper', endpaper);
      if (inner) { inner.classList.add('is-settled'); inner.scrollTop = scroll; }
    };
  }

  // Puts a page in a slot as the settled one a leaf reveals. `inner` may be null (an endpaper).
  function seat(slot, inner) {
    slot.textContent = '';
    slot.classList.toggle('is-endpaper', !inner);
    if (!inner) return;
    inner.classList.add('is-settled');
    qa('img', inner).forEach(function (img) { img.decoding = 'sync'; });
    slot.appendChild(inner);
  }

  // Lays the destination out beneath a leaf carrying the page being turned. Nothing is committed:
  // `undo` puts the open page back. A leaf held in the hand keeps its pop-ups flat until let go.
  function makeTurn(target, direction, held) {
    var leaf = el('div', { class: 'leaf', 'aria-hidden': 'true', inert: true });
    var arriving = null;
    var holds = [];
    var restore = [];
    var land = null;

    // Park the destination in the slot now, under a flat copy of the page that's still showing.
    // The copy is removed when the leaf lands, so the reveal is a page that has already painted.
    // An empty slot has nothing to hide behind, so the leaf's own copy is moved across at the end.
    function shelter(slot, side, pageSide, leafCopy) {
      if (!slot.querySelector('.page__inner')) { land = { slot: slot, inner: leafCopy }; return; }
      var source = slot.querySelector('.page__inner');
      var scroll = source ? source.scrollTop : 0;
      var old = cloneSlot(slot);
      seat(slot, wrap(content(target, pageSide)));
      var hold = el('div', { class: 'paper paper--' + side + ' leaf-hold', 'aria-hidden': 'true' });
      if (old) hold.appendChild(old);
      slot.appendChild(hold);
      var inner = hold.querySelector('.page__inner');
      if (inner) inner.scrollTop = scroll;
      holds.push(hold);
    }

    if (spread()) {
      if (direction > 0) {
        arriving = wrap(content(target, 'left'));
        leaf.appendChild(face('right', 'front', cloneSlot(rightSlot), rightSlot.querySelector('.page__inner')));
        leaf.appendChild(face('left', 'back', arriving));
        restore.push(keep(rightSlot), keep(leftSlot));
        shelter(leftSlot, 'left', 'left', arriving);
        fill(rightSlot, target, 'right');
      } else {
        arriving = wrap(content(target, 'right'));
        leaf.appendChild(face('right', 'front', arriving));
        leaf.appendChild(face('left', 'back', cloneSlot(leftSlot), leftSlot.querySelector('.page__inner')));
        restore.push(keep(leftSlot), keep(rightSlot));
        shelter(rightSlot, 'right', 'right', arriving);
        fill(leftSlot, target, 'left');
      }
    } else if (direction > 0) {
      leaf.appendChild(face('right', 'front', cloneSlot(rightSlot), rightSlot.querySelector('.page__inner')));
      restore.push(keep(rightSlot));
      fill(rightSlot, target, 'single');
    } else {
      arriving = wrap(content(target, 'single'));
      leaf.appendChild(face('right', 'front', arriving));
      land = { slot: rightSlot, inner: arriving };
    }
    if (arriving && held) arriving.classList.add('is-settled');

    var duration = spread() ? 620 : 520;
    var poses = posesFor(direction);
    // Art on the leaf pops up as it lands, finishing just before the real page replaces it.
    leaf.style.setProperty('--pop-delay', Math.round(duration * 0.3) + 'ms');
    leaf.style.setProperty('--pop-dur', Math.round(duration * 0.66) + 'ms');
    var shades = qa('.leaf__shade', leaf);
    setPose(leaf, shades, poseAt(poses, 0));
    pages.appendChild(leaf);
    qa('.leaf__face', leaf).forEach(function (f) {
      var inner = f.querySelector('.page__inner');
      if (inner && f._scroll) inner.scrollTop = f._scroll;
    });

    var dropHolds = function () {
      holds.forEach(function (hold) { if (hold.parentNode) hold.parentNode.removeChild(hold); });
    };
    var remove = function () {
      // Drop the stand-in while the leaf still covers it, then the leaf. The page already
      // painted underneath is what's left, so the old page never gets a frame to itself.
      dropHolds();
      if (leaf.parentNode) leaf.parentNode.removeChild(leaf);
    };
    return {
      leaf: leaf,
      shades: shades,
      poses: poses,
      arriving: arriving,
      duration: duration,
      after: function () {
        if (land) seat(land.slot, land.inner);
      },
      remove: remove,
      undo: function () { remove(); restore.forEach(function (putBack) { putBack(); }); },
    };
  }

  // Plays a turn through: from the start, or from wherever the reader let go of the page.
  function turn(direction, done, held) {
    if (!animated() || html.getAttribute('data-view') !== 'book') {
      if (held) held.turn.remove();
      renderPages();
      done();
      return;
    }

    var t = held ? held.turn : makeTurn(sequence[current], direction, false);
    var from = held ? held.at : 0;
    var duration = held ? Math.max(180, Math.round(t.duration * (1 - from))) : t.duration;
    var timing = {
      duration: duration,
      easing: held ? 'cubic-bezier(0.25, 0.6, 0.35, 1)' : 'cubic-bezier(0.45, 0.05, 0.3, 1)',
      fill: 'forwards',
    };
    if (held && t.arriving) {
      t.leaf.style.setProperty('--pop-delay', Math.round(duration * 0.1) + 'ms');
      t.leaf.style.setProperty('--pop-dur', Math.round(duration * 0.85) + 'ms');
      t.arriving.classList.remove('is-settled');
    }

    var frames = stretch(t.poses, from, 1);
    var anim = t.leaf.animate(frames.leaf, timing);
    var shades = t.shades.map(function (s) { return s.animate(frames.shade, timing); });

    var finished = false;
    var complete = function () {
      if (finished) return;
      finished = true;
      turning = null;
      // Cancelling first snaps the leaf back to where the turn started, and the page it
      // had covered — the old left page, turning forward — flashes through for a frame.
      setPose(t.leaf, t.shades, poseAt(t.poses, 1));
      anim.cancel();
      shades.forEach(function (s) { s.cancel(); });
      t.after();
      t.remove();
      done();
    };
    anim.onfinish = complete;
    turning = complete;
  }

  // A page let go of before halfway falls back where it was.
  function settle(node, shades, poses, p, then) {
    var frames = stretch(poses, p, 0);
    var timing = { duration: Math.max(140, Math.round(460 * p)), easing: 'cubic-bezier(0.3, 0.5, 0.4, 1)', fill: 'forwards' };
    var anims = [node.animate(frames.leaf, timing)].concat(shades.map(function (s) { return s.animate(frames.shade, timing); }));
    var ended = false;
    var end = function () {
      if (ended) return;
      ended = true;
      if (turning === end) turning = null;
      setPose(node, shades, poseAt(poses, 0));
      anims.forEach(function (a) { a.cancel(); });
      then();
    };
    anims[0].onfinish = end;
    turning = end;
  }

  // ------------------------------------------------------------- navigation

  function shortName(page) {
    if (page.type === 'title') return 'Start';
    if (page.type === 'main') return 'Day ' + page.card.day;
    if (page.type === 'extra') return 'Extra ' + page.card.label;
    return 'Credits';
  }

  function longName(page) {
    if (page.type === 'title') return gift.title;
    if (page.type === 'main') return 'Day ' + page.card.day + ': ' + page.card.title;
    if (page.type === 'extra') return 'Extra ' + page.card.label + ': ' + page.card.title;
    return 'Credits';
  }

  function reachable(index) {
    var page = sequence[index];
    if (!page) return false;
    if (page.type === 'title') return true;
    if (page.type === 'main') return P.canOpenMain(page.card.day, state, gift);
    if (page.type === 'extra') return P.extrasUnlocked(state, gift);
    return P.isComplete(state, gift);
  }

  function seen(page) {
    if (page.type === 'main') return state.opened.indexOf(page.id) !== -1;
    if (page.type === 'extra') return state.extrasOpened.indexOf(page.id) !== -1;
    if (page.type === 'end') return P.isComplete(state, gift);
    return true;
  }

  function restoreIndex() {
    for (var i = 0; i < sequence.length; i++) {
      if (sequence[i].id === state.page) return seen(sequence[i]) && reachable(i) ? i : 0;
    }
    return 0;
  }

  function setNavButton(button, index, dir) {
    var page = sequence[index];
    var show = !!page && reachable(index);
    button.hidden = !show;
    if (!show) return;
    button.textContent = '';
    var label = el('span', { class: 'page-btn__label', text: shortName(page) });
    if (dir < 0) { button.appendChild(icon('i-arrow-left')); button.appendChild(label); }
    else { button.appendChild(label); button.appendChild(icon('i-arrow-right')); }
    button.setAttribute('aria-label', (dir < 0 ? 'Previous: ' : 'Next: ') + longName(page));
  }

  function buildContents() {
    var days = byId('contents-days');
    var extras = byId('contents-extras');
    sequence.forEach(function (page, index) {
      if (page.type !== 'main' && page.type !== 'extra') return;
      var button = el('button', { type: 'button', class: 'contents-item', text: page.type === 'main' ? String(page.card.day) : page.card.label });
      button.addEventListener('click', function () {
        closeContents();
        go(index);
      });
      (page.type === 'main' ? days : extras).appendChild(el('li', null, [button]));
      contentsItems[page.id] = button;
    });
    if (!gift.extras.length) extras.hidden = true;
  }

  function renderNav() {
    setNavButton(prevButton, current - 1, -1);
    setNavButton(nextButton, current + 1, 1);
    pages.classList.toggle('no-next', nextButton.hidden);

    var frontier = P.nextDay(state, gift);
    sequence.forEach(function (page, index) {
      var button = contentsItems[page.id];
      if (!button) return;
      var open = reachable(index);
      button.disabled = !open;
      button.classList.toggle('is-next', page.type === 'main' && page.card.day === frontier);
      if (index === current) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
      var label = page.type === 'main' ? 'Day ' + page.card.day : 'Extra ' + page.card.label;
      if (!open) label += page.type === 'main' ? ', after day ' + (page.card.day - 1) : ', after day ' + mainCards.length;
      button.setAttribute('aria-label', label);
    });

    var page = sequence[current];
    contentsToggle.textContent = page.type === 'main' ? page.card.day + ' / ' + mainCards.length : 'Contents';
    contentsToggle.setAttribute('aria-label', 'Contents, ' + state.opened.length + ' of ' + mainCards.length + ' opened');

    q('[data-status]').textContent = P.isComplete(state, gift) ? gift.completion : '';
  }

  function openContents() {
    contents.classList.add('is-open');
    contentsToggle.setAttribute('aria-expanded', 'true');
    var target = q('[aria-current="page"]', contents) || q('.contents-item:not(:disabled)', contents);
    focusQuietly(target);
  }

  function closeContents() {
    if (!contents.classList.contains('is-open')) return;
    contents.classList.remove('is-open');
    contentsToggle.setAttribute('aria-expanded', 'false');
  }

  // Every way of leaving a page (next, previous, contents, close) passes through here,
  // so Rambo's scheduled interruption is checked exactly once per move.
  function leaving() {
    var page = sequence[current];
    if (page.type !== 'main') return null;
    var incident = scheduler.consume(page.card.day, state);
    if (incident) state = P.markIncidentSeen(state, incident.id);
    return incident;
  }

  // `held` is a turn the reader has already started by hand: { turn, at }.
  function go(index, held) {
    finishTurn();
    if (index === current || !reachable(index)) {
      if (held) held.turn.undo();
      return;
    }
    var target = sequence[index];

    rightSlot.classList.remove('is-beckoning');
    removeVisitor();
    var incident = leaving();
    var reveal = null;
    if (target.type === 'main') reveal = P.revealMain(state, target.card.day, gift);
    else if (target.type === 'extra') reveal = P.revealExtra(state, target.id, gift);
    if (reveal && reveal.newly) state = reveal.state;
    if (target.type === 'main') scheduler.onReveal(target.card.day, !!(reveal && reveal.newly), state);
    state.page = target.id;
    save();

    if (incident) sound.play(incident.sound);
    else if (target.card) sound.play(target.card.sound);

    var focused = doc.activeElement;
    var direction = index > current ? 1 : -1;
    scene.turn(direction);
    if (target.type === 'main' && reveal && reveal.newly) scene.reveal(target.card.day, state);
    current = index;
    renderNav();
    announce(longName(target) + (incident ? '. ' + incident.caption : ''));

    var lostFocus = !focused || focused === doc.body || focused.hidden || focused.offsetParent === null || pages.contains(focused);
    turn(direction, function () {
      if (incident) showVisitor(incident, spread() ? 'plate' : 'inline');
      if (lostFocus) focusQuietly(pageHeading());
    }, held);
  }

  function next() { go(current + 1); }
  function prev() { go(current - 1); }

  // ------------------------------------------------------------ cover/book

  function openBook() {
    finishTurn();
    removeVisitor();
    current = restoreIndex();
    state.coverOpened = true;
    state.page = sequence[current].id;
    save();
    renderPages();
    renderNav();
    html.setAttribute('data-view', 'book');
    setInert(cover, true);
    setInert(pages, false);
    // The title page's corner lifts once, as if under a thumb, to show the pages can be handled.
    rightSlot.classList.toggle('is-beckoning', current === 0);
    focusQuietly(pageHeading());
    scene.hello();
  }

  function closeBook() {
    finishTurn();
    closeContents();
    removeVisitor();
    rightSlot.classList.remove('is-beckoning');
    var incident = leaving();
    save();
    if (incident) sound.play(incident.sound);
    html.setAttribute('data-view', 'cover');
    setInert(pages, true);
    setInert(cover, false);
    focusQuietly(openButton);
    if (incident) {
      announce(incident.caption);
      visitorTimer = window.setTimeout(function () { showVisitor(incident, 'cover'); }, animated() ? 640 : 0);
    }
  }

  function resetScrapbook() {
    if (!window.confirm('Start again from day 1?')) return;
    removeVisitor();
    scheduler.clear();
    state = P.reset(state);
    save();
    scene.sync(state);
    current = 0;
    renderNav();
    html.setAttribute('data-view', 'cover');
    setInert(pages, true);
    setInert(cover, false);
    renderPages();
    focusQuietly(openButton);
  }

  // ------------------------------------------------------------------ sound

  function renderSoundToggles() {
    qa('[data-sound-toggle]').forEach(function (button) {
      if (!button.firstChild) {
        button.innerHTML = SPEAKER + '<span class="sound-toggle__label">Animal sounds</span><span class="sound-toggle__state" aria-hidden="true"></span>';
        button.addEventListener('click', toggleSound);
      }
      button.setAttribute('aria-pressed', state.sound ? 'true' : 'false');
      q('.sound-toggle__state', button).textContent = state.sound ? 'on' : 'off';
    });
    qa('.replay', pages).forEach(function (button) { button.hidden = !state.sound; });
  }

  function toggleSound() {
    state.sound = !state.sound;
    save();
    sound.setEnabled(state.sound);
    renderSoundToggles();
    if (state.sound && gift.soundCheck) sound.play(gift.soundCheck);
  }

  function soundFailed() {
    var status = q('[data-status]');
    var previous = P.isComplete(state, gift) ? gift.completion : '';
    status.textContent = 'Sound unavailable';
    window.clearTimeout(statusTimer);
    statusTimer = window.setTimeout(function () { status.textContent = previous; }, 4000);
  }

  // ------------------------------------------------------------------ Rambo

  function showVisitor(incident, where) {
    removeVisitor();
    var rambo = image(incident.art.src, incident.art.w, incident.art.h, 'visitor__rambo', '');
    var slip = el('span', { class: 'slip', 'aria-hidden': 'true' }, [el('span', { class: 'stamp', text: incident.caption })]);
    var shoo = el('button', { type: 'button', class: 'btn btn--small visitor__shoo', text: 'Shoo Rambo' });
    var parts;
    var knocked = null;

    if (where === 'inline') {
      var scrap = el('div', { class: 'visitor-scrap visitor--' + incident.treatment }, [
        el('span', { class: 'tape tape--top', 'aria-hidden': 'true' }),
        el('span', { class: 'visitor-scrap__window', 'aria-hidden': 'true' }, [rambo]),
        slip,
        shoo,
      ]);
      var host = q('.single', rightSlot) || q('.page__inner > *', rightSlot);
      var art = host && q('.single__art', host);
      var anchor = art && art.nextElementSibling && art.nextElementSibling.classList.contains('single__caption') ? art.nextElementSibling : art;
      if (anchor) anchor.parentNode.insertBefore(scrap, anchor.nextSibling);
      else if (host) host.insertBefore(scrap, host.firstChild);
      if (incident.treatment === 'headbutt') knocked = art;
      parts = [scrap];
    } else {
      var target = where === 'cover' ? coverFront : leftSlot;
      var layer = el('div', { class: 'visitor-art visitor--' + incident.treatment + (where === 'cover' ? ' visitor-art--cover' : ''), 'aria-hidden': 'true' }, [rambo, slip]);
      target.appendChild(layer);
      target.appendChild(shoo);
      if (incident.treatment === 'headbutt') knocked = where === 'cover' ? q('.book__photo') : q('.plate__art', leftSlot);
      parts = [layer, shoo];
    }

    if (knocked) knocked.classList.add('is-knocked');
    shoo.addEventListener('click', shooVisitor);
    visitor = { parts: parts, knocked: knocked };
  }

  function removeVisitor() {
    window.clearTimeout(visitorTimer);
    if (!visitor) return;
    visitor.parts.forEach(function (p) { if (p.parentNode) p.parentNode.removeChild(p); });
    if (visitor.knocked) visitor.knocked.classList.remove('is-knocked');
    visitor = null;
  }

  function shooVisitor() {
    if (!visitor) return;
    var gone = visitor;
    visitor = null;
    var hadFocus = gone.parts.some(function (p) { return p.contains(doc.activeElement); });
    gone.parts.forEach(function (p) { p.classList.add('visitor-leaving'); });
    if (gone.knocked) gone.knocked.classList.remove('is-knocked');
    window.setTimeout(function () {
      gone.parts.forEach(function (p) { if (p.parentNode) p.parentNode.removeChild(p); });
    }, animated() ? 280 : 0);
    if (hadFocus) focusQuietly(html.getAttribute('data-view') === 'book' ? pageHeading() : openButton);
  }

  // ---------------------------------------------------------------- by hand

  // The book handles like paper. Tap the right-hand page to turn forward and the left to turn
  // back (back from the first page closes the book), or take hold of a page or the cover and
  // drag it over: let go past halfway, or with a flick, and it turns; otherwise it falls back.
  var hand = null;
  var swallowClick = false;

  function untouchable(target) {
    return !!target.closest('a, button, input, textarea, select, label, summary');
  }

  // Which way a press at x would turn the open book. On a single page the left third goes back.
  function sideAt(x) {
    var r = rightSlot.getBoundingClientRect();
    return x < r.left + (spread() ? 0 : r.width * 0.3) ? -1 : 1;
  }

  function flip(direction) {
    if (direction > 0) { if (!nextButton.hidden) next(); }
    else if (current === 0) closeBook();
    else if (!prevButton.hidden) prev();
  }

  // Maps the hand's x to progress through the turn, keeping the paper under the finger: a leaf
  // swinging about the spine has its edge at cos(angle) of where it was taken hold of.
  function tracker(direction, x0, poses) {
    var r = rightSlot.getBoundingClientRect();
    var spine = r.left;
    var w = r.width;
    if (spread()) {
      var reach = x0 - spine;
      if (Math.abs(reach) < w * 0.3) reach = w * 0.3 * direction;
      return function (x) { return Math.acos(clamp((x - spine) / reach, -1, 1)) / Math.PI; };
    }
    if (direction > 0) {
      var arm = Math.max(x0 - spine, w * 0.3);
      return function (x) { return progressAtAngle(poses, -Math.acos(clamp((x - spine) / arm, 0, 1)) * 180 / Math.PI); };
    }
    var pull = Math.max(spine + w - x0, w * 0.4);
    return function (x) { return clamp((x - x0) / pull, 0, 1); };
  }

  // Takes hold of whatever turns that way from where the hand is, or returns null.
  function grab(h, direction, x) {
    var kind;
    if (h.view === 'cover') {
      if (direction < 0) return null;
      kind = 'open';
    } else {
      if (spread() && h.side !== direction) return null;
      if (direction < 0 && current === 0) kind = 'close';
      else if (reachable(current + direction)) kind = 'page';
      else return null;
    }

    var poses = posesFor(direction);
    var held = { direction: direction, p: 0, track: tracker(direction, x, poses) };

    if (!animated()) {
      held.show = held.cancel = function () {};
      held.commit = function () { if (kind === 'open') openBook(); else flip(direction); };
      return held;
    }

    rightSlot.classList.remove('is-beckoning');
    if (kind === 'page') {
      removeVisitor();
      var t = makeTurn(sequence[current + direction], direction, true);
      held.show = function (p) { setPose(t.leaf, t.shades, poseAt(poses, p)); };
      held.commit = function (p) { go(current + direction, { turn: t, at: p }); };
      held.cancel = function (p) { settle(t.leaf, t.shades, poses, p, t.undo); };
      held.drop = t.undo;
    } else {
      var release = function () {
        ['transition', 'transform', 'opacity', 'visibility', 'zIndex'].forEach(function (k) { cover.style[k] = ''; });
      };
      held.show = function (p) {
        var pose = poseAt(poses, p);
        cover.style.transition = 'none';
        cover.style.visibility = 'visible';
        cover.style.zIndex = '10';
        cover.style.transform = 'rotateY(' + pose.angle + 'deg)';
        cover.style.opacity = pose.opacity;
      };
      // The stylesheet's own transition carries the cover the rest of the way.
      held.commit = function () { release(); if (kind === 'open') openBook(); else closeBook(); };
      held.cancel = function (p) { settle(cover, [], poses, p, release); };
      held.drop = release;
    }
    // A button, key or resize while something is held puts it straight back.
    held.interrupt = function () { turning = null; letGoOf(); held.drop(); };
    turning = held.interrupt;
    return held;
  }

  function letGoOf() {
    hand = null;
    book.classList.remove('is-handling');
  }

  function onPress(e) {
    swallowClick = false;
    if (hand || !e.isPrimary || e.button !== 0) return;
    var view = html.getAttribute('data-view');
    if (!(view === 'cover' ? cover : pages).contains(e.target) || untouchable(e.target)) return;
    hand = { id: e.pointerId, view: view, x: e.clientX, y: e.clientY, side: sideAt(e.clientX), lastX: e.clientX, lastT: e.timeStamp, v: 0, held: null };
  }

  function onDrag(e) {
    if (!hand || e.pointerId !== hand.id) return;
    var dt = e.timeStamp - hand.lastT;
    if (dt > 0) hand.v = hand.v * 0.4 + 0.6 * (e.clientX - hand.lastX) / dt;
    hand.lastX = e.clientX;
    hand.lastT = e.timeStamp;
    if (!hand.held) {
      var dx = e.clientX - hand.x;
      var dy = e.clientY - hand.y;
      if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { hand = null; return; }
      if (Math.abs(dx) < 10 || turning) return;
      hand.held = grab(hand, dx < 0 ? 1 : -1, e.clientX);
      if (!hand.held) { hand = null; return; }
      book.classList.add('is-handling');
      try { book.setPointerCapture(e.pointerId); } catch (err) { /* the pointer is already gone */ }
    }
    hand.held.p = hand.held.track(e.clientX);
    hand.held.show(hand.held.p);
  }

  function onRelease(e) {
    if (!hand || e.pointerId !== hand.id) return;
    var h = hand;
    letGoOf();
    if (!h.held) return;
    swallowClick = true;
    var held = h.held;
    if (turning === held.interrupt) turning = null;
    var flick = e.timeStamp - h.lastT > 90 ? 0 : -h.v * held.direction;
    var half = spread() ? 0.5 : 0.4;
    if (e.type === 'pointerup' && (flick > 0.35 || (held.p >= half && flick > -0.35))) held.commit(held.p);
    else held.cancel(held.p);
  }

  // ----------------------------------------------------------------- events

  openButton.addEventListener('click', openBook);
  // Tapping the cover opens it too; the button stays the keyboard and screen-reader control.
  cover.addEventListener('click', function (e) {
    if (html.getAttribute('data-view') !== 'cover' || e.target.closest('.visitor__shoo')) return;
    openBook();
  });
  byId('close-book').addEventListener('click', closeBook);
  prevButton.addEventListener('click', prev);
  nextButton.addEventListener('click', next);

  contentsToggle.addEventListener('click', function () {
    if (contents.classList.contains('is-open')) closeContents();
    else openContents();
  });
  doc.addEventListener('click', function (e) {
    if (contents.classList.contains('is-open') && !e.target.closest('.contents-wrap')) closeContents();
  });

  pages.addEventListener('click', function (e) {
    var replay = e.target.closest('.replay');
    if (replay) { sound.play(replay.getAttribute('data-sound')); return; }
    if (e.target.closest('[data-action="reset"]')) { resetScrapbook(); return; }
    if (html.getAttribute('data-view') !== 'book' || contents.classList.contains('is-open') || untouchable(e.target)) return;
    flip(sideAt(e.clientX));
  });

  doc.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && contents.classList.contains('is-open')) {
      closeContents();
      focusQuietly(contentsToggle);
      return;
    }
    if (html.getAttribute('data-view') !== 'book' || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    if (e.key === 'ArrowRight' && !nextButton.hidden) { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft' && !prevButton.hidden) { e.preventDefault(); prev(); }
  });

  book.addEventListener('pointerdown', onPress);
  book.addEventListener('pointermove', onDrag);
  book.addEventListener('pointerup', onRelease);
  book.addEventListener('pointercancel', onRelease);
  // A drag that ends over the paper isn't also a tap.
  book.addEventListener('click', function (e) {
    if (!swallowClick || !e.detail) return;
    swallowClick = false;
    e.stopPropagation();
  }, true);
  book.addEventListener('dragstart', function (e) { e.preventDefault(); });
  rightSlot.addEventListener('animationend', function (e) {
    if (e.animationName === 'corner-peek') rightSlot.classList.remove('is-beckoning');
  });

  var onLayoutChange = function () {
    finishTurn();
    removeVisitor();
    renderPages();
  };
  if (spreadQuery.addEventListener) spreadQuery.addEventListener('change', onLayoutChange);
  else spreadQuery.addListener(onLayoutChange);

  // ------------------------------------------------------------------ start

  html.classList.add('no-anim');
  if (gift.coverSubtitle) { var sub = q('[data-cover-subtitle]'); sub.textContent = gift.coverSubtitle; sub.hidden = false; }
  if (gift.coverInscription) { var ins = q('[data-cover-inscription]'); ins.textContent = gift.coverInscription; ins.hidden = false; }

  buildContents();
  renderSoundToggles();

  if (state.coverOpened) {
    current = restoreIndex();
    html.setAttribute('data-view', 'book');
    setInert(cover, true);
  } else {
    current = 0;
    html.setAttribute('data-view', 'cover');
    setInert(pages, true);
  }
  renderPages();
  renderNav();
  scene.sync(state);

  window.requestAnimationFrame(function () {
    window.requestAnimationFrame(function () { html.classList.remove('no-anim'); });
  });

  window.addEventListener('load', function () {
    gift.incidents.forEach(function (inc) { var img = new Image(); img.src = inc.art.src; });
  });
})();
