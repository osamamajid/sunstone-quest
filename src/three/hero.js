import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { M, tex } from './materials.js';
import { WEAPONS, buildWeapon, bladeTrail } from './weapons.js';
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

/** shared with the enemies: the recorded moves and a rig to drive with them */
export const motion = () => ({ moves, rig: models[0] });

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

  // weapons are held along the knuckle line of each hand: +Y toward the thumb, +Z where the knuckles face
  const grip = (side) => {
    const hand = bones['hand_' + side], idx = bones['index_01_' + side].position, pky = bones['pinky_01_' + side].position, mid = bones['middle_01_' + side].position;
    const y = idx.clone().sub(pky).normalize(), z = mid.clone().addScaledVector(y, -mid.dot(y)).normalize(), x = new THREE.Vector3().crossVectors(y, z);
    const g = new THREE.Group(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    g.position.copy(mid).multiplyScalar(0.86).addScaledVector(x, side === 'r' ? 0.032 : -0.032); hand.add(g); return g;
  };
  const gripR = grip('r'), gripL = grip('l'), back = new THREE.Group();
  root.updateWorldMatrix(true, true); body.add(back); back.position.set(0.05, 1.18, -0.2); back.rotation.set(0.05, 0, 0.62); back.updateWorldMatrix(true, false); bones.spine_03.attach(back);
  let weapon = WEAPONS[0], wm = null;
  function setWeapon(id) { // swap the model in the hands and on the back
    weapon = WEAPONS[id] || WEAPONS[0]; wm = buildWeapon(weapon.id);
    for (const g of [gripR, gripL, back]) g.clear();
    if (wm.right.children.length) gripR.add(wm.right); if (wm.left) gripL.add(wm.left);
    const s = (wm.slung || wm.right).clone(); s.position.y = weapon.key === 'spear' ? 0 : weapon.key === 'bow' ? 0 : -0.3; back.add(s);
    combo = 0; comboT = 0; strike = null; attackT = 0;
  }
  const trail = bladeTrail(); root.add(trail);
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
  const LOOPS = { climb: 1, stand: 1, torch: 1, jumpAir: 1, greet: 1, idle: 1, swordIdle: 1, oneIdle: 1, fightIdle: 1 };
  const layers = []; let idleClip = null, shot = null;
  function play(name, fade, t0 = 0) { const top = layers[layers.length - 1]; if (top && top.clip === name) return top; const l = { clip: name, t: t0, w: layers.length ? 0 : 1, fade }; layers.push(l); return l; }
  const ss = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  // walking and running share one stride phase, so the feet stay in step while the pace changes
  let gait = 0, pace = 0;
  function sampleLoco(w) { const rc = moves.clips[weapon.run], r = ss(0.32, 0.62, pace); if (w >= 0.999) { sample('walk', gait * moves.clips.walk.dur, 1); if (r > 0.01) sample(weapon.run, gait * rc.dur, r); } else sample(r > 0.5 ? weapon.run : 'walk', gait * (r > 0.5 ? rc.dur : moves.clips.walk.dur), w); }
  let t = 0, attackT = 0, hurtT = 0, atkW = 0, hitW = 0, squash = 0, squashV = 0, upJ = 0, strike = null, combo = 0, comboT = 0, landT = 0, lastAnim = 'idle';
  let yaw0 = null, bank = 0, pitchL = 0, pace0 = 0, look = 0, lookWant = 0, draw = 0;
  const neckUp = new THREE.Vector3(0, 1, 0).applyQuaternion(bones.neck_01.parent.getWorldQuaternion(new THREE.Quaternion()).invert()).normalize();
  const TINT = { spear: [1, 0.86, 0.45], sword: [1, 0.92, 0.6], axe: [1, 0.55, 0.3], daggers: [0.6, 0.9, 1], hammer: [1, 0.6, 0.25], bow: [1, 1, 1] };
  const pa = new THREE.Vector3(), pb = new THREE.Vector3();

  const api = {
    group: root, body, head: bones.head, staff: gripR, shadow, bones, arms: [bones.upperarm_l, bones.upperarm_r], legs: [bones.thigh_l, bones.thigh_r], real: true,
    setWeapon, get weapon() { return weapon; },
    /** starts the next strike of the combo and returns its data */
    attack() { if (comboT <= 0) combo = 0; strike = weapon.strikes[combo % weapon.strikes.length]; combo++; comboT = (strike.cd || weapon.cd) + 0.55; attackT = strike.dur; return strike; },
    hurt() { hurtT = 0.5; },
    squash(v) { squashV = v * 0.45; },
    /** angle (radians, relative to the body) the hero should look toward */
    lookAt(a) { lookWant = Math.max(-1, Math.min(1, a)); },
    /** resting move used for 'idle' ; null = the weapon's own stance */
    setIdle(name) { idleClip = name; layers.length = 0; },
    /** play a full-body one-shot such as 'win' or 'greet' */
    once(name) { shot = { clip: name, t: 0 }; },
    /** anim: idle | run | jump | fall | climb ; speed 0..1 */
    update(dt, anim = 'idle', speed = 0) {
      t += dt; comboT -= dt; let l;
      if (lastAnim === 'fall' && (anim === 'idle')) landT = 0.32; lastAnim = anim; landT -= dt;
      pace += (speed - pace) * Math.min(1, dt * 10);
      if (shot && anim === 'idle') { l = play(shot.clip, 0.18); shot.t += dt; if (shot.t > moves.clips[shot.clip].dur - 0.2) shot = null; }
      else if (anim === 'run') { shot = null; l = play('loco', 0.16); }
      else if (anim === 'climb') l = play('climb', 0.14);
      else if (anim === 'jump') { l = play('runJump', 0.08, 0.30); }
      else if (anim === 'fall') l = play('jumpAir', 0.24);
      else if (landT > 0) l = play('land', 0.07, 0.12);
      else l = play(idleClip || weapon.idle, 0.24);
      const stride = 0.62 + 0.72 * ss(0.2, 1, pace); gait = (gait + dt * stride * (pace < 0.32 ? 0.6 + pace : 1)) % 1;
      for (const x of layers) {
        if (x.clip !== 'loco') {
          const c = moves.clips[x.clip]; let rate = 1;
          if (x.clip === 'climb') rate = 2.6 * speed; else if (x.clip === 'runJump') rate = 0.55; else if (x.clip === 'land') rate = 1.5;
          x.t += dt * rate; if (LOOPS[x.clip]) x.t %= c.dur; else x.t = Math.min(x.t, x.clip === 'runJump' ? 0.62 : c.dur);
        }
        if (x === l) x.w = Math.min(1, x.w + dt / Math.max(0.001, x.fade || 0.15));
      }
      while (layers.length > 1 && layers[1].w >= 1) layers.shift();
      if (layers.length > 5) layers.splice(0, layers.length - 5);
      hip[0] = hip[1] = hip[2] = 0; layers.forEach((x, i) => { const w = i ? x.w * x.w * (3 - 2 * x.w) : 1; if (x.clip === 'loco') sampleLoco(w); else sample(x.clip, x.t, w); });
      upJ += ((anim === 'jump' ? 0.8 : 0) - upJ) * Math.min(1, dt * 14); if (upJ > 0.02) sample('jumpAir', 0.4, upJ, true); // chest up, eyes ahead
      const climbing = anim === 'climb'; gripR.visible = gripL.visible = !climbing && !api.noStaff; back.visible = climbing && !api.noStaff;
      // strikes play on the upper body only while moving, on the whole body otherwise
      if (attackT > 0 && strike) {
        attackT -= dt; const k = Math.min(1, 1 - attackT / strike.dur); atkW = Math.min(1, atkW + dt / 0.055);
        // ease in, accelerate through the hit, settle at the end
        const h = strike.hit / strike.dur, e = k < h ? 0.55 * Math.pow(k / h, 1.6) : 0.55 + 0.45 * (1 - Math.pow(1 - (k - h) / (1 - h), 2.2)); api._sw = strike.t0 + (strike.t1 - strike.t0) * e;
      } else atkW = Math.max(0, atkW - dt / 0.2);
      if (atkW > 0 && strike) sample(strike.clip, api._sw, atkW * atkW * (3 - 2 * atkW), anim !== 'idle');
      if (hurtT > 0.12) hitW = 1; else hitW = Math.max(0, hitW - dt * 8); if (hitW > 0) sample('hit', 0.38 * (1 - hurtT / 0.5), hitW, true);
      for (let b = 0; b < nb; b++) list[b].quaternion.fromArray(out, b * 4);
      hips.position.set(hipRest.x + hip[0] * hipK, hipRest.y + (climbing ? 0 : hip[1] * hipK), hipRest.z + (anim === 'jump' || anim === 'fall' ? 0 : hip[2] * hipK));
      // body language: bank into turns, lean with acceleration, turn the head toward danger
      if (yaw0 == null) yaw0 = root.rotation.y; let dy = root.rotation.y - yaw0; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); yaw0 = root.rotation.y;
      const rate = dt > 0 ? dy / dt : 0, g = anim === 'run' ? 1 : 0;
      bank += (Math.max(-0.22, Math.min(0.22, -rate * 0.045 * pace)) * g - bank) * Math.min(1, dt * 7);
      pitchL += (Math.max(-0.12, Math.min(0.14, (pace - pace0) / Math.max(dt, 0.001) * 0.035)) * g - pitchL) * Math.min(1, dt * 8); pace0 = pace;
      body.rotation.set(pitchL, 0, bank);
      look += ((climbing || attackT > 0 ? 0 : lookWant) - look) * Math.min(1, dt * 6); if (Math.abs(look) > 0.01) { qa.setFromAxisAngle(neckUp, look * 0.75); bones.neck_01.quaternion.premultiply(qa); }
      squashV += (-squash * 260 - squashV * 15) * Math.min(dt, 0.033); squash += squashV * Math.min(dt, 0.033);
      const sq = Math.max(-0.12, Math.min(0.12, squash)); body.scale.set(1 - sq * 0.5, 1 + sq, 1 - sq * 0.5);
      // blade trail and bow string follow the solved pose
      if (attackT > 0 && wm && wm.tip && strike.dur - attackT > strike.hit * 0.45) {
        root.updateWorldMatrix(true, true); pa.set(0, wm.base, 0); pb.set(0, wm.tip, 0); root.worldToLocal(wm.right.localToWorld(pa)); root.worldToLocal(wm.right.localToWorld(pb)); trail.userData.push(pa, pb);
      } else trail.userData.fade();
      trail.userData.draw(TINT[weapon.key]);
      if (wm && wm.bow) {
        const el = strike && attackT > 0 ? strike.dur - attackT : 9, pull = el < strike?.hit; draw = pull ? 1 : 0; wm.bow.arrow.visible = pull && el > 0.05;
        const a = wm.bow.string.geometry.attributes.position; let nx = 0, ny = 0, nz = wm.bow.rest;
        if (draw) { root.updateWorldMatrix(true, true); gripR.getWorldPosition(pa); wm.left.worldToLocal(pa); const k = ss(0.05, 0.16, el); nx = pa.x * k; ny = pa.y * k; nz = wm.bow.rest + (Math.max(-0.62, Math.min(wm.bow.rest, pa.z)) - wm.bow.rest) * k; wm.bow.arrow.position.set(nx, ny, nz); wm.bow.arrow.lookAt(wm.left.localToWorld(pb.set(0, 0.02, 0.1))); }
        a.setXYZ(1, nx, ny, nz); a.needsUpdate = true;
      }
      if (hurtT > 0) { hurtT -= dt; root.visible = Math.floor(hurtT * 20) % 2 === 0; } else root.visible = true;
    },
    pose(name, time) { layers.length = 0; hip[0] = hip[1] = hip[2] = 0; sample(name, time, 1); for (let b = 0; b < nb; b++) list[b].quaternion.fromArray(out, b * 4); hips.position.set(hipRest.x + hip[0] * hipK, hipRest.y + hip[1] * hipK, hipRest.z + hip[2] * hipK); },
    setFlicker(on) { if (!on) root.visible = true; },
  };
  setWeapon(state.weapon || 0);
  return api;
}
