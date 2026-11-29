// CHAOS Physics Sandbox — every tuning number and colour in one place.
// The playfield is a fixed logical area; the renderer scales it to the
// canvas, so no rule below depends on the window size.
var CHAOS = window.CHAOS || {};
CHAOS.config = (function () {
  var WORLD = { w: 1080, h: 592, groundY: 552, grid: 20 };
  var STEP = 1000 / 60; // fixed timestep, ms
  var SUBSTEPS = 2; // sub-stepping for stiff joints

  // Impact speed (px per fixed step) that breaks each material.
  var BREAK = { wood: 9, glass: 3.5, tnt: 6, steel: Infinity };
  var SCORE = { wood: 10, glass: 15, tnt: 50, ragdoll: 25, steel: 0 };

  var PALETTE = {
    bg: '#0f172a', panel: '#16213a', panelEdge: '#2b3b57',
    text: '#e8f1ff', muted: '#8fa3c0', accent: '#38e1ff',
    wood: '#c98a3d', woodDark: '#8a5a20', woodLight: '#e0aa5e',
    steel: '#8fa8bf', steelDark: '#54687e', steelLight: '#c3d5e6',
    glass: 'rgba(140, 220, 255, 0.45)', glassEdge: '#bfeaff',
    tnt: '#d92b1f', tntDark: '#7d130c', hazard: '#ffd23c',
    portalBlue: '#2f9bff', portalOrange: '#ff8a2f',
    laser: '#ff4d4d', flame: '#ff9a3c', smoke: '#5a5a5a',
    ragdollSkin: '#f2c79b', ragdollShirt: '#3fa7ff', ragdollPants: '#2b3a55',
  };

  // Left palette tools, in display order.
  var TOOLS = [
    { id: 'wood', cat: 'Materials', label: 'Wood', kind: 'material' },
    { id: 'steel', cat: 'Materials', label: 'Steel', kind: 'material' },
    { id: 'glass', cat: 'Materials', label: 'Glass', kind: 'material' },
    { id: 'tnt', cat: 'Materials', label: 'TNT', kind: 'material' },
    { id: 'thruster', cat: 'Contraptions', label: 'Thruster', kind: 'contraption' },
    { id: 'motor', cat: 'Contraptions', label: 'Motor', kind: 'contraption' },
    { id: 'spring', cat: 'Contraptions', label: 'Spring', kind: 'contraption' },
    { id: 'portal', cat: 'Contraptions', label: 'Portal', kind: 'contraption' },
    { id: 'laser', cat: 'Contraptions', label: 'Laser', kind: 'contraption' },
    { id: 'ragdoll', cat: 'Spawn', label: 'Ragdolls', kind: 'spawn' },
    { id: 'buggy', cat: 'Spawn', label: 'Vehicles', kind: 'spawn' },
    { id: 'wrecking', cat: 'Spawn', label: 'Wrecking Ball', kind: 'spawn' },
  ];

  // Bottom dock actions.
  var DOCK = [
    { id: 'select', label: 'SELECT', key: '1' },
    { id: 'weld', label: 'WELD', key: '2' },
    { id: 'joint', label: 'JOINT', key: '3' },
    { id: 'delete', label: 'DELETE', key: '4' },
    { id: 'clear', label: 'CLEAR ALL', key: '5' },
  ];

  return {
    WORLD: WORLD, STEP: STEP, SUBSTEPS: SUBSTEPS,
    BREAK: BREAK, SCORE: SCORE, PALETTE: PALETTE,
    TOOLS: TOOLS, DOCK: DOCK,
  };
})();
