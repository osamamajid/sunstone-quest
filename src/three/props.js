import * as THREE from 'three';
import { M, tex, mat } from './materials.js';
import { roundBox } from './hero-basic.js';

// Shared low-poly cartoon props for every scene.
const G = {}; // shared geometries
function geo(key, make) { if (!G[key]) { G[key] = make(); G[key].userData.shared = true; } return G[key]; }
const mesh = (g, m, cast = true, recv = false) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };

// Box whose texture keeps its scale instead of stretching across long sides.
function tileBox(w, h, d, unit = 2.4) {
  const g = new THREE.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / unit, uv.getY(i) * dims[f][1] / unit); }
  return g;
}

function leafGeo() {
  return geo('leaf', () => {
    const g = new THREE.PlaneGeometry(0.7, 2.4, 2, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i) + 1.2; // 0..2.4 along the frond
      p.setZ(i, -0.18 * y * y + Math.abs(p.getX(i)) * 0.35);
      p.setY(i, y);
    }
    g.computeVertexNormals(); g.rotateX(-Math.PI / 2);
    return g;
  });
}
const leafMat = () => mat('leafm', () => new THREE.MeshStandardMaterial({ map: tex('leaf'), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }));

export function palm(h = 4, lean = 0.25, rot = 0) {
  const g = new THREE.Group();
  const trunkM = M.std(0x8a5a2b, { roughness: 0.9 }), ringM = M.std(0x6d4420);
  const segs = 7; let x = 0, y = 0;
  for (let i = 0; i < segs; i++) {
    const k = i / segs;
    const s = mesh(geo('trunk', () => new THREE.CylinderGeometry(0.16, 0.2, 1, 8)), trunkM);
    const nx = Math.sin(k * lean * 2.2) * h * lean * 0.5;
    s.scale.set(1 - k * 0.3, h / segs, 1 - k * 0.3); s.position.set((x + nx) / 2, y + h / segs / 2, 0); s.rotation.z = -(nx - x) / (h / segs) * 0.9;
    g.add(s);
    const r = mesh(geo('tring', () => new THREE.TorusGeometry(0.19, 0.04, 5, 10)), ringM, false); r.rotation.x = Math.PI / 2; r.position.set(nx, y + h / segs, 0); r.scale.setScalar(1 - k * 0.3); g.add(r);
    x = nx; y += h / segs;
  }
  const crown = new THREE.Group(); crown.position.set(x, y, 0); g.add(crown);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const l = mesh(leafGeo(), leafMat()); l.rotation.y = (i / n) * Math.PI * 2 + Math.random() * 0.3; l.rotation.x = -0.1 + Math.random() * 0.3; l.scale.setScalar(0.9 + Math.random() * 0.4);
    crown.add(l);
  }
  for (let i = 0; i < 3; i++) { const c = mesh(geo('coco', () => new THREE.SphereGeometry(0.12, 8, 6)), M.std(0x5a3a1a)); c.position.set(Math.cos(i * 2.1) * 0.15, -0.12, Math.sin(i * 2.1) * 0.15); crown.add(c); }
  g.rotation.y = rot;
  g.userData.sway = crown;
  return g;
}

export function fern(s = 1) {
  const g = new THREE.Group();
  for (let i = 0; i < 7; i++) { const l = mesh(leafGeo(), leafMat(), false); l.scale.setScalar(0.35 * s); l.rotation.y = i / 7 * Math.PI * 2; l.rotation.x = -0.5; g.add(l); }
  return g;
}

export function bush(s = 1, color = 0x4da832) {
  const g = new THREE.Group(), c = new THREE.Color(color), lo = M.std(c.clone().multiplyScalar(0.62).getHex(), { roughness: 0.9 }), hi = M.std(color, { roughness: 0.85 });
  const ball = () => geo('bush', () => { const x = new THREE.IcosahedronGeometry(0.5, 2), p = x.attributes.position; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i), k = 1 + 0.09 * Math.sin(v.x * 17) * Math.cos(v.y * 15 + v.z * 13); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } x.computeVertexNormals(); return x; });
  for (let i = 0; i < 5; i++) { const a = i * 1.3, up = i > 2, b = mesh(ball(), up ? hi : lo); b.position.set(Math.cos(a) * 0.36 * s * (up ? 0.6 : 1), (up ? 0.5 : 0.24) * s, Math.sin(a) * 0.36 * s * (up ? 0.6 : 1)); b.scale.setScalar(s * (0.72 + Math.random() * 0.4)); g.add(b); }
  return g;
}

