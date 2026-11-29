// Goals / objectives module (RT H-3, plan Tugas 4): the measurable loop
// behind "break and improve", drawn as a HUD panel on the canvas so it
// shows up in every screenshot. Three live readouts:
//   (1) CASTLE x% DESTROYED — castle blocks broken or knocked down vs the
//       count at preset load / RESET (the baseline), (2) TNT CHAIN xN —
//       the largest chained detonation seen since load / RESET, (3) the
//       tower goal — "topple both towers — n/2 DOWN" on the castle preset.
// Baseline is re-taken on loadPreset and on RESET, so the meter always
// measures against the exact pre-PLAY state.
CHAOS.goals = (function () {
  var W = CHAOS.config.WORLD;
  var M = window.Matter;

  var state = {
    total: 0, destroyed: 0, pct: 0,
    tntChain: 0, tntBlown: 0,
    towersTotal: 0, towersDown: 0,
    presetId: '',
  };
  var baseline = []; // {id, x, y} of every castle block at baseline time

  function isCastleBlock(b) {
    var m = b.plugin.material;
    return (m === 'wood' || m === 'glass' || m === 'tnt') &&
      !b.isStatic && !b.plugin.debris;
  }

  /** (Re-)take the baseline from the live world: loadPreset + RESET. */
  function init(game) {
    baseline = [];
    var bodies = M.Composite.allBodies(game.world);
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      if (isCastleBlock(b)) baseline.push({ id: b.id, x: b.position.x, y: b.position.y });
    }
    state.total = baseline.length;
    state.tntChain = 0;
    state.tntBlown = 0;
    state.presetId = game.presetId || '';
    compute(game);
  }

  /** A detonation chained `n` further barrels (materials.js detonate). */
  function noteChain(n) {
    if (n > 0) {
      state.tntChain = Math.max(state.tntChain, n + 1);
      state.tntBlown += n;
    }
  }

  function towerOf(x) { return x < W.w / 2 ? 0 : 1; }

  /** Recompute destroyed % + tower status from the live world. */
  function compute(game) {
    var bodies = M.Composite.allBodies(game.world);
    var byId = {};
    for (var i = 0; i < bodies.length; i += 1) byId[bodies[i].id] = bodies[i];
    var destroyed = 0;
    var towerBlocks = [0, 0], towerDown = [0, 0];
    for (var j = 0; j < baseline.length; j += 1) {
      var base = baseline[j];
      var t = towerOf(base.x);
      towerBlocks[t] += 1;
      var b = byId[base.id];
      var gone = !b;
      var fallen = false;
      if (b) {
        // Lying on the ground, or shoved far from where it was built.
        if (b.position.y > W.groundY - 30) fallen = true;
        else if (Math.hypot(b.position.x - base.x, b.position.y - base.y) > 200) fallen = true;
      }
      if (gone || fallen) { destroyed += 1; towerDown[t] += 1; }
    }
    state.destroyed = destroyed;
    state.pct = state.total > 0 ? Math.round(100 * destroyed / state.total) : 0;
    // A tower counts as DOWN when >= 60% of its blocks are gone/fallen.
    // Only clusters with >= 5 blocks count as towers (castle has 2).
    var total = 0, down = 0;
    for (var k = 0; k < 2; k += 1) {
      if (towerBlocks[k] >= 5) {
        total += 1;
        if (towerDown[k] / towerBlocks[k] >= 0.6) down += 1;
      }
    }
    state.towersTotal = total;
    state.towersDown = down;
    return state;
  }

  /** The three panel lines, preset-aware. */
  function lines(game) {
    compute(game);
    var l1 = (state.presetId === 'castle' ? 'CASTLE ' : 'STRUCTURE ') +
      state.pct + '% DESTROYED';
    var l2 = 'TNT CHAIN x' + state.tntChain;
    var l3;
    if (state.presetId === 'castle') {
      l3 = 'GOAL: topple both towers — ' + state.towersDown + '/' +
        Math.max(2, state.towersTotal) + ' DOWN';
    } else if (state.presetId === 'rube') {
      l3 = 'GOAL: chain reaction — ' + state.tntBlown + ' TNT BLOWN';
    } else if (state.presetId === 'arena') {
      l3 = 'GOAL: ragdoll chaos — SCORE ' + (game ? game.score : 0);
    } else {
      l3 = 'GOAL: build anything, then break it';
    }
    return [l1, l2, l3];
  }

  function snapshot(game) {
    compute(game);
    return {
      destroyedPct: state.pct, destroyed: state.destroyed, total: state.total,
      tntChain: state.tntChain, tntBlown: state.tntBlown,
      towersDown: state.towersDown, towersTotal: state.towersTotal,
      presetId: state.presetId,
    };
  }

  return { init: init, noteChain: noteChain, compute: compute, lines: lines, snapshot: snapshot };
})();
