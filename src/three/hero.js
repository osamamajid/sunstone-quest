import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { M, tex } from './materials.js';
import { swingTrail } from './fx.js';
import { createBasicHero, roundBox } from './hero-basic.js';
import { OUTFITS, AVATARS, state } from '../state.js';
export { roundBox };

// Realistic explorers: skinned human models (public/models/*.glb) driven by recorded motion.
// Models are built from MakeHuman (CC0); motion clips come from Mesh2Motion (CC0).
const BASE = 'models/';
const models = {}; let moves = null;

/** Load every hero and the motion library once, before the first screen. */
export async function loadHeroes(onProgress = () => {}) {
  const files = AVATARS.map((a) => a.name.toLowerCase()); let done = 0; const total = files.length + 1;
  const tick = () => onProgress(++done / total);
  const loader = new GLTFLoader();
  loader.register((parser) => { parser.textureLoader = new THREE.TextureLoader(); return { name: 'plain-images' }; }); // <img> decoding works everywhere, including sandboxed pages
  await Promise.all([
    (async () => {
      const [meta, bin] = await Promise.all([fetch(BASE + 'moves.json').then((r) => r.json()), fetch(BASE + 'moves.bin').then((r) => r.arrayBuffer())]);
      const nb = meta.bones.length;
      for (const c of Object.values(meta.clips)) { c.rot = new Int16Array(bin, c.q, c.n * nb * 4); c.pos = new Float32Array(bin, c.p, c.n * 3); c.dur = (c.n - 1) / meta.fps; }
      moves = meta; tick();
    })(),
    ...files.map(async (f, i) => {
      const g = await loader.loadAsync(`${BASE}${f}.glb`);
      g.scene.traverse((o) => { if (o.isMesh) { o.geometry.userData.shared = true; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; if (o.material.map) o.material.map.anisotropy = 4; if (o.material.name !== 'eye') o.material.color.multiplyScalar(o.material.name === 'skin' ? 1.18 : 1.5); } });
      models[i] = g.scene; tick();
    }),
  ]);
}
export const heroesReady = () => !!moves && Object.keys(models).length === AVATARS.length;

const UPPER = /^(spine_0[23]|clavicle|upperarm|lowerarm|hand|thumb|index|middle|ring|pinky|neck|head)/;
const M2M_PELVIS = [0, 0.05, 0.917]; // hip position of the clip skeleton at rest
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const cloth = (hex, k = 0.72) => { const c = new THREE.Color(hex), h = {}; c.getHSL(h); return c.setHSL(h.h, h.s * k, h.l * 0.92); }; // dyed fabric, not plastic