export function rock(s = 1, color = 0x8f8f86) {
  const g = new THREE.IcosahedronGeometry(0.6, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = 0.8 + Math.random() * 0.35; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.75, p.getZ(i) * f); }
  g.computeVertexNormals();
  const r = mesh(g, M.std(color, { flatShading: true, roughness: 0.95 }), true, true); r.scale.setScalar(s); return r;
}

export function pine(h = 3, snowy = true) {
  const g = new THREE.Group();
  const trunk = mesh(geo('ptr', () => new THREE.CylinderGeometry(0.12, 0.16, 1, 6)), M.std(0x5a3a1a)); trunk.position.y = 0.5; g.add(trunk);
  const greens = M.std(0x2f6e4a, { flatShading: true }), snow = M.std(0xf4f9ff, { flatShading: true });
  for (let i = 0; i < 3; i++) {
    const c = mesh(geo('pcone' + i, () => new THREE.ConeGeometry(1 - i * 0.25, 1.3, 8)), greens); c.position.y = 1 + i * 0.75; g.add(c);
    if (snowy) { const s = mesh(geo('pscone' + i, () => new THREE.ConeGeometry(0.62 - i * 0.16, 0.55, 8)), snow); s.position.y = 1.5 + i * 0.75; g.add(s); }
  }
  g.scale.setScalar(h / 3); return g;
}

export function maple(h = 4) {
  const g = new THREE.Group(), cols = [0xe8792a, 0xd8482a, 0xf0b030, 0xc8602a], c = cols[Math.floor(Math.random() * 4)];
  const tr = mesh(geo('mtrunk', () => new THREE.CylinderGeometry(0.1, 0.2, 1, 7)), M.std(0x6a4328, { roughness: 0.95 })); tr.scale.set(1, h * 0.55, 1); tr.position.y = h * 0.27; g.add(tr);
  for (const s of [-1, 1]) { const b = mesh(geo('mbranch', () => new THREE.CylinderGeometry(0.04, 0.08, 1, 5)), M.std(0x6a4328, { roughness: 0.95 })); b.scale.y = h * 0.25; b.position.set(s * 0.28, h * 0.52, 0); b.rotation.z = -s * 0.7; g.add(b); }
  const lobes = [[0, 0.8, 0, 1.15], [0.62, 0.66, 0.1, 0.85], [-0.6, 0.68, -0.12, 0.9], [0.1, 0.66, 0.6, 0.8], [-0.1, 0.98, -0.1, 0.8]];
  for (const [x, y, z, r] of lobes) { const b = bush(1, c); const m = b.children; const k = m[3] || m[0]; const o = mesh(k.geometry, y > 0.75 ? k.material : m[0].material); o.position.set(x * h * 0.24, y * h, z * h * 0.24); o.scale.setScalar(r * h * 0.42); g.add(o); }
  return g;
}
export function crystals(s = 1) {
  const g = new THREE.Group(), cols = [0x8f6bff, 0x5ad0ff, 0xff7ae0];
  const cg = () => geo('shard', () => { const a = new THREE.CylinderGeometry(0.2, 0.26, 1, 6); a.translate(0, 0.5, 0); const p = a.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) > 0.9) { p.setX(i, p.getX(i) * 0.25); p.setZ(i, p.getZ(i) * 0.25); p.setY(i, 1.25); } a.computeVertexNormals(); return a; });
  const c = cols[Math.floor(Math.random() * 3)], m = M.std(c, { emissive: c, emissiveIntensity: 0.35, roughness: 0.15, flatShading: true });
  for (let i = 0; i < 5; i++) { const a = i * 1.35, k = i ? 0.4 + Math.random() * 0.5 : 1.25, o = mesh(cg(), m); o.position.set(i ? Math.cos(a) * 0.3 : 0, -0.05, i ? Math.sin(a) * 0.3 : 0); o.rotation.set(i ? Math.sin(a) * 0.45 : 0, a, i ? -Math.cos(a) * 0.45 : 0.05); o.scale.set(0.9, k * 1.1, 0.9); g.add(o); }
  g.scale.setScalar(s); return g;
}
export function cactus(s = 1) {
  const g = new THREE.Group(), m = M.std(0x4f8f45, { roughness: 0.85 });
  const cap = (r, h) => geo(`cac${r}${h}`, () => { const x = new THREE.CapsuleGeometry(r, h, 5, 14), p = x.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.09 * Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 7); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } x.computeVertexNormals(); return x; });
  const b = mesh(cap(0.24, 1.5), m); b.position.y = 0.95; g.add(b);
  for (const [sx, y, h] of [[-1, 0.85, 0.55], [1, 1.15, 0.4]]) { const a = mesh(cap(0.13, 0.3), m); a.rotation.z = Math.PI / 2; a.position.set(sx * 0.34, y, 0); g.add(a); const u = mesh(cap(0.13, h), m); u.position.set(sx * 0.54, y + h / 2 + 0.08, 0); g.add(u); }
  const f = mesh(geo('cflower', () => new THREE.IcosahedronGeometry(0.12, 1)), M.std(0xff6a9a)); f.position.y = 1.98; g.add(f);
  g.scale.setScalar(s); return g;
}
export function mushroom(s = 1) {
  const g = new THREE.Group(), cols = [0x5ae0c0, 0xb07aff, 0xff9a5a], c = cols[Math.floor(Math.random() * 3)];
  for (const [x, z, k] of [[0, 0, 1], [0.42, 0.2, 0.55], [-0.35, 0.3, 0.42]]) {
    const st = mesh(geo('mstem', () => new THREE.CylinderGeometry(0.1, 0.16, 1, 9)), M.std(0xe8dcc0)); st.scale.setScalar(k); st.position.set(x, 0.5 * k, z); g.add(st);
    const cp = mesh(geo('mcap', () => new THREE.SphereGeometry(0.5, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.52)), M.std(c, { emissive: c, emissiveIntensity: 0.4, roughness: 0.4 })); cp.scale.set(k, k * 0.8, k); cp.position.set(x, 0.92 * k, z); g.add(cp);
    for (let i = 0; i < 4; i++) { const a = i * 1.7, d = mesh(geo('mdot', () => new THREE.SphereGeometry(0.06, 6, 5)), M.std(0xfffbe8), false); d.scale.setScalar(k); d.position.set(x + Math.cos(a) * 0.3 * k, (0.92 + 0.31) * k, z + Math.sin(a) * 0.3 * k); g.add(d); }
  }
  g.scale.setScalar(s); return g;
}

