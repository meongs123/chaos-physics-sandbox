// Seeded random (mulberry32) plus the live random used by particles.
// Staged screenshots reseed the shared generator so the same seed always
// gives the same frame.
CHAOS.rng = (function () {
  function mulberry32(seed) {
    var a = seed | 0;
    return function () {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var gen = mulberry32((Math.random() * 4294967296) | 0);
  return {
    seed: function (s) { gen = mulberry32(s); },
    next: function () { return gen(); },
    range: function (a, b) { return a + gen() * (b - a); },
    pick: function (arr) { return arr[Math.floor(gen() * arr.length) % arr.length]; },
  };
})();
