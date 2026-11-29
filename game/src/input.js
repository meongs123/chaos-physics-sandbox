// Input: pointer tools on the canvas, the MouseConstraint grab hand with
// its visible elastic spring, ghost placement preview, and keyboard.
// Audio unlocks on the first pointer/key gesture (hard requirement 3).
CHAOS.input = (function () {
  var M = window.Matter;
  var cfg = CHAOS.config;
  var W = cfg.WORLD;

  function createInput(game, canvas) {
    var state = {
      tool: 'wood', dock: 'select', snap: true,
      dragStart: null, dragNow: null,
      portalFirst: null, weldFirst: null,
      mouse: null, mouseConstraint: null,
    };
    CHAOS.inputState = state;

    // --- the grab hand: a real Matter MouseConstraint (hard requirement 2) ---
    var mouse = M.Mouse.create(canvas);
    var mc = M.MouseConstraint.create(game.engine, {
      mouse: mouse,
      constraint: { stiffness: 0.1, damping: 0.08, length: 0 },
    });
    M.Composite.add(game.world, mc);
    game.mouseConstraint = mc;
    game.mouse = mouse;
    state.mouse = mouse;
    state.mouseConstraint = mc;
    setMouseGrab(game, state, true);

    function syncMouseScale() {
      var rect = canvas.getBoundingClientRect();
      var s = Math.min(rect.width / W.w, rect.height / W.h);
      var ox = (rect.width - W.w * s) / 2, oy = (rect.height - W.h * s) / 2;
      M.Mouse.setScale(mouse, { x: 1 / s, y: 1 / s });
      M.Mouse.setOffset(mouse, { x: -ox / s, y: -oy / s });
    }
    syncMouseScale();
    window.addEventListener('resize', syncMouseScale);
    state.syncMouseScale = syncMouseScale;

    function worldPos(e) {
      var rect = canvas.getBoundingClientRect();
      var s = Math.min(rect.width / W.w, rect.height / W.h);
      var ox = (rect.width - W.w * s) / 2, oy = (rect.height - W.h * s) / 2;
      return {
        x: (e.clientX - rect.left - ox) / s,
        y: (e.clientY - rect.top - oy) / s,
      };
    }
    function snap(v) { return state.snap ? Math.round(v / W.grid) * W.grid : v; }

    function bodyAt(p, maxD) {
      var bodies = M.Composite.allBodies(game.world);
      var best = null, bd = maxD == null ? 46 : maxD;
      for (var i = 0; i < bodies.length; i += 1) {
        var b = bodies[i];
        if (b.isStatic && b.label !== 'ground') { /* statics selectable too */ }
        var d = Math.hypot(b.position.x - p.x, b.position.y - p.y);
        if (d < bd) { bd = d; best = b; }
      }
      return best;
    }

    function afterEdit() {
      // Edits in Pause mode are snapshotted at once (hard requirement 1).
      if (!game.playing) game.snapshotData = CHAOS.snapshot.take(game);
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    }

    canvas.addEventListener('pointerdown', function (e) {
      CHAOS.audio.unlock();
      var p = worldPos(e);
      if (p.x < 0 || p.x > W.w || p.y < 0 || p.y > W.h) return;
      var tool = state.tool; // one active selection: palette tool or dock action
      if (tool === 'wood' || tool === 'steel' || tool === 'glass' || tool === 'tnt') {
        state.dragStart = { x: snap(p.x), y: snap(p.y) };
        state.dragNow = { x: snap(p.x), y: snap(p.y) };
        return;
      }
      if (tool === 'thruster' || tool === 'motor' || tool === 'spring' ||
          tool === 'ragdoll' || tool === 'buggy' || tool === 'wrecking' || tool === 'laser') {
        placeThing(tool, p);
        return;
      }
      if (tool === 'portal') {
        if (!state.portalFirst) { state.portalFirst = p; game.ghost = { x: p.x, y: p.y, w: 88, h: 88, label: 'PORTAL A — click exit', ok: true }; }
        else {
          CHAOS.contraptions.addPortalPair(game, state.portalFirst.x, state.portalFirst.y, p.x, p.y);
          state.portalFirst = null; game.ghost = null; afterEdit();
        }
        return;
      }
      // Dock actions (the active selection is a dock id).
      if (tool === 'weld') {
        var wb = bodyAt(p, 60);
        if (!wb) return;
        if (!state.weldFirst) { state.weldFirst = wb; }
        else if (state.weldFirst !== wb) {
          var c = M.Constraint.create({
            bodyA: state.weldFirst, bodyB: wb, stiffness: 1, length: 0, damping: 0.1,
          });
          c.plugin = { weld: true };
          M.Composite.add(game.world, c);
          state.weldFirst = null; afterEdit();
        }
        return;
      }
      if (tool === 'joint') {
        var jb = bodyAt(p, 60);
        if (!jb || jb.isStatic) return;
        var pin = M.Constraint.create({
          bodyA: null, bodyB: jb,
          pointA: { x: p.x, y: p.y },
          pointB: { x: p.x - jb.position.x, y: p.y - jb.position.y },
          stiffness: 1, length: 0,
        });
        pin.plugin = { pin: true };
        M.Composite.add(game.world, pin);
        afterEdit();
        return;
      }
      if (tool === 'delete') {
        var db = bodyAt(p, 60);
        if (db && db.label !== 'ground' && db.label !== 'wall') {
          M.Composite.remove(game.world, db);
          afterEdit();
        }
        return;
      }
      // 'select' dock: the MouseConstraint handles the grab itself.
      // Clicking a laser turret toggles it on/off.
      var clicked = bodyAt(p, 40);
      if (clicked && clicked.label === 'laser') {
        for (var li = 0; li < game.contraptions.length; li += 1) {
          var lz = game.contraptions[li];
          if (lz.kind === 'laser' && lz.body === clicked) { lz.on = !lz.on; }
        }
      }
    });

    canvas.addEventListener('pointermove', function (e) {
      var p = worldPos(e);
      if (!state.dragStart) return;
      state.dragNow = { x: snap(p.x), y: snap(p.y) };
      var w = Math.abs(state.dragNow.x - state.dragStart.x);
      var h = Math.abs(state.dragNow.y - state.dragStart.y);
      game.ghost = {
        x: (state.dragStart.x + state.dragNow.x) / 2,
        y: (state.dragStart.y + state.dragNow.y) / 2,
        w: Math.max(20, w), h: Math.max(20, h),
        label: state.tool.toUpperCase() + ' — release to place',
        ok: w >= 20 && h >= 20 && w <= 400 && h <= 300,
      };
    });

    canvas.addEventListener('pointerup', function (e) {
      CHAOS.audio.unlock();
      if (!state.dragStart) return;
      var p = worldPos(e);
      var x1 = state.dragStart.x, y1 = state.dragStart.y;
      var x2 = snap(p.x), y2 = snap(p.y);
      var w = Math.abs(x2 - x1), h = Math.abs(y2 - y1);
      state.dragStart = null; state.dragNow = null; game.ghost = null;
      if (w < 20 || h < 20 || w > 400 || h > 300) return;
      var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
      CHAOS.materials.makeBlock(game.world, state.tool, cx, cy, w, h);
      afterEdit();
    });

    canvas.addEventListener('pointerleave', function () {
      state.dragStart = null; state.dragNow = null; game.ghost = null;
    });

    function placeThing(tool, p) {
      if (tool === 'thruster') {
        var host = bodyAt(p, 70);
        if (host && !host.isStatic) {
          var t = { kind: 'thruster', body: host, angle: -Math.PI / 2, on: true };
          game.contraptions.push(t);
        } else {
          CHAOS.contraptions.addThruster(game, p.x, p.y, -Math.PI / 2);
        }
      } else if (tool === 'motor') CHAOS.contraptions.addMotor(game, p.x, p.y);
      else if (tool === 'spring') CHAOS.contraptions.addSpring(game, p.x, p.y + 9, 100);
      else if (tool === 'laser') CHAOS.contraptions.addLaser(game, p.x, p.y, 0);
      else if (tool === 'ragdoll') CHAOS.spawns.makeRagdoll(game, p.x, p.y - 40);
      else if (tool === 'buggy') CHAOS.spawns.makeBuggy(game, p.x, p.y);
      else if (tool === 'wrecking') CHAOS.spawns.makeWreckingBall(game, p.x, Math.max(30, p.y - 210), 210);
      afterEdit();
    }

    window.addEventListener('keydown', function (e) {
      CHAOS.audio.unlock();
      if (e.code === 'Space') { e.preventDefault(); game.togglePlay(); }
      else if (e.code === 'KeyR') game.reset();
      else if (e.code === 'KeyG') { state.snap = !state.snap; }
      else if (e.code === 'KeyM') { if (window.CHAOS.ui) window.CHAOS.ui.toggleMute(); }
      else if (e.code === 'Digit1') setDock('select');
      else if (e.code === 'Digit2') setDock('weld');
      else if (e.code === 'Digit3') setDock('joint');
      else if (e.code === 'Digit4') setDock('delete');
      else if (e.code === 'Digit5') clearAll();
    });

    function setDock(id) {
      state.dock = id;
      state.tool = id; // dock id becomes the single active selection
      setMouseGrab(game, state, id === 'select');
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    }
    function setTool(id) {
      state.tool = id;
      state.dock = id === 'select' ? 'select' : state.dock;
      // Build tools disarm the grab so a drag draws a block, not a body.
      var isBuild = ['wood', 'steel', 'glass', 'tnt', 'thruster', 'motor', 'spring', 'portal', 'laser', 'ragdoll', 'buggy', 'wrecking'].indexOf(id) >= 0;
      setMouseGrab(game, state, !isBuild);
      if (window.CHAOS.ui) window.CHAOS.ui.refreshAll();
    }
    function clearAll() {
      var bodies = M.Composite.allBodies(game.world);
      for (var i = 0; i < bodies.length; i += 1) {
        if (bodies[i].label !== 'ground' && bodies[i].label !== 'wall') M.Composite.remove(game.world, bodies[i]);
      }
      M.Composite.clear(game.world, false, false);
      // Re-add ground + walls.
      CHAOS.presets.ground(game);
      game.contraptions.length = 0;
      game.ragdolls.length = 0;
      game.buggies.length = 0;
      game.wreckingBalls.length = 0;
      if (game.readdMouseConstraint) game.readdMouseConstraint();
      afterEdit();
    }

    return { state: state, setTool: setTool, setDock: setDock, clearAll: clearAll, syncMouseScale: syncMouseScale };
  }

  /** Enable/disable grabbing by masking the MouseConstraint filter. */
  function setMouseGrab(game, state, on) {
    if (!state.mouseConstraint) return;
    state.mouseConstraint.collisionFilter.mask = on ? 0xffffffff : 0;
  }

  return { createInput: createInput };
})();