export function temple(scale = 1) {
  const g = new THREE.Group();
  const stone = M.tex('stone', 1), trim = M.std(0xd9c48e, { roughness: 0.8 }), moss = M.std(0x5fae3a, { roughness: 0.9 }), mossD = M.std(0x3f8a2a, { roughness: 0.9 });
  const steps = 5;
  for (let i = 0; i < steps; i++) {
    const w = 8 - i * 1.3, y = i * 1.1;
    const b = mesh(tileBox(w, 1.1, w), stone, true, true); b.position.y = y + 0.55; g.add(b);
    const lip = mesh(new THREE.BoxGeometry(w + 0.22, 0.18, w + 0.22), trim, true, true); lip.position.y = y + 1.03; g.add(lip);
    if (i < steps - 1) for (const s of [-1, 1]) { // moss carpets hanging over the ledges
      const x = s * (w / 2 - 0.7 - i * 0.12);
      for (let k = 0; k < 4; k++) { const v = mesh(geo('mossb', () => new THREE.IcosahedronGeometry(0.3, 1)), k % 2 ? moss : mossD, false); v.position.set(x - s * k * 0.26, y + 1.02 - (k === 1 ? 0.34 : k === 2 ? 0.16 : 0), w / 2 + 0.06); v.scale.set(1, k === 1 ? 1.3 : 0.7, 0.45); g.add(v); }
    }
  }
  const top = steps * 1.1;
  // grand stair with side rails
  const n = 14;
  for (let i = 0; i < n; i++) { const k = i / (n - 1), s = mesh(tileBox(1.9, 0.45, 0.6), i % 2 ? trim : stone, false, true); s.position.set(0, 0.2 + k * (top - 0.4), 4.7 - k * 3.2); g.add(s); }
  for (const s of [-1, 1]) { const len = Math.hypot(top, 3.2) + 0.4, r = mesh(new THREE.BoxGeometry(0.34, 0.5, len), trim); r.position.set(s * 1.12, top / 2 + 0.1, 3.1); r.rotation.x = Math.atan2(top, 3.2); g.add(r); }
  // shrine: columns, glowing doorway, stepped roof with a gold crown
  const sh = mesh(tileBox(2.4, 1.8, 2.4), stone); sh.position.y = top + 0.9; g.add(sh);
  for (const x of [-1.05, 1.05]) { const c = mesh(new THREE.CylinderGeometry(0.17, 0.2, 1.8, 10), trim); c.position.set(x, top + 0.9, 1.3); g.add(c); }
  for (let i = 0; i < 3; i++) { const r = mesh(new THREE.BoxGeometry(3 - i * 0.75, 0.34, 3 - i * 0.75), i % 2 ? stone : trim); r.position.y = top + 1.95 + i * 0.34; g.add(r); }
  const door = mesh(new THREE.BoxGeometry(0.95, 1.25, 0.1), M.std(0x1c0e06), false); door.position.set(0, top + 0.62, 1.21); g.add(door);
  const inner = mesh(new THREE.PlaneGeometry(0.95, 1.1), mat('doorGlow', () => new THREE.MeshBasicMaterial({ map: tex('glow'), color: 0xffa040, transparent: true, depthWrite: false })), false); inner.position.set(0, top + 0.5, 1.28); g.add(inner);
  const sun = relic(); sun.scale.setScalar(0.95); sun.position.set(0, top + 3.15, 0.6); g.add(sun);
  for (let i = 0; i < 6; i++) { const v = bush(0.55, 0x4d9a30); const s = i % 2 ? 1 : -1; v.position.set(s * (2.2 + Math.random() * 1.8), i < 2 ? 1.1 : 0, i < 2 ? 3 : 4.2 + Math.random() * 0.4); g.add(v); }
  g.scale.setScalar(scale);
  return g;
}

