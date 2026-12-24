import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { tex } from './materials.js';
import { motion, heroesReady } from './hero.js';

// The keepers of the ancient temple: skeleton warriors, stone golems, mummies, masked guards and flying masks.
// Walkers use the same rig and recorded human motion as the heroes. Their bodies are rigid parts (bones, rocks,
// armour) authored in the rest pose and merged into one skinned mesh, so each one costs very few draw calls.

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
const C = (h) => new THREE.Color(h), mix = (a, b, k) => a.clone().lerp(b, k);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x)), ss = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const noise = (x, y, z) => Math.sin(x * 12.7 + y * 4.1) * Math.sin(y * 11.3 + z * 5.7) * Math.sin(z * 13.1 + x * 3.3); // smooth, -1..1

// h = height, r = body radius ; dy = hover height
export const SPECIES = {
  skeleton: { hp: 2, speed: 2.3, reach: 1.75, aggro: 7, h: 1.7, r: 0.42 }, golem: { hp: 4, speed: 1.5, reach: 1.95, aggro: 6, h: 1.8, r: 0.6 }, mummy: { hp: 3, speed: 1.7, reach: 1.5, aggro: 6.5, h: 1.7, r: 0.45 },
  guard: { hp: 3, speed: 2.2, reach: 2.15, aggro: 7.5, h: 1.8, r: 0.45 }, mask: { hp: 1, speed: 2.8, reach: 1.5, aggro: 8, h: 1.3, r: 0.5, dy: 0.35 },
};
const BY_THEME = {
  sand: ['golem', 'skeleton', 'mask'], jungle: ['guard', 'golem', 'skeleton', 'mask'], pirate: ['skeleton', 'golem', 'mask'], volcano: ['golem', 'skeleton', 'mask'], frost: ['golem', 'skeleton', 'guard'],
  autumn: ['guard', 'golem', 'mask'], crystal: ['golem', 'mask', 'skeleton'], desert: ['mummy', 'guard', 'skeleton', 'mask'], swamp: ['mummy', 'skeleton', 'mask'], sky: ['guard', 'mask', 'golem'],
};
const BOSS = { pirate: 'skeleton', desert: 'guard', swamp: 'mummy', sky: 'guard' };
export function speciesFor(theme, n, boss) { if (!heroesReady()) return 'mask'; if (boss) return BOSS[theme] || 'golem'; const l = BY_THEME[theme] || BY_THEME.jungle; return l[n % l.length]; }
// rock, rock dark, growth on top, cloth, metal, glow
const PAL = {
  sand: [0xcdb488, 0x7d6544, 0x7fa04a, 0x2f8a9a, 0xd9a441, 0xffc93a], jungle: [0x98a08c, 0x4b5346, 0x5f9a34, 0xa8322a, 0xd9a441, 0x6dff6a], pirate: [0xa89a80, 0x574a3c, 0x4f9a70, 0xb02a2a, 0xb8863a, 0xffc93a], volcano: [0x6a5a56, 0x2c2220, 0xff7a1a, 0x7a1c14, 0xc0803a, 0xff5a10],
  frost: [0xa9d4ee, 0x4a7ca8, 0xf4fbff, 0x2c5a9a, 0xb8c8d8, 0x5fe6ff], autumn: [0xa8906e, 0x574430, 0xd0742a, 0x7a3a1c, 0xd09a3a, 0xffa030], crystal: [0x8a86b8, 0x3c3868, 0x62e6e0, 0x4a2a8a, 0xc8b0f0, 0xff6af0], desert: [0xd8ae72, 0x8a5f34, 0xe8cf98, 0x1f6fa8, 0xe0a838, 0x4fd8ff],
  swamp: [0x7c8468, 0x3a4232, 0x86a83a, 0x4a5a2a, 0x9a7a3a, 0xb8ff40], sky: [0xe6e2d4, 0x9a94a4, 0xffffff, 0x3a62b8, 0xf0c050, 0x7fd4ff],
};

