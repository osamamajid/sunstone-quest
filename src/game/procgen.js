// Endless Expedition: every stage is generated from a seed, by chaining gameplay "segments"
// (gaps, logs, rafts, fire, puzzles, climbs...) with randomized parameters, theme, time of day,
// decoration and name. A signature of each stage is remembered so no layout ever repeats.
import { THEMES } from '../three/materials.js';
import { state, save, ISLANDS, PER_WORLD } from '../state.js';
import { LEVELS } from './levels.js';

const THEME_KEYS = ['sand', 'jungle', 'pirate', 'volcano', 'frost', 'autumn', 'crystal', 'desert', 'swamp', 'sky'];
const ENEMY = { sand: ['snake', 'beetle'], jungle: ['snake', 'beetle'], pirate: ['crab'], volcano: ['slime'], frost: ['frost'], autumn: ['beetle', 'snake'], crystal: ['frost', 'beetle'], desert: ['snake', 'crab'], swamp: ['snake', 'slime'], sky: ['frost', 'beetle'] };

const WORDS = {
  sand: { a: ['Golden', 'Sunbaked', 'Amber', 'Hidden', 'Whispering', 'Shimmering', 'Forgotten'], b: ['Dunes', 'Oasis', 'Ruins', 'Steps', 'Shrine', 'Causeway', 'Atoll'] },
  jungle: { a: ['Emerald', 'Mossy', 'Tangled', 'Misty', 'Roaring', 'Verdant', 'Secret'], b: ['Hollow', 'Canopy', 'Falls', 'Grove', 'Thicket', 'Ravine', 'Temple'] },
  pirate: { a: ['Sunken', 'Stormy', 'Cutlass', 'Coral', 'Rusty', 'Smuggler\'s', 'Lantern'], b: ['Cove', 'Docks', 'Reef', 'Harbor', 'Shipwreck', 'Lagoon', 'Wharf'] },
  volcano: { a: ['Molten', 'Ember', 'Scorched', 'Obsidian', 'Smoldering', 'Crimson', 'Ashen'], b: ['Forge', 'Caldera', 'Crater', 'Keep', 'Vents', 'Bastion', 'Pits'] },
  frost: { a: ['Frozen', 'Glacial', 'Crystal', 'Howling', 'Silver', 'Snowy', 'Aurora'], b: ['Peaks', 'Pass', 'Summit', 'Cliffs', 'Ridge', 'Spires', 'Cavern'] },
  autumn: { a: ['Amber', 'Rustling', 'Copper', 'Harvest', 'Fading', 'Golden', 'Russet'], b: ['Grove', 'Trail', 'Hollow', 'Orchard', 'Glade', 'Bridge', 'Thicket'] },
  crystal: { a: ['Violet', 'Gleaming', 'Prism', 'Echoing', 'Starlit', 'Shattered', 'Humming'], b: ['Grotto', 'Vault', 'Geode', 'Tunnel', 'Chasm', 'Gallery', 'Deep'] },
  desert: { a: ['Scorching', 'Buried', 'Crimson', 'Wandering', 'Silent', 'Copper', 'Lost'], b: ['Canyon', 'Mesa', 'Caravan', 'Tomb', 'Dunes', 'Outpost', 'Arches'] },
  swamp: { a: ['Murky', 'Firefly', 'Sunken', 'Whispering', 'Moonlit', 'Gloomy', 'Tangled'], b: ['Bog', 'Marsh', 'Mire', 'Bayou', 'Fen', 'Roots', 'Crossing'] },
  sky: { a: ['Floating', 'Radiant', 'Cloudtop', 'Celestial', 'Windswept', 'Marble', 'Eternal'], b: ['Stairway', 'Gardens', 'Bridges', 'Spire', 'Terrace', 'Sanctum', 'Gate'] },
};