export function createHero(outfitId = state.outfit, avatarId = state.avatar || 0) {
  if (!moves || !models[avatarId]) return createBasicHero(outfitId, avatarId);
  const o = OUTFITS[outfitId] || OUTFITS[0];
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const rig = cloneSkinned(models[avatarId]); body.add(rig);
  const bones = {}; rig.traverse((n) => { if (n.isBone) bones[n.name] = n; if (n.isMesh) { const nm = n.material.name; if (nm === 'tunic' || nm === 'band') { n.material = n.material.clone(); n.material.color.copy(nm === 'tunic' ? cloth(o.tunic) : cloth(outfitId === 0 ? '#c02c20' : o.band, 0.95)).multiplyScalar(1.35); } } });
  const list = moves.bones.map((b) => bones[b]), nb = list.length, upper = moves.bones.map((b) => UPPER.test(b));
  const hips = bones.pelvis, hipRest = hips.position.clone(), hipK = hipRest.length() / Math.hypot(...M2M_PELVIS);

  // staff, held along the knuckle line of the right hand
  const staff = new THREE.Group(), hand = bones.hand_r;
  const idx = bones.index_01_r.position, pky = bones.pinky_01_r.position, mid = bones.middle_01_r.position;
  const along = idx.clone().sub(pky).normalize(), fwd = mid.clone().normalize(), palm = new THREE.Vector3().crossVectors(along, fwd).normalize();
  staff.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
  staff.position.copy(mid).multiplyScalar(0.86).addScaledVector(palm, 0.032); hand.add(staff);
  const wood = M.std(0x7a4c26, { roughness: 0.75 }), metal = M.std(0xc4ccd4, { metalness: 0.4, roughness: 0.35 }), wrap = M.std(0x4a2c16, { roughness: 0.85 });
  const add = (g, m, y) => { const x = new THREE.Mesh(g, m); x.position.y = y; x.castShadow = true; staff.add(x); return x; };
  add(new THREE.CylinderGeometry(0.0145, 0.017, 1.5, 10), wood, 0.12);
  add(new THREE.CylinderGeometry(0.0195, 0.0195, 0.2, 10), wrap, 0);
  add(new THREE.CylinderGeometry(0.023, 0.019, 0.08, 10), wrap, 0.82);
  const tip = add(new THREE.ConeGeometry(0.042, 0.22, 4), metal, 0.96); tip.scale.z = 0.4;
  for (const y of [0.78, 0.86]) add(new THREE.TorusGeometry(0.022, 0.006, 6, 14), M.gold(), y).rotation.x = Math.PI / 2;
  add(new THREE.SphereGeometry(0.021, 10, 8), M.gold(), -0.63);

  // while climbing the staff rides on the back
  const slung = staff.clone(); slung.visible = false; body.add(slung); slung.position.set(0.05, 1.18, -0.2); slung.rotation.set(0.05, 0, 0.62); bones.spine_03.updateWorldMatrix(true, false); root.updateWorldMatrix(true, true); bones.spine_03.attach(slung);
  const trail = swingTrail(); trail.position.y = 1.08; root.add(trail);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), new THREE.MeshBasicMaterial({ map: tex('shadow'), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root.add(shadow);

  // ---------- motion ----------
  // Each layer is { clip, t, w }. Poses blend by weight, so changes between moves are always smooth.
  const out = new Float32Array(nb * 4), hip = [0, 0, 0];
  function sample(name, t, w, mask) { // slerp the accumulated pose toward this clip by w
    const c = moves.clips[name], f = Math.max(0, Math.min(c.n - 1.001, t * moves.fps)), i = Math.floor(f), u = f - i, A = i * nb * 4, B = A + nb * 4;
    for (let b = 0; b < nb; b++) {
      if (mask && !upper[b]) continue; const k = b * 4;
      qa.set(c.rot[A + k], c.rot[A + k + 1], c.rot[A + k + 2], c.rot[A + k + 3]).normalize(); qb.set(c.rot[B + k], c.rot[B + k + 1], c.rot[B + k + 2], c.rot[B + k + 3]).normalize(); qa.slerp(qb, u);
      if (w >= 0.999) qa.toArray(out, k); else { qb.fromArray(out, k).slerp(qa, w); qb.toArray(out, k); }
    }
    if (!mask) for (let k = 0; k < 3; k++) { const p = c.pos[i * 3 + k] * (1 - u) + c.pos[(i + 1) * 3 + k] * u - M2M_PELVIS[k]; hip[k] += (p - hip[k]) * w; }
  }
  const LOOPS = { idle: 1, run: 1, climb: 1, stand: 1, torch: 1, cheer: 1, jumpAir: 1, fall: 1, greet: 1 };
  const layers = []; let idleClip = 'idle', shot = null;
  function play(name, fade, t0 = 0) { const top = layers[layers.length - 1]; if (top && top.clip === name) return top; const l = { clip: name, t: t0, w: layers.length ? 0 : 1, fade }; layers.push(l); return l; }
  const ATK = 0.40, SW0 = 0.26, SW1 = 0.96;
  let t = 0, attackT = 0, hurtT = 0, atkW = 0, hitW = 0, squash = 0, squashV = 0, upJ = 0;

  const api = {
    group: root, body, head: bones.head, staff, shadow, bones, arms: [bones.upperarm_l, bones.upperarm_r], legs: [bones.thigh_l, bones.thigh_r], real: true,
    attack() { attackT = ATK; },
    hurt() { hurtT = 0.5; },
    squash(v) { squashV = v * 0.45; },
    /** resting move used for 'idle' (idle | stand | torch) */
    setIdle(name) { idleClip = name; layers.length = 0; },
    /** play a full-body one-shot such as 'win' or 'greet' */
    once(name) { shot = { clip: name, t: 0 }; },
    /** anim: idle | run | jump | fall | climb ; speed 0..1 */
    update(dt, anim = 'idle', speed = 0) {
      t += dt; let l;
      if (shot && anim === 'idle') { l = play(shot.clip, 0.18); shot.t += dt; if (shot.t > moves.clips[shot.clip].dur - 0.2) shot = null; }
      else if (anim === 'run') { shot = null; l = play('run', 0.12); }
      else if (anim === 'climb') l = play('climb', 0.14);
      else if (anim === 'jump') { l = play('runJump', 0.08, 0.30); }
      else if (anim === 'fall') l = play('jumpAir', 0.22);
      else l = play(idleClip, 0.18);
      for (const x of layers) {
        const c = moves.clips[x.clip]; let rate = 1;
        if (x.clip === 'run') rate = 0.55 + 0.6 * speed; else if (x.clip === 'climb') rate = 2.6 * speed; else if (x.clip === 'runJump') rate = 0.55;
        x.t += dt * rate; if (LOOPS[x.clip]) x.t %= c.dur; else x.t = Math.min(x.t, x.clip === 'runJump' ? 0.62 : c.dur);
        if (x === l) x.w = Math.min(1, x.w + dt / Math.max(0.001, x.fade || 0.15));
      }
      while (layers.length > 1 && layers[1].w >= 1) layers.shift();
      if (layers.length > 5) layers.splice(0, layers.length - 5);
      hip[0] = hip[1] = hip[2] = 0; layers.forEach((x, i) => sample(x.clip, x.t, i ? x.w * x.w * (3 - 2 * x.w) : 1));
      upJ += ((anim === 'jump' ? 0.8 : 0) - upJ) * Math.min(1, dt * 14); if (upJ > 0.02) sample('jumpAir', 0.4, upJ, true); // chest up, eyes ahead
      const back = anim === 'climb'; staff.visible = !back && !api.noStaff; slung.visible = back && !api.noStaff;
      // attack plays on the upper body only while running, on the whole body otherwise
      if (attackT > 0) {
        attackT -= dt; const k = Math.min(1, 1 - attackT / ATK), e = 1 - Math.pow(1 - k, 1.8); atkW = Math.min(1, atkW + dt / 0.05);
        api._sw = SW0 + (SW1 - SW0) * e; trail.visible = k > 0.18; const s = Math.min(1, (k - 0.18) / 0.72);
        trail.rotation.set(0.10, (1 - Math.pow(1 - s, 2) - 1) * 1.7, 0.08); trail.material.opacity = Math.sin(s * Math.PI) * 0.85; trail.scale.setScalar(0.95 + s * 0.15);
      } else { atkW = Math.max(0, atkW - dt / 0.18); trail.visible = false; }
      if (atkW > 0) sample('swing', api._sw, atkW, anim !== 'idle');
      if (hurtT > 0.12) hitW = 1; else hitW = Math.max(0, hitW - dt * 8); if (hitW > 0) sample('hit', 0.38 * (1 - hurtT / 0.5), hitW, true);
      for (let b = 0; b < nb; b++) list[b].quaternion.fromArray(out, b * 4);
      hips.position.set(hipRest.x + hip[0] * hipK, hipRest.y + (anim === 'climb' ? 0 : hip[1] * hipK), hipRest.z + (anim === 'jump' || anim === 'fall' ? 0 : hip[2] * hipK));
      squashV += (-squash * 260 - squashV * 15) * Math.min(dt, 0.033); squash += squashV * Math.min(dt, 0.033);
      const sq = Math.max(-0.12, Math.min(0.12, squash)); body.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      if (hurtT > 0) { hurtT -= dt; root.visible = Math.floor(hurtT * 20) % 2 === 0; } else root.visible = true;
    },
    pose(name, time) { layers.length = 0; hip[0] = hip[1] = hip[2] = 0; sample(name, time, 1); for (let b = 0; b < nb; b++) list[b].quaternion.fromArray(out, b * 4); hips.position.set(hipRest.x + hip[0] * hipK, hipRest.y + hip[1] * hipK, hipRest.z + hip[2] * hipK); },
    setFlicker(on) { if (!on) root.visible = true; },
  };
  return api;
}
