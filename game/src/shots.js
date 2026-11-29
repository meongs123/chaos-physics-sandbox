// Screenshot staging: ?shot=castle|blast|build|ragdoll (&seed=N) plays the
// real rules forward from a fixed seed, steered by a tiny autopilot, then
// freezes the frame — the screenshot is what a short game really looks like
// and the same seed always gives the same frame. Sets window.__shotReady.
CHAOS.shots = (function () {
  var W = CHAOS.config.WORLD;

  function runSteps(game, n) {
    for (var i = 0; i < n; i += 1) CHAOS.world.tick(game);
  }

  function stageShot(game, name, seed) {
    CHAOS.rng.seed(seed || 7);
    var M = window.Matter;
    if (name === 'blast') {
      game.loadPreset('castle');
      runSteps(game, 40);
      // Swing the ball into the left tower, then blow its TNT stash.
      var wb = game.wreckingBalls[0];
      if (wb) {
        M.Body.setPosition(wb.ball, { x: 700, y: 290 });
        M.Body.setVelocity(wb.ball, { x: -14, y: -1 });
      }
      runSteps(game, 45);
      CHAOS.materials.detonate(game, 430, W.groundY - 52, 190, 1.2);
      runSteps(game, 14); // mid-blast: fireball + debris still in the air
      return;
    }
    if (name === 'build') {
      game.loadPreset('empty');
      game.pause();
      // A half-built tower, as if the player just placed it.
      CHAOS.materials.makeBlock(game.world, 'wood', 560, W.groundY - 16, 200, 32);
      CHAOS.materials.makeBlock(game.world, 'wood', 500, W.groundY - 64, 32, 64);
      CHAOS.materials.makeBlock(game.world, 'wood', 620, W.groundY - 64, 32, 64);
      CHAOS.materials.makeBlock(game.world, 'glass', 560, W.groundY - 64, 52, 44);
      CHAOS.materials.makeBlock(game.world, 'wood', 560, W.groundY - 112, 200, 26);
      CHAOS.materials.makeBlock(game.world, 'tnt', 470, W.groundY - 20, 40, 40);
      CHAOS.spawns.makeRagdoll(game, 420, W.groundY - 72);
      game.ghost = { x: 650, y: W.groundY - 150, w: 120, h: 26, label: 'WOOD — release to place', ok: true };
      game.objective = 'BUILD MODE — drag on the grid to place wood, steel, glass, TNT';
      game.snapshotData = CHAOS.snapshot.take(game);
      return;
    }
    if (name === 'ragdoll') {
      game.loadPreset('arena');
      // Launch a ragdoll off the spring, buggy mid-air beside it.
      var doll = game.ragdolls[0];
      if (doll) {
        for (var i = 0; i < doll.parts.length; i += 1) {
          M.Body.setPosition(doll.parts[i], {
            x: doll.parts[i].position.x - 260,
            y: doll.parts[i].position.y - 190,
          });
          M.Body.setVelocity(doll.parts[i], { x: 9, y: -11 });
        }
      }
      var buggy = game.buggies[0];
      if (buggy) {
        // Move the whole buggy together (chassis + wheels keep their offsets).
        M.Body.setPosition(buggy.chassis, { x: 250, y: 280 });
        M.Body.setVelocity(buggy.chassis, { x: 8, y: -3 });
        M.Body.setPosition(buggy.wheels[0], { x: 220, y: 306 });
        M.Body.setVelocity(buggy.wheels[0], { x: 8, y: -3 });
        M.Body.setPosition(buggy.wheels[1], { x: 280, y: 306 });
        M.Body.setVelocity(buggy.wheels[1], { x: 8, y: -3 });
      }
      runSteps(game, 26); // mid-flight: limbs flailing, wheels off the ground
      return;
    }
    // Default: 'castle' — the cover. Wrecking ball mid-swing into the tower.
    game.loadPreset('castle');
    var ball = game.wreckingBalls[0];
    if (ball) {
      // Hurl the ball at the tower on its chain: it arrives mid-swing,
      // chain taut behind it, first blocks already cracking.
      M.Body.setPosition(ball.ball, { x: 700, y: 290 });
      M.Body.setVelocity(ball.ball, { x: -14, y: -1 });
    }
    runSteps(game, 26);
    // A couple of stress breaks for a mid-collapse read, without flattening it.
    var bodies = M.Composite.allBodies(game.world);
    var broke = 0;
    for (var b = 0; b < bodies.length && broke < 3; b += 1) {
      var bd = bodies[b];
      if (bd.plugin.material === 'glass' && bd.position.x > 740 && bd.position.x < 860) {
        CHAOS.materials.breakBody(game, bd);
        broke += 1;
      }
    }
    runSteps(game, 10);
  }

  return { stageShot: stageShot };
})();
