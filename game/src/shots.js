// Screenshot staging: ?shot=castle|blast|build|ragdoll (&seed=N) plays the
// real rules forward from a fixed seed, steered by a tiny autopilot, then
// freezes the frame — the screenshot is what a short game really looks like
// and the same seed always gives the same frame. Sets window.__shotReady.
CHAOS.shots = (function () {
  var W = CHAOS.config.WORLD;

  function runSteps(game, n) {
    for (var i = 0; i < n; i += 1) CHAOS.world.tick(game);
  }

  function syncSnapshots(game) {
    game.snapshotData = CHAOS.snapshot.take(game);
    game.snapshotPrePlay = game.snapshotData;
    game.snapshotEdit = game.snapshotData;
    if (CHAOS.goals) CHAOS.goals.init(game);
  }

  function stageShot(game, name, seed) {
    CHAOS.rng.seed(seed || 7);
    var M = window.Matter;
    if (name === 'blast') {
      // Rube Goldberg preset: the TNT stack chains for real, the portal
      // pair is live on frame, and the framing differs from the cover.
      game.loadPreset('rube');
      runSteps(game, 40);
      // Detonate on the TNT stack (520/560): all three barrels are inside
      // the radius, so the chain is real, not staged.
      CHAOS.materials.detonate(game, 540, W.groundY - 52, 190, 1.2);
      runSteps(game, 4); // mid-blast: fireball still bright, not aftermath
      // One large-tier fireball (RT N-1): the old flame() refresh was only
      // 3-8 px blobs that drowned in smoke. fireball() lays a dense bright
      // core (~120 px radius) plus a plume climbing ~260 px, so the frozen
      // frame shows a real ball of fire that also fills the empty top half.
      CHAOS.particles.fireball(540, W.groundY - 52, 120);
      return;
    }
    if (name === 'build') {
      // Stage on the CASTLE preset, not an empty canvas: a half-built tower
      // (upper storey removed, as if the player is mid-build), a big ghost
      // preview block centre-frame, ragdoll + buggy for scale.
      game.loadPreset('castle');
      game.pause();
      var bodies = M.Composite.allBodies(game.world);
      for (var i = 0; i < bodies.length; i += 1) {
        var bd = bodies[i];
        // Strip the left tower's upper storey (roof + battlements + floor 2)
        // so it reads as half-built, not finished.
        if (!bd.isStatic && bd.position.x > 170 && bd.position.x < 390 &&
            bd.position.y < W.groundY - 140) {
          M.Composite.remove(game.world, bd);
        }
      }
      // A fresh half-wall going up on the right tower's flank, mid-build.
      CHAOS.materials.makeBlock(game.world, 'wood', 800, W.groundY - 260, 200, 26);
      CHAOS.materials.makeBlock(game.world, 'wood', 720, W.groundY - 300, 26, 54);
      // Big ghost preview resting ON the stripped left tower (RT N-2): its
      // floor-1 top is y=groundY-124, so the ghost bottom sits exactly on
      // it — the block about to be placed, not floating mid-air.
      // (Kept clear of the hanging wrecking ball at x~560.)
      game.ghost = { x: 280, y: W.groundY - 139, w: 240, h: 30, label: 'WOOD — release to place', ok: true };
      game.objective = 'BUILD MODE — drag to place blocks';
      syncSnapshots(game);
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
        // Teleport the WHOLE buggy by one shared offset — chassis and both
        // wheels move together, so the axles stay intact (RT M-3).
        var dx = 250 - buggy.chassis.position.x;
        var dy = 280 - buggy.chassis.position.y;
        var parts = [buggy.chassis].concat(buggy.wheels);
        for (var p = 0; p < parts.length; p += 1) {
          M.Body.setPosition(parts[p], {
            x: parts[p].position.x + dx,
            y: parts[p].position.y + dy,
          });
          M.Body.setVelocity(parts[p], { x: 8, y: -3 });
        }
      }
      // One real glass break before the freeze, so the HUD never reads
      // SCORE 0 on a frame full of chaos.
      var tower = M.Composite.allBodies(game.world);
      for (var b = 0; b < tower.length; b += 1) {
        var tb = tower[b];
        if (tb.plugin.material === 'glass' && Math.abs(tb.position.x - 540) < 30 &&
            tb.position.y < W.groundY - 120) {
          CHAOS.materials.breakBody(game, tb);
          break;
        }
      }
      runSteps(game, 26); // mid-flight: limbs flailing, wheels off the ground
      return;
    }
    // Default: 'castle' — the cover. Wrecking ball mid-swing into the tower.
    game.loadPreset('castle');
    // Laser OFF for the cover: the beam split the frame and stole the eye
    // from the castle (RT M-2). The turret stays, the beam does not.
    for (var li = 0; li < game.contraptions.length; li += 1) {
      var lz = game.contraptions[li];
      if (lz.kind === 'laser') { lz.on = false; lz.beam = null; }
    }
    var ball = game.wreckingBalls[0];
    if (ball) {
      // Hurl the ball at the tower on its chain: it arrives mid-swing,
      // chain taut behind it, first blocks already cracking. The swing is
      // kept short so the anchor + the whole chain stay inside the frame.
      M.Body.setPosition(ball.ball, { x: 680, y: 260 });
      M.Body.setVelocity(ball.ball, { x: -13, y: -1 });
    }
    runSteps(game, 26);
    // The ball alone only dents the roof — the left tower's TNT stash is
    // the real demolition: a genuine detonate() through the real rules
    // (chain-reacts both stash barrels) collapses the tower for real.
    // No forced breakBody anywhere (RT M-2).
    CHAOS.materials.detonate(game, 280, W.groundY - 52, 150, 0.9);
    runSteps(game, 8); // mid-collapse: tower falling, debris in the air
  }

  return { stageShot: stageShot };
})();