export function pillar(h = 3, broken = false) {
  const g = new THREE.Group(); const stone = M.tex('stone', 1);
  const c = mesh(new THREE.CylinderGeometry(0.4, 0.45, h, 10), stone, true, true); c.position.y = h / 2; g.add(c);
  const base = mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), stone); base.position.y = 0.15; g.add(base);
  if (!broken) { const cap = mesh(new THREE.BoxGeometry(1.1, 0.3, 1.1), stone); cap.position.y = h; g.add(cap); }
  return g;
}

export function chest(kind = 'wood') {
  const g = new THREE.Group();
  const body = kind === 'purple' ? M.std(0x7b2fd6) : M.tex('wood', 1);
  const trim = M.gold();
  const base = mesh(new THREE.BoxGeometry(1.2, 0.6, 0.8), body); base.position.y = 0.3; g.add(base);
  for (const x of [-0.5, 0.5]) { const b = mesh(new THREE.BoxGeometry(0.1, 0.62, 0.82), trim); b.position.set(x, 0.3, 0); g.add(b); }
  const lid = new THREE.Group(); lid.position.set(0, 0.6, -0.4); g.add(lid);
  const lt = mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.2, 14, 1, false, 0, Math.PI), body); lt.rotation.z = Math.PI / 2; lt.position.z = 0.4; lid.add(lt);
  for (const x of [-0.5, 0.5]) { const b = mesh(new THREE.CylinderGeometry(0.41, 0.41, 0.1, 14, 1, false, 0, Math.PI), trim); b.rotation.z = Math.PI / 2; b.position.set(x, 0, 0.4); lid.add(b); }
  const lock = mesh(new THREE.BoxGeometry(0.22, 0.26, 0.08), trim); lock.position.set(0, 0.55, 0.42); g.add(lock);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), transparent: true, depthWrite: false, opacity: 0 })); glow.scale.setScalar(2.4); glow.position.y = 0.9; g.add(glow);
  g.userData.open = (k) => { lid.rotation.x = -k * 1.9; glow.material.opacity = k; };
  return g;
}

export function coin() {
  const c = mesh(geo('coin', () => new THREE.CylinderGeometry(0.28, 0.28, 0.07, 18).rotateX(Math.PI / 2)), M.gold(), false);
  const star = mesh(geo('coinstar', () => new THREE.CylinderGeometry(0.16, 0.16, 0.09, 5).rotateX(Math.PI / 2)), M.std(0xfff2a8, { emissive: 0xffb020, emissiveIntensity: 0.55, roughness: 0.4 }), false);
  c.add(star); return c;
}

export function gem() {
  const g = mesh(geo('gem', () => new THREE.OctahedronGeometry(0.32, 0)), M.gem(), false); g.scale.y = 1.3; return g;
}

