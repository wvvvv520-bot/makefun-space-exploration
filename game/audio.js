/* audio.js — tiny synthesized blips via WebAudio. No audio files, no network.
   One job: make discoveries land with a sound. Silent until first input. */
'use strict';

var AudioFX = (function () {
  var ctx = null;
  var enabled = true;

  function ensure() {
    if (ctx) return ctx;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch (e) { ctx = null; }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!enabled) return;
    var ac = ensure();
    if (!ac || ac.state === 'suspended') return;
    try {
      var osc = ac.createOscillator();
      var gain = ac.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ac.currentTime + dur);
      gain.gain.setValueAtTime(vol || 0.08, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      osc.connect(gain);
      gain.connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + dur);
    } catch (e) { /* headless or blocked: stay silent */ }
  }

  return {
    unlock: function () { ensure(); },
    scan: function () { tone(880, 0.35, 'sine', 0.06, 1320); },
    discover: function () { tone(523, 0.12, 'triangle', 0.08); setTimeout(function () { tone(784, 0.18, 'triangle', 0.08); }, 110); },
    mine: function () { tone(220, 0.08, 'square', 0.03, 180); },
    pickup: function () { tone(660, 0.12, 'sine', 0.07, 990); },
    dock: function () { tone(392, 0.15, 'triangle', 0.07); },
    win: function () {
      var notes = [523, 659, 784, 1046];
      for (var i = 0; i < notes.length; i++) {
        (function (f, d) { setTimeout(function () { tone(f, 0.25, 'triangle', 0.09); }, d); })(notes[i], i * 140);
      }
    },
    lose: function () { tone(330, 0.6, 'sawtooth', 0.05, 110); },
    toggle: function () { enabled = !enabled; return enabled; },
  };
})();
