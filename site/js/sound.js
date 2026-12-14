/*
  Opt-in animal sounds, with a quiet song underneath. Nothing plays until the recipient
  switches sounds on, and every play() call happens inside a click/tap/key handler so
  iOS Safari allows it. At most one animal clip plays at a time; muting stops it immediately.
  The song stays low enough that those clips stay in front, and dips further while one plays.
*/
(function (root) {
  'use strict';

  function createSound(sounds, options) {
    options = options || {};
    var enabled = false;
    var elements = {};
    var current = null;
    var broken = {};
    var bed = options.music || null;
    var music = null;
    var musicBroken = false;
    var waitingGesture = false;

    function element(key) {
      if (!elements[key]) {
        var audio = new Audio();
        audio.preload = 'auto';
        audio.addEventListener('error', function () { broken[key] = true; });
        audio.addEventListener('ended', function () {
          if (current === audio) current = null;
          applyMusic();
        });
        audio.src = sounds[key].src;
        elements[key] = audio;
      }
      return elements[key];
    }

    function musicElement() {
      if (music || !bed) return music;
      music = new Audio();
      music.preload = 'auto';
      music.loop = true;
      music.volume = bed.volume;
      music.addEventListener('error', function () { musicBroken = true; });
      music.src = bed.src;
      return music;
    }

    // The bed is the resting level. While an animal clip is going it ducks so the call stays clear.
    function musicVolume() {
      if (current && typeof bed.duck === 'number') return bed.duck;
      return bed.volume;
    }

    function applyMusic() {
      if (music && enabled && !musicBroken) music.volume = musicVolume();
    }

    function waitForGesture() {
      if (waitingGesture || !root.document) return;
      waitingGesture = true;
      function go() {
        root.document.removeEventListener('pointerdown', go, true);
        root.document.removeEventListener('keydown', go, true);
        waitingGesture = false;
        if (enabled) startMusic();
      }
      root.document.addEventListener('pointerdown', go, true);
      root.document.addEventListener('keydown', go, true);
    }

    function startMusic() {
      if (!enabled || !bed || musicBroken) return;
      var audio = musicElement();
      audio.volume = musicVolume();
      var result;
      try { result = audio.play(); }
      catch (e) { waitForGesture(); return; }
      if (result && typeof result.catch === 'function') {
        result.catch(function (err) {
          if (!enabled) return;
          if (err && err.name === 'NotAllowedError') waitForGesture();
        });
      }
    }

    function pauseMusic() {
      if (!music) return;
      try { music.pause(); } catch (e) { /* ignore media errors while stopping */ }
    }

    function stop() {
      if (!current) return;
      try {
        current.pause();
        current.currentTime = 0;
      } catch (e) { /* ignore media errors while stopping */ }
      current = null;
      applyMusic();
    }

    function play(key) {
      if (!enabled || !key || !sounds[key]) return false;
      stop();
      if (broken[key]) {
        if (options.onError) options.onError(key);
        return false;
      }
      var audio = element(key);
      audio.volume = typeof sounds[key].volume === 'number' ? sounds[key].volume : 0.8;
      try { audio.currentTime = 0; } catch (e) { /* not seekable yet */ }
      current = audio;
      applyMusic();
      var result;
      try {
        result = audio.play();
      } catch (e) {
        if (options.onError) options.onError(key, e);
        return false;
      }
      if (result && typeof result.catch === 'function') {
        result.catch(function (err) {
          if (err && err.name === 'AbortError') return;
          if (current === audio) current = null;
          applyMusic();
          if (options.onError) options.onError(key, err);
        });
      }
      return true;
    }

    function setEnabled(on) {
      enabled = !!on;
      if (!enabled) {
        stop();
        pauseMusic();
      } else {
        Object.keys(sounds).forEach(element);
        startMusic();
      }
    }

    return {
      play: play,
      stop: stop,
      setEnabled: setEnabled,
      isEnabled: function () { return enabled; },
    };
  }

  root.HyraxSound = { createSound: createSound };
})(typeof self !== 'undefined' ? self : this);