export function relic() {
  const g = new THREE.Group(); const gold = M.gold();
  g.add(mesh(geo('reldisc', () => new THREE.CylinderGeometry(0.42, 0.42, 0.14, 20).rotateX(Math.PI / 2)), gold));
  const face = mesh(geo('relface', () => new THREE.CylinderGeometry(0.3, 0.3, 0.18, 20).rotateX(Math.PI / 2)), M.std(0xf2a400, { metalness: 0.5, roughness: 0.3, emissive: 0x803c00, emissiveIntensity: 0.4 })); g.add(face);
  for (let i = 0; i < 8; i++) { const r = mesh(geo('relray', () => new THREE.ConeGeometry(0.1, 0.28, 4)), gold); const a = i / 8 * Math.PI * 2; r.position.set(Math.cos(a) * 0.54, Math.sin(a) * 0.54, 0); r.rotation.z = a - Math.PI / 2; g.add(r); }
  for (const x of [-0.1, 0.1]) { const e = mesh(geo('releye', () => new THREE.SphereGeometry(0.04, 6, 6)), M.std(0x4a2000)); e.position.set(x, 0.05, 0.1); g.add(e); }
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), transparent: true, depthWrite: false })); glow.scale.setScalar(2); g.add(glow);
  return g;
}

export function torch(lightIt = false) {
  const g = new THREE.Group();
  const stick = mesh(geo('tstick', () => new THREE.CylinderGeometry(0.05, 0.07, 1.4, 6)), M.std(0x6d3c16)); stick.position.y = 0.7; g.add(stick);
  const bowl = mesh(geo('tbowl', () => new THREE.CylinderGeometry(0.16, 0.08, 0.18, 8)), M.std(0x3a2a1a)); bowl.position.y = 1.45; g.add(bowl);
  const fl = new THREE.Group(); fl.position.y = 1.55; g.add(fl);
  fl.add(mesh(geo('flame1', () => new THREE.ConeGeometry(0.15, 0.45, 8).translate(0, 0.22, 0)), mat('flameM', () => new THREE.MeshBasicMaterial({ color: 0xff8c1a })), false));
  const inner = mesh(geo('flame2', () => new THREE.ConeGeometry(0.08, 0.28, 8).translate(0, 0.14, 0)), mat('flameM2', () => new THREE.MeshBasicMaterial({ color: 0xffe680 })), false); fl.add(inner);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex('glow'), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(1.8); glow.position.y = 0.2; fl.add(glow);
  if (lightIt) { const l = new THREE.PointLight(0xff9a3a, 4, 6, 1.5); l.position.y = 0.3; fl.add(l); }
  g.userData.flame = fl;
  return g;
}

export function waterfall(w = 2, h = 5) {
  const t = tex('waterfall').clone(); t.needsUpdate = true; t.repeat.set(1, h / 4);
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.y = h / 2;
  p.userData.scroll = t;
  return p;
}

function spotTex() {
  return mat('spotsT', () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#f2d8a0'; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 40; i++) { g.fillStyle = '#4a3020'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 3 + Math.random() * 5, 0, 7); g.fill(); g.fillStyle = '#c89a58'; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 2, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 });
  });
}

export function jaguarCub() {
  const g = new THREE.Group(); const fur = spotTex(); const white = M.std(0xfff5e0);
  const body = mesh(new THREE.SphereGeometry(0.36, 16, 12), fur); body.scale.set(0.85, 0.8, 1.2); body.position.y = 0.42; g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.85, 0.32); g.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.3, 16, 12), fur));
  const muzzle = mesh(new THREE.SphereGeometry(0.14, 12, 10), white); muzzle.position.set(0, -0.08, 0.22); muzzle.scale.set(1.2, 0.8, 0.8); head.add(muzzle);
  const nose = mesh(new THREE.SphereGeometry(0.04, 8, 6), M.std(0x3a1a10)); nose.position.set(0, -0.03, 0.33); head.add(nose);
  for (const s of [-1, 1]) {
    const ear = mesh(new THREE.ConeGeometry(0.09, 0.15, 8), fur); ear.position.set(0.18 * s, 0.24, -0.02); ear.rotation.z = -0.3 * s; head.add(ear);
    const e = mesh(new THREE.SphereGeometry(0.06, 10, 8), M.std(0x1a1a10, { roughness: 0.2 })); e.position.set(0.11 * s, 0.05, 0.25); head.add(e);
    const hl = mesh(new THREE.SphereGeometry(0.018, 6, 6), white); hl.position.set(0.12 * s, 0.08, 0.3); head.add(hl);
    for (const z of [-0.18, 0.2]) { const leg = mesh(new THREE.CapsuleGeometry(0.07, 0.2, 3, 8), fur); leg.position.set(0.17 * s, 0.15, z); g.add(leg); }
  }
  const tail = mesh(new THREE.CapsuleGeometry(0.05, 0.5, 3, 8), fur); tail.position.set(0, 0.55, -0.45); tail.rotation.x = -0.9; g.add(tail);
  g.userData.head = head; g.userData.tail = tail;
  return g;
}

