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
        group: b.collisionFilter ? b.collisionFilter.group : 0,
      });
    }
    var cons = M.Composite.allConstraints(game.world);
    var outCons = [];
    for (var j = 0; j < cons.length; j += 1) {
      var c = cons[j];
      // Never serialize the MouseConstraint's inner constraint: it is a
      // live input device, not world state — restoring it spawns a stray
      // inert copy on every RESET.
      if (game.mouseConstraint && c === game.mouseConstraint.constraint) continue;
      outCons.push({
        a: c.bodyA ? indexById[c.bodyA.id] : -1,
        b: c.bodyB ? indexById[c.bodyB.id] : -1,
        pa: c.pointA ? { x: c.pointA.x, y: c.pointA.y } : { x: 0, y: 0 },
        pb: c.pointB ? { x: c.pointB.x, y: c.pointB.y } : { x: 0, y: 0 },
        stiffness: c.stiffness, length: c.length, damping: c.damping || 0,
        weld: !!(c.plugin && c.plugin.weld), pin: !!(c.plugin && c.plugin.pin),
        sk: (c.plugin && c.plugin.spec && c.plugin.spec.kind) || null,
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
    var restoredCons = [];
    for (var j = 0; j < snap.constraints.length; j += 1) {
      var c = snap.constraints[j];
      var con = M.Constraint.create({
        bodyA: c.a >= 0 ? bodies[c.a] : null,
        bodyB: c.b >= 0 ? bodies[c.b] : null,
        pointA: c.pa, pointB: c.pb,
        stiffness: c.stiffness, length: c.length, damping: c.damping,
      });
      if (c.weld || c.pin) con.plugin = { weld: !!c.weld, pin: !!c.pin };
      if (c.sk) {
        con.plugin = con.plugin || {};
        con.plugin.spec = { kind: c.sk };
      }
      M.Composite.add(world, con);
      restoredCons.push(con);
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
    regroup(game, bodies, restoredCons);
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
        spec.kind === 'conveyor' || spec.kind === 'spring' || spec.kind === 'laser' ||
        spec.kind === 'debris') {
      // Debris is a rectangle (w/h from its spec), never a ball.
      body = CHAOS.materials.makeBlock(game.world, spec.material || 'wood', s.x, s.y, spec.w, spec.h, opts);
    } else if (spec.kind === 'ball' || spec.kind === 'motor' ||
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
    // Ragdoll parts must keep their collision group, or they collide with
    // each other after a RESET.
    if (spec.group) body.collisionFilter.group = spec.group;
    else if (s.group) body.collisionFilter.group = s.group;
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

  /** Re-fill ragdoll/buggy/wrecking registries by body flags after restore.
   *  Ragdolls group per collision group, buggies per chassis (wheels matched
   *  through their axle constraints), wrecking balls per anchor chain — so a
   *  scene with 2 ragdolls / 2 buggies restores as 2 assemblies, not 1. */
  function regroup(game, bodies, cons) {
    cons = cons || [];
    // Ragdolls: one entry per collision group (spec.group from part()).
    var ragByGroup = {};
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      if (!b.plugin.ragdoll) continue;
      var g = (b.plugin.spec && b.plugin.spec.group) || b.collisionFilter.group || 0;
      if (!ragByGroup[g]) ragByGroup[g] = [];
      ragByGroup[g].push(b);
    }
    for (var key in ragByGroup) {
      var parts = ragByGroup[key];
      var head = null, torso = null;
      for (var j = 0; j < parts.length; j += 1) {
        if (parts[j].plugin.spec.kind === 'ragdollHead') head = parts[j];
        if (parts[j].plugin.spec.kind === 'ragdollTorso') torso = parts[j];
      }
      game.ragdolls.push({ parts: parts, head: head, torso: torso || parts[1] || null });
    }
    // Buggies: wheels belong to the chassis their axle constraint names.
    var wheelToChassis = {};
    for (var k = 0; k < cons.length; k += 1) {
      var c = cons[k];
      if (c.plugin && c.plugin.spec && c.plugin.spec.kind === 'axle' && c.bodyA && c.bodyB) {
        wheelToChassis[c.bodyB.id] = c.bodyA;
      }
    }
    var buggyByChassis = {};
    for (var m = 0; m < bodies.length; m += 1) {
      var bd = bodies[m];
      if (bd.plugin.spec && bd.plugin.spec.kind === 'buggyChassis') buggyByChassis[bd.id] = { kind: 'buggy', chassis: bd, wheels: [] };
    }
    for (var n = 0; n < bodies.length; n += 1) {
      var wh = bodies[n];
      if (wh.plugin.spec && wh.plugin.spec.kind === 'buggyWheel') {
        var ch = wheelToChassis[wh.id];
        if (ch && buggyByChassis[ch.id]) buggyByChassis[ch.id].wheels.push(wh);
        else {
          // Fallback (old snapshots without axle kinds): nearest chassis.
          var best = null, bd2 = 1e9;
          for (var cid in buggyByChassis) {
            var d = Math.hypot(buggyByChassis[cid].chassis.position.x - wh.position.x,
              buggyByChassis[cid].chassis.position.y - wh.position.y);
            if (d < bd2) { bd2 = d; best = buggyByChassis[cid]; }
          }
          if (best) best.wheels.push(wh);
        }
      }
    }
    for (var cid2 in buggyByChassis) game.buggies.push(buggyByChassis[cid2]);
    // Wrecking balls: walk each anchor's chainLink path to its ball; links
    // = the real number of chain bodies, never a hardcoded 6.
    var chainNext = {};
    for (var q = 0; q < cons.length; q += 1) {
      var cc = cons[q];
      if (cc.plugin && cc.plugin.spec && cc.plugin.spec.kind === 'chainLink' && cc.bodyA && cc.bodyB) {
        chainNext[cc.bodyA.id] = cc.bodyB;
      }
    }
    for (var r = 0; r < bodies.length; r += 1) {
      var ball = bodies[r];
      if (!ball.plugin.wrecking) continue;
      var anchor = null, links = 0;
      for (var s2 = 0; s2 < bodies.length; s2 += 1) {
        var cand = bodies[s2];
        if (!cand.plugin.spec || cand.plugin.spec.kind !== 'anchor') continue;
        var cur = cand, n2 = 0, seen = {};
        while (cur && !seen[cur.id] && n2 < 40) {
          seen[cur.id] = true;
          // Edges anchor->...->ball: chain bodies = edges minus the ball link.
          if (cur === ball) { anchor = cand; links = n2 - 1; break; }
          cur = chainNext[cur.id];
          n2 += 1;
        }
        if (anchor) break;
      }
      game.wreckingBalls.push({ kind: 'wreckingBall', anchor: anchor, ball: ball, links: links });
    }
  }

  return { take: take, restore: restore };
})();