const cache = {}, once = (k, f) => (cache[k] ||= f());
/** paint vertices: col = colour or (x, y, z, ny) => colour ; undersides are darker, like soft shadow */
function paint(g, col, flat) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); if (flat || !g.attributes.normal) g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, a = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), ny = n.getY(i); c.copy(typeof col === 'function' ? col(x, y, z, ny) : col); const k = (0.62 + 0.38 * ss(-0.9, 0.3, ny)) * (1 + 0.07 * noise(x * 3, y * 3, z * 3)); a[i * 3] = c.r * k; a[i * 3 + 1] = c.g * k; a[i * 3 + 2] = c.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const at = (g, p, q) => { if (q) g.applyQuaternion(q); g.translate(p.x, p.y, p.z); return g; };
const ball = (r, p, col, sx = 1, sy = 1, sz = 1, seg = 12) => { const g = new THREE.SphereGeometry(r, seg, Math.max(6, seg * 0.7 | 0)); g.scale(sx, sy, sz); return paint(at(g, p), col); };
const box = (w, h, d, p, col, e) => { const g = new THREE.BoxGeometry(w, h, d, 2, 2, 2); if (e) g.rotateX(e[0]), g.rotateY(e[1]), g.rotateZ(e[2]); return paint(at(g, p), col); };
const cone = (r, h, p, dir, col, n = 8, r2 = 0) => { const g = new THREE.CylinderGeometry(r2, r, h, n); g.translate(0, h / 2, 0); return paint(at(g, p, new THREE.Quaternion().setFromUnitVectors(UP, dir.clone().normalize())), col); };
/** round limb from a to b ; prof(t) = radius */
function limb(a, b, prof, col, seg = 10, rad = 10, sx = 1) {
  const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(1, 1, L, rad, seg), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const t = p.getY(i) / L + 0.5, r = prof(t); p.setX(i, p.getX(i) * r * sx); p.setZ(i, p.getZ(i) * r); }
  g.translate(0, L / 2, 0); g.computeVertexNormals(); return paint(at(g, a, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())), col);
}
function tube(pts, r0, r1, col, seg = 14, rad = 6, flat = 1) {
  const cv = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cv, seg, 1, rad), p = g.attributes.position, c = V(), v = V();
  for (let i = 0; i <= seg; i++) { cv.getPointAt(i / seg, c); const r = r0 + (r1 - r0) * (i / seg); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r); v.y *= flat; v.add(c); p.setXYZ(k, v.x, v.y, v.z); } }
  g.computeVertexNormals(); return paint(g, col);
}
/** hewn rock with flat faces */
function rock(p, sx, sy, sz, col, seed = 0, q) {
  const g = new THREE.IcosahedronGeometry(1, 2), a = g.attributes.position;
  for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); const m = Math.max(Math.abs(x), Math.abs(y), Math.abs(z)), k = 0.5 + 0.5 / m, n = 1 + 0.1 * noise(x * 0.35 + seed, y * 0.35 + seed * 2, z * 0.35 - seed); x *= k * n; y *= k * n; z *= k * n; a.setXYZ(i, x * sx * 0.82, y * sy * 0.82, z * sz * 0.82); }
  return paint(at(g, p, q), col, true);
}
const blade = (len, w, th, col, curve = 0, tip = 0.2) => { // along +Y, width along Z
  const P = [], n = 10; for (let i = 0; i <= n; i++) { const y = i / n * len, k = y > len - tip ? Math.sqrt(Math.max(0, (len - y) / tip)) : 1, z = curve * Math.pow(i / n, 2), notch = i % 3 === 1 ? 0.88 : 1; P.push([V(0, y, z + w * k * notch), V(th * k, y, z), V(0, y, z - w * k), V(-th * k, y, z)]); }
  const T = []; for (let i = 0; i < n; i++) for (let s = 0; s < 4; s++) { const a = P[i][s], b = P[i][(s + 1) % 4], c = P[i + 1][s], d = P[i + 1][(s + 1) % 4]; T.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry().setFromPoints(T); g.computeVertexNormals(); return paint(g, col);
};
const both = (f) => [f(1, 'l'), f(-1, 'r')].flat();

// ---------- bodies ----------
// add(bone, ...parts) puts parts on a bone; glow(bone, ...parts) puts them on the glowing mesh.
// J(name) = joint position in the rest pose ; hold(side, parts) = parts in the grip of a hand
const BODY = {
  skeleton(K, theme) {
    const { add, glow, J, hold, pal } = K, bone = theme === 'volcano' ? C(0xb8a898) : C(0xeadfc4), dark = C(0x1c1512), old = theme === 'frost' ? C(0x9fc4dc) : C(0xa88f66), cloth = pal[3], metal = mix(pal[4], C(0x6a5a48), 0.45), B = (x, y, z, ny) => mix(bone, old, 0.25 + 0.35 * noise(x * 4, y * 4, z * 4) + (ny < 0 ? 0.25 : 0));
    const shaft = (r, e = 1.75) => (t) => r * (1 + (e - 1) * (Math.exp(-Math.pow(t / 0.09, 2)) + Math.exp(-Math.pow((1 - t) / 0.09, 2))));
    const h = J('head'), s = (x, y, z) => h.clone().add(V(x, y, z));
    add('head', ball(0.108, s(0, 0.125, 0.0), B, 0.93, 1, 1.12, 20), ball(0.066, s(0, 0.05, 0.07), B, 1, 0.85, 0.75), ...both((x) => [ball(0.026, s(x * 0.062, 0.06, 0.082), B, 1.1, 0.8, 1), ball(0.031, s(x * 0.041, 0.1, 0.099), dark, 1.05, 1.05, 0.55), tube([s(x * 0.075, 0.142, 0.088), s(x * 0.04, 0.143, 0.116), s(0, 0.128, 0.113)], 0.013, 0.012, B, 8)]), cone(0.014, 0.035, s(0, 0.05, 0.118), V(0, 1, 0), dark, 3),
      ...[-3, -2, -1, 0, 1, 2, 3].map((i) => box(0.0125, 0.024, 0.012, s(i * 0.0145, 0.012, 0.115 - Math.abs(i) * 0.006), bone)), tube([s(-0.07, 0.05, 0.01), s(-0.055, -0.03, 0.06), s(0, -0.045, 0.1), s(0.055, -0.03, 0.06), s(0.07, 0.05, 0.01)], 0.018, 0.018, B, 16), ...[-2, -1, 0, 1, 2].map((i) => box(0.012, 0.02, 0.011, s(i * 0.0145, -0.018, 0.103 - Math.abs(i) * 0.006), bone)));
    glow('head', ...both((x) => [ball(0.0145, s(x * 0.041, 0.1, 0.112), pal[5], 1, 1, 1, 8)]));
    // spine and ribs
    const sp = [J('pelvis'), J('spine_01'), J('spine_02'), J('spine_03'), J('neck_01'), J('head')], cv = new THREE.CatmullRomCurve3(sp);
    for (let i = 1; i < 14; i++) { const p = cv.getPointAt(i / 14), bn = p.y < J('spine_01').y + 0.06 ? 'spine_01' : p.y < J('spine_03').y ? 'spine_02' : p.y < J('neck_01').y ? 'spine_03' : 'neck_01'; add(bn, ball(0.027, p.clone().add(V(0, 0, -0.012)), B, 1.15, 0.72, 1), cone(0.011, 0.05, p.clone().add(V(0, 0, -0.03)), V(0, -0.4, -1), B, 4)); }
    const top = J('neck_01'), bot = J('spine_02'), cz = (top.z + bot.z) / 2 - 0.02;
    for (let i = 0; i < 7; i++) { const t = i / 6, y = top.y - 0.045 - t * 0.27, w = 0.085 + 0.075 * Math.sin(0.55 + t * 2.0), d = 0.075 + 0.055 * Math.sin(0.4 + t * 2); add('spine_03', ...both((x) => [tube([V(0, y, cz - 0.035), V(x * w * 0.75, y + 0.005, cz - 0.025), V(x * w, y - 0.03, cz + d * 0.45), V(x * w * 0.7, y - 0.062, cz + d), V(x * (i > 4 ? 0.055 : 0.014), y - 0.055, cz + d * 1.12)], 0.0125, 0.009, B, 16)])); }
    add('spine_03', limb(V(0, top.y - 0.075, cz + 0.13), V(0, top.y - 0.27, cz + 0.152), () => 0.018, B, 4, 8), ...both((x, a) => [limb(V(x * 0.015, top.y - 0.055, cz + 0.11), J('upperarm_' + a).add(V(0, 0.02, 0)), shaft(0.011, 1.4), B), box(0.07, 0.1, 0.014, V(x * 0.095, top.y - 0.13, cz - 0.06), B, [0.1, x * 0.35, x * 0.2])]));
    const pv = J('pelvis'); add('pelvis', ...both((x) => [ball(0.07, pv.clone().add(V(x * 0.065, 0.02, -0.005)), B, 0.95, 1.05, 0.55), ball(0.04, pv.clone().add(V(x * 0.045, -0.07, 0.015)), B)]), ball(0.045, pv.clone().add(V(0, 0.01, -0.04)), B, 1, 1.4, 0.6));
    // torn cloth, belt and straps
    add('pelvis', limb(pv.clone().add(V(0, 0.045, 0)), pv.clone().add(V(0, 0.095, 0)), () => 0.112, C(0x4a2c18), 2, 18, 1.12), ball(0.028, pv.clone().add(V(0, 0.07, 0.115)), metal, 1.2, 1, 0.5));
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283, L = 0.19 + 0.09 * ((i * 7 % 5) / 5), p = pv.clone().add(V(Math.sin(a) * 0.128, 0.06, Math.cos(a) * 0.112)); add('pelvis', cone(0.046, L, p.clone().add(V(Math.sin(a) * 0.02, 0, Math.cos(a) * 0.02)), V(Math.sin(a) * 0.14, -1, Math.cos(a) * 0.14), (x, y) => mix(cloth, dark, 0.25 + ss(0.05, -0.25, y - p.y) * 0.45 + (i % 2) * 0.12), 4, 0.03)); }
    both((x, a) => { const U = J('upperarm_' + a), F = J('lowerarm_' + a), H = J('hand_' + a), T = J('thigh_' + a), N = J('calf_' + a), A = J('foot_' + a), toe = J('ball_' + a);
      add('upperarm_' + a, limb(U, F, shaft(0.0165, 1.85), B)); add('lowerarm_' + a, limb(F.clone().add(V(0, 0, 0.012)), H.clone().add(V(0, 0, 0.01)), shaft(0.0105, 1.8), B), limb(F.clone().add(V(0, 0, -0.013)), H.clone().add(V(0, 0, -0.013)), shaft(0.009, 1.7), B));
      add('thigh_' + a, limb(T, N, shaft(0.021, 1.8), B)); add('calf_' + a, ball(0.031, N.clone().add(V(0, 0.005, 0.02)), B, 1, 1, 0.7), limb(N, A, shaft(0.0165, 1.7), B), limb(N.clone().add(V(x * 0.022, -0.02, -0.012)), A.clone().add(V(x * 0.02, 0, -0.01)), shaft(0.008, 1.5), B));
      const gy = Math.min(A.y - 0.05, 0.03); add('foot_' + a, ball(0.034, A.clone().add(V(0, -0.045, -0.03)), B, 0.9, 1, 1.3), ...[-1.5, -0.5, 0.5, 1.5].map((i) => limb(A.clone().add(V(i * 0.012, -0.03, 0.01)), V(toe.x + i * 0.021, Math.max(0.014, gy - 0.016), toe.z + 0.06), shaft(0.0085, 1.4), B, 6, 6)));
      hold(a, [0, 1, 2, 3].map((i) => tube([V(0.012, 0.036 - i * 0.024, -0.05), V(-0.03, 0.036 - i * 0.024, -0.012), V(-0.022, 0.036 - i * 0.024, 0.026), V(0.016, 0.036 - i * 0.024, 0.022)].map((p) => (x > 0 ? V(-p.x, p.y, p.z) : p)), 0.0085, 0.006, B, 8)).concat(ball(0.032, V(0, 0, -0.05), B, 0.5, 1.2, 1)));
      return []; });
    // notched blade and round shield
    hold('r', [cone(0.015, 0.2, V(0, -0.1, 0), UP, C(0x3a2416), 8, 0.015), ball(0.023, V(0, -0.11, 0), metal), box(0.03, 0.024, 0.17, V(0, 0.1, 0), metal), at(blade(theme === 'pirate' ? 0.72 : 0.78, 0.034, 0.008, (x, y, z) => mix(C(0x9a958c), C(0x7a4a2a), 0.3 + 0.35 * noise(x * 9, y * 5, z * 9)), theme === 'pirate' ? 0.16 : 0), V(0, 0.11, 0))]);
    const e = J('lowerarm_l'), w = J('hand_l'), mid = e.clone().lerp(w, 0.62), out = V(1, 0, 0.0).addScaledVector(w.clone().sub(e).normalize(), -w.clone().sub(e).normalize().x).normalize(), q = new THREE.Quaternion().setFromUnitVectors(UP, out), sh = (g, col, o = 0.05) => paint(at(g, mid.clone().addScaledVector(out, o), q), col);
    add('lowerarm_l', sh(new THREE.CylinderGeometry(0.235, 0.24, 0.022, 26, 1), (x, y, z) => mix(cloth, C(0x5a3a20), 0.45 + 0.3 * noise(x * 2, y * 7, z * 2))), sh(new THREE.TorusGeometry(0.238, 0.016, 8, 28).rotateX(Math.PI / 2), metal), sh(new THREE.SphereGeometry(0.065, 14, 8, 0, 6.3, 0, 1.6), metal, 0.055), ...[...Array(8)].map((_, i) => sh(new THREE.SphereGeometry(0.014, 8, 6).translate(Math.cos(i * 0.785) * 0.19, 0, Math.sin(i * 0.785) * 0.19), metal, 0.064)));
    if (theme === 'pirate') { add('head', paint(at(new THREE.SphereGeometry(0.118, 20, 10, 0, 6.3, 0, 1.45).scale(0.96, 1, 1.12), s(0, 0.13, -0.002)), (x, y) => mix(cloth, dark, ss(0.05, 0, y - h.y - 0.13) * 0.4)), ball(0.024, s(-0.1, 0.13, -0.07), cloth), cone(0.03, 0.13, s(-0.1, 0.13, -0.07), V(-0.5, -1, -0.5), cloth, 4, 0.01)); }
    else { const y0 = 0.135; add('head', paint(at(new THREE.SphereGeometry(0.122, 20, 10, 0, 6.3, 0, 1.5).scale(0.96, 1, 1.12), s(0, y0, -0.004)), (x, y, z) => mix(metal, C(0x4a3a2a), 0.25 + 0.3 * noise(x * 5, y * 5, z * 5))), paint(at(new THREE.TorusGeometry(0.119, 0.011, 6, 26).rotateX(Math.PI / 2).scale(0.97, 1, 1.13), s(0, y0 + 0.008, -0.004)), metal), ...both((x) => [cone(0.026, 0.15, s(x * 0.105, 0.17, 0), V(x, 0.75, 0.12), theme === 'volcano' ? C(0x2a1c18) : bone, 8)]), box(0.02, 0.075, 0.016, s(0, 0.12, 0.128), metal)); }
  },

  golem(K, theme) {
    const { add, glow, J, pal } = K, [R, D, G] = pal, lava = theme === 'volcano', col = (x, y, z, ny) => { const c = mix(R, D, 0.32 + 0.4 * noise(x * 1.7, y * 1.7, z * 1.7)); return lava ? c : mix(c, G, ss(0.55, 0.85, ny + 0.25 * noise(x * 5, y * 5, z * 5)) * 0.85); };
    const Rk = (b, p, x, y, z, sd, q) => add(b, rock(p, x, y, z, col, sd, q)), dir = (a, b) => new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize());
    const h = J('head'), n = J('neck_01'), pv = J('pelvis'), s2 = J('spine_02');
    Rk('head', h.clone().add(V(0, 0.09, 0.03)), 0.15, 0.17, 0.16, 1.3); Rk('head', h.clone().add(V(0, 0.155, 0.12)), 0.15, 0.04, 0.07, 4); Rk('head', h.clone().add(V(0, -0.005, 0.1)), 0.12, 0.055, 0.09, 6);
    glow('head', ...both((x) => [box(0.055, 0.024, 0.02, h.clone().add(V(x * 0.058, 0.098, 0.165)), pal[5], [0, 0, x * 0.22])]));
    Rk('spine_03', V(0, n.y - 0.13, n.z - 0.035), 0.34, 0.21, 0.24, 2.1); Rk('spine_02', V(0, s2.y + 0.03, s2.z + 0.03), 0.235, 0.14, 0.19, 3.3); Rk('pelvis', pv.clone().add(V(0, 0.0, 0)), 0.25, 0.13, 0.19, 5.2);
    // a glowing sun rune on the chest
    const cp = V(0, n.y - 0.13, n.z + 0.185); glow('spine_03', paint(at(new THREE.TorusGeometry(0.058, 0.0125, 6, 20), cp), pal[5]), ball(0.026, cp, pal[5], 1, 1, 0.6), ...[...Array(8)].map((_, i) => box(0.012, 0.036, 0.014, cp.clone().add(V(Math.sin(i * 0.785) * 0.094, Math.cos(i * 0.785) * 0.094, -0.004)), pal[5], [0, 0, -i * 0.785])));
    both((x, a) => { const U = J('upperarm_' + a), F = J('lowerarm_' + a), H = J('hand_' + a), T = J('thigh_' + a), N = J('calf_' + a), A = J('foot_' + a), M = J('middle_01_' + a);
      Rk('upperarm_' + a, U.clone().add(V(x * 0.055, 0.03, 0)), 0.17, 0.155, 0.17, 7 + x); Rk('upperarm_' + a, U.clone().lerp(F, 0.62), 0.09, 0.135, 0.095, 8 + x, dir(U, F)); Rk('lowerarm_' + a, F.clone().lerp(H, 0.5), 0.135, 0.185, 0.14, 9 + x, dir(F, H)); Rk('hand_' + a, H.clone().lerp(M, 0.75), 0.125, 0.125, 0.135, 10 + x, dir(H, M));
      Rk('thigh_' + a, T.clone().lerp(N, 0.45), 0.13, 0.21, 0.14, 11 + x, dir(T, N)); Rk('calf_' + a, N.clone().lerp(A, 0.5), 0.135, 0.2, 0.145, 12 + x, dir(N, A)); Rk('calf_' + a, N.clone().add(V(0, 0, 0.08)), 0.085, 0.085, 0.07, 15 + x); Rk('foot_' + a, V(A.x, 0.07, A.z + 0.05), 0.135, 0.085, 0.2, 13 + x);
      glow('lowerarm_' + a, paint(at(new THREE.TorusGeometry(0.108, 0.008, 5, 16).rotateX(Math.PI / 2), F.clone().lerp(H, 0.0), dir(F, H)), pal[5]));
      const spike = theme === 'crystal' || theme === 'frost' ? pal[2] : lava ? pal[1] : null; if (spike) for (let i = 0; i < 4; i++) (theme === 'crystal' ? glow : add)('upperarm_' + a, cone(0.034 - i * 0.003, 0.2 - i * 0.03, U.clone().add(V(x * (0.02 + i * 0.045), 0.12 - i * 0.02, (i % 2 ? 0.05 : -0.05))), V(x * (0.15 + i * 0.25), 1, i % 2 ? 0.35 : -0.35), theme === 'crystal' ? mix(pal[2], C(0x3a86b0), 0.4) : spike, 5));
      return []; });
    if (!lava && theme !== 'crystal' && theme !== 'frost') for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.1 + (i % 5) * 0.045; add('spine_03', cone(0.017, 0.07 + (i % 3) * 0.03, V(Math.sin(a) * r * 1.2, n.y + 0.03 - r * 0.12, n.z - 0.06 + Math.cos(a) * r * 0.6), V(Math.sin(a) * 0.8, 1, Math.cos(a) * 0.8), mix(G, C(0xe8f0a0), 0.15 * (i % 3)), 4)); } // grass
  },

  mummy(K, theme) {
    const { add, glow, J, pal, hold } = K, L = theme === 'swamp' ? C(0xb8b890) : C(0xe8d8b0), D = theme === 'swamp' ? C(0x5a6a3a) : C(0x9a7a4a), dark = C(0x2a1c12);
    const wrap = (r0, r1, len, tw = 0) => { const n = Math.round(len / 0.034); return (t) => (r0 + (r1 - r0) * t) * (1 + 0.075 * Math.abs(Math.sin((t * n + tw) * Math.PI))); };
    const cl = (x, y, z, ny) => mix(L, D, clamp(0.28 + 0.42 * noise(x * 3, y * 6, z * 3) + (ny < -0.2 ? 0.25 : 0)));
    const lim = (b, p, q, r0, r1, sx = 1, sd = 0) => add(b, limb(p, q, wrap(r0, r1, p.distanceTo(q), sd), cl, Math.max(10, Math.round(p.distanceTo(q) / 0.0085)), 14, sx));
    const h = J('head'), n = J('neck_01'), pv = J('pelvis'), s1 = J('spine_01'), s3 = J('spine_03');
    // head: wrapped rings with a dark slit for the eyes
    const hb = new THREE.SphereGeometry(0.118, 26, 30), hp = hb.attributes.position; for (let i = 0; i < hp.count; i++) { const y = hp.getY(i), k = 1 + 0.045 * Math.abs(Math.sin((y + hp.getX(i) * 0.35) * 95)); hp.setXYZ(i, hp.getX(i) * 0.9 * k, y * 1.18, hp.getZ(i) * k); } hb.computeVertexNormals(); const hc = h.clone().add(V(0, 0.09, 0.012));
    add('head', paint(at(hb, hc), (x, y, z, ny) => (Math.abs(y - hc.y - 0.02) < 0.021 && z > hc.z + 0.05 ? dark : cl(x, y, z, ny)))); glow('head', ...both((x) => [ball(0.0165, hc.clone().add(V(x * 0.04, 0.02, 0.102)), pal[5], 1.3, 0.8, 0.8, 8)]));
    lim('neck_01', n, h, 0.062, 0.058); lim('spine_03', V(0, s3.y - 0.02, s3.z + 0.02), V(0, n.y - 0.01, n.z - 0.03), 0.142, 0.115, 1.28); lim('spine_02', V(0, s1.y, s1.z), V(0, s3.y + 0.02, s3.z + 0.02), 0.125, 0.142, 1.18, 0.5); lim('pelvis', pv.clone().add(V(0, -0.09, 0)), pv.clone().add(V(0, 0.07, 0)), 0.128, 0.128, 1.2);
    both((x, a) => { const U = J('upperarm_' + a), F = J('lowerarm_' + a), H = J('hand_' + a), T = J('thigh_' + a), N = J('calf_' + a), A = J('foot_' + a), toe = J('ball_' + a);
      add('upperarm_' + a, ball(0.072, U, cl, 1, 1, 1, 14)); lim('upperarm_' + a, U, F, 0.06, 0.047); add('lowerarm_' + a, ball(0.046, F, cl)); lim('lowerarm_' + a, F, H, 0.049, 0.037); lim('thigh_' + a, T, N, 0.088, 0.062); add('calf_' + a, ball(0.061, N, cl)); lim('calf_' + a, N, A, 0.064, 0.045); lim('foot_' + a, V(A.x, 0.048, A.z - 0.05), V(toe.x, 0.036, toe.z + 0.07), 0.05, 0.036);
      hold(a, [ball(0.043, V(0, 0, -0.035), cl, 0.62, 1.05, 1.15), ...[0, 1, 2, 3].map((i) => tube([V(0, 0.036 - i * 0.024, -0.01), V(0, 0.04 - i * 0.026, 0.035), V(x * 0.026, 0.04 - i * 0.026, 0.066)], 0.0125, 0.006, mix(D, dark, 0.35), 8))]);
      const strip = (b, p, l, sd) => add(b, tube([p, p.clone().add(V(0.02 * x, -l * 0.45, -0.03 + sd)), p.clone().add(V(-0.01 * x, -l, 0.01 + sd))], 0.022, 0.014, cl, 8, 5)); strip('lowerarm_' + a, H.clone().lerp(F, 0.3), 0.2, 0); strip('lowerarm_' + a, H.clone().lerp(F, 0.65), 0.14, 0.02); strip('pelvis', pv.clone().add(V(x * 0.13, 0, 0.05)), 0.27, 0.03);
      return []; });
    // royal collar and belt
    const gold = pal[4], blue = pal[3]; for (let i = 0; i < 3; i++) add('spine_03', paint(at(new THREE.TorusGeometry(0.095 + i * 0.032, 0.018, 6, 28).rotateX(Math.PI / 2 + 0.16).scale(1.2, 0.8, 1.02), V(0, n.y - 0.01 - i * 0.025, n.z - 0.025 + i * 0.006)), (x) => (Math.floor(x * 32 + i) % 2 ? gold : i === 1 ? blue : mix(gold, blue, 0.25))));
    add('pelvis', paint(at(new THREE.TorusGeometry(0.134, 0.02, 6, 26).rotateX(Math.PI / 2).scale(1.12, 1.4, 0.98), pv.clone().add(V(0, 0.06, 0))), gold), box(0.075, 0.27, 0.014, pv.clone().add(V(0, -0.08, 0.15)), (x, y) => (Math.floor(y * 34) % 2 ? gold : blue)), ball(0.032, pv.clone().add(V(0, 0.06, 0.152)), C(0xc0301c), 1, 1, 0.5));
  },

  guard(K, theme) {
    const { add, glow, J, pal, hold } = K, gold = pal[4], cloth = pal[3], skin = theme === 'frost' ? C(0x7fb4d8) : theme === 'sky' ? C(0xe4e0d6) : theme === 'desert' ? C(0x3f6f9a) : C(0x4f9a80) /* carved jade */, dark = C(0x1e1814), dk = mix(gold, C(0x5a3a18), 0.55);
    const S = (x, y, z) => mix(skin, dark, 0.2 + 0.2 * noise(x * 2, y * 2, z * 2)), Gd = (x, y, z) => mix(gold, dk, 0.25 + 0.4 * Math.abs(noise(x * 4, y * 4, z * 4))), ms = (r0, r1, b = 0.18) => (t) => (r0 + (r1 - r0) * t) * (1 + b * Math.sin(Math.min(1, t * 1.25) * Math.PI));
    const h = J('head'), n = J('neck_01'), pv = J('pelvis'), s1 = J('spine_01'), s3 = J('spine_03'), m = h.clone().add(V(0, 0.09, 0.06));
    add('head', ball(0.108, h.clone().add(V(0, 0.095, 0)), dark, 0.95, 1.12, 1.05, 16));
    // the sun mask with rays and a crown of jade blades
    const mg = new THREE.SphereGeometry(0.13, 26, 20, 0, Math.PI, 0.32, 2.45), mp = mg.attributes.position; for (let i = 0; i < mp.count; i++) { let x = mp.getX(i), y = mp.getY(i), z = mp.getZ(i); const br = Math.exp(-Math.pow((y - 0.042) / 0.013, 2)) * 0.012, nose = Math.exp(-Math.pow(x / 0.018, 2)) * ss(-0.03, 0.0, y) * ss(0.055, 0.03, y) * 0.028, eye = Math.exp(-(Math.pow((Math.abs(x) - 0.046) / 0.021, 2) + Math.pow((y - 0.017) / 0.0125, 2))) * 0.022, mo = Math.exp(-(Math.pow(x / 0.045, 2) + Math.pow((y + 0.056) / 0.012, 2))) * 0.018; mp.setXYZ(i, x * 0.9, y * 1.22, z * 0.72 + br + nose - eye - mo); } mg.computeVertexNormals();
    add('head', paint(at(mg, m), (x, y, z) => { const X = x - m.x, Yy = (y - m.y) / 1.22, e = Math.pow((Math.abs(X) - 0.042) / 0.021, 2) + Math.pow((Yy - 0.017) / 0.0125, 2), o = Math.pow(X / 0.045, 2) + Math.pow((Yy + 0.056) / 0.012, 2); return e < 1 || o < 1 ? dark : Math.abs(Math.abs(X) - 0.07) < 0.009 && Yy < 0 ? cloth : Gd(x, y, z); })); glow('head', ...both((x) => [ball(0.0125, m.clone().add(V(x * 0.042, 0.021, 0.078)), pal[5], 1.35, 0.8, 0.7, 8)]));
    for (let i = 0; i < 11; i++) { const a = (i / 10 - 0.5) * 3.5, d = V(Math.sin(a), Math.cos(a), 0); add('head', cone(0.022, i % 2 ? 0.075 : 0.11, m.clone().add(V(d.x * 0.115, d.y * 0.145, -0.012)), d, Gd, 4)); }
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 2.1, d = V(Math.sin(a), Math.cos(a), -0.28), b0 = h.clone().add(V(Math.sin(a) * 0.08, 0.17 + Math.cos(a) * 0.05, -0.03)), L = 0.31 - Math.abs(a) * 0.05; const f = new THREE.SphereGeometry(1, 8, 10); f.scale(0.02, L / 2.6, 0.012); f.translate(0, L / 2, 0); add('head', paint(at(f, b0, new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())), (x, y) => { const k = V(x, y, 0).sub(V(b0.x, b0.y, 0)).length() / L; return k < 0.2 ? gold : i % 2 ? Gd(x, y, 0) : S(x, y, 0); })); }
    add('neck_01', limb(n, h, () => 0.052, S, 4)); add('spine_03', limb(V(0, s3.y - 0.02, s3.z + 0.02), V(0, n.y - 0.02, n.z - 0.03), ms(0.13, 0.115, 0.16), S, 10, 18, 1.28), limb(V(0, s3.y + 0.02, s3.z + 0.02), V(0, n.y - 0.045, n.z - 0.025), ms(0.142, 0.125, 0.17), Gd, 12, 20, 1.26)); add('spine_02', limb(V(0, s1.y - 0.01, s1.z), V(0, s3.y + 0.02, s3.z + 0.02), ms(0.12, 0.13, 0), S, 6, 18, 1.15));
    const cp = V(0, n.y - 0.135, n.z + 0.128); glow('spine_03', ball(0.024, cp.clone().add(V(0, 0, 0.012)), pal[5], 1, 1, 0.6)); add('spine_03', paint(at(new THREE.TorusGeometry(0.043, 0.012, 6, 18), cp), dk), ...[...Array(9)].map((_, i) => ball(0.02, V(Math.sin((i / 8 - 0.5) * 2.7) * 0.142, n.y - 0.045 - Math.cos((i / 8 - 0.5) * 2.7) * 0.03, n.z + 0.0 + Math.cos((i / 8 - 0.5) * 2.7) * 0.105), i % 2 ? mix(pal[2], C(0x1f9a86), 0.6) : gold)));
    add('pelvis', limb(pv.clone().add(V(0, -0.09, 0)), pv.clone().add(V(0, 0.07, 0)), () => 0.122, dark, 3, 16, 1.18), paint(at(new THREE.TorusGeometry(0.14, 0.024, 8, 26).rotateX(Math.PI / 2).scale(1.12, 1.3, 1), pv.clone().add(V(0, 0.05, 0))), Gd), ball(0.044, pv.clone().add(V(0, 0.05, 0.145)), Gd, 1.2, 1, 0.45));
    for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, p = pv.clone().add(V(Math.sin(a) * 0.15, 0.045, Math.cos(a) * 0.135)), front = Math.abs(Math.sin(a / 2)) < 0.25 || Math.abs(Math.sin(a / 2)) > 0.97; add('pelvis', cone(0.043, front ? 0.36 : 0.24, p, V(Math.sin(a) * 0.2, -1, Math.cos(a) * 0.2), (x, y) => (y < p.y - (front ? 0.3 : 0.19) ? gold : i % 2 ? cloth : mix(cloth, dark, 0.25)), 4, 0.034)); }
    both((x, a) => { const U = J('upperarm_' + a), F = J('lowerarm_' + a), H = J('hand_' + a), T = J('thigh_' + a), N = J('calf_' + a), A = J('foot_' + a), toe = J('ball_' + a);
      add('upperarm_' + a, limb(U, F, ms(0.056, 0.043), S), ball(0.07, U, S), ...[0, 1, 2].map((i) => paint(at(new THREE.SphereGeometry(0.094 - i * 0.008, 16, 7, 0, 6.3, 0, 1.25), U.clone().add(V(x * (0.012 + i * 0.02), 0.012 - i * 0.034, 0)), new THREE.Quaternion().setFromUnitVectors(UP, V(x * (0.55 + i * 0.2), 1, 0).normalize())), i % 2 ? dk : Gd))); add('lowerarm_' + a, ball(0.045, F, S), limb(F, H, ms(0.045, 0.031, 0.14), S), limb(F.clone().lerp(H, 0.28), F.clone().lerp(H, 0.88), (t) => 0.053 - t * 0.011 + (t < 0.08 || t > 0.92 ? 0.006 : 0), Gd));
      add('thigh_' + a, limb(T, N, ms(0.08, 0.055, 0.1), S)); add('calf_' + a, ball(0.055, N, S), limb(N, A, ms(0.053, 0.036, 0.25), S), limb(N.clone().lerp(A, 0.12), N.clone().lerp(A, 0.85), (t) => 0.068 - t * 0.02, Gd), ball(0.047, N.clone().add(V(0, 0, 0.028)), Gd, 1, 1.15, 0.8)); add('foot_' + a, limb(V(A.x, 0.05, A.z - 0.055), V(toe.x, 0.032, toe.z + 0.075), ms(0.043, 0.036), S), ball(0.05, V(A.x, 0.07, A.z), dk, 1, 0.8, 1.1), box(0.095, 0.016, 0.28, V((A.x + toe.x) / 2, 0.01, (A.z + toe.z) / 2 + 0.01), dark));
      hold(a, [ball(0.043, V(0, 0, -0.028), S, 0.75, 1.1, 1.1), ...[0, 1, 2, 3].map((i) => tube([V(x * -0.012, 0.034 - i * 0.023, -0.02), V(x * -0.032, 0.034 - i * 0.023, 0.004), V(0, 0.034 - i * 0.023, 0.032), V(x * 0.022, 0.034 - i * 0.023, 0.012)], 0.0125, 0.01, S, 8))]); return []; });
    hold('r', [cone(0.016, 1.55, V(0, -0.65, 0), UP, C(0x5a361c), 8, 0.0145), at(blade(0.3, 0.052, 0.012, (x, y, z) => mix(C(0xdfe4ea), gold, ss(0.1, 0, y) * 0.9)), V(0, 0.9, 0)), cone(0.026, 0.06, V(0, 0.85, 0), UP, gold, 10, 0.02), ...[-1, 1].map((s) => cone(0.02, 0.17, V(0, 0.84, s * 0.012), V(0, -0.7, s), cloth, 4)), ball(0.024, V(0, -0.65, 0), gold)]);
  },
};
// clip, start, end of the wind-up, end of the blow ; idle and stride
const MOVES = {
  skeleton: { idle: 'oneIdle', atk: [['combo1', 0.0, 0.36, 0.86], ['swordC', 0.1, 0.52, 1.05]], run: 'sprint', death: 'shatter' }, golem: { idle: 'fightIdle', atk: [['slam', 0.02, 0.6, 1.12], ['swing', 0.0, 0.34, 1.0]], run: 'walk', death: 'shatter' },
  mummy: { idle: 'fightIdle', atk: [['cross', 0.05, 0.42, 0.82], ['chop', 0.6, 0.9, 1.2]], run: 'walk', death: 'fall' }, guard: { idle: 'idle', atk: [['thrust', 0.0, 0.34, 0.74], ['swing', 0.0, 0.3, 0.98]], run: 'run', death: 'fall' },
};

