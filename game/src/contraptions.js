// Contraptions: thrusters, motor wheels, conveyor belts, spring pads,
// gravity portal pairs and laser emitters. Each is a plain record in
// game.contraptions plus the bodies it owns, so snapshots can rebuild them.
CHAOS.contraptions = (function () {
  var M = window.Matter;
  var mats = CHAOS.materials;

  /** Thruster strapped to a body: pushes along its angle while running. */
  function addThruster(game, x, y, angle) {
    var base = mats.makeBlock(game.world, 'steel', x, y, 34, 22, { angle: angle || 0 });
    base.plugin.spec.kind = 'thrusterBase';
    var t = { kind: 'thruster', body: base, angle: angle || 0, on: true };
    game.contraptions.push(t);
    return t;
  }

  /** Motor wheel: a heavy wheel that spins with constant torque. */
  function addMotor(game, x, y) {
    var wheel = M.Bodies.circle(x, y, 24, {
      density: 0.003, friction: 0.9, restitution: 0.1, label: 'motor',
    });
    wheel.plugin.spec = { kind: 'motor', material: 'steel', x: x, y: y, r: 24, angle: 0 };
    wheel.plugin.material = 'steel';
    wheel.plugin.motor = true;
    M.Composite.add(game.world, wheel);
    game.contraptions.push({ kind: 'motor', body: wheel });
    return wheel;
  }

  /** Conveyor belt: a static belt that shoves anything resting on it. */
  function addConveyor(game, x, y, w, speed) {
    var belt = M.Bodies.rectangle(x, y, w, 26, {
      isStatic: true, friction: 0.9, label: 'conveyor',
    });
    belt.plugin.spec = { kind: 'conveyor', material: 'steel', x: x, y: y, w: w, h: 26, angle: 0, isStatic: true };
    belt.plugin.material = 'steel';
    belt.plugin.conveyor = speed || 3;
    M.Composite.add(game.world, belt);
    game.contraptions.push({ kind: 'conveyor', body: belt, speed: speed || 3 });
    return belt;
  }

  /** Spring pad: a static high-restitution pad that launches what lands on it. */
  function addSpring(game, x, y, w) {
    var pad = M.Bodies.rectangle(x, y, w || 90, 18, {
      isStatic: true, restitution: 1.8, friction: 0.4, label: 'spring',
    });
    pad.plugin.spec = { kind: 'spring', material: 'steel', x: x, y: y, w: w || 90, h: 18, angle: 0, isStatic: true };
    pad.plugin.material = 'steel';
    pad.plugin.spring = true;
    M.Composite.add(game.world, pad);
    game.contraptions.push({ kind: 'spring', body: pad });
    return pad;
  }

  /** A gravity portal pair: blue entry, orange exit (works both ways). */
  function addPortalPair(game, ax, ay, bx, by) {
    var pair = {
      kind: 'portalPair', a: { x: ax, y: ay, r: 44 }, b: { x: bx, y: by, r: 44 },
      cooldown: {},
    };
    game.contraptions.push(pair);
    return pair;
  }

  /** Laser emitter: a small static turret firing a continuous ray. */
  function addLaser(game, x, y, angle) {
    var turret = M.Bodies.rectangle(x, y, 30, 30, { isStatic: true, label: 'laser' });
    turret.plugin.spec = { kind: 'laser', material: 'steel', x: x, y: y, w: 30, h: 30, angle: 0, isStatic: true };
    turret.plugin.material = 'steel';
    M.Composite.add(game.world, turret);
    var l = { kind: 'laser', body: turret, x: x, y: y, angle: angle == null ? 0 : angle, on: true, beam: null };
    game.contraptions.push(l);
    return l;
  }

  /** Per-tick updates: thrust, motors, conveyors, portals, lasers. */
  function tick(game) {
    var world = game.world;
    var bodies = M.Composite.allBodies(world);
    for (var i = 0; i < game.contraptions.length; i += 1) {
      var c = game.contraptions[i];
      if (c.kind === 'thruster' && c.on && !c.body.isStatic) {
        var f = 0.045 * c.body.mass;
        M.Body.applyForce(c.body, c.body.position, {
          x: Math.cos(c.angle) * f, y: Math.sin(c.angle) * f,
        });
        var bx = c.body.position.x - Math.cos(c.angle) * 22;
        var by = c.body.position.y - Math.sin(c.angle) * 22;
        CHAOS.particles.flame(bx, by, 2);
        if (game.tick % 12 === 0) CHAOS.particles.smoke(bx, by, 1);
      } else if (c.kind === 'motor') {
        M.Body.setAngularVelocity(c.body, 0.55);
      } else if (c.kind === 'laser' && c.on) {
        fireLaser(game, c);
      }
    }
    // Portals: teleport any body whose centre enters a mouth.
    for (var p = 0; p < game.contraptions.length; p += 1) {
      var pair = game.contraptions[p];
      if (pair.kind !== 'portalPair') continue;
      for (var b = 0; b < bodies.length; b += 1) {
        var body = bodies[b];
        if (body.isStatic) continue;
        var cd = pair.cooldown[body.id] || 0;
        if (cd > game.tick) continue;
        var hit = null, other = null;
        if (Math.hypot(body.position.x - pair.a.x, body.position.y - pair.a.y) < pair.a.r) { hit = pair.a; other = pair.b; }
        else if (Math.hypot(body.position.x - pair.b.x, body.position.y - pair.b.y) < pair.b.r) { hit = pair.b; other = pair.a; }
        if (!hit) continue;
        var v = { x: body.velocity.x, y: body.velocity.y };
        // Rotate the velocity 90 degrees on exit, as the spec demands.
        var nv = { x: -v.y, y: v.x };
        M.Body.setPosition(body, {
          x: other.x + (body.position.x - hit.x) * 0.4,
          y: other.y + (body.position.y - hit.y) * 0.4,
        });
        M.Body.setVelocity(body, nv);
        pair.cooldown[body.id] = game.tick + 45;
        CHAOS.particles.burst(other.x, other.y, 12, '#2f9bff', 'spark', 160);
        CHAOS.audio.whoosh();
      }
    }
  }

  /** One laser shot: march the ray, cut/shatter/ignite/reflect at the true
   *  hit point, and draw the beam. Steel reflects across the face normal. */
  function fireLaser(game, laser) {
    var M2 = window.Matter;
    var bodies = M2.Composite.allBodies(game.world);
    var range = 620;
    var segments = [];
    var cx = laser.x, cy = laser.y;
    var cdx = Math.cos(laser.angle), cdy = Math.sin(laser.angle);
    for (var bounce = 0; bounce < 2; bounce += 1) {
      var hitBody = null, hx = 0, hy = 0, travelled = range;
      for (var d = 8; d <= range; d += 6) {
        var px = cx + cdx * d, py = cy + cdy * d;
        var found = M2.Query.point(bodies, { x: px, y: py });
        for (var f = 0; f < found.length; f += 1) {
          if (found[f] !== laser.body && !found[f].isStatic) { hitBody = found[f]; break; }
          if (found[f] !== laser.body && found[f].label === 'ground') { hitBody = found[f]; break; }
        }
        if (hitBody) { hx = px; hy = py; travelled = d; break; }
      }
      if (!hitBody) {
        segments.push({ x1: cx, y1: cy, x2: cx + cdx * range, y2: cy + cdy * range });
        break;
      }
      segments.push({ x1: cx, y1: cy, x2: hx, y2: hy });
      var mat = hitBody.plugin.material;
      if (mat === 'steel') {
        // Face normal of the hit body, from the hit point in local space.
        var lx = hx - hitBody.position.x, ly = hy - hitBody.position.y;
        var ca = Math.cos(-hitBody.angle), sa = Math.sin(-hitBody.angle);
        var rx = lx * ca - ly * sa, ry = lx * sa + ly * ca;
        var spec = hitBody.plugin.spec || {};
        var nx, ny;
        if (Math.abs(rx) / Math.max(1, (spec.w || 40) / 2) > Math.abs(ry) / Math.max(1, (spec.h || 40) / 2)) { nx = rx >= 0 ? 1 : -1; ny = 0; }
        else { nx = 0; ny = ry >= 0 ? 1 : -1; }
        var ca2 = Math.cos(hitBody.angle), sa2 = Math.sin(hitBody.angle);
        var wx = nx * ca2 - ny * sa2, wy = nx * sa2 + ny * ca2;
        var dot = cdx * wx + cdy * wy;
        cdx = cdx - 2 * dot * wx; cdy = cdy - 2 * dot * wy;
        cx = hx + cdx * 4; cy = hy + cdy * 4;
        range = range * 0.55;
        CHAOS.particles.burst(hx, hy, 6, '#ffd23c', 'spark', 200);
        CHAOS.audio.clank();
        continue;
      }
      if (mat === 'wood') {
        CHAOS.materials.queueBreak(hitBody, 'laser');
        CHAOS.materials.ignite(hitBody);
      } else if (mat === 'glass') {
        CHAOS.materials.queueBreak(hitBody, 'laser');
      } else if (mat === 'tnt') {
        game.queueBoom(hx, hy, 170, 1);
      }
      CHAOS.particles.burst(hx, hy, 5, '#ff4d4d', 'spark', 140);
      if (game.tick % 20 === 0) CHAOS.audio.zap();
      break;
    }
    laser.beam = segments;
  }

  /** Conveyor shove, applied from collisionActive pairs by world.js. */
  function conveyorPush(game, beltBody, otherBody) {
    var speed = beltBody.plugin.conveyor || 3;
    M.Body.setVelocity(otherBody, {
      x: otherBody.velocity.x + speed * 0.06,
      y: otherBody.velocity.y,
    });
  }

  return {
    addThruster: addThruster, addMotor: addMotor, addConveyor: addConveyor,
    addSpring: addSpring, addPortalPair: addPortalPair, addLaser: addLaser,
    tick: tick, conveyorPush: conveyorPush,
  };
})();