const TIMES = {
  day: { mix: 0, sun: 1, label: 'Day' },
  golden: { sky: ['#e07a3a', '#ffc078', '#ffe9c0'], fog: 0xffd9a8, sunCol: 0xffc890, mix: 0.6, sun: 0.9, label: 'Golden hour' },
  dusk: { sky: ['#2a2a6a', '#8a5aa8', '#ffb08a'], fog: 0xb890b0, sunCol: 0xffb0a0, mix: 0.6, sun: 0.7, label: 'Dusk' },
  misty: { sky: ['#7a9ab0', '#c8d8e0', '#eef2f2'], fog: 0xd8e2e6, sunCol: 0xf0f4f8, mix: 0.55, sun: 0.75, label: 'Misty' },
};

export function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hex = (c) => '#' + c.toString(16).padStart(6, '0');
function mixHex(a, b, k) {
  const pa = parseInt(a.replace('#', ''), 16), pb = parseInt(b.replace('#', ''), 16);
  const ch = (s) => Math.round(((pa >> s) & 255) * (1 - k) + ((pb >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
}

// ---- segment library (each starts at ctx.z on ground of height ctx.top, and ends on new ground) ----
function ground(B, c, len, w = 8 + c.r() * 2, opts) { B.ground(c.x, c.z - len / 2, w, len, c.top, opts); const z0 = c.z; c.z -= len; return { z0, z1: c.z, w }; }
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

const SEG = {
  runway(B, c) {
    const len = 9 + Math.floor(c.r() * 6); const g = ground(B, c, len);
    B.coins(c.x, g.z0 - 1.5, c.x, g.z1 + 1.5, 4 + Math.floor(c.r() * 3), c.top);
    if (c.r() < 0.35 + c.diff * 0.1) B.enemy(pick(c.r, c.enemies), [c.x - 2.5, (g.z0 + g.z1) / 2], [c.x + 2.5, (g.z0 + g.z1) / 2], c.top);
    if (c.r() < 0.3) B.gem(c.x + (c.r() < 0.5 ? -3 : 3), (g.z0 + g.z1) / 2, c.top);
    return g;
  },
  gap(B, c) {
    let gap = 1.6 + c.r() * (1.0 + c.diff * 0.35); gap = Math.min(gap, 3.0);
    let dh = pick(c.r, [-1.5, -1, 0, 0, 0.8, 1.2]); if (c.top + dh < 0) dh = 0; if (dh > 0) gap = Math.min(gap, 2.4);
    B.coinArc(c.x, c.z + 0.5, c.x, c.z - gap - 0.5, 4, Math.max(c.top, c.top + dh), 1.3);
    c.z -= gap; c.top += dh;
    return ground(B, c, 7 + Math.floor(c.r() * 4));
  },
  logs(B, c) {
    const k = 1 + Math.floor(c.r() * Math.min(3, 1 + c.diff)); const len = 6 + k * 5.5;
    const g = ground(B, c, len, 4.6, { deco: false });
    for (let i = 0; i < k; i++) B.log(c.x, g.z0 - 3.5 - i * 5.5, c.top, 'x', Math.min(2.4, 1.5 + c.diff * 0.15 + c.r() * 0.3), c.r() * 6);
    B.coins(c.x, g.z0 - 1, c.x, g.z1 + 1, 3 + k * 2, c.top);
    return g;
  },
  fallers(B, c) {
    const n = 2 + Math.floor(c.r() * Math.min(4, 2 + c.diff)); let x = c.x; let z = c.z - 2.0;
    for (let i = 0; i < n; i++) { x = Math.max(-0.8, Math.min(0.8, x + (c.r() - 0.5) * 1.0)); B.falling(x, z, 2.6, 2.6, c.top); if (i === Math.floor(n / 2)) B.gem(x, z, c.top + 0.3); z -= 3.3; }
    c.z = z + 3.3 - 1.3 - 0.7;
    return ground(B, c, 8);
  },
  rafts(B, c) {
    if (c.top > 0.5) return SEG.gap(B, c);
    if (c.r() < 0.5) { // forward ferry
      const zc = c.z - 3.5; B.moving([c.x, zc, 0], [c.x, zc - 4.5, 0], 3, 3, 5 + c.r() * 1.5);
      B.coinArc(c.x, zc, c.x, zc - 4.5, 3, 0, 0.6);
      c.z = zc - 4.5 - 1.5 - 0.9;
    } else { // drifting sideways rafts
      const n = 2 + Math.floor(c.r() * 2); let zc = c.z - 3.5; const per = 6.5 + c.r() * 1.5;
      for (let i = 0; i < n; i++) { B.moving([c.x - 2, zc, 0], [c.x + 2, zc, 0], 3.6, 3, per); B.coins(c.x, zc, c.x, zc, 1, 0.4); zc -= 5; }
      c.z = zc + 5 - 1.5 - 2;
    }
    return ground(B, c, 8);
  },
  fire(B, c) {
    const k = 1 + Math.floor(c.r() * Math.min(3, 1 + c.diff)); const len = 6 + k * 5;
    const g = ground(B, c, len, 4, { deco: false }); const per = 2.4 + c.r() * 0.6;
    for (let i = 0; i < k; i++) for (const dx of [-1.2, 0, 1.2]) B.fire(c.x + dx, g.z0 - 3.5 - i * 5, c.top, per, i * per * 0.35);
    return g;
  },
  barrels(B, c) {
    const g = ground(B, c, 16, 8); const per = 3.2 + c.r() * 0.6;
    const kind = c.theme === 'pirate' ? 'barrel' : 'rock';
    [-2.6, 0, 2.6].forEach((dx, i) => B.boulder([c.x + dx, g.z1 + 1], [c.x + dx, g.z0 - 1], c.top, per, (i * per) / 3 + c.r() * 0.3, kind));
    B.coins(c.x - 3.6, g.z0 - 2, c.x - 3.6, g.z1 + 2, 4, c.top);
    return g;
  },
  spikes(B, c) {
    const g = ground(B, c, 13, 9); let side = c.r() < 0.5 ? -1 : 1;
    for (let z = g.z0 - 2.5; z > g.z1 + 2; z -= 3.2) { B.spikes(c.x + side * 1.8, z, 5, 1.4, c.top); B.coins(c.x - side * 3.2, z, c.x - side * 3.2, z, 1, c.top); side = -side; }
    return g;
  },
  vine(B, c) {
    const h = pick(c.r, [3, 3.5, 4]);
    B.vine(c.x, c.z + 0.75, c.top, c.top + h, 'n');
    c.top += h; return ground(B, c, 10);
  },
  elevator(B, c) {
    const zc = c.z - 2; B.moving([c.x, zc, c.top], [c.x, zc, c.top + 3], 3, 3, 4 + c.r() * 1.5, 'stone');
    c.z = zc - 1.5 - 0.5; c.top += 3; return ground(B, c, 9);
  },
  stepsDown(B, c) {
    if (c.top < 2) return SEG.runway(B, c);
    const n = Math.min(3, Math.floor(c.top));
    for (let i = 0; i < n; i++) { c.top -= 1; B.ground(c.x, c.z - 0.75, 6, 1.5, c.top, { kind: 'stone', deco: false }); c.z -= 1.5; }
    return ground(B, c, 8);
  },
  levers(B, c) {
    const id = 'g' + c.gateN++; const need = 1 + (c.r() < 0.4 + c.diff * 0.1 ? 1 : 0);
    const g = ground(B, c, 12, 9);
    B.lever(c.x - 3.3, g.z0 - 4 - c.r() * 4, c.top, id);
    if (need === 2) { const zz = g.z0 - 3 - c.r() * 6; B.block(c.x + 3.4, zz, 1.6, 1.6, c.top + 1.2, 1.2); B.lever(c.x + 3.4, zz, c.top + 1.2, id); }
    B.ground(c.x, c.z - 2, 3, 4, c.top, { kind: 'stone', deco: false }); B.gate(id, c.x, c.z - 0.9, c.top, 3, 'x', need); c.z -= 4;
    return g;
  },
  crate(B, c) {
    const id = 'g' + c.gateN++; const g = ground(B, c, 14, 9); const s = c.r() < 0.5 ? -1 : 1;
    B.crate(c.x - 2.5 * s, g.z0 - 3, c.top); B.plate(c.x + 2.5 * s, g.z0 - 10, c.top, id);
    B.ground(c.x, c.z - 2, 3, 4, c.top, { kind: 'stone', deco: false }); B.gate(id, c.x, c.z - 0.9, c.top, 3, 'x', 1); c.z -= 4;
    return g;
  },
  arena(B, c) {
    const len = 12 + Math.floor(c.r() * 5); const g = ground(B, c, len, 9);
    const n = 2 + Math.floor(c.r() * Math.min(3, 1 + c.diff));
    for (let i = 0; i < n; i++) { const z = g.z0 - 2.5 - (i + 0.5) * ((len - 4) / n); const s = i % 2 ? 1 : -1; B.enemy(pick(c.r, c.enemies), [c.x - 3 * s, z], [c.x + 3 * s, z], c.top); }
    if (c.r() < 0.5) B.heart(c.x + 3.5, g.z1 + 2, c.top);
    B.coins(c.x, g.z0 - 1, c.x, g.z1 + 1, 5, c.top);
    return g;
  },
};

const POOL = ['gap', 'logs', 'fallers', 'rafts', 'fire', 'barrels', 'spikes', 'vine', 'elevator', 'levers', 'crate', 'arena', 'runway', 'stepsDown'];
const THEME_WEIGHT = { fire: { volcano: 3, desert: 2 }, barrels: { pirate: 2, desert: 1.6 }, rafts: { pirate: 2, sand: 1.5, swamp: 2 }, logs: { jungle: 2, frost: 1.5, autumn: 2.2 }, vine: { jungle: 1.5, swamp: 1.6 }, fallers: { crystal: 2, sky: 2.4 }, elevator: { sky: 2.4, crystal: 1.6 }, crate: { crystal: 1.5 }, spikes: { desert: 1.6, crystal: 1.5 }, arena: { swamp: 1.6 } };

function plan(seed, n) {
  const r = mulberry(seed);
  const theme = THEME_KEYS[Math.floor(r() * THEME_KEYS.length)];
  const time = pick(r, Object.keys(TIMES));
  const diff = Math.min(6, (n - 1) / 3);
  const count = 5 + Math.min(7, Math.floor(n / 2)) + Math.floor(r() * 2);
  const types = []; let last = null, prev = null;
  for (let i = 0; i < count; i++) {
    let t, guard = 0;
    do {
      const w = POOL.map((p) => (THEME_WEIGHT[p] && THEME_WEIGHT[p][theme]) || 1);
      let x = r() * w.reduce((a, b) => a + b, 0); t = POOL[0];
      for (let k = 0; k < POOL.length; k++) { x -= w[k]; if (x <= 0) { t = POOL[k]; break; } }
      guard++;
    } while ((t === last || t === prev || (i === 0 && ['levers', 'crate', 'stepsDown'].includes(t))) && guard < 30);
    types.push(t); prev = last; last = t;
  }
  const name = `${pick(r, WORDS[theme].a)} ${pick(r, WORDS[theme].b)}`;
  return { theme, time, diff, types, name, r };
}

function signature(p) { return `${p.theme}|${p.time}|${p.types.join(',')}`; }

/** Returns { theme (object), name, subtitle, build(B) } for expedition stage n, never repeating a layout. */
export function expedition(n) {
  const E = state.endless;
  let seed = E.seeds[n];
  if (seed == null) {
    const used = new Set(E.sigs);
    for (let k = 0; k < 200; k++) {
      const s = (E.salt + n * 2654435761 + k * 40503) >>> 0;
      if (!used.has(signature(plan(s, n)))) { seed = s; break; }
    }
    if (seed == null) seed = (E.salt + n * 2654435761 + 777) >>> 0;
    E.seeds = { [n]: seed }; // only the current stage needs to be replayable
    E.sigs.push(signature(plan(seed, n))); if (E.sigs.length > 400) E.sigs.splice(0, E.sigs.length - 400);
    save();
  }
  const p = plan(seed, n), { th, tod, build, marks } = realize(p, seed);
  return { theme: th, themeKey: p.theme, name: p.name, subtitle: `Expedition ${n} • ${tod.label}`, build, marks, segments: p.types.length };
}

// Turns a plan into a theme (with its time of day) and a build function.
function realize(p, seed) {
  const base = THEMES[p.theme], tod = TIMES[p.time];
  const th = { ...base, key: p.theme, seed: seed & 0x7fffffff };
  if (tod.mix) {
    th.sky = base.sky.map((c, i) => hex(mixHex(c, tod.sky[i], tod.mix)));
    th.fog = mixHex(hex(base.fog), hex(tod.fog), tod.mix);
    th.sun = tod.sunCol;
  }
  th.sunScale = tod.sun * (base.sunScale || 1);
  if (!base.topTint) th.topTint = [0xffffff, 0xf0ffe0, 0xfff2dc, 0xe8f4ff][Math.floor(p.r() * 4)];

  const marks = [];
  const build = (B) => {
    const r = mulberry(seed ^ 0x5bd1e995);
    const c = { x: 0, z: -6, top: 0, r, diff: p.diff, theme: p.theme, enemies: ENEMY[p.theme], gateN: 0 };
    B.start(0, 3, 0);
    B.ground(0, 0, 8, 12, 0);
    B.coins(0, 2, 0, -4, 3, 0);
    // relics go on three different segments
    const relicAt = new Set(); while (relicAt.size < 3 && relicAt.size < p.types.length) relicAt.add(1 + Math.floor(r() * (p.types.length - 1)));
    p.types.forEach((t, i) => {
      if (i > 0 && i % 3 === 0) { const g = ground(B, c, 6, 8); B.checkpoint(c.x + 3, g.z0 - 2, c.top); }
      const zStart = c.z; const g = SEG[t](B, c); marks.push({ t, from: +zStart.toFixed(1), to: +c.z.toFixed(1), top: c.top });
      if (p.boss && i === p.types.length - 1) { const m = (g.z0 + g.z1) / 2; B.enemy('boss', [c.x - 2.2, m], [c.x + 2.2, m], c.top, { boss: true }); } // guardian of the world
      if (relicAt.has(i)) {
        const zr = (g.z0 + g.z1) / 2, side = r() < 0.5 ? -1 : 1, half = (g.w || 8) / 2 - 0.9;
        if (half > 1.5 && r() < 0.4 && !['crate', 'levers', 'barrels', 'spikes'].includes(t)) { B.block(c.x + side * half, zr, 1.4, 1.4, c.top + 1.2, 1.2); B.relic(c.x + side * half, zr, c.top + 1.2); }
        else B.relic(c.x + side * Math.max(0, Math.min(half, 3)), zr, c.top);
      }
    });
    const end = ground(B, c, 16, 10);
    B.coins(0, end.z0 - 2, 0, end.z0 - 7, 4, c.top);
    B.chest(c.x, end.z0 - 10, c.top);
    // scenery that changes per stage
    for (let k = 0; k < 2 + Math.floor(r() * 3); k++) {
      const s = r() < 0.5 ? -1 : 1, zz = -10 - r() * Math.abs(c.z);
      if (p.theme === 'pirate' && r() < 0.6) B.deco('ship', s * (11 + r() * 5), zz, -1.5, 1, r() * 6);
      else if (!['volcano', 'crystal', 'desert', 'sky'].includes(p.theme) && r() < 0.5) B.deco('waterfall', s * (8 + r() * 3), zz, -1.5, 1.2 + r() * 0.6, -s * 0.5);
      else B.deco('temple', s * (16 + r() * 6), zz, -1.5, 0.6 + r() * 0.5, r() * 6);
    }
  };
  return { th, tod, build, marks };
}

// ---------- the campaign: 100 fixed stages, the same for every player ----------
// New mechanics open up a few stages at a time, so the first world stays gentle.
const OPENS = { runway: 0, gap: 0, spikes: 0, arena: 1, vine: 2, rafts: 2, levers: 3, fallers: 4, stepsDown: 4, logs: 5, crate: 6, elevator: 8, barrels: 12, fire: 14 };
const table = []; const seen = new Set();
function planStage(s, seed) {
  const r = mulberry(seed), w = Math.floor(s / PER_WORLD), k = s % PER_WORLD, theme = ISLANDS[w].theme;
  const time = k === PER_WORLD - 1 ? 'dusk' : ['day', 'day', 'golden', 'day', 'misty', 'golden', 'day', 'dusk', 'misty'][k];
  const diff = Math.min(6, s / 16 + k * 0.06), count = Math.min(13, 4 + Math.floor(s / 13) + Math.floor(k / 4));
  const pool = POOL.filter((t) => OPENS[t] <= s), types = []; let last = null, prev = null;
  for (let i = 0; i < count; i++) {
    let t, guard = 0;
    do {
      const ws = pool.map((q) => ((THEME_WEIGHT[q] && THEME_WEIGHT[q][theme]) || 1) * (q === 'runway' ? 0.5 : 1)); let x = r() * ws.reduce((a, b) => a + b, 0); t = pool[0];
      for (let j = 0; j < pool.length; j++) { x -= ws[j]; if (x <= 0) { t = pool[j]; break; } }
      guard++;
    } while ((t === last || (pool.length > 4 && t === prev) || (i === 0 && ['levers', 'crate', 'stepsDown'].includes(t))) && guard < 30);
    types.push(t); prev = last; last = t;
  }
  if (s >= 2 && k !== PER_WORLD - 1 && !types.includes('arena')) types.splice(Math.ceil(types.length / 2), 0, 'arena'); // there is always a fight
  if (k === PER_WORLD - 1) types.push('arena', 'gap', 'arena'); // each world ends with a gauntlet
  return { theme, time, diff, types, r, boss: k === PER_WORLD - 1, name: `${pick(r, WORDS[theme].a)} ${pick(r, WORDS[theme].b)}` };
}
function stageSeed(s) {
  for (let i = table.length; i <= s; i++) { // chosen in order, so no two stages ever share a layout or a name within a world
    let seed = 0;
    for (let k = 0; k < 400; k++) {
      seed = (Math.imul(i + 1, 2654435761) + k * 40503) >>> 0; const p = planStage(i, seed), a = p.types.join(','), b = `${p.theme}|${p.name}`;
      if (!seen.has(a) && !seen.has(b)) { seen.add(a); seen.add(b); break; }
    }
    table.push(seed);
  }
  return table[s];
}
export function stageName(s) { const w = Math.floor(s / PER_WORLD); return s % PER_WORLD === 0 && LEVELS[w] ? ISLANDS[w].name : planStage(s, stageSeed(s)).name.toUpperCase(); }

/** Campaign stage s (0..99): the first stage of the five original worlds is hand-built, the rest come from fixed seeds. */
export function campaign(s) {
  const w = Math.floor(s / PER_WORLD), k = s % PER_WORLD, isl = ISLANDS[w];
  if (k === 0 && LEVELS[w]) return { theme: isl.theme, name: isl.name, build: LEVELS[w], marks: [] };
  const seed = stageSeed(s), p = planStage(s, seed), { th, build, marks } = realize(p, seed);
  return { theme: th, name: p.name, build, marks, segments: p.types.length };
}
