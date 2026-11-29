// Boot + DOM wiring: HUD buttons and sliders, preset dropdown, palette,
// bottom dock, score display. The canvas game itself lives in world.js;
// this file only connects the DOM to it.
CHAOS.main = (function () {
  var cfg = CHAOS.config;

  function el(id) { return document.getElementById(id); }

  function buildPalette(input) {
    var host = el('palette');
    var cats = {};
    for (var i = 0; i < cfg.TOOLS.length; i += 1) {
      var t = cfg.TOOLS[i];
      if (!cats[t.cat]) {
        var h = document.createElement('div');
        h.className = 'cat';
        h.textContent = t.cat.toUpperCase();
        host.appendChild(h);
        cats[t.cat] = document.createElement('div');
        cats[t.cat].className = 'catGrid';
        host.appendChild(cats[t.cat]);
      }
      var b = document.createElement('button');
      b.className = 'tool';
      b.dataset.tool = t.id;
      b.innerHTML = '<span class="ico">' + iconFor(t.id) + '</span><span class="lbl">' + t.label + '</span>';
      b.title = t.label + ' — click, then use the canvas';
      b.addEventListener('click', function () {
        input.setTool(this.dataset.tool);
      });
      cats[t.cat].appendChild(b);
    }
  }

  function iconFor(id) {
    var icons = {
      wood: '<svg viewBox="0 0 24 24"><rect x="2" y="8" width="20" height="8" rx="1" fill="#c98a3d" stroke="#7d4f1c"/><line x1="4" y1="11" x2="20" y2="11" stroke="#7d4f1c"/><line x1="4" y1="13.5" x2="20" y2="13.5" stroke="#7d4f1c"/></svg>',
      steel: '<svg viewBox="0 0 24 24"><rect x="2" y="8" width="20" height="8" rx="1" fill="#8fa8bf" stroke="#54687e"/><circle cx="6" cy="12" r="1.4" fill="#54687e"/><circle cx="18" cy="12" r="1.4" fill="#54687e"/></svg>',
      glass: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="16" height="16" rx="1" fill="rgba(140,220,255,0.45)" stroke="#bfeaff"/><line x1="7" y1="18" x2="17" y2="6" stroke="#fff" stroke-width="1.4"/></svg>',
      tnt: '<svg viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2" fill="#d92b1f" stroke="#7d130c"/><rect x="5" y="10" width="14" height="4" fill="#ffd23c"/><text x="12" y="16.5" font-size="6" text-anchor="middle" fill="#fff" font-weight="bold">TNT</text></svg>',
      thruster: '<svg viewBox="0 0 24 24"><path d="M12 2 L17 12 L12 10 L7 12 Z" fill="#c8ccd4" stroke="#54687e"/><path d="M10 13 L14 13 L12 21 Z" fill="#ff9a3c"/></svg>',
      motor: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="#4a5568" stroke="#ffd23c" stroke-width="1.6"/><circle cx="12" cy="12" r="2.4" fill="#ffd23c"/></svg>',
      spring: '<svg viewBox="0 0 24 24"><path d="M6 4 h12 M7 8 h10 M7 12 h10 M7 16 h10 M6 20 h12" stroke="#c8ccd4" stroke-width="2" fill="none"/></svg>',
      portal: '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="12" rx="7" ry="9" fill="none" stroke="#2f9bff" stroke-width="2.4"/><ellipse cx="12" cy="12" rx="3.5" ry="5" fill="none" stroke="#ff8a2f" stroke-width="1.6"/></svg>',
      laser: '<svg viewBox="0 0 24 24"><rect x="3" y="10" width="7" height="4" rx="1" fill="#4a5568"/><line x1="10" y1="12" x2="22" y2="12" stroke="#ff4d4d" stroke-width="2.6"/></svg>',
      ragdoll: '<svg viewBox="0 0 24 24"><circle cx="12" cy="5" r="3" fill="#f2c79b"/><line x1="12" y1="8" x2="12" y2="14" stroke="#3fa7ff" stroke-width="2.6"/><line x1="12" y1="10" x2="6" y2="7" stroke="#f2c79b" stroke-width="2"/><line x1="12" y1="10" x2="18" y2="7" stroke="#f2c79b" stroke-width="2"/><line x1="12" y1="14" x2="8" y2="21" stroke="#2b3a55" stroke-width="2.4"/><line x1="12" y1="14" x2="16" y2="21" stroke="#2b3a55" stroke-width="2.4"/></svg>',
      buggy: '<svg viewBox="0 0 24 24"><rect x="4" y="9" width="13" height="6" rx="1.5" fill="#d92b1f"/><circle cx="8" cy="17" r="3" fill="#22262e" stroke="#565d6b"/><circle cx="17" cy="17" r="3" fill="#22262e" stroke="#565d6b"/></svg>',
      wrecking: '<svg viewBox="0 0 24 24"><circle cx="12" cy="15" r="6" fill="#3a3f47" stroke="#c8ccd4"/><line x1="12" y1="9" x2="12" y2="2" stroke="#c8ccd4" stroke-width="1.6"/><line x1="6" y1="4" x2="18" y2="4" stroke="#c8ccd4" stroke-width="1"/></svg>',
    };
    return icons[id] || '';
  }

  function buildDock(input, game) {
    var host = el('dock');
    for (var i = 0; i < cfg.DOCK.length; i += 1) {
      (function (d) {
        var b = document.createElement('button');
        b.className = 'dockBtn';
        b.dataset.dock = d.id;
        b.innerHTML = '<span class="lbl">' + d.label + '</span><span class="key">' + d.key + '</span>';
        b.addEventListener('click', function () {
          if (d.id === 'clear') { input.clearAll(); return; }
          input.setDock(d.id);
        });
        host.appendChild(b);
      })(cfg.DOCK[i]);
    }
  }

  function buildPresetSelect(game) {
    var sel = el('preset');
    for (var i = 0; i < CHAOS.presets.ALL.length; i += 1) {
      var o = document.createElement('option');
      o.value = CHAOS.presets.ALL[i].id;
      o.textContent = CHAOS.presets.ALL[i].name;
      sel.appendChild(o);
    }
    sel.addEventListener('change', function () { game.loadPreset(sel.value); });
  }

  function boot() {
    var canvas = el('stage');
    var game = CHAOS.world.createGame(canvas);
    var input = CHAOS.input.createInput(game, canvas);

    var ui = {
      refreshScore: function () {
        el('score').textContent = 'SCORE ' + game.score + (game.combo > 1 ? '  ·  COMBO x' + game.combo : '');
      },
      refreshAll: function () {
        ui.refreshScore();
        el('playBtn').textContent = game.playing ? '❚❚ PAUSE' : '▶ PLAY';
        el('playBtn').classList.toggle('live', game.playing);
        el('preset').value = game.presetId;
        // Active states.
        var tools = document.querySelectorAll('#palette .tool');
        for (var i = 0; i < tools.length; i += 1) {
          tools[i].classList.toggle('active', tools[i].dataset.tool === input.state.tool);
        }
        var docks = document.querySelectorAll('#dock .dockBtn');
        for (var j = 0; j < docks.length; j += 1) {
          docks[j].classList.toggle('active', docks[j].dataset.dock === input.state.tool);
        }
        el('slowmo').classList.toggle('on', Math.abs(game.timeScale - 0.25) < 0.01);
        el('timeVal').textContent = game.timeScale.toFixed(2) + 'x';
        el('gravVal').textContent = (game.gravity >= 0 ? '+' : '') + game.gravity.toFixed(1) + 'G';
      },
      toggleMute: function () {
        CHAOS.audio.setMuted(!CHAOS.audio.isMuted());
        el('muteBtn').textContent = CHAOS.audio.isMuted() ? '🔇 MUTED' : '🔊 SOUND';
      },
    };
    window.CHAOS.ui = ui;

    buildPalette(input);
    buildDock(input, game);
    buildPresetSelect(game);

    el('playBtn').addEventListener('click', function () { CHAOS.audio.unlock(); game.togglePlay(); });
    el('resetBtn').addEventListener('click', function () { CHAOS.audio.unlock(); game.reset(); });
    el('muteBtn').addEventListener('click', function () { CHAOS.audio.unlock(); ui.toggleMute(); });
    el('slowmo').addEventListener('click', function () {
      game.setTimeScale(Math.abs(game.timeScale - 0.25) < 0.01 ? 1 : 0.25);
      el('timeRange').value = game.timeScale;
    });
    el('timeRange').addEventListener('input', function () { game.setTimeScale(parseFloat(this.value)); });
    el('gravRange').addEventListener('input', function () { game.setGravity(parseFloat(this.value)); });

    // Shot staging (?shot=castle|blast|build|ragdoll&seed=N) — deterministic.
    var params = new URLSearchParams(window.location.search);
    var shot = params.get('shot');
    var seedParam = parseInt(params.get('seed') || '', 10);
    var seed = Number.isInteger(seedParam) ? seedParam : 7;

    game.loadPreset('castle');
    if (shot) {
      CHAOS.shots.stageShot(game, shot, seed);
      game.playing = false;
      ui.refreshAll();
      var painted = 0;
      (function paint() {
        CHAOS.render.draw(game, canvas);
        painted += 1;
        if (painted < 2) requestAnimationFrame(paint);
        else window.__shotReady = true;
      })();
    } else {
      ui.refreshAll();
      CHAOS.world.startLoop(game);
    }

    // Debug/test hooks (read-only state for the QA harness).
    window.__chaos = {
      game: game,
      audioState: function () { return CHAOS.audio.state(); },
      audioUnlocked: function () { return CHAOS.audio.isUnlocked(); },
      bodyCount: function () { return window.Matter.Composite.allBodies(game.world).length; },
      score: function () { return game.score; },
      goals: function () { return CHAOS.goals ? CHAOS.goals.snapshot(game) : null; },
      pausedGrab: function () {
        var pg = CHAOS.inputState && CHAOS.inputState.pausedGrab;
        return pg ? (pg.body.label || 'body') : null;
      },
      snapshotJson: function () { return JSON.stringify(CHAOS.snapshot.take(game)); },
    };
  }

  document.addEventListener('DOMContentLoaded', boot);
  return { boot: boot };
})();
