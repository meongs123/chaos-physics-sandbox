// Particles: dust, sparks, flame, smoke, glass shards, scorch marks and
// floating score popups. Capped at 400 live particles (FIFO recycling) so a
// chain explosion never drops the frame rate.
CHAOS.particles = (function () {
  var MAX = 400;
  var list = [];
  var rng = CHAOS.rng;

  function add(p) {
    if (list.length >= MAX) list.shift();
    list.push(p);
  }
  function burst(x, y, n, color, kind, speed) {
    for (var i = 0; i < n; i += 1) {
      var a = rng.next() * Math.PI * 2;
      var s = (speed || 120) * (0.3 + rng.next() * 0.9);
      add({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0, max: 0.4 + rng.next() * 0.6, size: 2 + rng.next() * 4,
        color: color, kind: kind || 'dust', angle: rng.next() * 6.28,
        spin: rng.range(-6, 6),
      });
    }
  }
  function flame(x, y, n) {
    for (var i = 0; i < n; i += 1) {
      add({
        x: x + rng.range(-6, 6), y: y + rng.range(-4, 4),
        vx: rng.range(-30, 30), vy: rng.range(-160, -60),
        life: 0, max: 0.3 + rng.next() * 0.35, size: 3 + rng.next() * 5,
        color: rng.pick(['#ff9a3c', '#ffc93c', '#ff5a2a']), kind: 'flame',
        angle: 0, spin: 0,
      });
    }
  }
  function smoke(x, y, n) {
    for (var i = 0; i < n; i += 1) {
      add({
        x: x + rng.range(-8, 8), y: y + rng.range(-8, 8),
        vx: rng.range(-15, 15), vy: rng.range(-50, -15),
        life: 0, max: 0.8 + rng.next() * 0.8, size: 6 + rng.next() * 10,
        color: '#5a5a5a', kind: 'smoke', angle: 0, spin: 0,
      });
    }
  }
  function shards(x, y, n) {
    for (var i = 0; i < n; i += 1) {
      var a = rng.next() * Math.PI * 2;
      var s = 90 + rng.next() * 220;
      add({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 60,
        life: 0, max: 0.5 + rng.next() * 0.5, size: 3 + rng.next() * 5,
        color: '#bfeaff', kind: 'shard', angle: rng.next() * 6.28,
        spin: rng.range(-12, 12),
      });
    }
  }
  function splinters(x, y, n, color) {
    for (var i = 0; i < n; i += 1) {
      var a = rng.next() * Math.PI * 2;
      var s = 60 + rng.next() * 180;
      add({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 50,
        life: 0, max: 0.5 + rng.next() * 0.6, size: 3 + rng.next() * 6,
        color: color, kind: 'splinter', angle: rng.next() * 6.28,
        spin: rng.range(-10, 10),
      });
    }
  }
  function popup(x, y, text, color) {
    add({
      x: x, y: y, vx: 0, vy: -46, life: 0, max: 1.1, size: 20,
      color: color || '#ffc93c', kind: 'popup', text: text, angle: 0, spin: 0,
    });
  }
  function scorch(x, y, r) {
    add({
      x: x, y: y, vx: 0, vy: 0, life: 0, max: 3.5, size: r,
      color: 'rgba(20,12,6,0.55)', kind: 'scorch', angle: 0, spin: 0,
    });
  }

  function step(dt) {
    for (var i = list.length - 1; i >= 0; i -= 1) {
      var p = list[i];
      p.life += dt;
      if (p.life >= p.max) { list.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.angle += p.spin * dt;
      if (p.kind === 'dust' || p.kind === 'smoke') { p.vy -= 26 * dt; p.vx *= 0.98; }
      else if (p.kind === 'flame') { p.vy -= 60 * dt; }
      else if (p.kind === 'shard' || p.kind === 'splinter') { p.vy += 520 * dt; }
    }
  }
  function clear() { list.length = 0; }
  return {
    list: list, burst: burst, flame: flame, smoke: smoke, shards: shards,
    splinters: splinters, popup: popup, scorch: scorch, step: step, clear: clear,
  };
})();