const BONES = ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head', ...['l', 'r'].flatMap((s) => ['upperarm_', 'lowerarm_', 'hand_', 'thigh_', 'calf_', 'foot_'].map((b) => b + s))];
/** builds (once per kind and theme) the two merged geometries: solid and glowing */
function bodyGeometry(kind, theme, bones) {
  return once(kind + theme, () => {
    const parts = { a: [], g: [] }, put = (k) => (b, ...gs) => gs.forEach((g) => { const c = g.attributes.position.count, id = BONES.indexOf(b), si = new Uint16Array(c * 4), sw = new Float32Array(c * 4); for (let i = 0; i < c; i++) { si[i * 4] = id; sw[i * 4] = 1; } g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); parts[k].push(g); });
    const J = (n) => new THREE.Vector3().setFromMatrixPosition(bones[n].matrixWorld), add = put('a');
    const hold = (side, gs) => { const y = bones['index_01_' + side].position.clone().sub(bones['pinky_01_' + side].position).normalize(), mid = bones['middle_01_' + side].position, z = mid.clone().addScaledVector(y, -mid.dot(y)).normalize(), x = V().crossVectors(y, z), m = new THREE.Matrix4().makeBasis(x, y, z).setPosition(mid.clone().multiplyScalar(0.86).addScaledVector(x, side === 'r' ? 0.032 : -0.032)).premultiply(bones['hand_' + side].matrixWorld); gs.forEach((g) => add('hand_' + side, g.applyMatrix4(m))); };
    BODY[kind]({ add, glow: put('g'), J, hold, pal: PAL[theme].map(C) }, theme);
    const out = [mergeGeometries(parts.a), mergeGeometries(parts.g)]; out.forEach((g) => { g.userData.shared = true; }); return out;
  });
}
function blobShadow(s) { const m = new THREE.Mesh(once('shadow', () => { const g = new THREE.PlaneGeometry(1.1, 1.1); g.userData.shared = true; return g; }), new THREE.MeshBasicMaterial({ map: tex('shadow'), transparent: true, opacity: 0.75, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = 0.025; m.scale.setScalar(s); return m; }
const M2M = [0, 0.05, 0.917], UPPER = /^(spine_0[23]|clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|neck|head)/, qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const mats = (kind, glowCol) => [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: kind === 'guard' ? 0.42 : kind === 'golem' ? 0.92 : 0.7, metalness: kind === 'guard' ? 0.25 : 0, flatShading: kind === 'golem', emissive: 0xff7a50, emissiveIntensity: 0 }), new THREE.MeshBasicMaterial({ color: C(glowCol).multiplyScalar(1.5), toneMapped: false })];

/** update(dt, s): s = { pos, yaw, vel, wind, atk 0..1 (wind-up is the first half), hit, hurt 0..1, dead 0..1 } */
export function createEnemy(kind, theme = 'jungle', size = 1) {
  if (!PAL[theme]) theme = 'jungle';
  if (kind === 'mask') return createMask(theme, size);
  const { moves, rig: src } = motion(), root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const rig = cloneSkinned(src), bones = {}, drop = []; rig.traverse((n) => { if (n.isBone) bones[n.name] = n; else if (n.isMesh) drop.push(n); }); drop.forEach((m) => m.removeFromParent()); body.add(rig); root.updateWorldMatrix(true, true);
  const [gA, gG] = bodyGeometry(kind, theme, bones), [mat, glowMat] = mats(kind, PAL[theme][5]), sk = new THREE.Skeleton(BONES.map((b) => bones[b]));
  const mk = (g, m) => { const x = new THREE.SkinnedMesh(g, m); x.bind(sk, new THREE.Matrix4()); x.frustumCulled = false; root.add(x); return x; }; mk(gA, mat).castShadow = true; mk(gG, glowMat);
  const shadow = blobShadow(size * (kind === 'golem' ? 1.3 : 1)); root.add(shadow); body.scale.setScalar(size);
  const list = moves.bones.map((b) => bones[b]), nb = list.length, upper = moves.bones.map((b) => UPPER.test(b)), hips = bones.pelvis, rest = hips.position.clone(), hk = rest.length() / Math.hypot(...M2M), out = new Float32Array(nb * 4), hip = [0, 0, 0], MV = MOVES[kind];
  function sample(name, t, w, mask) {
    const c = moves.clips[name], f = clamp(t * moves.fps, 0, c.n - 1.001), i = Math.floor(f), u = f - i, A = i * nb * 4, B = A + nb * 4;
    for (let b = 0; b < nb; b++) { if (mask && !upper[b]) continue; const k = b * 4; qa.set(c.rot[A + k], c.rot[A + k + 1], c.rot[A + k + 2], c.rot[A + k + 3]).normalize(); qb.set(c.rot[B + k], c.rot[B + k + 1], c.rot[B + k + 2], c.rot[B + k + 3]).normalize(); qa.slerp(qb, u); if (w >= 0.999) qa.toArray(out, k); else { qb.fromArray(out, k).slerp(qa, w); qb.toArray(out, k); } }
    if (!mask) for (let k = 0; k < 3; k++) { const p = c.pos[i * 3 + k] * (1 - u) + c.pos[(i + 1) * 3 + k] * u - M2M[k]; hip[k] += (p - hip[k]) * w; }
  }
  let t = Math.random() * 3, gait = Math.random(), move = 0, runW = 0, atkW = 0, atkT = 0, clip = MV.atk[0], n = Math.floor(Math.random() * 2), on = false, hitW = 0, yawP = null, turn = 0, bits = null;
  const slow = kind === 'golem' ? 0.75 : kind === 'mummy' ? 0.8 : 1;
  return {
    group: root, size, kind,
    update(dt, s) {
      root.position.copy(s.pos); body.rotation.set(0, s.yaw, 0);
      const D = s.dead; if (D > 0 && MV.death === 'shatter') { shatter(dt, D, s); return; }
      t += dt; if (yawP == null) yawP = s.yaw; const dy = Math.atan2(Math.sin(s.yaw - yawP), Math.cos(s.yaw - yawP)); yawP = s.yaw; turn += ((dt > 0 ? dy / dt : 0) - turn) * Math.min(1, dt * 8);
      const spd = D ? 0 : Math.hypot(s.vel.x, s.vel.z) / size, go = Math.max(spd, Math.min(0.7, Math.abs(turn) * 0.3)); // turning on the spot also takes steps
      move += (ss(0.1, 0.6, go) - move) * Math.min(1, dt * 9); runW += ((MV.run === 'walk' ? 0 : ss(1.35, 2.0, spd)) - runW) * Math.min(1, dt * 7); gait = (gait + dt * go / (1.4 + 1.5 * runW)) % 1;
      hip[0] = hip[1] = hip[2] = 0; sample(MV.idle, (t * slow) % moves.clips[MV.idle].dur, 1); if (move > 0.01) { sample('walk', gait * moves.clips.walk.dur, move); if (runW > 0.01) sample(MV.run, gait * moves.clips[MV.run].dur, runW * move); if (kind !== 'guard') sample(MV.idle, (t * slow) % moves.clips[MV.idle].dur, 0.45 * move, true); }
      if (s.atk > 0 && !D) { if (!on) { on = true; clip = MV.atk[n++ % MV.atk.length]; } const k = s.atk; atkT = k < 0.5 ? clip[1] + (clip[2] - clip[1]) * ss(0, 1, k * 2) : clip[2] + (clip[3] - clip[2]) * (1 - Math.pow(1 - (k - 0.5) * 2, 1.6)); atkW = Math.min(1, atkW + dt * 6); } else { on = false; atkW = Math.max(0, atkW - dt * 3.2); }
      if (atkW > 0) sample(clip[0], atkT, ss(0, 1, atkW)); hitW = s.hurt > 0.2 ? 1 : Math.max(0, hitW - dt * 7); if (hitW > 0) sample('hit', 0.38 * (1 - s.hurt), hitW * 0.85, true);
      for (let b = 0; b < nb; b++) list[b].quaternion.fromArray(out, b * 4); hips.position.set(rest.x + hip[0] * hk, rest.y + hip[1] * hk, rest.z + hip[2] * hk * 0.6);
      const f = s.hit * 0.3 * size; body.position.set(Math.sin(s.yaw) * f, 0, Math.cos(s.yaw) * f); body.rotation.order = 'YXZ'; body.rotation.x = 0.05 * runW; body.rotation.z = clamp(-turn * 0.03, -0.12, 0.12);
      if (D > 0) { const k = clamp(D / 0.42), a = k * k * (Math.PI / 2); body.rotation.x = -(a - (D > 0.42 ? 0.09 * Math.abs(Math.sin((D - 0.42) * 22)) * Math.exp(-(D - 0.42) * 12) : 0)); body.position.y = 0.13 * size * k - ss(0.72, 1, D) * 0.6; shadow.visible = D < 0.7; } // topples backward, then sinks away
      mat.emissiveIntensity = s.hurt > 0 && !D ? 0.22 * s.hurt : 0; glowMat.color.set(C(PAL[theme][5])).multiplyScalar(D ? 1.5 * Math.max(0, 1 - D * 3) : 1.25 + 0.25 * Math.sin(t * 3) + 1.4 * s.wind);
    },
  };
  /** the body comes apart: every piece flies, bounces and settles by itself */
  function shatter(dt, D, s) {
    if (!bits) {
      root.updateWorldMatrix(true, true); bits = BONES.map((b) => bones[b]); bits.forEach((b) => root.attach(b));
      bits.forEach((b, i) => { const a = Math.random() * 6.283, o = b.position; b.userData.v = V(o.x * 2.2 + Math.sin(a) * 1.1 + s.vel.x * 0.35, 1.2 + Math.random() * 2.4 + o.y * 0.7, o.z * 2.2 + Math.cos(a) * 1.1 + s.vel.z * 0.35); b.userData.w = V(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(); b.userData.r = 5 + Math.random() * 7; b.userData.f = (kind === 'golem' ? 0.13 : 0.05) * size * (0.8 + Math.random() * 0.4); b.updateMatrix(); });
      mat.emissiveIntensity = 0; glowMat.color.multiplyScalar(0.4); shadow.visible = false;
    }
    const sink = ss(0.75, 1, D) * 0.5 * size;
    for (const b of bits) { const u = b.userData, v = u.v; v.y -= 15 * dt; b.position.addScaledVector(v, dt); if (b.position.y < u.f && v.y < 0) { b.position.y = u.f; v.y = Math.abs(v.y) > 1 ? -v.y * 0.36 : 0; v.x *= 0.6; v.z *= 0.6; u.r *= 0.5; } qa.setFromAxisAngle(u.w, u.r * dt); b.quaternion.premultiply(qa); if (sink > 0) b.position.y = u.f - sink; }
  }
}

// ---------- a carved temple mask that flies with two stone hands ----------
function createMask(theme, size) {
  const pal = PAL[theme].map(C), [mat, glowMat] = mats('golem', PAL[theme][5]); mat.flatShading = false; mat.roughness = 0.75;
  const geo = once('mask' + theme, () => {
    const [R, D, G, cloth, gold] = pal, W = mix(R, C(0xffffff), 0.12), W2 = mix(D, R, 0.2), dark = C(0x140e0c);
    const wood = (x, y, z, ny) => mix(W, W2, clamp(0.3 + 0.35 * Math.sin(y * 60 + 6 * noise(x, y * 0.6, z)) * 0.5 + 0.25 * noise(x * 2, y * 2, z * 2)));
    const eyeD = (x, y) => Math.pow((Math.abs(x) - 0.15) / 0.095, 2) + Math.pow((y - 0.1 - (Math.abs(x) - 0.15) * 0.45) / 0.055, 2);
    const g = new THREE.SphereGeometry(0.42, 44, 34, 0, Math.PI), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), jaw = 1 - 0.28 * ss(0, -0.42, y), brow = Math.exp(-Math.pow((y - 0.19 - (Math.abs(x) - 0.12) * 0.45) / 0.04, 2)) * ss(0.36, 0.25, Math.abs(x)) * 0.075, nose = Math.exp(-Math.pow(x / (0.045 + 0.05 * ss(0.05, -0.08, y)), 2)) * ss(-0.12, -0.06, y) * ss(0.2, 0.02, y) * 0.13, ck = Math.exp(-(Math.pow((Math.abs(x) - 0.22) / 0.08, 2) + Math.pow((y + 0.06) / 0.07, 2))) * 0.05; p.setXYZ(i, x * 0.92 * jaw, y * 1.18, z * 0.62 + brow + nose + ck - 0.11 * ss(1.15, 0.6, eyeD(x, y))); } g.computeVertexNormals();
    const F = (x, y, z, ny) => { const Y0 = y / 1.18; if (eyeD(x, Y0) < 0.95) return dark; if (Y0 < -0.17 && Math.abs(x) < 0.17) return dark; if (Math.abs(Math.abs(x) - 0.29) < 0.018 || (Y0 > 0.27 && Math.abs(x) < 0.02)) return gold; if (Math.abs(Y0 + 0.02) < 0.012 && Math.abs(x) > 0.17) return gold; return wood(x, y, z, ny); };
    const face = [paint(g, F), paint(new THREE.SphereGeometry(0.4, 24, 16, Math.PI, Math.PI).scale(0.9, 1.15, 0.12), W2)];
    for (const x of [-1, 1]) { face.push(tube([V(x * 0.34, 0.3, 0.02), V(x * 0.52, 0.42, 0.03), V(x * 0.56, 0.62, 0.1)], 0.062, 0.008, mix(gold, C(0xe8dcc0), 0.35), 14, 8), ball(0.055, V(x * 0.4, -0.08, 0.02), gold, 0.6, 1, 1), paint(new THREE.TorusGeometry(0.052, 0.013, 6, 16).translate(x * 0.41, -0.2, 0.02), gold)); }
    for (let i = 0; i < 9; i++) { const a = (i / 8 - 0.5) * 1.9, L = 0.34 - Math.abs(a) * 0.09, f = new THREE.SphereGeometry(1, 8, 10).scale(0.034, L / 2, 0.02); f.translate(0, L / 2, 0); const b = V(Math.sin(a) * 0.3, Math.cos(a) * 0.4, -0.02); face.push(paint(at(f, b, new THREE.Quaternion().setFromUnitVectors(UP, V(Math.sin(a), Math.cos(a), -0.1).normalize())), (x, y) => { const k = Math.hypot(x - b.x, y - b.y) / L; return k < 0.3 ? gold : i % 2 ? gold : mix(G, R, 0.3); })); }
    for (let i = -2; i <= 2; i++) face.push(cone(0.026, Math.abs(i) === 2 ? 0.11 : 0.06, V(i * 0.062, -0.2, 0.235 - Math.abs(i) * 0.012), V(0, -1, 0.05), C(0xf0e8d0), 5));
    const jaw = [ball(0.2, V(0, -0.03, 0.0), wood, 0.95, 0.42, 0.72, 20), ...[-2, -1, 0, 1, 2].map((i) => cone(0.024, Math.abs(i) === 2 ? 0.1 : 0.055, V(i * 0.06, 0.03, 0.115 - Math.abs(i) * 0.014), V(0, 1, 0.05), C(0xf0e8d0), 5)), tube([V(0, -0.1, 0.05), V(0, -0.2, 0.06), V(0.01, -0.28, 0.02)], 0.045, 0.014, cloth, 8)];
    const hand = [rock(V(0, 0, 0), 0.105, 0.05, 0.11, (x, y, z) => mix(R, D, 0.3 + 0.4 * noise(x * 3, y * 3, z * 3)), 3), ...[0, 1, 2, 3].map((i) => tube([V(-0.066 + i * 0.044, 0.004, 0.075), V(-0.07 + i * 0.047, 0.018, 0.14), V(-0.07 + i * 0.047, -0.03, 0.19)], 0.026, 0.017, mix(R, D, 0.25), 8)), tube([V(0.09, 0, 0.0), V(0.14, 0.0, 0.05), V(0.13, -0.03, 0.105)], 0.028, 0.018, mix(R, D, 0.25), 8), paint(new THREE.TorusGeometry(0.075, 0.016, 6, 18).scale(1, 0.62, 1).translate(0, 0, -0.095), gold)];
    const eyes = [-1, 1].map((x) => ball(0.036, V(x * 0.14, 0.12, 0.175), pal[5], 1.3, 0.8, 0.8, 10));
    const r = [face, jaw, hand, eyes].map((l) => mergeGeometries(l)); r.forEach((x) => { x.userData.shared = true; }); return r;
  });
  const root = new THREE.Group(), body = new THREE.Group(), M = (g, m, p) => { const x = new THREE.Mesh(g, m); x.castShadow = m === mat; p.add(x); return x; }; root.add(body); body.rotation.order = 'YXZ';
  const face = new THREE.Group(); body.add(face); M(geo[0], mat, face); M(geo[3], glowMat, face); const jaw = M(geo[1], mat, face), hands = [-1, 1].map((x) => { const h = M(geo[2], mat, body); h.scale.set(x, 1, 1); h.material.side = THREE.DoubleSide; return h; });
  const shadow = blobShadow(size * 0.9); root.add(shadow); const wisp = [0, 1, 2, 3, 4].map((i) => { const m = new THREE.Mesh(once('wisp', () => { const g = new THREE.SphereGeometry(0.07, 8, 6); g.userData.shared = true; return g; }), new THREE.MeshBasicMaterial({ color: C(PAL[theme][5]), transparent: true, opacity: 0.5 - i * 0.08, blending: THREE.AdditiveBlending, depthWrite: false })); body.add(m); return m; });
  let t = Math.random() * 9, wind = 0, yawP = null, turn = 0, lean = 0;
  return {
    group: root, size, kind: 'mask',
    update(dt, s) {
      t += dt; const D = s.dead, live = 1 - ss(0, 0.35, D), hit = s.hit; if (yawP == null) yawP = s.yaw; const dy = Math.atan2(Math.sin(s.yaw - yawP), Math.cos(s.yaw - yawP)); yawP = s.yaw; turn += ((dt > 0 ? dy / dt : 0) - turn) * Math.min(1, dt * 6); wind += (s.wind - wind) * Math.min(1, dt * 10); lean += (clamp(Math.hypot(s.vel.x, s.vel.z) * 0.1, 0, 0.3) - lean) * Math.min(1, dt * 5);
      root.position.copy(s.pos); const f = (hit * 0.75 - wind * 0.22) * size, drop = D > 0 ? Math.min(1, D * D * 9) : 0; body.scale.setScalar(size * (1 - ss(0.8, 1, D) * 0.98));
      body.position.set(Math.sin(s.yaw) * f + 0.05 * Math.sin(t * 1.3) * live, (0.95 + 0.09 * Math.sin(t * 2.1) + 0.03 * Math.sin(t * 4.7) + 0.16 * wind - 0.22 * hit) * size * (1 - drop) + 0.2 * size * drop, Math.cos(s.yaw) * f);
      body.rotation.set(-lean * 0.4 - 0.25 * wind + 0.4 * hit + lean + drop * -1.45, s.yaw + 0.08 * Math.sin(t * 0.9) * live, clamp(-turn * 0.1, -0.4, 0.4) + 0.05 * Math.sin(t * 1.7) * live + (1 - live) * 0.5);
      jaw.position.set(0, -0.36 - 0.02 * Math.sin(t * 5) * live - 0.13 * Math.max(wind, hit), 0.06); jaw.rotation.x = 0.35 * Math.max(wind, hit);
      hands.forEach((h, i) => { const x = i ? 1 : -1, ph = t * 2.4 + i * 1.7; h.position.set(x * (0.66 + 0.16 * wind - 0.42 * hit), -0.2 + 0.09 * Math.sin(ph) + 0.42 * wind - 0.1 * hit - 0.4 * drop, 0.18 - 0.22 * wind + 0.62 * hit + 0.05 * Math.cos(ph)); h.rotation.set(0.15 * Math.sin(ph + 1) - 0.7 * wind + 0.6 * hit, -x * (0.2 + 0.7 * hit), x * (0.35 - 0.9 * hit)); });
      wisp.forEach((w, i) => { const k = (t * 0.9 + i * 0.2) % 1; w.position.set(Math.sin(t * 2 + i * 2.1) * 0.16 * (1 - k), -0.3 - k * 0.4, -0.12 - k * 0.25); w.scale.setScalar((1.5 - k) * live * (1 - k * 0.5)); }); shadow.visible = D < 0.7;
      mat.emissiveIntensity = s.hurt > 0 && !D ? 0.22 * s.hurt : 0; glowMat.color.copy(C(PAL[theme][5])).multiplyScalar(D ? 1.5 * live : 1.25 + 0.25 * Math.sin(t * 4) + 1.3 * wind);
    },
  };
}
