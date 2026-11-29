// Custom high-DPI canvas renderer — never Matter.Render. Stylized 2.5D
// beveled blocks, wood grain, steel rivets, translucent glass, glowing
// portals and lasers, particles, screen shake and the ghost preview.
CHAOS.render = (function () {
  var cfg = CHAOS.config;
  var PAL = cfg.PALETTE;
  var W = cfg.WORLD;

  function drawBody(ctx, body, game) {
    var spec = body.plugin.spec || {};
    var mat = body.plugin.material || spec.material || 'wood';
    var verts = body.vertices;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(verts[0].x, verts[0].y);
    for (var i = 1; i < verts.length; i += 1) ctx.lineTo(verts[i].x, verts[i].y);
    ctx.closePath();
    var cx = body.position.x, cy = body.position.y;
    var w = (spec.w || 40), h = (spec.h || 40);

    if (spec.kind === 'ground' || spec.kind === 'wall') {
      ctx.fillStyle = '#5d4126';
      ctx.fill();
      ctx.fillStyle = '#7fae4e';
      ctx.fillRect(cx - w / 2, cy - h / 2, w, 10);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      for (var d = 0; d < w; d += 46) {
        ctx.fillRect(cx - w / 2 + d + 8, cy - h / 2 + 16, 14, 6);
      }
      ctx.restore();
      return;
    }
    if (body.plugin.burning) {
      ctx.shadowColor = '#ff7a2a'; ctx.shadowBlur = 18;
    }
    if (mat === 'glass' || spec.material === 'glass') {
      ctx.fillStyle = PAL.glass;
      ctx.fill();
      ctx.strokeStyle = PAL.glassEdge; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + 8, cy + h / 2 - 6);
      ctx.lineTo(cx + w / 2 - 14, cy - h / 2 + 6);
      ctx.moveTo(cx - w / 2 + 20, cy + h / 2 - 6);
      ctx.lineTo(cx + w / 2 - 4, cy - h / 2 + 10);
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 2.5; ctx.stroke();
    } else if (mat === 'tnt') {
      ctx.fillStyle = PAL.tnt; ctx.fill();
      ctx.strokeStyle = PAL.tntDark; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.fillStyle = PAL.hazard;
      ctx.fillRect(cx - w / 2, cy - 5, w, 10);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('TNT', cx, cy - 12);
    } else if (mat === 'steel') {
      ctx.fillStyle = PAL.steel; ctx.fill();
      ctx.strokeStyle = PAL.steelDark; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = PAL.steelLight;
      ctx.fillRect(cx - w / 2 + 4, cy - h / 2 + 3, w - 8, 4);
      ctx.fillStyle = PAL.steelDark;
      var riv = [[-w / 2 + 8, -h / 2 + 8], [w / 2 - 8, -h / 2 + 8], [-w / 2 + 8, h / 2 - 8], [w / 2 - 8, h / 2 - 8]];
      for (var r = 0; r < riv.length; r += 1) {
        ctx.beginPath(); ctx.arc(cx + riv[r][0], cy + riv[r][1], 2.5, 0, 6.29); ctx.fill();
      }
    } else if (mat === 'ragdoll') {
      drawRagdollPart(ctx, body, spec);
    } else {
      // Wood default: grain + nails.
      ctx.fillStyle = PAL.wood; ctx.fill();
      ctx.strokeStyle = PAL.woodDark; ctx.lineWidth = 2; ctx.stroke();
      ctx.strokeStyle = 'rgba(125,79,28,0.7)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(cx - w / 2 + 6, cy - h / 6);
      ctx.lineTo(cx + w / 2 - 6, cy - h / 6);
      ctx.moveTo(cx - w / 2 + 6, cy + h / 6);
      ctx.lineTo(cx + w / 2 - 6, cy + h / 6);
      ctx.stroke();
      ctx.fillStyle = '#5d3a14';
      ctx.beginPath(); ctx.arc(cx - w / 2 + 7, cy - h / 2 + 7, 2, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + w / 2 - 7, cy + h / 2 - 7, 2, 0, 6.29); ctx.fill();
    }
    ctx.restore();
    // Round bodies (wheels, balls, motors) get a hub + spokes.
    if (body.circleRadius) drawRound(ctx, body, mat, spec);
  }

  function drawRagdollPart(ctx, body, spec) {
    var cx = body.position.x, cy = body.position.y;
    if (spec.kind === 'ragdollHead') {
      ctx.fillStyle = PAL.ragdollSkin; ctx.fill();
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 1.5; ctx.stroke();
      ctx.fillStyle = '#222';
      ctx.beginPath(); ctx.arc(cx - 4, cy - 2, 1.6, 0, 6.29); ctx.fill();
      ctx.beginPath(); ctx.arc(cx + 4, cy - 2, 1.6, 0, 6.29); ctx.fill();
    } else if (spec.kind === 'ragdollTorso') {
      ctx.fillStyle = PAL.ragdollShirt; ctx.fill();
      ctx.strokeStyle = '#1d5a8a'; ctx.lineWidth = 1.5; ctx.stroke();
    } else if (spec.kind === 'ragdollPelvis' || (spec.kind && spec.kind.indexOf('ragdollLeg') === 0)) {
      ctx.fillStyle = PAL.ragdollPants; ctx.fill();
      ctx.strokeStyle = '#16233a'; ctx.lineWidth = 1.5; ctx.stroke();
    } else {
      ctx.fillStyle = PAL.ragdollSkin; ctx.fill();
      ctx.strokeStyle = '#8a6a45'; ctx.lineWidth = 1.5; ctx.stroke();
    }
  }

  function drawRound(ctx, body, mat, spec) {
    var cx = body.position.x, cy = body.position.y, r = body.circleRadius;
    if (spec.kind === 'wreckingBall' || body.plugin.wrecking) {
      ctx.fillStyle = '#3a3f47'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#181b20'; ctx.lineWidth = 3; ctx.stroke();
      // Spikes.
      ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 3;
      for (var i = 0; i < 8; i += 1) {
        var a = (i / 8) * 6.283 + body.angle;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2));
        ctx.lineTo(cx + Math.cos(a) * (r + 9), cy + Math.sin(a) * (r + 9));
        ctx.stroke();
      }
      ctx.fillStyle = '#6a707c';
      ctx.beginPath(); ctx.arc(cx - r * 0.3, cy - r * 0.3, r * 0.25, 0, 6.29); ctx.fill();
      return;
    }
    if (spec.kind === 'motor' || body.plugin.motor) {
      ctx.fillStyle = '#4a5568'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#ffd23c'; ctx.lineWidth = 2.5; ctx.stroke();
      ctx.strokeStyle = '#c8ccd4'; ctx.lineWidth = 3;
      for (var t = 0; t < 8; t += 1) {
        var ta = (t / 8) * 6.283 + body.angle;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ta) * r, cy + Math.sin(ta) * r);
        ctx.lineTo(cx + Math.cos(ta) * (r + 6), cy + Math.sin(ta) * (r + 6));
        ctx.stroke();
      }
      ctx.fillStyle = '#ffd23c';
      ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 6.29); ctx.fill();
      return;
    }
    if (mat === 'steel' && spec.kind === 'buggyWheel') {
      ctx.fillStyle = '#22262e'; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
      ctx.strokeStyle = '#565d6b'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#c8ccd4';
      ctx.beginPath(); ctx.arc(cx, cy, 6, 0, 6.29); ctx.fill();
      return;
    }
    // Plain balls / chain links.
    ctx.fillStyle = mat === 'glass' ? PAL.glass : '#7d8896';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1.5; ctx.stroke();
  }

  function drawParticles(ctx, game) {
    var list = CHAOS.particles.list;
    for (var i = 0; i < list.length; i += 1) {
      var p = list[i];
      var a = 1 - p.life / p.max;
      if (p.kind === 'scorch') {
        ctx.globalAlpha = a * 0.6;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.ellipse(p.x, p.y, p.size, p.size * 0.45, 0, 0, 6.29); ctx.fill();
        ctx.globalAlpha = 1;
        continue;
      }
      if (p.kind === 'popup') {
        ctx.globalAlpha = a;
        ctx.font = 'bold ' + p.size + 'px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
        continue;
      }
      ctx.globalAlpha = Math.max(0, a);
      if (p.kind === 'flame') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * a + 1, 0, 6.29); ctx.fill();
      } else if (p.kind === 'smoke') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - a * 0.6), 0, 6.29); ctx.fill();
      } else if (p.kind === 'spark') {
        ctx.strokeStyle = p.color; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); ctx.stroke();
      } else {
        ctx.save();
        ctx.translate(p.x, p.y); ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawOverlays(ctx, game) {
    var M = window.Matter;
    // Constraints: welds, chains, axles, pins.
    var cons = M.Composite.allConstraints(game.world);
    for (var i = 0; i < cons.length; i += 1) {
      var c = cons[i];
      if (!c.bodyA || !c.bodyB) continue;
      var ax = c.bodyA.position.x + (c.pointA ? c.pointA.x : 0);
      var ay = c.bodyA.position.y + (c.pointA ? c.pointA.y : 0);
      var bx = c.bodyB.position.x + (c.pointB ? c.pointB.x : 0);
      var by = c.bodyB.position.y + (c.pointB ? c.pointB.y : 0);
      var isChain = c.bodyA.label === 'chain' || c.bodyB.label === 'chain' || c.bodyA.label === 'wreckingBall' || c.bodyB.label === 'wreckingBall';
      ctx.strokeStyle = isChain ? '#3a3f47' : 'rgba(56,225,255,0.85)';
      ctx.lineWidth = isChain ? 4 : 2;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
      // Rivet dot only on player-made welds/pins — ragdoll and axle links
      // stay clean so the dummies don't look bolted together.
      if (!isChain && c.plugin && (c.plugin.weld || c.plugin.pin)) {
        ctx.fillStyle = '#ffd23c';
        ctx.beginPath(); ctx.arc((ax + bx) / 2, (ay + by) / 2, 3, 0, 6.29); ctx.fill();
      }
    }
    // Portals: glowing rings with a slow swirl.
    for (var p = 0; p < game.contraptions.length; p += 1) {
      var t = game.contraptions[p];
      if (t.kind === 'portalPair') {
        drawPortal(ctx, t.a, '#2f9bff', game.tick);
        drawPortal(ctx, t.b, '#ff8a2f', game.tick);
      } else if (t.kind === 'laser' && t.on && t.beam) {
        ctx.save();
        ctx.shadowColor = '#ff4d4d'; ctx.shadowBlur = 14;
        ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 3.5;
        for (var s = 0; s < t.beam.length; s += 1) {
          var seg = t.beam[s];
          ctx.beginPath(); ctx.moveTo(seg.x1, seg.y1); ctx.lineTo(seg.x2, seg.y2); ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 1.2;
        for (var s2 = 0; s2 < t.beam.length; s2 += 1) {
          var sg = t.beam[s2];
          ctx.beginPath(); ctx.moveTo(sg.x1, sg.y1); ctx.lineTo(sg.x2, sg.y2); ctx.stroke();
        }
        ctx.restore();
        // Turret glow.
        ctx.fillStyle = '#ff4d4d';
        ctx.beginPath(); ctx.arc(t.x, t.y, 6, 0, 6.29); ctx.fill();
      }
    }
    // Grab spring: the visible elastic line of the MouseConstraint.
    var mc = game.mouseConstraint;
    if (mc && mc.constraint && mc.constraint.bodyB) {
      var mp = mc.mouse.position;
      var bp = mc.constraint.bodyB.position;
      ctx.save();
      ctx.strokeStyle = '#7dff6a'; ctx.lineWidth = 3;
      ctx.beginPath();
      var segs = 8;
      for (var k = 0; k <= segs; k += 1) {
        var f = k / segs;
        var px = mp.x + (bp.x - mp.x) * f;
        var py = mp.y + (bp.y - mp.y) * f + (k % 2 === 0 ? 0 : 7);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.fillStyle = '#7dff6a';
      ctx.beginPath(); ctx.arc(mp.x, mp.y, 6, 0, 6.29); ctx.fill();
      ctx.restore();
    }
    // Ghost preview while placing.
    var g = game.ghost;
    if (g) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      ctx.fillStyle = g.ok ? '#38e1ff' : '#e5534b';
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.rect(g.x - g.w / 2, g.y - g.h / 2, g.w, g.h);
      ctx.fill(); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fff';
      ctx.fillText(g.label, g.x, g.y - g.h / 2 - 8);
      ctx.restore();
    }
    drawGoals(ctx, game);
  }

  /** Goals HUD panel (RT H-3): % destroyed + TNT chain + tower goal, drawn
   *  in-world at the top right so every screenshot carries it. */
  function drawGoals(ctx, game) {
    if (!CHAOS.goals) return;
    var lines = CHAOS.goals.lines(game);
    var snap = CHAOS.goals.snapshot(game);
    var PW = 420, PH = 100, PX = W.w - PW - 14, PY = 12;
    ctx.save();
    ctx.fillStyle = 'rgba(10,16,30,0.72)';
    ctx.fillRect(PX, PY, PW, PH);
    ctx.strokeStyle = '#2b3b57'; ctx.lineWidth = 2;
    ctx.strokeRect(PX, PY, PW, PH);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillStyle = '#ffc93c';
    ctx.fillText(lines[0], PX + 12, PY + 26);
    // Progress bar under the % line.
    ctx.fillStyle = '#2b3b57';
    ctx.fillRect(PX + 12, PY + 34, PW - 24, 8);
    ctx.fillStyle = '#ff5a2a';
    ctx.fillRect(PX + 12, PY + 34, (PW - 24) * snap.destroyedPct / 100, 8);
    ctx.fillStyle = '#ff9a3c';
    ctx.fillText(lines[1], PX + 12, PY + 66);
    ctx.fillStyle = '#7dff6a';
    ctx.fillText(lines[2], PX + 12, PY + 92);
    ctx.restore();
  }

  function drawPortal(ctx, mouth, color, tick) {
    ctx.save();
    ctx.shadowColor = color; ctx.shadowBlur = 18;
    ctx.strokeStyle = color; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(mouth.x, mouth.y, mouth.r, 0, 6.29); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2;
    var a0 = tick * 0.06;
    ctx.beginPath(); ctx.arc(mouth.x, mouth.y, mouth.r - 8, a0, a0 + 4.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(mouth.x, mouth.y, mouth.r - 16, -a0, -a0 + 3.4); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.arc(mouth.x, mouth.y, mouth.r - 4, 0, 6.29); ctx.fill();
    ctx.restore();
  }

  /** Paint one frame. Handles HiDPI sizing, shake and the world transform. */
  function draw(game, canvas) {
    var ctx = canvas.getContext('2d');
    var dpr = window.devicePixelRatio || 1;
    var cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    var scale = Math.min(cw / W.w, ch / W.h);
    var ox = (cw - W.w * scale) / 2, oy = (ch - W.h * scale) / 2;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(dpr * scale, 0, 0, dpr * scale, dpr * ox, dpr * oy);
    // Sky gradient + grid + distant skyline.
    var sky = ctx.createLinearGradient(0, 0, 0, W.h);
    sky.addColorStop(0, '#1b2b4a');
    sky.addColorStop(0.6, '#274067');
    sky.addColorStop(1, '#3a2f4d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W.w, W.h);
    ctx.fillStyle = 'rgba(10,16,30,0.55)';
    for (var b = 0; b < 14; b += 1) {
      var bw = 46 + ((b * 37) % 60);
      ctx.fillRect(b * 82, W.groundY - 60 - ((b * 53) % 90), bw, 200);
    }
    ctx.strokeStyle = 'rgba(140,170,220,0.10)';
    ctx.lineWidth = 1;
    for (var gx = 0; gx <= W.w; gx += W.grid) {
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, W.h); ctx.stroke();
    }
    for (var gy = 0; gy <= W.h; gy += W.grid) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W.w, gy); ctx.stroke();
    }
    // Screen shake.
    if (game.shakeMag > 0.3) {
      var sx = (CHAOS.rng.next() - 0.5) * game.shakeMag;
      var sy = (CHAOS.rng.next() - 0.5) * game.shakeMag;
      ctx.translate(sx, sy);
    }
    var M = window.Matter;
    var bodies = M.Composite.allBodies(game.world);
    for (var i = 0; i < bodies.length; i += 1) drawBody(ctx, bodies[i], game);
    drawOverlays(ctx, game);
    drawParticles(ctx, game);
    // Objective banner, drawn in-world so screenshots carry it.
    // Truncated by measured width so it never collides with the goals
    // panel on the right (RT H-2 / QA MINOR #8).
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    var label = game.objective || '';
    var maxBannerW = W.w - 14 - 22 - 420 - 14 - 20; // leave room for goals panel
    while (label.length > 1 && ctx.measureText(label + '…').width > maxBannerW) {
      label = label.slice(0, -1);
    }
    if (label.length < (game.objective || '').length) label += '…';
    var tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(10,16,30,0.72)';
    ctx.fillRect(14, 12, tw + 22, 34);
    ctx.fillStyle = '#ffc93c';
    ctx.fillText(label, 25, 36);
  }

  return { draw: draw };
})();
