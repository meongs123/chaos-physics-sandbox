// Procedural Web Audio: every sound is synthesized, no audio files.
// HARD REQUIREMENT 3: the AudioContext is created and resumed on the very
// first pointer interaction with the canvas, so explosion and glass-shatter
// sounds work from the first click — no unmute button press is ever needed.
CHAOS.audio = (function () {
  var ctx = null, master = null, muted = false, unlocked = false;
  var firstClickAt = 0;

  function ensure() {
    if (!ctx) {
      try {
        var AC = window.AudioContext || window.webkitAudioContext;
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.5;
        master.connect(ctx.destination);
      } catch (e) { ctx = null; }
    }
    return ctx;
  }

  /** Call on the first pointerdown/keydown: unlocks audio immediately. */
  function unlock() {
    var c = ensure();
    if (!c) return false;
    if (c.state !== 'running') {
      c.resume().catch(function () {});
    }
    if (!unlocked) {
      unlocked = true;
      firstClickAt = Date.now();
      // A short tick proves the path is live on the very first click.
      // resume() is async: only blip once the context is really running,
      // otherwise the proof tick is swallowed silently (RT L-4).
      if (c.state === 'running') blip(660, 0.05, 0.12);
      else c.resume().then(function () { blip(660, 0.05, 0.12); }).catch(function () {});
    }
    return true;
  }

  function noiseBuffer(seconds) {
    var len = Math.floor(ctx.sampleRate * seconds);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i += 1) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function burstNoise(when, dur, filterType, freq, gain) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer(dur + 0.05);
    var f = ctx.createBiquadFilter();
    f.type = filterType; f.frequency.value = freq;
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(when); src.stop(when + dur + 0.05);
  }

  function tone(when, dur, type, from, to, gain) {
    var o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(from, when);
    if (to && to !== from) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), when + dur);
    var g = ctx.createGain();
    g.gain.setValueAtTime(gain, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + dur);
    o.connect(g); g.connect(master);
    o.start(when); o.stop(when + dur + 0.02);
  }

  function ready() { return !!ctx && ctx.state === 'running' && !muted; }
  function blip(freq, dur, gain) {
    if (!ready()) return;
    tone(ctx.currentTime, dur, 'sine', freq, freq, gain || 0.1);
  }

  return {
    unlock: unlock,
    isUnlocked: function () { return unlocked; },
    state: function () { return ctx ? ctx.state : 'none'; },
    setMuted: function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.5; },
    isMuted: function () { return muted; },
    /** Big TNT blast: low sine drop + filtered noise boom. */
    boom: function (power) {
      if (!ready()) return;
      var t = ctx.currentTime, p = Math.min(1, Math.max(0.2, power || 1));
      tone(t, 0.7 * p + 0.3, 'sine', 160, 32, 0.9);
      burstNoise(t, 0.6, 'lowpass', 900, 0.8 * p);
    },
    /** Glass shatter: several short high band-pass sparkles. */
    shatter: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      burstNoise(t, 0.22, 'bandpass', 5200, 0.5);
      burstNoise(t + 0.03, 0.18, 'bandpass', 7400, 0.35);
      burstNoise(t + 0.06, 0.14, 'highpass', 9000, 0.25);
      tone(t, 0.12, 'triangle', 2400, 1400, 0.12);
    },
    /** Wood thud, velocity-scaled. */
    thud: function (v) {
      if (!ready()) return;
      var t = ctx.currentTime, g = Math.min(0.5, 0.08 + v * 0.04);
      tone(t, 0.12, 'sine', 140, 60, g);
      burstNoise(t, 0.08, 'lowpass', 500, g * 0.6);
    },
    clank: function () {
      if (!ready()) return;
      var t = ctx.currentTime;
      tone(t, 0.18, 'square', 620, 300, 0.14);
      burstNoise(t, 0.1, 'bandpass', 2400, 0.2);
    },
    boing: function () {
      if (!ready()) return;
      tone(ctx.currentTime, 0.3, 'sine', 180, 720, 0.25);
    },
    zap: function () {
      if (!ready()) return;
      tone(ctx.currentTime, 0.16, 'sawtooth', 1400, 220, 0.12);
    },
    whoosh: function () {
      if (!ready()) return;
      burstNoise(ctx.currentTime, 0.35, 'bandpass', 900, 0.3);
    },
  };
})();