export function boat() {
  const g = new THREE.Group(); const wood = M.tex('wood', 1);
  const hull = mesh(new THREE.CylinderGeometry(0.5, 0.3, 2.2, 10, 1, false, 0, Math.PI), wood); hull.rotation.set(Math.PI / 2, 0, Math.PI); hull.scale.z = 0.6; g.add(hull);
  return g;
}

export function ship() {
  const g = new THREE.Group(); const wood = M.tex('wood', 2, 0x8a5a30);
  const hull = mesh(new THREE.BoxGeometry(2.2, 1.4, 6), wood); hull.position.y = 0.7; roundBox(hull.geometry, 0.3); g.add(hull);
  const deck = mesh(new THREE.BoxGeometry(2, 0.8, 1.6), wood); deck.position.set(0, 1.6, -2); g.add(deck);
  for (const z of [-0.5, 1.6]) {
    const mast = mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), M.std(0x5a3214)); mast.position.set(0, 3.6, z); g.add(mast);
    const sail = mesh(new THREE.PlaneGeometry(2.4, 2), M.std(0xf4ead2, { side: THREE.DoubleSide })); sail.position.set(0, 3.8, z + 0.1); g.add(sail);
  }
  const flag = mesh(new THREE.PlaneGeometry(0.8, 0.5), M.std(0x1a1a1a, { side: THREE.DoubleSide })); flag.position.set(0.4, 6.1, -0.5); g.add(flag);
  return g;
}

export function crate(s = 1) {
  const m = mat('crateM', () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#b07a3e'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 32) { g.fillStyle = 'rgba(80,40,10,.25)'; g.fillRect(0, y + 30, 128, 2); }
    g.strokeStyle = '#6d3c16'; g.lineWidth = 14; g.strokeRect(7, 7, 114, 114); g.beginPath(); g.moveTo(10, 10); g.lineTo(118, 118); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
  });
  const b = mesh(geo('crate', () => new THREE.BoxGeometry(1, 1, 1)), m, true, true); b.scale.setScalar(s); return b;
}

export function barrel() {
  const g = new THREE.Group();
  const b = mesh(geo('barrel', () => { const x = new THREE.CylinderGeometry(0.4, 0.4, 1, 12, 4); const p = x.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.15 * Math.cos(p.getY(i) * 2.5); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } x.computeVertexNormals(); return x; }), M.tex('wood', 1), true);
  b.position.y = 0.5; g.add(b);
  for (const y of [0.2, 0.8]) { const r = mesh(geo('bring', () => new THREE.TorusGeometry(0.44, 0.03, 4, 16)), M.std(0x3a3a3a, { metalness: .6 })); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  return g;
}

export function lever() {
  const g = new THREE.Group(); const stone = M.tex('stone', 1);
  const base = mesh(new THREE.BoxGeometry(0.8, 0.5, 0.6), stone, true, true); base.position.y = 0.25; g.add(base);
  const arm = new THREE.Group(); arm.position.y = 0.5; g.add(arm);
  const stick = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 6), M.std(0x6d3c16)); stick.position.y = 0.45; arm.add(stick);
  const knob = mesh(new THREE.SphereGeometry(0.13, 10, 8), M.std(0xe8392f)); knob.position.y = 0.9; arm.add(knob);
  arm.rotation.z = 0.7;
  g.userData.arm = arm; g.userData.knob = knob;
  return g;
}

export function gate(w = 3, h = 3) {
  const g = new THREE.Group(); const wood = M.std(0x6d3c16);
  for (let x = -w / 2 + 0.2; x <= w / 2 - 0.2 + 0.001; x += 0.45) { const b = mesh(new THREE.BoxGeometry(0.16, h, 0.16), wood); b.position.set(x, h / 2, 0); g.add(b); const tip = mesh(new THREE.ConeGeometry(0.12, 0.3, 4), M.std(0x8a8f98, { metalness: .5 })); tip.position.set(x, h + 0.15, 0); g.add(tip); }
  for (const y of [0.5, h - 0.5]) { const b = mesh(new THREE.BoxGeometry(w, 0.18, 0.2), wood); b.position.y = y; g.add(b); }
  return g;
}

