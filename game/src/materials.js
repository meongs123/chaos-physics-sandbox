// Materials: Wood, Steel, Glass and TNT blocks. Every body carries its
// creation spec in body.plugin.spec, which is what the snapshot system
// rebuilds from — so a block is never just pixels, it is a rebuildable fact.
// Breaking is queued (never done mid-collision) and processed each tick.
CHAOS.materials = (function () {
  var M = window.Matter;
  var cfg = CHAOS.config;
  var PAL = cfg.PALETTE;

  function specFor(kind, o) { return Object.assign({ kind: kind }, o); }

  function baseOpts(material, o) {
    var opts = {
      angle: o.angle || 0, isStatic: !!o.isStatic,
      friction: 0.6, frictionStatic: 0.8, restitution: 0.05,
      density: 0.0012, label: material,
    };
    if (material === 'steel') { opts.density = 0.004; opts.friction = 0.35; }
    if (material === 'glass') { opts.density = 0.0007; opts.restitution = 0.1; }
    if (material === 'tnt') { opts.density = 0.001; opts.friction = 0.5; }
    if (o.restitution != null) opts.restitution = o.restitution;
    if (o.density != null) opts.density = o.density;
    return opts;
  }

  /** A rectangular block of the given material. */
  function makeBlock(world, material, x, y, w, h, o) {
    o = o || {};
    var body = M.Bodies.rectangle(x, y, w, h, baseOpts(material, o));
    body.plugin.spec = specFor('block', {
      material: material, x: x, y: y, w: w, h: h,
      angle: o.angle || 0, isStatic: !!o.isStatic,
    });
    body.plugin.material = material;
    M.Composite.add(world, body);
    return body;
  }

  /** A round body (ball, debris, wheel core). */
  function makeBall(world, material, x, y, r, o) {
    o = o || {};
    var body = M.Bodies.circle(x, y, r, baseOpts(material, o));
    body.plugin.spec = specFor('ball', {
      material: material, x: x, y: y, r: r, angle: 0, isStatic: !!o.isStatic,
    });
    body.plugin.material = material;
    M.Composite.add(world, body);
    return body;
  }

  /** Small physical debris from a shattered block (capped by the caller). */
  function makeDebris(world, material, x, y, w, h, vx, vy) {
    var body = M.Bodies.rectangle(x, y, w, h, baseOpts(material, { density: 0.0009 }));
    body.plugin.spec = specFor('debris', { material: material, x: x, y: y, w: w, h: h, angle: 0 });
    body.plugin.material = material;
    body.plugin.debris = true;
    M.Body.setVelocity(body, { x: vx, y: vy });
    M.Body.setAngularVelocity(body, CHAOS.rng.range(-0.3, 0.3));
    M.Composite.add(world, body);
    return body;
  }

  /** Queue a body to break (processed at the top of the next tick). */
  function queueBreak(body, cause) {
    var g = CHAOS.game;
    if (g) g.queueBreak(body, cause || 'impact');
  }

  /** Actually shatter a body: debris + particles + sound + score. */
  function breakBody(game, body) {
    var world = game.world;
    var mat = body.plugin.material || 'wood';
    var p = body.position;
    if (mat === 'steel') return false; // steel never breaks from impact
    var score = cfg.SCORE[mat] || 10;
    if (mat === 'glass') {
      CHAOS.particles.shards(p.x, p.y, 22);
      CHAOS.audio.shatter();
    } else if (mat === 'tnt') {
      detonate(game, p.x, p.y, 170, 1);
      M.Composite.remove(world, body);
      return true;
    } else {
      CHAOS.particles.splinters(p.x, p.y, 14, PAL.wood);
      CHAOS.particles.burst(p.x, p.y, 8, '#d9c08a', 'dust', 90);
      CHAOS.audio.thud(6);
      // Two or three chunky debris pieces keep the collapse physical.
      var w = body.plugin.spec && body.plugin.spec.w ? body.plugin.spec.w : 40;
      var h = body.plugin.spec && body.plugin.spec.h ? body.plugin.spec.h : 40;
      for (var i = 0; i < 3; i += 1) {
        makeDebris(world, mat, p.x + CHAOS.rng.range(-w / 4, w / 4), p.y + CHAOS.rng.range(-h / 4, h / 4),
          Math.max(8, w / 2.4), Math.max(8, h / 2.4),
          CHAOS.rng.range(-3, 3), CHAOS.rng.range(-4, 1));
      }
      game.cullDebris();
    }
    game.addScore(score, p.x, p.y);
    M.Composite.remove(world, body);
    return true;
  }

  /** Light a wood body on fire; fire spreads and turns wood to ash. */
  function ignite(body) {
    if (!body || body.plugin.material !== 'wood' || body.plugin.burning) return;
    body.plugin.burning = 0.001;
  }

  function burnTick(game, dt) {
    var bodies = M.Composite.allBodies(game.world);
    var now = game.tick;
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      if (!b.plugin.burning) continue;
      b.plugin.burning += dt;
      if (game.tick % 6 === 0) {
        CHAOS.particles.flame(b.position.x, b.position.y - 6, 1);
        if (game.tick % 18 === 0) CHAOS.particles.smoke(b.position.x, b.position.y - 10, 1);
      }
      // Spread to nearby wood twice a second.
      if (game.tick % 30 === 0) {
        for (var j = 0; j < bodies.length; j += 1) {
          var o = bodies[j];
          if (o !== b && o.plugin.material === 'wood' && !o.plugin.burning) {
            if (Math.hypot(o.position.x - b.position.x, o.position.y - b.position.y) < 78) ignite(o);
          }
        }
      }
      if (b.plugin.burning > 1.6) {
        CHAOS.particles.smoke(b.position.x, b.position.y, 6);
        M.Composite.remove(game.world, b);
      }
    }
  }

  /**
   * Radial explosion: shove bodies outward, break wood/glass in range, ignite
   * wood, chain-react other TNT, shake, hit-stop and boom. Queued by callers
   * that run inside a collision callback.
   */
  function detonate(game, x, y, radius, power) {
    var world = game.world;
    var bodies = M.Composite.allBodies(world);
    var r = radius || 170, p = power || 1;
    var chained = [];
    for (var i = 0; i < bodies.length; i += 1) {
      var b = bodies[i];
      if (b.isStatic) continue;
      var dx = b.position.x - x, dy = b.position.y - y;
      var d = Math.hypot(dx, dy);
      if (d > r + 40) continue;
      var fall = Math.max(0, 1 - d / r);
      if (d > 1) {
        M.Body.setVelocity(b, {
          x: b.velocity.x + (dx / d) * fall * 24 * p,
          y: b.velocity.y + (dy / d) * fall * 24 * p - fall * 5 * p,
        });
        M.Body.setAngularVelocity(b, b.angularVelocity + CHAOS.rng.range(-0.25, 0.25) * fall);
      }
      var mat = b.plugin.material;
      if (mat === 'tnt' && d < r && !b.plugin.primed) {
        // Consume the barrel at once: it can never chain twice.
        b.plugin.primed = true;
        chained.push({ x: b.position.x, y: b.position.y });
        M.Composite.remove(world, b);
      } else if ((mat === 'wood' || mat === 'glass') && d < r * 0.85) game.queueBreak(b, 'blast');
      else if (mat === 'wood' && d < r) ignite(b);
    }
    CHAOS.particles.flame(x, y, 26);
    CHAOS.particles.burst(x, y, 30, '#ff9a3c', 'spark', 320);
    CHAOS.particles.smoke(x, y, 14);
    CHAOS.particles.scorch(x, y, r * 0.55);
    if (CHAOS.goals) CHAOS.goals.noteChain(chained.length);
    CHAOS.audio.boom(p);
    game.shake(14 + 8 * p);
    game.hitStop(20);
    game.addScore(25, x, y);
    // Chain-react after this blast settles (next tick, so no mid-loop remove).
    for (var k = 0; k < chained.length; k += 1) game.queueBoom(chained[k].x, chained[k].y, 150, 0.9);
  }

  return {
    makeBlock: makeBlock, makeBall: makeBall, makeDebris: makeDebris,
    queueBreak: queueBreak, breakBody: breakBody, ignite: ignite,
    burnTick: burnTick, detonate: detonate,
  };
})();
