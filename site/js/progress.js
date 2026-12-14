/*
  Progress rules and browser storage. Pure functions take a state object and return a new one.
  A main card may open only if day <= min(total, openedPrefix + 1); the first reading of the
  next day extends the contiguous prefix by one. Saved data is re-normalised on every load.
*/
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.HyraxProgress = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var VERSION = 1;
  var STORAGE_KEY = 'hyrax-scrapbook:v1';

  function emptyState() {
    return { v: VERSION, coverOpened: false, opened: [], extrasOpened: [], seenIncidents: [], sound: false, page: null };
  }

  function strings(list) {
    if (!Array.isArray(list)) return [];
    var seen = {};
    return list.filter(function (x) {
      if (typeof x !== 'string' || seen[x]) return false;
      seen[x] = true;
      return true;
    });
  }

  function orderedMain(gift) {
    return gift.mainCards.slice().sort(function (a, b) { return a.day - b.day; });
  }

  function total(gift) { return gift.mainCards.length; }

  function normalize(raw, gift) {
    var state = emptyState();
    if (!raw || typeof raw !== 'object') return state;

    var opened = strings(raw.opened);
    var ids = orderedMain(gift).map(function (c) { return c.id; });
    var prefix = 0;
    while (prefix < ids.length && opened.indexOf(ids[prefix]) !== -1) prefix++;
    state.opened = ids.slice(0, prefix);

    var extraIds = gift.extras.map(function (e) { return e.id; });
    state.extrasOpened = strings(raw.extrasOpened).filter(function (id) { return extraIds.indexOf(id) !== -1; });

    var incidentIds = gift.incidents.map(function (i) { return i.id; });
    state.seenIncidents = strings(raw.seenIncidents).filter(function (id) { return incidentIds.indexOf(id) !== -1; });

    state.coverOpened = raw.coverOpened === true || prefix > 0;
    state.sound = raw.sound === true;
    state.page = typeof raw.page === 'string' ? raw.page : null;
    return state;
  }

  function openedCount(state) { return state.opened.length; }

  function nextDay(state, gift) {
    return state.opened.length < total(gift) ? state.opened.length + 1 : null;
  }

  function canOpenMain(day, state, gift) {
    return typeof day === 'number' && day % 1 === 0 && day >= 1 &&
      day <= Math.min(total(gift), state.opened.length + 1);
  }

  function cardByDay(gift, day) {
    for (var i = 0; i < gift.mainCards.length; i++) if (gift.mainCards[i].day === day) return gift.mainCards[i];
    return null;
  }

  function revealMain(state, day, gift) {
    if (!canOpenMain(day, state, gift)) return { state: state, allowed: false, newly: false };
    if (day === state.opened.length + 1) {
      var next = copy(state);
      next.opened = state.opened.concat(cardByDay(gift, day).id);
      return { state: next, allowed: true, newly: true };
    }
    return { state: state, allowed: true, newly: false };
  }

  function isComplete(state, gift) { return state.opened.length >= total(gift); }

  function extrasUnlocked(state, gift) {
    return gift.extrasPolicy === 'immediate' || isComplete(state, gift);
  }

  function revealExtra(state, id, gift) {
    var exists = gift.extras.some(function (e) { return e.id === id; });
    if (!exists || !extrasUnlocked(state, gift)) return { state: state, allowed: false, newly: false };
    if (state.extrasOpened.indexOf(id) !== -1) return { state: state, allowed: true, newly: false };
    var next = copy(state);
    next.extrasOpened = state.extrasOpened.concat(id);
    return { state: next, allowed: true, newly: true };
  }

  function markIncidentSeen(state, id) {
    if (state.seenIncidents.indexOf(id) !== -1) return state;
    var next = copy(state);
    next.seenIncidents = state.seenIncidents.concat(id);
    return next;
  }

  function reset(state) {
    var next = emptyState();
    next.sound = state.sound;
    return next;
  }

  function copy(state) {
    return {
      v: VERSION,
      coverOpened: state.coverOpened,
      opened: state.opened.slice(),
      extrasOpened: state.extrasOpened.slice(),
      seenIncidents: state.seenIncidents.slice(),
      sound: state.sound,
      page: state.page || null,
    };
  }

  // Storage falls back to memory when localStorage is blocked, full or unavailable.
  function createStore(gift, storage, key) {
    key = key || STORAGE_KEY;
    var memory = null;
    var area = storage;
    if (area === undefined) {
      try { area = typeof window !== 'undefined' ? window.localStorage : null; } catch (e) { area = null; }
    }

    function load() {
      var raw = memory;
      if (area) {
        try {
          var text = area.getItem(key);
          if (text) raw = JSON.parse(text);
        } catch (e) { raw = memory; }
      }
      return normalize(raw, gift);
    }

    function save(state) {
      memory = copy(state);
      if (!area) return false;
      try {
        area.setItem(key, JSON.stringify(memory));
        return true;
      } catch (e) {
        return false;
      }
    }

    return { load: load, save: save, key: key };
  }

  function validateGift(gift) {
    var problems = [];
    var days = gift.mainCards.map(function (c) { return c.day; }).sort(function (a, b) { return a - b; });
    days.forEach(function (d, i) { if (d !== i + 1) problems.push('Main cards must be numbered 1–' + days.length + ' without gaps (found ' + d + ').'); });
    if (gift.mainCards.length !== 12) problems.push('Expected twelve main cards, found ' + gift.mainCards.length + '.');
    var all = gift.mainCards.concat(gift.extras);
    var ids = {};
    all.forEach(function (c) {
      if (ids[c.id]) problems.push('Duplicate card id: ' + c.id);
      ids[c.id] = true;
      if (c.sound && !gift.sounds[c.sound]) problems.push(c.id + ' uses unknown sound "' + c.sound + '".');
    });
    gift.incidents.forEach(function (inc) {
      if (!cardByDay(gift, inc.afterDay)) problems.push('Incident ' + inc.id + ' refers to missing day ' + inc.afterDay + '.');
      if (inc.sound && !gift.sounds[inc.sound]) problems.push('Incident ' + inc.id + ' uses unknown sound "' + inc.sound + '".');
    });
    return problems;
  }

  return {
    VERSION: VERSION,
    STORAGE_KEY: STORAGE_KEY,
    emptyState: emptyState,
    normalize: normalize,
    openedCount: openedCount,
    nextDay: nextDay,
    canOpenMain: canOpenMain,
    cardByDay: cardByDay,
    revealMain: revealMain,
    isComplete: isComplete,
    extrasUnlocked: extrasUnlocked,
    revealExtra: revealExtra,
    markIncidentSeen: markIncidentSeen,
    reset: reset,
    createStore: createStore,
    validateGift: validateGift,
  };
});
