import * as THREE from 'three';
import { M } from './materials.js';

// Weapon models and their fighting styles. Every weapon is built along +Y with the grip at the origin;
// +Z is the side the knuckles face, so blades and axe heads cut in the direction of the swing.
// strikes: { clip, t0..t1 = part of the motion clip, dur = seconds it takes, hit = when it lands, dmg, reach, arc }
export const WEAPONS = [
  { id: 0, key: 'spear', name: 'Hunter Spear', info: 'Long reach, sweeping and thrusting', icon: 'spear', price: 0, idle: 'idle', run: 'run', cd: 0.4,
    strikes: [{ clip: 'swing', t0: 0.26, t1: 0.96, dur: 0.42, hit: 0.15, dmg: 1, reach: 2.3, arc: 0.1 }, { clip: 'thrust', t0: 0.22, t1: 0.78, dur: 0.36, hit: 0.15, dmg: 1, reach: 2.8, arc: 0.6 }, { clip: 'spin', t0: 0, t1: 0.79, dur: 0.46, hit: 0.2, dmg: 2, reach: 2.3, arc: -1 }] },
  { id: 1, key: 'sword', name: 'Sun Sword', info: 'Fast three-hit combo', icon: 'sword', price: 0, idle: 'swordIdle', run: 'sprint', cd: 0.3,
    strikes: [{ clip: 'swordA', t0: 0.08, t1: 0.38, dur: 0.32, hit: 0.13, dmg: 1, reach: 2.1, arc: 0 }, { clip: 'swordB', t0: 0.04, t1: 0.4, dur: 0.34, hit: 0.15, dmg: 1, reach: 2.1, arc: 0 }, { clip: 'swordC', t0: 0.08, t1: 1.05, dur: 0.62, hit: 0.36, dmg: 2, reach: 2.4, arc: -0.4, cd: 0.6 }] },
  { id: 2, key: 'bow', name: 'Ranger Bow', info: 'Hits enemies from far away', icon: 'bow', price: 0, idle: 'oneIdle', run: 'sprint', cd: 0.62, ranged: true,
    strikes: [{ clip: 'bowPull', t0: 0.5, t1: 1.3, dur: 0.6, hit: 0.32, dmg: 1, reach: 16, arc: 0.4 }] },
  { id: 3, key: 'axe', name: 'Battle Axe', info: 'Heavy chops, double damage', icon: 'axe', price: 1200, idle: 'oneIdle', run: 'sprint', cd: 0.5,
    strikes: [{ clip: 'chop', t0: 0, t1: 0.36, dur: 0.44, hit: 0.2, dmg: 2, reach: 2.1, arc: 0.1 }, { clip: 'combo1', t0: 0.28, t1: 0.92, dur: 0.46, hit: 0.2, dmg: 2, reach: 2.2, arc: -0.1 }] },
  { id: 4, key: 'daggers', name: 'Twin Daggers', info: 'Lightning-fast double cuts', icon: 'daggers', price: 2500, idle: 'fightIdle', run: 'sprint', cd: 0.2,
    strikes: [{ clip: 'cross', t0: 0.32, t1: 0.78, dur: 0.26, hit: 0.11, dmg: 1, reach: 1.9, arc: 0 }, { clip: 'dual', t0: 0.5, t1: 0.9, dur: 0.24, hit: 0.1, dmg: 1, reach: 1.9, arc: 0 }, { clip: 'dual', t0: 1.0, t1: 1.5, dur: 0.26, hit: 0.11, dmg: 1, reach: 2.0, arc: 0 }] },
  { id: 5, key: 'hammer', name: 'Titan Hammer', info: 'Ground slam hits everything nearby', icon: 'hammer', price: 60, gemPrice: true, idle: 'idle', run: 'run', cd: 0.8,
    strikes: [{ clip: 'slam', t0: 0.3, t1: 1.06, dur: 0.66, hit: 0.44, dmg: 3, reach: 2.9, arc: -1, slam: true }, { clip: 'swing', t0: 0.2, t1: 1.0, dur: 0.56, hit: 0.24, dmg: 2, reach: 2.4, arc: -0.2 }] },
];

const mesh = (g, m, y = 0) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.castShadow = true; return x; };
const wood = () => M.std(0x7a4c26, { roughness: 0.75 }), darkWood = () => M.std(0x4d2d16, { roughness: 0.8 }), wrap = () => M.std(0x4a2c16, { roughness: 0.85 }), red = () => M.std(0x9c2a1c, { roughness: 0.8 });

