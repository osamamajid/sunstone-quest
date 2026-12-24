import * as THREE from 'three';
import { M, tex } from './materials.js';
import { swingTrail } from './fx.js';
import { OUTFITS, AVATARS, state } from '../state.js';

// Chibi explorer built from primitives, with procedural animation.
// Root sits at the feet; facing is +Z (rotate the group to turn).
export function createBasicHero(outfitId = state.outfit, avatarId = state.avatar || 0) {
  const o = OUTFITS[outfitId] || OUTFITS[0];
  const av = AVATARS[avatarId] || AVATARS[0];
  const root = new THREE.Group();
  const body = new THREE.Group(); root.add(body);

  const skin = M.std(av.skin, { roughness: 0.55 });
  const hairM = M.std(av.hair, { roughness: 0.6 });
  const leather = M.std(0x6d3c16, { roughness: 0.8 });
  const boot = M.std(0x5a3214, { roughness: 0.7 });
  const shorts = M.std(0x7a5a34);
  const tunicM = new THREE.MeshStandardMaterial({ map: tex('tunic', o.tunic, o.accent === '#ffffff' ? '#e8392f' : '#e8392f', o.accent), roughness: 0.8 });
  const bandM = new THREE.MeshStandardMaterial({ map: tex('band', o.band, '#e8392f', '#ffd23f'), roughness: 0.7 });
  const white = M.std(0xffffff, { roughness: 0.3 });
  const dark = M.std(0x2a1608, { roughness: 0.3 });
  const iris = M.std(av.eyes, { roughness: 0.3 });

  const add = (parent, geo, m, x = 0, y = 0, z = 0, cast = true) => {
    const mesh = new THREE.Mesh(geo, m); mesh.position.set(x, y, z); mesh.castShadow = cast; parent.add(mesh); return mesh;
  };

  // legs
  const legs = [];
  for (const s of [-1, 1]) {
    const hip = new THREE.Group(); hip.position.set(0.14 * s, 0.6, 0); body.add(hip);
    add(hip, new THREE.CapsuleGeometry(0.1, 0.22, 4, 10), shorts, 0, -0.15, 0);
    add(hip, new THREE.CapsuleGeometry(0.075, 0.2, 4, 10), skin, 0, -0.33, 0);
    const b = add(hip, new THREE.BoxGeometry(0.2, 0.2, 0.3, 2, 2, 2), boot, 0, -0.5, 0.04);
    roundBox(b.geometry, 0.07);
    add(hip, new THREE.TorusGeometry(0.1, 0.035, 6, 14), leather, 0, -0.4, 0).rotation.x = Math.PI / 2;
    legs.push(hip);
  }

  // torso
  const torso = new THREE.Group(); torso.position.y = 0.62; body.add(torso);
  const chest = add(torso, new THREE.CylinderGeometry(0.27, 0.32, 0.52, 18, 1), tunicM, 0, 0.24, 0);
  chest.scale.z = 0.82;
  add(torso, new THREE.TorusGeometry(0.3, 0.05, 8, 20), leather, 0, 0.03, 0).rotation.x = Math.PI / 2;
  add(torso, new THREE.BoxGeometry(0.1, 0.08, 0.04), M.gold(), 0, 0.03, 0.27);
  // shoulder strap + bag
  const strap = add(torso, new THREE.TorusGeometry(0.33, 0.035, 6, 24), leather, 0, 0.25, 0);
  strap.rotation.set(Math.PI / 2, 0.75, 0); strap.scale.set(1, 0.85, 1);
  const bag = add(torso, new THREE.BoxGeometry(0.22, 0.2, 0.1), M.std(0x9a6a36), -0.3, -0.04, 0.12); bag.rotation.y = -0.5;
  // collar
  add(torso, new THREE.TorusGeometry(0.17, 0.05, 6, 16), tunicM, 0, 0.5, 0).rotation.x = Math.PI / 2;

  // arms
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(0.33 * s, 0.44, 0); torso.add(sh);
    add(sh, new THREE.SphereGeometry(0.1, 12, 10), tunicM, 0, 0, 0);
    add(sh, new THREE.CapsuleGeometry(0.075, 0.26, 4, 10), skin, 0.02 * s, -0.2, 0);
    add(sh, new THREE.CylinderGeometry(0.085, 0.085, 0.09, 12), leather, 0.02 * s, -0.3, 0);
    add(sh, new THREE.SphereGeometry(0.085, 12, 10), skin, 0.02 * s, -0.4, 0);
    sh.rotation.z = 0.12 * s;
    arms.push(sh);
  }
  // staff in right hand
  const staff = new THREE.Group(); staff.position.set(0.02, -0.4, 0.02); arms[1].add(staff);
  add(staff, new THREE.CylinderGeometry(0.03, 0.035, 1.25, 8), M.std(0x7a4a1f), 0, 0.05, 0);
  const tip = add(staff, new THREE.ConeGeometry(0.07, 0.2, 6), M.std(0x8a8f98, { metalness: 0.5, roughness: 0.4 }), 0, 0.75, 0);
  add(staff, new THREE.TorusGeometry(0.045, 0.02, 6, 10), leather, 0, 0.6, 0).rotation.x = Math.PI / 2;
  tip.castShadow = true;
  staff.rotation.x = Math.PI / 2 - 0.2;

  // head
  const head = new THREE.Group(); head.position.y = 1.2; body.add(head);
  const skull = add(head, new THREE.SphereGeometry(0.37, 24, 20), skin, 0, 0.2, 0); skull.scale.set(1, 0.98, 0.95);
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.08, 10, 8), skin, 0.36 * s, 0.17, -0.02).scale.set(0.6, 1, 1);
  // hair: shared cap, then a style per character
  const cap = add(head, new THREE.SphereGeometry(0.39, 22, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM, 0, 0.23, -0.02);
  cap.scale.set(1.02, 1.05, 1.05); cap.rotation.x = -0.42;
  const cone = (x, y, z, rx, rz, r = 0.11, h = 0.3) => { const c = add(head, new THREE.ConeGeometry(r, h, 7), hairM, x, y, z); c.rotation.set(rx, 0, rz); return c; };
  let headband = true;
  if (av.style === 'spiky') {
    for (const [x, y, z, rx, rz] of [[0, 0.62, 0.1, -0.5, 0], [0.18, 0.58, 0.05, -0.3, -0.5], [-0.18, 0.58, 0.05, -0.3, 0.5], [0.08, 0.6, -0.18, -0.6, -0.2], [-0.1, 0.58, -0.2, -0.8, 0.3],
      [0.28, 0.45, -0.05, 0, -1.1], [-0.28, 0.45, -0.05, 0, 1.1], [0, 0.45, -0.34, -1.3, 0], [0.17, 0.4, -0.31, -1.4, -0.5], [-0.17, 0.4, -0.31, -1.4, 0.5]]) cone(x, y, z, rx, rz);
  } else if (av.style === 'ponytail') {
    const back = add(head, new THREE.SphereGeometry(0.4, 18, 14), hairM, 0, 0.2, -0.06); back.scale.set(1.02, 1.02, 0.95);
    const tie = add(head, new THREE.TorusGeometry(0.07, 0.03, 6, 12), M.std(av.accent), 0, 0.42, -0.4); tie.rotation.x = 0.6;
    const tailH = add(head, new THREE.CapsuleGeometry(0.1, 0.42, 4, 10), hairM, 0, 0.18, -0.55); tailH.rotation.x = 0.5;
    const bang = add(head, new THREE.SphereGeometry(0.2, 12, 10), hairM, 0.12, 0.47, 0.22); bang.scale.set(1.3, 0.55, 0.7); bang.rotation.z = -0.4;
  } else if (av.style === 'puffs') {
    for (const sx of [-1, 1]) { add(head, new THREE.SphereGeometry(0.2, 14, 12), hairM, 0.3 * sx, 0.55, -0.05); add(head, new THREE.TorusGeometry(0.1, 0.03, 6, 12), M.std(av.accent), 0.22 * sx, 0.48, -0.03).rotation.y = Math.PI / 2; }
    const back = add(head, new THREE.SphereGeometry(0.4, 18, 14), hairM, 0, 0.22, -0.07); back.scale.set(1.03, 1, 0.92);
  } else if (av.style === 'hat') {
    headband = false;
    const back = add(head, new THREE.SphereGeometry(0.39, 18, 14), hairM, 0, 0.17, -0.07); back.scale.set(1.02, 0.95, 0.92);
    const brim = add(head, new THREE.CylinderGeometry(0.66, 0.68, 0.05, 28), M.std(0xb07a3a, { roughness: 0.8 }), 0, 0.5, 0); brim.rotation.x = -0.12;
    const crown = add(head, new THREE.CylinderGeometry(0.33, 0.4, 0.34, 20), M.std(0xc08a48, { roughness: 0.8 }), 0, 0.68, -0.02); crown.rotation.x = -0.12;
    const hb = add(head, new THREE.CylinderGeometry(0.405, 0.405, 0.08, 20, 1, true), M.std(av.accent), 0, 0.56, -0.02); hb.rotation.x = -0.12; hb.material.side = THREE.DoubleSide;
  } else if (av.style === 'bob') {
    const bob = add(head, new THREE.SphereGeometry(0.43, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.6), hairM, 0, 0.21, -0.06); bob.scale.set(1.05, 1.05, 1.02); bob.rotation.x = -0.62;
    for (const sx of [-1, 1]) { const side = add(head, new THREE.CapsuleGeometry(0.12, 0.2, 4, 10), hairM, 0.32 * sx, 0.05, 0.02); side.rotation.z = 0.15 * sx; }
    const clip = add(head, new THREE.SphereGeometry(0.06, 10, 8), M.std(av.accent), 0.25, 0.46, 0.22);
  }
  if (headband) {
    const band = add(head, new THREE.CylinderGeometry(0.405, 0.405, 0.1, 28, 1, true), bandM, 0, 0.36, -0.01); band.material.side = THREE.DoubleSide;
    const tail = add(head, new THREE.BoxGeometry(0.06, 0.22, 0.03), bandM, 0.08, 0.26, -0.42); tail.rotation.z = 0.4;
  }
  // face
  const eyes = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(0.13 * s, 0.18, 0.31); head.add(e);
    add(e, new THREE.SphereGeometry(0.085, 14, 12), white, 0, 0, 0, false).scale.set(0.85, 1.1, 0.5);
    add(e, new THREE.SphereGeometry(0.058, 12, 10), iris, 0, -0.005, 0.03, false).scale.set(1, 1.15, 0.5);
    add(e, new THREE.SphereGeometry(0.032, 10, 8), dark, 0, -0.005, 0.05, false).scale.set(1, 1.1, 0.5);
    add(e, new THREE.SphereGeometry(0.014, 6, 6), white, 0.02, 0.025, 0.07, false);
    const brow = add(head, new THREE.CapsuleGeometry(0.018, 0.08, 3, 6), hairM, 0.13 * s, 0.3, 0.33, false); brow.rotation.z = Math.PI / 2 + 0.2 * s;
    eyes.push(e);
  }
  add(head, new THREE.SphereGeometry(0.04, 10, 8), M.std(0xd9906a), 0, 0.09, 0.36, false);
  const smile = add(head, new THREE.TorusGeometry(0.07, 0.014, 6, 14, Math.PI * 0.8), M.std(0x8a3a1a), 0, 0.03, 0.335, false);
  smile.rotation.z = Math.PI + Math.PI * 0.1;
  for (const s of [-1, 1]) add(head, new THREE.SphereGeometry(0.05, 10, 8), M.std(0xf0907a, { transparent: true, opacity: 0.45 }), 0.22 * s, 0.07, 0.29, false).scale.set(1, 0.6, 0.4);

  // blob shadow under feet (cheap, works with shadows off)
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: tex('shadow'), transparent: true, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root.add(shadow);

  const trail = swingTrail(); root.add(trail);
  const ATK = 0.34; let t = 0, attackT = 0, blink = 2, hurtT = 0, squash = 0, squashV = 0, leanS = 0, twist = 0;
  const api = {
    group: root, body, head, staff, shadow, arms, legs,
    attack() { attackT = ATK; },
    /** squash (<0) or stretch (>0); springs back on its own */
    squash(v) { squashV = v; },
    hurt() { hurtT = 0.5; },
    /** anim: idle | run | jump | fall | climb ; speed 0..1 */
    update(dt, anim = 'idle', speed = 0) {
      t += dt;
      blink -= dt;
      const bl = blink < 0.12 ? 0.15 : 1; if (blink < 0) blink = 2 + Math.random() * 3;
      eyes.forEach((e) => (e.scale.y = bl));
      let lL = 0, lR = 0, aL = 0, aR = 0, bob = 0, lean = 0, armZ = 0.12;
      if (anim === 'run') {
        const f = t * (8 + speed * 6), amp = 0.35 + speed * 0.55;
        lL = Math.sin(f) * amp; lR = -lL; aL = -lL * 0.9; aR = lL * 0.6; bob = Math.abs(Math.cos(f)) * 0.11 * speed; lean = 0.2 * speed; twist = Math.sin(f) * 0.16 * speed;
      } else if (anim === 'jump' || anim === 'fall') {
        const up = anim === 'jump'; lL = up ? -0.9 : -0.35; lR = up ? 0.45 : 0.25; aL = up ? -2.5 : -1.9 + Math.sin(t * 16) * 0.25; aR = up ? -0.5 : -0.9; armZ = up ? 0.35 : 0.9; bob = 0.05; lean = up ? 0.05 : -0.08;
      } else if (anim === 'climb') {
        const f = t * 7 * Math.max(0.15, speed);
        aL = -2.6 + Math.sin(f) * 0.5; aR = -2.6 - Math.sin(f) * 0.5; lL = -0.5 + Math.sin(f) * 0.4; lR = -0.5 - Math.sin(f) * 0.4; lean = -0.1;
      } else {
        bob = Math.sin(t * 2.2) * 0.015; aL = Math.sin(t * 2.2) * 0.05; aR = -0.15;
      }
      legs[0].rotation.x = lL; legs[1].rotation.x = lR;
      arms[0].rotation.x = aL; arms[0].rotation.z = -armZ;
      arms[1].rotation.z = armZ;
      if (attackT > 0) {
        attackT -= dt;
        const k = Math.min(1, 1 - attackT / ATK);
        const e = 1 - Math.pow(1 - k, 3); // fast start, soft finish
        arms[1].rotation.x = -1.5; arms[1].rotation.z = 0.15; staff.rotation.x = Math.PI - 0.15;
        body.rotation.y = -1.35 + e * 2.7; lean += 0.12;
        trail.visible = true; trail.rotation.set(0.12, (e - 1) * 1.6, 0.1); trail.material.opacity = Math.sin(Math.min(1, k * 1.15) * Math.PI); trail.scale.setScalar(0.85 + e * 0.2);
      } else { trail.visible = false; staff.rotation.x = Math.PI / 2 - 0.2; arms[1].rotation.x = aR; body.rotation.y += (twist - body.rotation.y) * Math.min(1, dt * 16); }
      twist *= 0.8;
      squashV += (-squash * 260 - squashV * 15) * Math.min(dt, 0.033); squash += squashV * Math.min(dt, 0.033);
      const sq = Math.max(-0.3, Math.min(0.3, squash)); body.scale.set(1 - sq * 0.55, 1 + sq, 1 - sq * 0.55);
      body.position.y = bob;
      leanS += (lean - leanS) * Math.min(1, dt * 12); body.rotation.x = leanS;
      head.rotation.z = Math.sin(t * 1.3) * 0.03;
      if (hurtT > 0) { hurtT -= dt; root.visible = Math.floor(hurtT * 20) % 2 === 0; } else root.visible = true;
    },
    setFlicker(on) { if (!on) root.visible = true; },
  };
  return api;
}

// Soften a box geometry's corners by pushing vertices toward a rounded shape.
function roundBox(geo, r) {
  const p = geo.attributes.position; geo.computeBoundingBox();
  const bb = geo.boundingBox, v = new THREE.Vector3(), c = new THREE.Vector3();
  const hx = (bb.max.x - bb.min.x) / 2 - r, hy = (bb.max.y - bb.min.y) / 2 - r, hz = (bb.max.z - bb.min.z) / 2 - r;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    c.set(THREE.MathUtils.clamp(v.x, -hx, hx), THREE.MathUtils.clamp(v.y, -hy, hy), THREE.MathUtils.clamp(v.z, -hz, hz));
    v.sub(c).normalize().multiplyScalar(r).add(c);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
}
export { roundBox };
