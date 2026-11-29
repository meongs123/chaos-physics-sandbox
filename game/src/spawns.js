// Spawns: articulated ragdolls, the mini buggy and the wrecking ball.
// Every part records its spec so snapshots rebuild the whole assembly.
CHAOS.spawns = (function () {
  var M = window.Matter;
  var mats = CHAOS.materials;

  function part(world, kind, x, y, w, h, r, group) {
    var body;
    var opts = {
      collisionFilter: { group: group }, friction: 0.5,
      density: 0.0011, restitution: 0.1, label: kind,
    };
    if (r) body = M.Bodies.circle(x, y, r, opts);
    else body = M.Bodies.rectangle(x, y, w, h, opts);
    body.plugin.spec = {
      kind: kind, material: 'ragdoll', x: x, y: y,
      w: w || 0, h: h || 0, r: r || 0, angle: 0, group: group,
    };
    body.plugin.material = 'ragdoll';
    body.plugin.ragdoll = true;
    M.Composite.add(world, body);
    return body;
  }

  function link(world, a, b, ax, ay, bx, by, stiff) {
    var c = M.Constraint.create({
      bodyA: a, bodyB: b, pointA: { x: ax, y: ay }, pointB: { x: bx, y: by },
      stiffness: stiff == null ? 0.9 : stiff, length: 0, damping: 0.1,
    });
    c.plugin = c.plugin || {};
    c.plugin.spec = { kind: 'link', a: a.id, b: b.id };
    M.Composite.add(world, c);
    return c;
  }

  /** Articulated ragdoll: head, torso, pelvis, arms and legs on stiff links. */
  function makeRagdoll(game, x, y) {
    var world = game.world;
    var group = M.Body.nextGroup(true); // parts never collide with each other
    var head = part(world, 'ragdollHead', x, y - 52, 0, 0, 11, group);
    var torso = part(world, 'ragdollTorso', x, y - 22, 26, 40, 0, group);
    var pelvis = part(world, 'ragdollPelvis', x, y + 4, 24, 16, 0, group);
    var uArmL = part(world, 'ragdollArm', x - 20, y - 26, 10, 26, 0, group);
    var uArmR = part(world, 'ragdollArm', x + 20, y - 26, 10, 26, 0, group);
    var lArmL = part(world, 'ragdollArm', x - 24, y - 2, 9, 24, 0, group);
    var lArmR = part(world, 'ragdollArm', x + 24, y - 2, 9, 24, 0, group);
    var uLegL = part(world, 'ragdollLeg', x - 8, y + 22, 11, 28, 0, group);
    var uLegR = part(world, 'ragdollLeg', x + 8, y + 22, 11, 28, 0, group);
    var lLegL = part(world, 'ragdollLeg', x - 8, y + 46, 10, 26, 0, group);
    var lLegR = part(world, 'ragdollLeg', x + 8, y + 46, 10, 26, 0, group);
    link(world, head, torso, 0, 10, 0, -20);
    link(world, torso, pelvis, 0, 20, 0, -8);
    link(world, torso, uArmL, -13, -14, 0, -12);
    link(world, torso, uArmR, 13, -14, 0, -12);
    link(world, uArmL, lArmL, 0, 12, 0, -11);
    link(world, uArmR, lArmR, 0, 12, 0, -11);
    link(world, pelvis, uLegL, -7, 8, 0, -13);
    link(world, pelvis, uLegR, 7, 8, 0, -13);
    link(world, uLegL, lLegL, 0, 13, 0, -12);
    link(world, uLegR, lLegR, 0, 13, 0, -12);
    // Angle-limit helpers: short braces keep limbs from folding backwards.
    link(world, torso, uLegL, -6, 18, 0, -8, 0.25);
    link(world, torso, uLegR, 6, 18, 0, -8, 0.25);
    var parts = [head, torso, pelvis, uArmL, uArmR, lArmL, lArmR, uLegL, uLegR, lLegL, lLegR];
    game.ragdolls.push({ parts: parts, head: head, torso: torso });
    return parts;
  }

  /** Mini buggy: chassis on two motorised suspension wheels. */
  function makeBuggy(game, x, y) {
    var world = game.world;
    var chassis = mats.makeBlock(world, 'steel', x, y - 22, 96, 26);
    chassis.plugin.spec.kind = 'buggyChassis';
    chassis.plugin.material = 'steel';
    var w1 = M.Bodies.circle(x - 30, y + 2, 19, { density: 0.003, friction: 0.95, label: 'buggyWheel' });
    var w2 = M.Bodies.circle(x + 30, y + 2, 19, { density: 0.003, friction: 0.95, label: 'buggyWheel' });
    for (var i = 0; i < 2; i += 1) {
      var w = i === 0 ? w1 : w2;
      w.plugin.spec = { kind: 'buggyWheel', material: 'steel', x: w.position.x, y: w.position.y, r: 19, angle: 0 };
      w.plugin.material = 'steel';
      w.plugin.motor = true;
      M.Composite.add(world, w);
    }
    var axle = function (wheel, px) {
      var c = M.Constraint.create({
        bodyA: chassis, bodyB: wheel, pointA: { x: px, y: 8 }, pointB: { x: 0, y: 0 },
        stiffness: 0.55, length: 26, damping: 0.25,
      });
      c.plugin = { spec: { kind: 'axle', a: chassis.id, b: wheel.id } };
      M.Composite.add(world, c);
      return c;
    };
    axle(w1, -30); axle(w2, 30);
    var buggy = { kind: 'buggy', chassis: chassis, wheels: [w1, w2] };
    game.buggies.push(buggy);
    return buggy;
  }

  /** Wrecking ball: heavy spiked sphere on a multi-link chain from the ceiling. */
  function makeWreckingBall(game, anchorX, anchorY, length) {
    var world = game.world;
    var links = 6;
    var segLen = (length || 210) / links;
    var prev = null;
    var anchor = M.Bodies.circle(anchorX, anchorY, 4, { isStatic: true, label: 'anchor' });
    anchor.plugin.spec = { kind: 'anchor', material: 'steel', x: anchorX, y: anchorY, r: 4, angle: 0, isStatic: true };
    anchor.plugin.material = 'steel';
    M.Composite.add(world, anchor);
    prev = anchor;
    for (var i = 1; i <= links; i += 1) {
      var linkBody = M.Bodies.circle(anchorX, anchorY + segLen * i, 6, {
        density: 0.002, friction: 0.3, label: 'chain',
      });
      linkBody.plugin.spec = { kind: 'chain', material: 'steel', x: anchorX, y: anchorY + segLen * i, r: 6, angle: 0 };
      linkBody.plugin.material = 'steel';
      M.Composite.add(world, linkBody);
      var c = M.Constraint.create({
        bodyA: prev, bodyB: linkBody, stiffness: 1, length: segLen, damping: 0.05,
      });
      c.plugin = { spec: { kind: 'chainLink', a: prev.id, b: linkBody.id } };
      M.Composite.add(world, c);
      prev = linkBody;
    }
    var ball = M.Bodies.circle(anchorX, anchorY + length + 26, 30, {
      density: 0.012, friction: 0.4, restitution: 0.2, label: 'wreckingBall',
    });
    ball.plugin.spec = { kind: 'wreckingBall', material: 'steel', x: anchorX, y: anchorY + length + 26, r: 30, angle: 0 };
    ball.plugin.material = 'steel';
    ball.plugin.wrecking = true;
    M.Composite.add(world, ball);
    var c2 = M.Constraint.create({ bodyA: prev, bodyB: ball, stiffness: 1, length: 28, damping: 0.05 });
    c2.plugin = { spec: { kind: 'chainLink', a: prev.id, b: ball.id } };
    M.Composite.add(world, c2);
    var wb = { kind: 'wreckingBall', anchor: anchor, ball: ball, links: links };
    game.wreckingBalls.push(wb);
    return wb;
  }

  return { makeRagdoll: makeRagdoll, makeBuggy: makeBuggy, makeWreckingBall: makeWreckingBall };
})();