// Diamond-section blade: width along Z, thickness along X, with a fuller line down the middle.
function blade(len, w, th, tipLen, curve = 0) {
  const n = 12, P = [], I = [];
  for (let i = 0; i <= n; i++) {
    const y = i / n * len, k = y > len - tipLen ? Math.sqrt(Math.max(0, (len - y) / tipLen)) : 1, z = curve * Math.pow(i / n, 2);
    P.push(0, y, z + w * k, th * k, y, z, 0, y, z - w * k, -th * k, y, z);
    if (i < n) for (let s = 0; s < 4; s++) { const a = i * 4 + s, b = i * 4 + (s + 1) % 4; I.push(a, a + 4, b, b, a + 4, b + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const f = g.toNonIndexed(); f.computeVertexNormals(); return f;
}
function axeHead(s = 1) {
  const sh = new THREE.Shape(); // drawn in (z, y)
  sh.moveTo(0, 0.045); sh.quadraticCurveTo(0.08, 0.05, 0.15, 0.14); sh.quadraticCurveTo(0.215, 0, 0.15, -0.15); sh.quadraticCurveTo(0.08, -0.05, 0, -0.045); sh.lineTo(-0.06, -0.035); sh.lineTo(-0.09, 0); sh.lineTo(-0.06, 0.035); sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 10 });
  g.translate(0, 0, -0.008); g.rotateY(-Math.PI / 2); g.scale(s, s, s); return g;
}

/** Returns { right, left, base, tip, bow } ; base/tip are heights on the right-hand weapon used for its light trail. */
export function buildWeapon(id) {
  const g = new THREE.Group(), steel = M.steel(), gold = M.gold(), r = { right: g, left: null, base: 0.3, tip: 1 };
  const key = (WEAPONS[id] || WEAPONS[0]).key;
  if (key === 'spear') {
    g.add(mesh(new THREE.CylinderGeometry(0.0145, 0.017, 1.5, 10), wood(), 0.12), mesh(new THREE.CylinderGeometry(0.0195, 0.0195, 0.2, 10), wrap()), mesh(new THREE.CylinderGeometry(0.023, 0.019, 0.08, 10), red(), 0.82));
    const b = mesh(blade(0.27, 0.042, 0.011, 0.2), steel, 0.88); g.add(b);
    for (const y of [0.78, 0.86]) { const t = mesh(new THREE.TorusGeometry(0.022, 0.006, 6, 14), gold, y); t.rotation.x = Math.PI / 2; g.add(t); }
    g.add(mesh(new THREE.SphereGeometry(0.021, 10, 8), gold, -0.63)); r.base = 0.55; r.tip = 1.14;
  } else if (key === 'sword') {
    g.add(mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 10), wrap()), mesh(new THREE.SphereGeometry(0.028, 12, 10), gold, -0.115), mesh(blade(0.86, 0.031, 0.0085, 0.16), steel, 0.115));
    const c = mesh(new THREE.CapsuleGeometry(0.014, 0.2, 4, 10), gold, 0.112); c.rotation.x = Math.PI / 2; g.add(c);
    const j = mesh(new THREE.OctahedronGeometry(0.022), M.gem(), 0.112); g.add(j); r.base = 0.25; r.tip = 0.97;
  } else if (key === 'axe') {
    g.add(mesh(new THREE.CylinderGeometry(0.0155, 0.019, 0.82, 10), darkWood(), 0.2), mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.18, 10), wrap()), mesh(axeHead(1.25), steel, 0.54), mesh(new THREE.CylinderGeometry(0.027, 0.027, 0.1, 10), gold, 0.54), mesh(new THREE.SphereGeometry(0.024, 10, 8), gold, -0.21));
    r.base = 0.4; r.tip = 0.72;
  } else if (key === 'hammer') {
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.021, 1.1, 10), darkWood(), 0.22), mesh(new THREE.CylinderGeometry(0.0235, 0.0235, 0.36, 10), wrap(), -0.02));
    const head = mesh(new THREE.CylinderGeometry(0.105, 0.105, 0.3, 8), steel, 0.76); head.rotation.x = Math.PI / 2; g.add(head);
    for (const s of [-1, 1]) { const b = mesh(new THREE.CylinderGeometry(0.122, 0.122, 0.05, 8), gold, 0.76); b.rotation.x = Math.PI / 2; b.position.z = s * 0.14; g.add(b); const c = mesh(new THREE.ConeGeometry(0.075, 0.06, 8), steel, 0.76); c.rotation.x = s * Math.PI / 2; c.position.z = s * 0.19; g.add(c); }
    g.add(mesh(new THREE.OctahedronGeometry(0.05), M.std(0xff8a2a, { emissive: 0xff5a10, emissiveIntensity: 1.2 }), 0.9)); r.base = 0.55; r.tip = 0.9;
  } else if (key === 'daggers') {
    const one = () => { const d = new THREE.Group(); d.add(mesh(new THREE.CylinderGeometry(0.0145, 0.016, 0.13, 10), red()), mesh(new THREE.SphereGeometry(0.02, 10, 8), gold, -0.075), mesh(blade(0.4, 0.027, 0.008, 0.14, 0.05), steel, 0.08)); const c = mesh(new THREE.CapsuleGeometry(0.011, 0.09, 4, 8), gold, 0.075); c.rotation.x = Math.PI / 2; d.add(c); return d; };
    g.add(...one().children); r.left = one(); r.base = 0.1; r.tip = 0.48;
  } else if (key === 'bow') {
    // the bow lives in the left hand; the right hand draws the string and carries the arrow
    const b = new THREE.Group(), pts = [];
    for (let i = -10; i <= 10; i++) { const k = i / 10; pts.push(new THREE.Vector3(0, k * 0.62, -0.2 * k * k + 0.07 * Math.pow(Math.abs(k), 6) * 1.6)); }
    const curve = new THREE.CatmullRomCurve3(pts), tube = new THREE.TubeGeometry(curve, 40, 0.0165, 8);
    b.add(mesh(tube, wood()), mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.14, 10), wrap()));
    for (const y of [-0.3, 0.3]) { const t = mesh(new THREE.TorusGeometry(0.02, 0.0055, 6, 12), gold, y); t.position.z = -0.045; t.rotation.x = Math.PI / 2; b.add(t); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.62, -0.088, 0, 0, -0.088, 0, -0.62, -0.088], 3));
    const string = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: 0xf0e6cc })); string.frustumCulled = false; b.add(string);
    const arrow = arrowMesh(); arrow.visible = false; b.add(arrow);
    r.left = b; r.bow = { string, arrow, rest: -0.088 }; r.slung = b; r.tip = 0;
  }
  return r;
}

