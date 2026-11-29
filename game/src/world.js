// World: the Matter engine, fixed-timestep loop, collision damage, score
// and combo, shake / hit-stop, culling, and the snapshot hooks behind
// PLAY / PAUSE / RESET. Nothing here draws — see render.js.
CHAOS.world = (function () {
  var M = window.Matter;
  var cfg = CHAOS.config;
  var STEP = cfg.STEP;

  function createGame(canvas) {
    var engine = M.Engine.create({
      positionIterations: 8,
      velocityIterations: 6,
      constraintIterations: 4,
    });
    engine.gravity.y = 1;
    var game = {
      engine: engine, world: engine.world, canvas: canvas,
      playing: false, timeScale: 1, gravity: 1,
      score: 0, combo: 1, comboTimer: 0, tick: 0,
      shakeMag: 0, hitStopUntil: 0,
      contraptions: [], ragdolls: [], buggies: [], wreckingBalls: [],
      ghost: null, objective: '', presetId: 'castle',
      mouseConstraint: null, mouse: null,
      snapshotData: null, snapshotPrePlay: null, snapshotEdit: null,
      pendingBreaks: [], pendingBooms: [],
      snapOn: true, lastBreakTick: -999,
    };
    CHAOS.game = game;

    // --- collision listeners: damage + stress (collisionStart & Active) ---
    M.Events.on(engine, 'collisionStart', function (ev) {
      for (var i = 0; i < ev.pairs.length; i += 1) {
        var pair = ev.pairs[i];
        var a = pair.bodyA, b = pair.bodyB;
        var rel = Math.hypot(a.velocity.x - b.velocity.x, a.velocity.y - b.velocity.y);
        handleImpact(game, a, b, rel);
        handleImpact(game, b, a, rel);
        if (a.plugin.spring || b.plugin.spring) {
          var other = a.plugin.spring ? b : a;
          M.Body.setVelocity(other, { x: other.velocity.x, y: Math.min(other.velocity.y, -13) });
          CHAOS.audio.boing();
          game.shake(4);
        }
      }
    });
    M.Events.on(engine, 'collisionActive', function (ev) {
      for (var i = 0; i < ev.pairs.length; i += 1) {
        var pair = ev.pairs[i];
        var a = pair.bodyA, b = pair.bodyB;
        if (a.plugin.conveyor && !b.isStatic) CHAOS.contraptions.conveyorPush(game, a, b);
        else if (b.plugin.conveyor && !a.isStatic) CHAOS.contraptions.conveyorPush(game, b, a);
      }
    });

    /** Composite.clear also drops the MouseConstraint's inner constraint;
     *  put it back after every clear (preset load, RESET, clear-all). */
    game.readdMouseConstraint = function () {
      if (!game.mouseConstraint) return;
      var cons = M.Composite.allConstraints(game.world);
      if (cons.indexOf(game.mouseConstraint.constraint) < 0) {
        M.Composite.add(game.world, game.mouseConstraint);
      }
    };

    game.queueBreak = function (body, cause) {
      if (body && !body.plugin.queuedBreak) {
        body.plugin.queuedBreak = true;
        game.pendingBreaks.push(body);
      }
    };
    game.queueBoom = function (x, y, r, p) { game.pendingBooms.push({ x: x, y: y, r: r, p: p }); };
    game.shake = function (mag) { game.shakeMag = Math.min(22, game.shakeMag + mag); };
    game.hitStop = function (ms) { game.hitStopUntil = performance.now() + ms; };
    game.addScore = function (points, x, y) {
      if (game.tick - game.lastBreakTick < 120) game.combo = Math.min(8, game.combo + 1);
      else game.combo = 1;
      game.lastBreakTick = game.tick;
      game.comboTimer = 120;
      var total = points * game.combo;
      game.score += total;
      // Cap floating popups so a chain reaction stays readable.
      var popups = 0;
      for (var i = 0; i < CHAOS.particles.list.length; i += 1) {
        if (CHAOS.particles.list[i].kind === 'popup') popups += 1;
      }
      if (popups < 3) CHAOS.particles.popup(x, y - 20, '+' + total + (game.combo > 1 ? ' x' + game.combo : ''), '#ffc93c');
      if (window.CHAOS.ui) window.CHAOS.ui.refreshScore();
    };
    game.cullDebris = function () {
      var bodies = M.Composite.allBodies(game.world);
      var debris = [];
      for (var i = 0; i < bodies.length; i += 1) if (bodies[i].plugin.debris) debris.push(bodies[i]);
      while (debris.length > 90) M.Composite.remove(game.world, debris.shift());
    };

    game.loadPreset = function (id) {
      var def = null;
      for (var i = 0; i < CHAOS.presets.ALL.length; i += 1) {
        if (CHAOS.presets.ALL[i].id === id) def = CHAOS.presets.ALL[i];
      }
      if (!def) def = CHAOS.presets.ALL[0];
      M.Composite.clear(game.world, false, true);
      game.contraptions.length = 0;
      game.ragdolls.length = 0;
      game.buggies.length = 0;
      game.wreckingBalls.length = 0;
      CHAOS.particles.clear();
      game.score = 0; game.combo = 1; game.tick = 0;
      game.presetId = def.id;
      def.build(game);
      if (CHAOS.goals) CHAOS.goals.init(game);
      // The fresh preset is both the edit state and the pre-PLAY state.
      game.snapshotData = CHAOS.snapshot.take(game);
      game.snapshotPrePlay = game.snapshotData;
      game.snapshotEdit = game.snapshotData;
      game.readdMouseConstraint();
      game.playing = true; // Mega Castle (and every preset) starts live.
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    };

    game.play = function () {
      if (game.playing) return;
      // Pre-PLAY snapshot (H1) — ONLY play() writes this slot.
      game.snapshotPrePlay = CHAOS.snapshot.take(game);
      game.snapshotData = game.snapshotPrePlay;
      game.playing = true;
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    };
    game.pause = function () {
      if (!game.playing) return;
      game.playing = false;
      // Edits saved — but NEVER touch snapshotPrePlay (H1).
      game.snapshotEdit = CHAOS.snapshot.take(game);
      game.snapshotData = game.snapshotEdit;
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    };
    game.togglePlay = function () { if (game.playing) game.pause(); else game.play(); };
    game.reset = function () {
      // RESET restores the pre-PLAY snapshot; fall back to the last edit
      // snapshot only when no pre-PLAY snapshot exists yet.
      var snap = game.snapshotPrePlay || game.snapshotEdit || game.snapshotData;
      if (!snap) return;
      CHAOS.snapshot.restore(game, snap);
      CHAOS.particles.clear();
      if (CHAOS.goals) CHAOS.goals.init(game);
      game.playing = false; // back to the exact pre-PLAY edit state, paused
      game.shakeMag = 0;
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    };
    game.setTimeScale = function (v) { game.timeScale = v; if (window.CHAOS.ui) window.CHAOS.ui.refreshAll(); };
    game.setGravity = function (v) { game.gravity = v; engine.gravity.y = v; if (window.CHAOS.ui) window.CHAOS.ui.refreshAll(); };

    return game;
  }

  function handleImpact(game, body, other, rel) {
    var mat = body.plugin.material;
    if (!mat || body.isStatic) return;
    if (mat === 'glass' && rel > cfg.BREAK.glass) game.queueBreak(body, 'impact');
    else if (mat === 'wood' && rel > cfg.BREAK.wood) game.queueBreak(body, 'impact');
    else if (mat === 'tnt' && rel > cfg.BREAK.tnt) game.queueBoom(body.position.x, body.position.y, 170, 1);
    else if (mat === 'steel' && rel > 6) CHAOS.audio.clank();
    else if (rel > 4) CHAOS.audio.thud(rel);
    if (body.plugin.ragdoll && rel > 8) {
      // One score per ragdoll part per 1.5 s — no popup spam in a pile-up.
      if (game.tick - (body.plugin.lastScoreTick || -999) > 90) {
        body.plugin.lastScoreTick = game.tick;
        CHAOS.audio.boing();
        game.addScore(cfg.SCORE.ragdoll, body.position.x, body.position.y);
      }
    }
  }

  /** One fixed step: queued breaks/booms, physics substeps, contraptions. */
  function tick(game) {
    game.tick += 1;
    while (game.pendingBooms.length) {
      var boom = game.pendingBooms.shift();
      CHAOS.materials.detonate(game, boom.x, boom.y, boom.r, boom.p);
    }
    while (game.pendingBreaks.length) {
      var body = game.pendingBreaks.shift();
      body.plugin.queuedBreak = false;
      if (!body.plugin.dead) CHAOS.materials.breakBody(game, body);
    }
    var sub = cfg.STEP / cfg.SUBSTEPS;
    for (var s = 0; s < cfg.SUBSTEPS; s += 1) M.Engine.update(game.engine, sub);
    CHAOS.contraptions.tick(game);
    CHAOS.materials.burnTick(game, cfg.STEP / 1000);
    // Buggy motors: drive forward while running.
    for (var b = 0; b < game.buggies.length; b += 1) {
      var buggy = game.buggies[b];
      for (var w = 0; w < buggy.wheels.length; w += 1) {
        M.Body.setAngularVelocity(buggy.wheels[w], 0.7);
      }
    }
    CHAOS.particles.step(cfg.STEP / 1000);
    // Cull bodies that fell off the stage.
    var bodies = M.Composite.allBodies(game.world);
    for (var i = 0; i < bodies.length; i += 1) {
      var bd = bodies[i];
      if (!bd.isStatic && bd.position.y > cfg.WORLD.h + 500) M.Composite.remove(game.world, bd);
    }
    if (game.comboTimer > 0) { game.comboTimer -= 1; if (game.comboTimer === 0) game.combo = 1; }
    game.shakeMag *= 0.88;
    if (game.shakeMag < 0.3) game.shakeMag = 0;
  }

  /** The rAF loop: fixed-timestep accumulator, hit-stop aware. */
  function startLoop(game) {
    var last = performance.now();
    var acc = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min(100, now - last);
      last = now;
      if (game.playing && now >= game.hitStopUntil) {
        acc += dt * game.timeScale;
        var guard = 0;
        while (acc >= STEP && guard < 5) { tick(game); acc -= STEP; guard += 1; }
        if (guard >= 5) acc = 0;
      }
      CHAOS.render.draw(game, game.canvas);
    }
    requestAnimationFrame(frame);
  }

  return { createGame: createGame, startLoop: startLoop, tick: tick };
})();