export function spikes(w = 2, d = 2) {
  const g = new THREE.Group(); const metal = M.std(0xb8c0cc, { metalness: 0.7, roughness: 0.3 });
  const base = mesh(new THREE.BoxGeometry(w, 0.12, d), M.std(0x5a4a3a), false, true); base.position.y = 0.06; g.add(base);
  for (let x = -w / 2 + 0.25; x < w / 2; x += 0.5) for (let z = -d / 2 + 0.25; z < d / 2; z += 0.5) {
    const s = mesh(geo('spike', () => new THREE.ConeGeometry(0.13, 0.5, 6)), metal); s.position.set(x, 0.35, z); g.add(s);
  }
  return g;
}

export function totem() {
  const g = new THREE.Group(); const wood = M.std(0x8a5a2b);
  const colors = [0x3fae2a, 0xe8392f, 0x3f6fb0];
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.35, 0.38, 0.6, 8), wood); b.position.y = 0.3 + i * 0.6; g.add(b);
    const f = mesh(new THREE.BoxGeometry(0.4, 0.14, 0.1), M.std(colors[i])); f.position.set(0, 0.35 + i * 0.6, 0.34); g.add(f);
    for (const s of [-1, 1]) { const e = mesh(new THREE.BoxGeometry(0.1, 0.1, 0.08), M.std(0xfff3c4)); e.position.set(0.12 * s, 0.48 + i * 0.6, 0.35); g.add(e); }
  }
  const wings = mesh(new THREE.BoxGeometry(1.4, 0.2, 0.15), M.std(0xffd23f)); wings.position.y = 1.65; g.add(wings);
  const flame = torch(); flame.scale.setScalar(0.8); flame.position.y = 0.8; flame.visible = false; g.add(flame);
  g.userData.light = () => { flame.visible = true; };
  g.userData.flame = flame.userData.flame;
  return g;
}

export function logTrap(len = 2.4) {
  const g = new THREE.Group();
  const pivot = new THREE.Group(); g.add(pivot);
  const rope = mesh(new THREE.CylinderGeometry(0.04, 0.04, 3, 5), M.std(0xc9a56a)); rope.position.y = -1.5; pivot.add(rope);
  const log = mesh(new THREE.CylinderGeometry(0.4, 0.4, len, 10), M.tex('wood', 1, 0xb07a40)); log.rotation.x = Math.PI / 2; log.position.y = -3.1; pivot.add(log);
  for (const s of [-1, 1]) { const sp = mesh(new THREE.ConeGeometry(0.12, 0.4, 5), M.std(0xb8c0cc, { metalness: .6 })); sp.position.set(0.42 * s, -3.1, 0); sp.rotation.z = -s * Math.PI / 2; pivot.add(sp); }
  g.userData.pivot = pivot;
  return g;
}

