// Presets: the four scenes in the HUD dropdown. Mega Castle loads the
// moment the page opens, live physics, wrecking ball already poised.
CHAOS.presets = (function () {
  var mats = CHAOS.materials;
  var con = CHAOS.contraptions;
  var sp = CHAOS.spawns;
  var W = CHAOS.config.WORLD;

  function ground(game) {
    var M = window.Matter;
    var g = M.Bodies.rectangle(W.w / 2, W.groundY + 20, W.w + 400, 40, {
      isStatic: true, friction: 0.9, label: 'ground',
    });
    g.plugin.spec = { kind: 'ground', material: 'steel', x: W.w / 2, y: W.groundY + 20, w: W.w + 400, h: 40, angle: 0, isStatic: true };
    g.plugin.material = 'steel';
    M.Composite.add(game.world, g);
    // Side walls keep the chaos on stage.
    var wallL = M.Bodies.rectangle(-20, W.h / 2, 40, W.h * 2, { isStatic: true, label: 'wall' });
    wallL.plugin.spec = { kind: 'wall', material: 'steel', x: -20, y: W.h / 2, w: 40, h: W.h * 2, angle: 0, isStatic: true };
    wallL.plugin.material = 'steel';
    var wallR = M.Bodies.rectangle(W.w + 20, W.h / 2, 40, W.h * 2, { isStatic: true, label: 'wall' });
    wallR.plugin.spec = { kind: 'wall', material: 'steel', x: W.w + 20, y: W.h / 2, w: 40, h: W.h * 2, angle: 0, isStatic: true };
    wallR.plugin.material = 'steel';
    M.Composite.add(game.world, [wallL, wallR]);
  }

  /** A castle tower: exact stacking, zero overlap — blocks only touch. */
  function castleTower(game, cx, baseY) {
    var gy = baseY; // ground top = 552; every layer sits exactly on the last
    // Steel foundation: one static slab, 360 wide — the tower's anchor.
    mats.makeBlock(game.world, 'steel', cx, gy - 16, 360, 32, { isStatic: true });
    // Storey 1 walls (sit on the foundation top, y=520).
    mats.makeBlock(game.world, 'wood', cx - 72, gy - 64, 36, 64);
    mats.makeBlock(game.world, 'wood', cx + 72, gy - 64, 36, 64);
    // Glass windows between the walls.
    mats.makeBlock(game.world, 'glass', cx - 24, gy - 64, 44, 44);
    mats.makeBlock(game.world, 'glass', cx + 24, gy - 64, 44, 44);
    // Floor 1 (sits on the storey-1 wall tops, y=456).
    mats.makeBlock(game.world, 'wood', cx, gy - 110, 180, 28);
    // Storey 2 walls (sit on floor 1, top y=428).
    mats.makeBlock(game.world, 'wood', cx - 72, gy - 156, 36, 64);
    mats.makeBlock(game.world, 'wood', cx + 72, gy - 156, 36, 64);
    // Glass window, storey 2.
    mats.makeBlock(game.world, 'glass', cx, gy - 156, 52, 44);
    // Roof (sits on the storey-2 wall tops, y=364).
    mats.makeBlock(game.world, 'wood', cx, gy - 202, 200, 28);
    // Battlements (sit on the roof, top y=336).
    mats.makeBlock(game.world, 'wood', cx - 84, gy - 229, 26, 26);
    mats.makeBlock(game.world, 'wood', cx, gy - 229, 26, 26);
    mats.makeBlock(game.world, 'wood', cx + 84, gy - 229, 26, 26);
    // TNT stash on the foundation, clear of the walls.
    mats.makeBlock(game.world, 'tnt', cx - 150, gy - 52, 40, 40);
    mats.makeBlock(game.world, 'tnt', cx + 150, gy - 52, 40, 40);
  }

  function megaCastle(game) {
    ground(game);
    castleTower(game, 280, W.groundY);
    castleTower(game, 800, W.groundY);
    // A wood bridge between the towers at floor-1 height, glass floor panel.
    mats.makeBlock(game.world, 'wood', 540, W.groundY - 110, 160, 22);
    mats.makeBlock(game.world, 'glass', 540, W.groundY - 132, 60, 18);
    // Conveyor belt under the bridge, laser guarding the gate (aimed at sky).
    con.addConveyor(game, 540, W.groundY - 12, 140, 2.5);
    con.addLaser(game, 140, 300, -0.9);
    // Ragdoll guards standing on the tower roofs.
    sp.makeRagdoll(game, 280, W.groundY - 288);
    sp.makeRagdoll(game, 800, W.groundY - 288);
    // The wrecking ball, poised in the gap between the towers.
    sp.makeWreckingBall(game, 560, 60, 240);
    // A buggy parked at the gate, on open ground.
    sp.makeBuggy(game, 70, W.groundY - 23);
    game.objective = 'SMASH THE CASTLE — swing the wrecking ball, chain the TNT, topple both towers';
  }

  function rubeGoldberg(game) {
    ground(game);
    // A domino run of wood planks leading to a TNT stack.
    for (var i = 0; i < 6; i += 1) {
      mats.makeBlock(game.world, 'wood', 180 + i * 52, W.groundY - 40, 14, 80, { angle: 0 });
    }
    mats.makeBlock(game.world, 'tnt', 520, W.groundY - 20, 40, 40);
    mats.makeBlock(game.world, 'tnt', 520, W.groundY - 60, 40, 40);
    mats.makeBlock(game.world, 'tnt', 560, W.groundY - 20, 40, 40);
    // Spring pad launches a ball into the portal pair.
    con.addSpring(game, 620, W.groundY - 9, 100);
    con.addPortalPair(game, 700, 300, 950, 170);
    // Laser trigger aimed at the TNT stack (off until the player clicks it).
    var rubeLaser = con.addLaser(game, 490, 320, 1.15);
    rubeLaser.on = false;
    con.addMotor(game, 250, W.groundY - 60);
    con.addConveyor(game, 850, W.groundY - 12, 260, 3.5);
    mats.makeBall(game.world, 'steel', 620, 200, 18);
    sp.makeRagdoll(game, 880, W.groundY - 72);
    sp.makeWreckingBall(game, 150, 60, 200);
    game.objective = 'CHAIN REACTION — tip the dominoes, ride the portal, blow the TNT stack';
  }

  function ragdollArena(game) {
    ground(game);
    // Jump ramps (static steel wedges approximated by angled beams).
    mats.makeBlock(game.world, 'steel', 220, W.groundY - 30, 170, 24, { angle: -0.42, isStatic: true });
    mats.makeBlock(game.world, 'steel', 860, W.groundY - 30, 170, 24, { angle: 0.42, isStatic: true });
    con.addSpring(game, 90, W.groundY - 9, 90);
    con.addSpring(game, 990, W.groundY - 9, 90);
    // Spinning hammer: motor wheel on a long arm, clear of the tower.
    var hammer = con.addMotor(game, 300, 200);
    var arm = mats.makeBlock(game.world, 'wood', 300, 280, 26, 150);
    var M = window.Matter;
    var pin = M.Constraint.create({ bodyA: hammer, bodyB: arm, pointA: { x: 0, y: 0 }, pointB: { x: 0, y: -70 }, stiffness: 1, length: 0 });
    M.Composite.add(game.world, pin);
    // Glass tower in the middle, TNT at its foot, buggies ready to race.
    castleTower(game, 540, W.groundY);
    sp.makeBuggy(game, 120, W.groundY - 23);
    sp.makeBuggy(game, 960, W.groundY - 23);
    sp.makeRagdoll(game, 420, W.groundY - 104);
    sp.makeRagdoll(game, 900, W.groundY - 72);
    sp.makeRagdoll(game, 540, W.groundY - 288);
    sp.makeWreckingBall(game, 100, 60, 190);
    game.objective = 'RAGDOLL CHAOS — bounce the dummies, race the buggies, dodge the hammer';
  }

  function emptyCanvas(game) {
    ground(game);
    game.objective = 'EMPTY CANVAS — build anything, then press PLAY and break it';
  }

  var ALL = [
    { id: 'castle', name: 'Mega Castle & Wrecking Ball', build: megaCastle },
    { id: 'rube', name: 'Rube Goldberg Chain Reaction', build: rubeGoldberg },
    { id: 'arena', name: 'Ragdoll Chaos Arena', build: ragdollArena },
    { id: 'empty', name: 'Empty Canvas', build: emptyCanvas },
  ];

  return { ALL: ALL, ground: ground };
})();