/** Arrow pointing along +Z, nock at the origin. */
export function arrowMesh() {
  const g = new THREE.Group();
  const s = mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.72, 6), wood()); s.rotation.x = Math.PI / 2; s.position.set(0, 0, 0.36); g.add(s);
  const t = mesh(new THREE.ConeGeometry(0.019, 0.075, 4), M.steel()); t.rotation.x = Math.PI / 2; t.position.set(0, 0, 0.75); g.add(t);
  for (let i = 0; i < 3; i++) { const f = mesh(new THREE.PlaneGeometry(0.04, 0.11), M.std(0xc0392b, { side: THREE.DoubleSide })); const a = i * 2.094; f.position.set(Math.sin(a) * 0.022, Math.cos(a) * 0.022, 0.07); f.rotation.set(Math.PI / 2, 0, 0); f.rotation.order = 'ZXY'; f.rotation.z = -a; g.add(f); }
  return g;
}

/** Ribbon of light that follows the real path of the blade. Points are kept in hero space. */
export function bladeTrail(keep = 9, sub = 5) {
  const max = (keep - 1) * sub + 1, g = new THREE.BufferGeometry(), pos = new Float32Array(max * 6), col = new Float32Array(max * 6), I = [];
  for (let i = 0; i < max - 1; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.frustumCulled = false; m.visible = false;
  const L = [], cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
  m.userData.push = (a, b) => { L.unshift([a.clone(), b.clone()]); if (L.length > keep) L.pop(); };
  m.userData.fade = () => { if (L.length) L.pop(); if (L.length) L.pop(); };
  m.userData.draw = (tint) => { // smooth curve through the recorded blade positions
    m.visible = L.length > 2; if (!m.visible) return; const n = L.length - 1;
    for (let i = 0; i < max; i++) {
      const u = Math.min(i / sub, n), j = Math.min(Math.floor(u), n - 1), t = u - j, A = L[Math.max(0, j - 1)], B = L[j], C = L[j + 1], D = L[Math.min(n, j + 2)], k = Math.pow(1 - u / n, 1.6);
      for (let e = 0; e < 2; e++) for (let c = 0; c < 3; c++) { const x = c === 0 ? 'x' : c === 1 ? 'y' : 'z'; pos[i * 6 + e * 3 + c] = cr(A[e][x], B[e][x], C[e][x], D[e][x], t); col[i * 6 + e * 3 + c] = tint[c] * tint[c] * k * (e ? 0.3 : 0.01); }
    }
    g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
  };
  return m;
}
