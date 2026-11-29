// Snapshot system — HARD REQUIREMENT 1. The full world (every body with
// its creation spec + live position/velocity, every constraint, every
// contraption, score and settings) serializes to plain JSON. RESET rebuilds
// that exact state with no page reload. Snapshots are taken on preset load,
// on every completed edit while paused, and the moment PLAY is pressed.
CHAOS.snapshot = (function () {
  var M = window.Matter;

  /** Serialize the live world into a plain JSON-safe object. */
  function take(game) {
    var bodies = M.Composite.allBodies(game.world);
    var indexById = {};
    var outBodies = [];
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      indexById[b.id] = i;
      var spec = b.plugin.spec || { kind: 'block', material: 'wood', x: b.position.x, y: b.position.y, w: 40, h: 40, angle: 0 };
      outBodies.push({
        spec: spec,
        label: b.label,
        x: b.position.x, y: b.position.y, angle: b.angle,
        vx: b.velocity.x, vy: b.velocity.y, av: b.angularVelocity,
        material: b.plugin.material || null,
        burning: b.plugin.burning || 0,
        motor: !!b.plugin.motor, conveyor: b.plugin.conveyor || 0,
        spring: !!b.plugin.spring, wrecking: !!b.plugin.wrecking,
        ragdoll: !!b.plugin.ragdoll, debris: !!b.plugin.debris,
      });
    }
    var cons = M.Composite.allConstraints(game.world);
    var outCons = [];
    for (var j = 0; j < cons.length; j += 1) {
      var c = cons[j];
      outCons.push({
        a: c.bodyA ? indexById[c.bodyA.id] : -1,
        b: c.bodyB ? indexById[c.bodyB.id] : -1,
        pa: c.pointA ? { x: c.pointA.x, y: c.pointA.y } : { x: 0, y: 0 },
        pb: c.pointB ? { x: c.pointB.x, y: c.pointB.y } : { x: 0, y: 0 },
        stiffness: c.stiffness, length: c.length, damping: c.damping || 0,
        weld: !!(c.plugin && c.plugin.weld), pin: !!(c.plugin && c.plugin.pin),
      });
    }
    var outContra = [];
    for (var k = 0; k < game.contraptions.length; k += 1) {
      var t = game.contraptions[k];
      if (t.kind === 'thruster') outContra.push({ kind: 'thruster', x: t.body.position.x, y: t.body.position.y, angle: t.angle, on: t.on });
      else if (t.kind === 'portalPair') outContra.push({ kind: 'portalPair', ax: t.a.x, ay: t.a.y, bx: t.b.x, by: t.b.y });
      else if (t.kind === 'laser') outContra.push({ kind: 'laser', x: t.x, y: t.y, angle: t.angle, on: t.on });
      else if (t.kind === 'motor') outContra.push({ kind: 'motor', x: t.body.position.x, y: t.body.position.y });
      else if (t.kind === 'conveyor') outContra.push({ kind: 'conveyor', x: t.body.position.x, y: t.body.position.y, speed: t.speed });
      else if (t.kind === 'spring') outContra.push({ kind: 'spring', x: t.body.position.x, y: t.body.position.y });
    }
    return {
      version: 1, preset: game.presetId, objective: game.objective,
      score: game.score, combo: game.combo,
      timeScale: game.timeScale, gravity: game.gravity,
      bodies: outBodies, constraints: outCons, contraptions: outContra,
    };
  }

  /** Rebuild a world from a snapshot object (exact positions + velocities). */
  function restore(game, snap) {
    var world = game.world;
    M.Composite.clear(world, false, true);
    game.contraptions.length = 0;
    game.ragdolls.length = 0;
    game.buggies.length = 0;
    game.wreckingBalls.length = 0;
    var bodies = [];
    for (var i = 0; i < snap.bodies.length; i += 1) {
      var s = snap.bodies[i];
      var spec = s.spec;
      var b = rebuildBody(game, spec, s);
      bodies.push(b);
    }
    for (var j = 0; j < snap.constraints.length; j += 1) {
      var c = snap.constraints[j];
      var con = M.Constraint.create({
        bodyA: c.a >= 0 ? bodies[c.a] : null,
        bodyB: c.b >= 0 ? bodies[c.b] : null,
        pointA: c.pa, pointB: c.pb,
        stiffness: c.stiffness, length: c.length, damping: c.damping,
      });
      if (c.weld || c.pin) con.plugin = { weld: !!c.weld, pin: !!c.pin };
      M.Composite.add(world, con);
    }
    for (var k = 0; k < snap.contraptions.length; k += 1) {
      var t = snap.contraptions[k];
      if (t.kind === 'thruster') {
        // The thruster base body was rebuilt above; re-link by position.
        var base = nearestBody(bodies, t.x, t.y, 40);
        if (base) game.contraptions.push({ kind: 'thruster', body: base, angle: t.angle, on: t.on });
      } else if (t.kind === 'portalPair') {
        CHAOS.contraptions.addPortalPair(game, t.ax, t.ay, t.bx, t.by);
      } else if (t.kind === 'laser') {
        var tur = nearestBody(bodies, t.x, t.y, 40);
        var l = { kind: 'laser', body: tur, x: t.x, y: t.y, angle: t.angle, on: t.on, beam: null };
        game.contraptions.push(l);
      } else if (t.kind === 'motor') {
        var mb = nearestBody(bodies, t.x, t.y, 40);
        if (mb) game.contraptions.push({ kind: 'motor', body: mb });
      } else if (t.kind === 'conveyor') {
        var cb = nearestBody(bodies, t.x, t.y, 60);
        if (cb) game.contraptions.push({ kind: 'conveyor', body: cb, speed: t.speed });
      } else if (t.kind === 'spring') {
        var sb = nearestBody(bodies, t.x, t.y, 60);
        if (sb) game.contraptions.push({ kind: 'spring', body: sb });
      }
    }
    // Rebuild the helper registries from the restored bodies.
    regroup(game, bodies);
    if (game.readdMouseConstraint) game.readdMouseConstraint();
    game.score = snap.score || 0;
    game.combo = snap.combo || 0;
    game.timeScale = snap.timeScale || 1;
    game.gravity = snap.gravity == null ? 1 : snap.gravity;
    game.engine.gravity.y = game.gravity;
    game.objective = snap.objective || '';
    game.presetId = snap.preset || game.presetId;
  }

  function nearestBody(bodies, x, y, maxD) {
    var best = null, bd = maxD;
    for (var i = 0; i < bodies.length; i += 1) {
      var d = Math.hypot(bodies[i].position.x - x, bodies[i].position.y - y);
      if (d < bd) { bd = d; best = bodies[i]; }
    }
    return best;
  }

  /** Recreate one body from its spec, then restore its live state. */
  function rebuildBody(game, spec, s) {
    var M2 = window.Matter;
    var body;
    var opts = { angle: s.angle || 0, isStatic: !!spec.isStatic };
    if (spec.kind === 'block' || spec.kind === 'ground' || spec.kind === 'wall' ||
        spec.kind === 'thrusterBase' || spec.kind === 'buggyChassis' ||
        spec.kind === 'conveyor' || spec.kind === 'spring' || spec.kind === 'laser') {
      body = CHAOS.materials.makeBlock(game.world, spec.material || 'wood', s.x, s.y, spec.w, spec.h, opts);
    } else if (spec.kind === 'ball' || spec.kind === 'debris' || spec.kind === 'motor' ||
               spec.kind === 'anchor' || spec.kind === 'chain' || spec.kind === 'wreckingBall' ||
               spec.kind === 'buggyWheel' || spec.kind === 'ragdollHead') {
      body = CHAOS.materials.makeBall(game.world, spec.material || 'steel', s.x, s.y, spec.r || 10, opts);
    } else if (spec.kind && spec.kind.indexOf('ragdoll') === 0) {
      if (spec.r) body = CHAOS.materials.makeBall(game.world, 'ragdoll', s.x, s.y, spec.r, opts);
      else body = CHAOS.materials.makeBlock(game.world, 'ragdoll', s.x, s.y, spec.w, spec.h, opts);
      body.plugin.ragdoll = true;
    } else {
      body = CHAOS.materials.makeBlock(game.world, spec.material || 'wood', s.x, s.y, spec.w || 40, spec.h || 40, opts);
    }
    body.plugin.spec = spec;
    if (s.label) body.label = s.label; // keep ground/wall/laser/ragdoll labels
    body.plugin.material = s.material || spec.material || 'wood';
    if (s.burning) body.plugin.burning = s.burning;
    if (s.motor) body.plugin.motor = true;
    if (s.conveyor) body.plugin.conveyor = s.conveyor;
    if (s.spring) body.plugin.spring = true;
    if (s.wrecking) body.plugin.wrecking = true;
    if (s.ragdoll) body.plugin.ragdoll = true;
    if (s.debris) body.plugin.debris = true;
    M2.Body.setVelocity(body, { x: s.vx || 0, y: s.vy || 0 });
    M2.Body.setAngularVelocity(body, s.av || 0);
    M2.Body.setAngle(body, s.angle || 0);
    return body;
  }

  /** Re-fill ragdoll/buggy/wrecking registries by body flags after restore. */
  function regroup(game, bodies) {
    var ragParts = [], buggyChassis = null, buggyWheels = [], wbBall = null, wbAnchor = null;
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      if (b.plugin.ragdoll) ragParts.push(b);
      if (b.plugin.spec && b.plugin.spec.kind === 'buggyChassis') buggyChassis = b;
      if (b.plugin.spec && b.plugin.spec.kind === 'buggyWheel') buggyWheels.push(b);
      if (b.plugin.wrecking) wbBall = b;
      if (b.plugin.spec && b.plugin.spec.kind === 'anchor') wbAnchor = b;
    }
    if (ragParts.length) {
      var head = null;
      for (var j = 0; j < ragParts.length; j += 1) {
        if (ragParts[j].plugin.spec.kind === 'ragdollHead') head = ragParts[j];
      }
      game.ragdolls.push({ parts: ragParts, head: head, torso: ragParts[1] || null });
    }
    if (buggyChassis) game.buggies.push({ kind: 'buggy', chassis: buggyChassis, wheels: buggyWheels });
    if (wbBall) game.wreckingBalls.push({ kind: 'wreckingBall', anchor: wbAnchor, ball: wbBall, links: 6 });
  }

  return { take: take, restore: restore };
})();