export function enemy(type) {
  const g = new THREE.Group(); const parts = {};
  if (type === 'snake') {
    const m = M.std(0x4fae2a), belly = M.std(0xf2d24a);
    parts.segs = [];
    for (let i = 0; i < 7; i++) { const s = mesh(geo('sseg', () => new THREE.SphereGeometry(0.22, 10, 8)), i % 2 ? m : M.std(0x3f8a22)); s.position.set(0, 0.2, -i * 0.28); s.scale.setScalar(1 - i * 0.09); g.add(s); parts.segs.push(s); }
    const head = mesh(new THREE.SphereGeometry(0.27, 12, 10), m); head.scale.set(1, 0.8, 1.25); head.position.set(0, 0.35, 0.25); g.add(head);
    const jaw = mesh(new THREE.SphereGeometry(0.2, 10, 8), belly); jaw.scale.set(1, 0.5, 1.2); jaw.position.set(0, 0.24, 0.3); g.add(jaw);
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.08, 8, 6), M.std(0xffffff)); e.position.set(0.13 * s, 0.48, 0.38); g.add(e); const p = mesh(new THREE.SphereGeometry(0.04, 6, 6), M.std(0x111111)); p.position.set(0.14 * s, 0.49, 0.44); g.add(p); }
    const tongue = mesh(new THREE.BoxGeometry(0.04, 0.02, 0.25), M.std(0xe8392f)); tongue.position.set(0, 0.28, 0.6); g.add(tongue); parts.tongue = tongue;
  } else if (type === 'slime') {
    const b = mesh(new THREE.SphereGeometry(0.5, 16, 12), M.std(0xff6a1a, { emissive: 0xc43000, emissiveIntensity: 0.6, roughness: 0.3 })); b.scale.y = 0.75; b.position.y = 0.38; g.add(b); parts.body = b;
    for (const s of [-1, 1]) { const e = mesh(new THREE.SphereGeometry(0.1, 8, 6), M.std(0xffffff)); e.position.set(0.17 * s, 0.55, 0.38); g.add(e); const p = mesh(new THREE.SphereGeometry(0.05, 6, 6), M.std(0x111111)); p.position.set(0.17 * s, 0.55, 0.47); g.add(p); }
  } else { // beetle / crab / frost beetle
    const col = type === 'crab' ? 0xe0442a : type === 'frost' ? 0x8fd0ff : 0x2a4fa0;
    const shell = mesh(new THREE.SphereGeometry(0.5, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.std(col, { metalness: 0.3, roughness: 0.35 })); shell.scale.set(1, 0.7, 1.2); shell.position.y = 0.25; g.add(shell); parts.body = shell;
    const under = mesh(new THREE.CylinderGeometry(0.5, 0.45, 0.12, 16), M.std(0x1a1a22)); under.scale.z = 1.2; under.position.y = 0.24; g.add(under);
    const head = mesh(new THREE.SphereGeometry(0.22, 10, 8), M.std(0x1a1a22)); head.position.set(0, 0.3, 0.55); g.add(head);
    for (const s of [-1, 1]) {
      const e = mesh(new THREE.SphereGeometry(0.07, 8, 6), M.std(0xffe14a, { emissive: 0xaa8800, emissiveIntensity: .6 })); e.position.set(0.1 * s, 0.4, 0.72); g.add(e);
      for (let i = 0; i < 3; i++) { const l = mesh(geo('bleg', () => new THREE.CylinderGeometry(0.03, 0.03, 0.45, 4)), M.std(0x1a1a22)); l.position.set(0.5 * s, 0.13, -0.3 + i * 0.3); l.rotation.z = 0.9 * s; g.add(l); }
      if (type === 'crab') { const c = mesh(new THREE.SphereGeometry(0.17, 8, 6), M.std(col)); c.scale.set(1, 0.7, 1.4); c.position.set(0.45 * s, 0.35, 0.65); g.add(c); }
      else { const h = mesh(new THREE.ConeGeometry(0.06, 0.3, 5), M.std(0x1a1a22)); h.position.set(0.08 * s, 0.5, 0.75); h.rotation.x = 0.8; g.add(h); }
    }
  }
  const sh = new THREE.Mesh(geo('eshadow', () => new THREE.PlaneGeometry(1.2, 1.2)), mat('shadowM', () => new THREE.MeshBasicMaterial({ map: tex('shadow'), transparent: true, depthWrite: false })));
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.02; g.add(sh);
  g.userData.parts = parts;
  return g;
}

export function cloudSprite(s = 6) {
  const sp = new THREE.Sprite(mat('cloudS', () => new THREE.SpriteMaterial({ map: tex('cloud'), transparent: true, depthWrite: false, fog: false })));
  sp.scale.set(s, s / 2, 1); return sp;
}

export function water(size, color, kind = 'water') {
  const flat = kind === 'sand' || kind === 'cloud';
  const t = tex(kind === 'lava' ? 'lava' : kind === 'sand' ? 'sand' : kind === 'cloud' ? 'cloudsea' : 'water').clone(); t.needsUpdate = true; t.repeat.set(size / 10, size / 10);
  const m = kind === 'lava'
    ? new THREE.MeshBasicMaterial({ map: t, color: 0xffffff })
    : flat ? new THREE.MeshStandardMaterial({ map: t, color, roughness: 1, emissive: color, emissiveIntensity: kind === 'cloud' ? 0.25 : 0.05 })
    : new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.35, metalness: 0, transparent: true, opacity: 0.95, emissive: color, emissiveIntensity: 0.12 });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size, 1, 1), m); p.rotation.x = -Math.PI / 2; p.receiveShadow = kind !== 'lava';
  p.userData.scroll = t;
  return p;
}
