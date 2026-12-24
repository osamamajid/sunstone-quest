import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { M, THEMES, tex, fadeTree } from '../three/materials.js';
import * as P from '../three/props.js';
import { createEnemy, SPECIES, speciesFor } from '../three/enemies.js';
import { growGrass } from '../three/fx.js';

// Level builder: creates meshes and the physics/gameplay entities that game.js simulates.
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function scaleBoxUV(g, w, h, d, unit = 2.5) {
  const uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) {
    const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / unit, uv.getY(i) * dims[f][1] / unit);
  }
}

export function createWorld(scene, themeKey) {
  const th = typeof themeKey === 'string' ? THEMES[themeKey] : themeKey;
  const themeName = typeof themeKey === 'string' ? themeKey : th.key || 'jungle';
  const statics = new THREE.Group(); // merged after build
  const dyn = new THREE.Group();
  scene.add(dyn);
  const W = {
    theme: th, solids: [], climbs: [], pickups: [], hazards: [], enemies: [], levers: [], gates: {}, plates: [], crates: [],
    checkpoints: [], grass: [], movers: [], fallers: [], hints: [], chest: null, start: V(0, 0, 4), killY: -2.2, animated: [], dyn, statics,
  };
  const topMat = M.tex(th.top, 1, th.topTint || 0xffffff), sideMat = M.tex(th.ground === 'sand' ? 'dirt' : th.ground, 1, th.ground === 'snow' ? 0xc8d8ea : 0xffffff);
  const stoneMat = M.tex('stone', 1), woodMat = M.tex('wood', 1, 0xc89060);

  const foamMat = new THREE.MeshBasicMaterial({ color: th.kill === 'lava' ? 0xffd070 : th.kill === 'sand' ? 0xfff0c8 : 0xffffff, transparent: true, opacity: 0.3, depthWrite: false });
  const trailMat = new THREE.MeshStandardMaterial({ map: tex('trail'), transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function boxMesh(w, h, d, kind) {
    const g = new THREE.BoxGeometry(w, h, d); scaleBoxUV(g, w, h, d);
    const mats = kind === 'stone' ? stoneMat : kind === 'wood' ? woodMat : [sideMat, sideMat, topMat, sideMat, sideMat, sideMat];
    const m = new THREE.Mesh(g, mats); m.castShadow = true; m.receiveShadow = true; return m;
  }
  function solid(x, z, w, d, top, h, kind = 'ground', parent = statics, type = 'static') {
    const m = boxMesh(w, h, d, kind); m.position.set(x, top - h / 2, z); parent.add(m);
    const s = { min: V(x - w / 2, top - h, z - d / 2), max: V(x + w / 2, top, z + d / 2), mesh: m, type, delta: V(0, 0, 0), active: true };
    W.solids.push(s); return s;
  }

  const rand = mulberry(th.seed != null ? th.seed : String(themeKey).length * 977 + 13);
  const B = {
    start(x, z, top = 0) { W.start.set(x, top, z); },
    ground(x, z, w, d, top = 0, opts = {}) {
      const s = solid(x, z, w, d, top, top + 8, opts.kind || 'ground');
      if (!opts.kind) {
        // overhanging turf edge, shoreline foam and a worn trail through the grass
        const lip = new THREE.BoxGeometry(w + 0.26, 0.3, d + 0.26); scaleBoxUV(lip, w, 1, d);
        const lm = new THREE.Mesh(lip, topMat); lm.position.set(x, top - 0.156, z); lm.castShadow = true; statics.add(lm);
        if (top < 6) for (const [e, y] of [[0.8, -1.46], [1.7, -1.48]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w + e, d + e), foamMat); f.rotation.x = -Math.PI / 2; f.position.set(x, y, z); statics.add(f); }
        if (th.top === 'grass') {
          W.grass.push({ x, z, w, d, top });
          if (w > 3.4) { const pg = new THREE.PlaneGeometry(2.3, d), uv = pg.attributes.uv; for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * d / 4.6 + z * 0.217 * -1); const p = new THREE.Mesh(pg, trailMat); p.rotation.x = -Math.PI / 2; p.position.set(x, top + 0.012, z); statics.add(p); }
        }
      }
      if (opts.deco !== false && w * d >= 30) decorate(x, z, w, d, top);
      return s;
    },
    block(x, z, w, d, top, h = 1, kind = 'stone') { return solid(x, z, w, d, top, h, kind); },
    platform(x, z, w, d, top, kind = 'wood') { return solid(x, z, w, d, top, 0.5, kind); },
    moving(a, b, w, d, period = 4, kind = 'wood') {
      const s = solid(a[0], a[1], w, d, a[2], 0.5, kind, dyn, 'moving');
      W.movers.push({ s, a: V(a[0], a[2], a[1]), b: V(b[0], b[2], b[1]), period, w, d, t: 0 });
      return s;
    },
    falling(x, z, w, d, top) {
      const s = solid(x, z, w, d, top, 0.5, 'wood', dyn, 'falling');
      W.fallers.push({ s, home: V(x, top, z), timer: -1, down: 0, w, d });
      return s;
    },
    vine(x, z, bottom, top, dir = 'n') {
      // climb volume sits in front of a wall face; dir is the way the player faces while climbing
      const n = { n: V(0, 0, -1), s: V(0, 0, 1), e: V(1, 0, 0), w: V(-1, 0, 0) }[dir];
      const hw = n.x ? 0.45 : 0.6, hd = n.z ? 0.45 : 0.6;
      W.climbs.push({ min: V(x - hw, bottom, z - hd), max: V(x + hw, top + 0.3, z + hd), top, dir: n });
      const vm = new THREE.MeshStandardMaterial({ color: 0x3f9a2e, roughness: 0.8 });
      for (let k = -1; k <= 1; k++) {
        const len = top - bottom + 0.3;
        const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, len, 5), vm);
        strand.position.set(x + (n.z ? k * 0.3 : 0) + n.x * 0.72, bottom + len / 2, z + (n.x ? k * 0.3 : 0) + n.z * 0.72); statics.add(strand);
        for (let y = bottom + 0.3; y < top; y += 0.45) {
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 6, 4), M.std(0x5fc23a)); leaf.scale.set(1, 0.5, 1);
          leaf.position.set(strand.position.x + (rand() - .5) * 0.2, y, strand.position.z + (rand() - .5) * 0.2); statics.add(leaf);
        }
      }
    },
    coins(x1, z1, x2, z2, n, y) {
      for (let i = 0; i < n; i++) { const k = n === 1 ? 0 : i / (n - 1); pickup('coin', x1 + (x2 - x1) * k, y + 0.9, z1 + (z2 - z1) * k); }
    },
    coinArc(x1, z1, x2, z2, n, y, hgt = 1.5) {
      for (let i = 0; i < n; i++) { const k = i / (n - 1); pickup('coin', x1 + (x2 - x1) * k, y + 0.9 + Math.sin(k * Math.PI) * hgt, z1 + (z2 - z1) * k); }
    },
    gem(x, z, y) { pickup('gem', x, y + 1, z); },
    relic(x, z, y) { pickup('relic', x, y + 1.1, z); },
    heart(x, z, y) { pickup('heart', x, y + 1, z); },
    spikes(x, z, w, d, top) {
      const m = P.spikes(w, d); m.position.set(x, top, z); statics.add(m);
      W.hazards.push({ kind: 'spikes', min: V(x - w / 2 + 0.1, top, z - d / 2 + 0.1), max: V(x + w / 2 - 0.1, top + 0.6, z + d / 2 - 0.1) });
    },
    log(x, z, top, axis = 'x', speed = 1.6, phase = 0) {
      const m = P.logTrap(2.6); m.position.set(x, top + 4.3, z); dyn.add(m);
      if (axis === 'z') m.rotation.y = Math.PI / 2;
      // beam across the path, posts on both sides (never in the walkway)
      const beam = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.4, 0.4), woodMat); beam.position.set(x, top + 4.5, z); statics.add(beam);
      for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.7, 0.4), woodMat); post.position.set(x + s * 2.4, top + 2.25, z); statics.add(post); }
      W.hazards.push({ kind: 'log', mesh: m, pivot: V(x, top + 4.3, z), axis, speed, phase, len: 3.1, pos: V() });
    },
    boulder(a, b, top, period = 4.5, phase = 0, kind = 'rock') {
      const model = kind === 'barrel' ? P.barrel() : P.rock(1.4, 0x8a7f6a);
      if (kind === 'barrel') { model.rotation.z = Math.PI / 2; model.position.x = 0.5; model.scale.setScalar(1.1); }
      const m = new THREE.Group(), roller = new THREE.Group(); roller.add(model); m.add(roller); dyn.add(m);
      W.hazards.push({ kind: 'boulder', mesh: m, roller, a: V(a[0], top, a[1]), b: V(b[0], top, b[1]), period, phase, r: kind === 'barrel' ? 0.55 : 0.8, pos: V(), barrel: kind === 'barrel' });
    },
    fire(x, z, top, period = 3, phase = 0) {
      const g = new THREE.Group(); g.position.set(x, top, z); dyn.add(g);
      const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.3, 10), M.std(0x3a3030)); vent.position.y = 0.15; g.add(vent);
      const flame = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.6, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0.85 }));
      flame.position.y = 1.5; g.add(flame);
      const core = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.8, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe680 })); core.position.y = 1.1; g.add(core);
      W.hazards.push({ kind: 'fire', g, flame, core, min: V(x - 0.5, top, z - 0.5), max: V(x + 0.5, top + 2.8, z + 0.5), period, phase, on: false });
    },
    enemy(type, a, b, top, speed) {
      // the level names a place for an enemy; the theme decides which creature lives there
      const boss = !!(speed && speed.boss), kind = speciesFor(themeName, W.enemies.length + Math.abs(Math.round(a[1])) , boss), S = SPECIES[kind], size = boss ? 1.55 : 0.96 + rand() * 0.12;
      const c = createEnemy(kind, themeName, size); dyn.add(c.group);
      W.enemies.push({ type, kind, c, mesh: c.group, S, size, boss, a: V(a[0], top, a[1]), b: V(b[0], top, b[1]), pos: V(a[0], top, a[1]), dir: 1, speed: S.speed * (boss ? 0.8 : 1), hp: boss ? 10 : S.hp, maxHp: boss ? 10 : S.hp, alive: true, t: rand() * 5, hitT: 0, y: top, base: top, home: V(a[0], top, a[1]), vel: V(), yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), st: 'patrol', stT: 0, dead: 0, hit: 0, bar: null });
    },
    gate(id, x, z, top, w = 3, axis = 'x', need = 1) {
      const m = P.gate(w, 3); m.position.set(x, top, z); if (axis === 'z') m.rotation.y = Math.PI / 2; dyn.add(m);
      const hw = axis === 'x' ? w / 2 : 0.25, hd = axis === 'x' ? 0.25 : w / 2;
      const s = { min: V(x - hw, top, z - hd), max: V(x + hw, top + 3.2, z + hd), mesh: null, type: 'gate', delta: V(), active: true };
      W.solids.push(s);
      // stone posts
      for (const sgn of [-1, 1]) { const p = P.pillar(3.4); p.scale.setScalar(0.8); p.position.set(x + (axis === 'x' ? sgn * (w / 2 + 0.35) : 0), top, z + (axis === 'z' ? sgn * (w / 2 + 0.35) : 0)); statics.add(p); }
      W.gates[id] = { s, mesh: m, need, count: 0, open: 0, top };
    },
    lever(x, z, top, gateId) {
      const m = P.lever(); m.position.set(x, top, z); dyn.add(m);
      W.levers.push({ mesh: m, pos: V(x, top, z), gateId, on: false });
    },
    plate(x, z, top, gateId) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.8, 0.16, 16), M.std(0xc9a24a, { metalness: 0.3 })); m.position.set(x, top + 0.08, z); dyn.add(m);
      const rune = new THREE.Mesh(new THREE.CircleGeometry(0.45, 16), new THREE.MeshBasicMaterial({ color: 0x5a3a10 })); rune.rotation.x = -Math.PI / 2; rune.position.y = 0.09; m.add(rune);
      W.plates.push({ mesh: m, rune, pos: V(x, top, z), gateId, on: false });
    },
    crate(x, z, top) {
      const m = P.crate(1.1); dyn.add(m);
      const s = { min: V(x - 0.55, top, z - 0.55), max: V(x + 0.55, top + 1.1, z + 0.55), mesh: m, type: 'crate', delta: V(), active: true, vy: 0 };
      m.position.set(x, top + 0.55, z);
      W.solids.push(s); W.crates.push({ s, home: V(x, top, z) });
    },
    checkpoint(x, z, top) {
      const m = P.totem(); m.position.set(x, top, z); dyn.add(m);
      W.checkpoints.push({ mesh: m, pos: V(x, top, z), on: false });
    },
    chest(x, z, top) {
      const m = P.chest(); m.position.set(x, top, z); m.scale.setScalar(1.3); dyn.add(m);
      W.chest = { mesh: m, pos: V(x, top, z), open: 0, opened: false };
      const t = P.temple(0.8); t.position.set(x, top - 0.01, z - 9); statics.add(t);
      for (const s of [-1, 1]) { const tr = P.torch(false); tr.position.set(x + s * 2.2, top, z - 0.5); dyn.add(tr); W.animated.push(tr); }
    },
    hint(z, text) { W.hints.push({ z, text, shown: false }); },
    deco(kind, x, z, top = 0, s = 1, rot = 0) {
      let m;
      if (kind === 'palm') m = P.palm(4 * s, 0.3, rot);
      else if (kind === 'pine') m = P.pine(3 * s);
      else if (kind === 'rock') m = P.rock(s, th.ground === 'basalt' ? 0x3d3434 : 0x8f8f86);
      else if (kind === 'maple') m = P.maple(3.4 * s);
      else if (kind === 'crystal') m = P.crystals(s);
      else if (kind === 'cactus') m = P.cactus(s);
      else if (kind === 'mushroom') m = P.mushroom(s);
      else if (kind === 'temple') m = P.temple(s);
      else if (kind === 'pillar') m = P.pillar(3 * s, rand() > 0.5);
      else if (kind === 'ship') m = P.ship();
      else if (kind === 'barrel') m = P.barrel();
      else if (kind === 'bush') m = P.bush(s);
      else if (kind === 'waterfall') { m = P.waterfall(2 * s, 6 * s); W.animated.push(m); dyn.add(m); m.position.set(x, top, z); m.rotation.y = rot; return m; }
      else if (kind === 'torch') { m = P.torch(false); W.animated.push(m); dyn.add(m); m.position.set(x, top, z); return m; }
      if (['palm', 'pine', 'maple', 'cactus', 'crystal'].includes(kind)) fadeTree(m); m.position.set(x, top, z); m.rotation.y = rot; if (!['palm', 'pine', 'maple', 'crystal', 'cactus', 'mushroom'].includes(kind)) m.scale.multiplyScalar(kind === 'rock' || kind === 'temple' ? 1 : s);
      statics.add(m); return m;
    },
    backdrop(len) {
      // distant islands and cliffs framing the course
      for (let z = 10; z > -len - 20; z -= 14) {
        for (const sgn of [-1, 1]) {
          const x = sgn * (18 + rand() * 10);
          const g = new THREE.Mesh(new THREE.CylinderGeometry(4 + rand() * 3, 6 + rand() * 3, 6 + rand() * 6, 9), M.std(th.ground === 'basalt' ? 0x3d3434 : th.ground === 'snow' ? 0xdfe9f5 : th.ridge || 0x6f7a5a, { flatShading: true }));
          g.position.set(x, -1, z); statics.add(g);
          const topY = g.geometry.parameters.height / 2 - 1;
          if (th.deco) { const k = th.deco === 'pillar' ? 'temple' : th.deco; B.deco(k, x, z, topY, k === 'temple' ? 0.45 : k === 'maple' ? 1.4 : 2.2, rand() * 6); }
          else if (th.ground === 'snow') { const p = fadeTree(P.pine(3)); p.position.set(x, topY, z); statics.add(p); }
          else if (th.ground !== 'basalt') { const p = fadeTree(P.palm(4, 0.3, rand() * 6)); p.position.set(x + (rand() - .5) * 3, topY, z); statics.add(p); }
          else { const c = new THREE.Mesh(new THREE.ConeGeometry(3, 6, 8), M.tex('basalt', 1)); c.position.set(x, topY + 3, z); statics.add(c); }
        }
      }
    },
  };

  function pickup(kind, x, y, z) {
    const m = kind === 'coin' ? P.coin() : kind === 'gem' ? P.gem() : kind === 'relic' ? P.relic() : heartMesh();
    if (kind === 'relic') m.scale.setScalar(0.8);
    m.position.set(x, y, z); dyn.add(m);
    W.pickups.push({ kind, mesh: m, pos: V(x, y, z), taken: false, phase: rand() * 6 });
  }

  function heartMesh() {
    const s = new THREE.Shape(); s.moveTo(0, -0.35); s.bezierCurveTo(-0.5, 0, -0.45, 0.4, 0, 0.2); s.bezierCurveTo(0.45, 0.4, 0.5, 0, 0, -0.35);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.15, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); g.center();
    return new THREE.Mesh(g, M.std(0xe8392f, { emissive: 0x6a0a05, emissiveIntensity: 0.4, roughness: 0.3 }));
  }

  function decorate(x, z, w, d, top) {
    const n = Math.floor(d / 5);
    for (let i = 0; i < n; i++) {
      for (const sgn of [-1, 1]) {
        if (rand() < 0.35) continue;
        const px = x + sgn * (w / 2 - 0.7), pz = z - d / 2 + (i + 0.5) * (d / n) + (rand() - .5) * 2;
        if (th.deco) B.deco(rand() < 0.72 || th.top !== 'grass' ? th.deco : 'bush', px, pz, top, 0.7 + rand() * 0.45, rand() * 6);
        else if (th.ground === 'snow') B.deco('pine', px, pz, top, 0.8 + rand() * 0.5);
        else if (th.ground === 'basalt') B.deco('rock', px, pz, top, 0.7 + rand() * 0.6);
        else if (rand() < 0.55) B.deco('palm', px, pz, top, 0.8 + rand() * 0.4, rand() * 6);
        else B.deco('bush', px, pz, top, 0.7 + rand() * 0.5);
      }
    }
  }

  W.finish = () => {
    // Merge all static decoration and terrain into one mesh per material (few draw calls on phones).
    statics.updateMatrixWorld(true);
    const buckets = new Map();
    statics.traverse((o) => {
      if (!o.isMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (Array.isArray(o.material)) {
        // split multi-material boxes per group
        const ni = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry;
        for (const gr of o.geometry.groups) {
          const sub = new THREE.BufferGeometry();
          for (const k of ['position', 'normal', 'uv']) {
            const a = ni.attributes[k];
            sub.setAttribute(k, new THREE.BufferAttribute(a.array.slice(gr.start * a.itemSize, (gr.start + gr.count) * a.itemSize), a.itemSize));
          }
          add(mats[gr.materialIndex], sub, o.matrixWorld, o.castShadow);
        }
      } else add(o.material, o.geometry, o.matrixWorld, o.castShadow);
    });
    function add(m, g, mw, cast) {
      let gg = g.clone(); gg.clearGroups(); gg.applyMatrix4(mw);
      if (gg.index) gg = gg.toNonIndexed();
      for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k);
      if (!gg.attributes.uv) gg.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(gg.attributes.position.count * 2), 2));
      const key = m.uuid;
      if (!buckets.has(key)) buckets.set(key, { m, geos: [], cast: false });
      const b = buckets.get(key); b.geos.push(gg); b.cast = b.cast || cast;
    }
    const merged = new THREE.Group();
    for (const { m, geos, cast } of buckets.values()) {
      const g = mergeGeometries(geos, false); if (!g) continue;
      const mesh = new THREE.Mesh(g, m); mesh.castShadow = cast; mesh.receiveShadow = true; merged.add(mesh);
    }
    scene.add(merged);
    W.merged = merged;
    growGrass(scene, W.grass, rand, { path: 2, tint: th.topTint || 0xffffff });
  };
  return { B, W };
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
