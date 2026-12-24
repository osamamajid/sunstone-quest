import * as THREE from 'three';
import { h, goldButton, greenButton, modal, closeModal, toast, fmt } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { renderer, setView, size, disposeScene } from '../three/renderer.js';
import { skyTexture } from '../three/materials.js';
import { createHero } from '../three/hero.js';
import { water, cloudSprite } from '../three/props.js';
import { createParticles, ambient, tickWind, skyline } from '../three/fx.js';
import { createWorld } from './world.js';
import { expedition, campaign } from './procgen.js';
import { createInput } from './input.js';
import { state, save, ISLANDS, PER_WORLD, STAGES, addXp, questsToday, tickEnergy, ENERGY_COST } from '../state.js';
import { sfx, playMusic, setBattle } from '../audio.js';
import { WEAPONS, arrowMesh } from '../three/weapons.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const HW = 0.3, HH = 1.55;
const RUN = 6.2, ACCEL = 40, AIR_ACCEL = 18, GRAV = 26, JUMP = 9.6, CLIMB = 3.2;

export function mountGame(ui, go, { stage = 0, endless = 0 } = {}) {
  const exp = endless ? expedition(endless) : null;
  const isl = exp || campaign(stage);
  const scene = new THREE.Scene();
  const { B, W } = createWorld(scene, isl.theme);
  const th = W.theme;
  scene.background = skyTexture(...th.sky);
  scene.fog = new THREE.Fog(th.fog, 28, 95);
  const { w, h: hh } = size();
  const camera = new THREE.PerspectiveCamera(60, w / hh, 0.1, 220);

  scene.add(new THREE.HemisphereLight(th.amb, th.groundCol, 1.15));
  const sun = new THREE.DirectionalLight(th.sun, 3.0 * (th.sunScale || 1)); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 60 }); sun.shadow.bias = -0.0008;
  scene.add(sun); scene.add(sun.target);

  const rim = new THREE.DirectionalLight(th.kill === 'lava' ? 0xff7a30 : 0xffe9b8, 1.7 * (th.sunScale || 1)); rim.position.set(-6, 7, -12); scene.add(rim); scene.add(rim.target);
  const sky = skyline(scene, { fog: th.fog, tint: th.ridge ? th.ridge : th.kill === 'lava' ? 0x3a1218 : th.ground === 'snow' ? 0x7fa4d0 : 0x4f9a86, sun: th.sun });
  const fx = createParticles(scene), motes = ambient(fx, th.motes ? th.motes : th.kill === 'lava' ? 'volcano' : th.ground === 'snow' ? 'frost' : 'jungle');
  const dustCol = th.ground === 'snow' ? 0xffffff : th.ground === 'basalt' ? 0x8a7470 : 0xf0dfb4;
  let shake = 0, hitStop = 0, stepT = 0, fallV = 0;
  const sea = water(420, th.water, th.kill); sea.position.y = -1.5; scene.add(sea);
  for (let i = 0; i < 9; i++) { const c = cloudSprite(12); c.position.set(-60 + i * 15, 22 + Math.random() * 8, -60 - Math.random() * 60); scene.add(c); }

  isl.build(B);
  const courseLen = Math.abs(W.chest ? W.chest.pos.z : 100);
  B.backdrop(courseLen);
  W.finish();

  const hero = createHero(state.outfit); scene.add(hero.group);
  const P = { pos: W.start.clone(), vel: V(), grounded: false, ground: null, facing: Math.PI, climb: null, hearts: 3, inv: 0, cd: 0, coyote: 0, buffer: 0, pendingHit: -1, dead: false, wasGrounded: true };
  const respawn = W.start.clone();
  const stats = { coins: 0, gems: 0, relics: 0, hits: 0, enemies: 0 };
  let yawOff = 0, lastLook = -10, paused = false, finished = false, time = 0, finishT = 0;
  const camPos = V(), camLook = V();

  // ---------- HUD ----------
  const heartsEl = h('div', { class: 'hearts' });
  const coinsEl = h('span', { class: 'val stroke' }, '0');
  const gemsEl = h('span', { class: 'val stroke' }, '0');
  const relicEl = h('div', { class: 'relics' });
  const prompt = h('div', { class: 'prompt stroke', style: { display: 'none' } });
  const dmg = h('div', { class: 'dmg' });
  const hud = h('div', { class: 'screen' },
    dmg,
    h('div', { class: 'hud-top' }, heartsEl,
      h('div', { class: 'counter' }, icon('coin', 'ic'), coinsEl),
      h('div', { class: 'counter' }, icon('gem', 'ic'), gemsEl),
      h('button', { class: 'wood-btn pause-btn', html: icon('pause').outerHTML, onClick: () => { sfx.click(); pause(); } })),
    prompt);
  ui.append(hud);
  const input = createInput(hud, renderer.domElement);
  const progFill = h('i'); hud.append(h('div', { class: 'stage-row' }, h('div', { class: 'stage-bar' }, progFill), relicEl));
  function drawHud() {
    heartsEl.innerHTML = ''; for (let i = 0; i < 3; i++) { const s = icon('heart'); if (i >= P.hearts) s.classList.add('off'); heartsEl.append(s); }
    relicEl.innerHTML = ''; for (let i = 0; i < 3; i++) { const s = icon('relic'); if (i >= stats.relics) s.classList.add('off'); relicEl.append(s); }
    coinsEl.textContent = stats.coins; gemsEl.textContent = stats.gems;
  }
  drawHud();
  let promptT = 0;
  function say(text, secs = 3) { prompt.textContent = text; prompt.style.display = ''; promptT = secs; }
  function banner(text) { const b = h('div', { class: 'banner' }, text); hud.append(b); setTimeout(() => b.remove(), 1500); }
  say(exp ? `${exp.subtitle}: ${exp.name}` : `STAGE ${stage + 1} • ${isl.name}`, 2.6);
  playMusic(th.music, th.root, 'war');
  input.setWeapon((WEAPONS[state.weapon] || WEAPONS[0]).icon);

  // ---------- collision helpers ----------
  const overlap = (p, s) => p.x + HW > s.min.x && p.x - HW < s.max.x && p.z + HW > s.min.z && p.z - HW < s.max.z && p.y + HH > s.min.y && p.y < s.max.y - 1e-4;
  const boxOverlap = (a, b) => a.min.x < b.max.x && a.max.x > b.min.x && a.min.y < b.max.y && a.max.y > b.min.y && a.min.z < b.max.z && a.max.z > b.min.z;
  const tmpBox = { min: V(), max: V() };

  function tryMoveSolid(s, dx, dz) {
    tmpBox.min.set(s.min.x + dx, s.min.y + 0.01, s.min.z + dz); tmpBox.max.set(s.max.x + dx, s.max.y, s.max.z + dz);
    for (const o of W.solids) if (o !== s && o.active && boxOverlap(tmpBox, o)) return false;
    for (const g of Object.values(W.gates)) if (g.s.active && boxOverlap(tmpBox, g.s)) return false;
    s.min.x += dx; s.max.x += dx; s.min.z += dz; s.max.z += dz; return true;
  }

  function moveAxis(axis, d) {
    const p = P.pos; p[axis] += d;
    for (const s of W.solids) {
      if (!s.active || !overlap(p, s)) continue;
      // step up small ledges
      const rise = s.max.y - p.y;
      if ((P.grounded || (P.coyote > 0 && P.vel.y <= 0)) && rise > 0 && rise <= 0.42) { // also forgives tiny gaps while running
        const old = p.y; p.y = s.max.y + 0.001; let ok = true;
        for (const o of W.solids) if (o.active && o !== s && overlap(p, o)) { ok = false; break; }
        if (ok) continue; p.y = old;
      }
      if (s.type === 'crate' && P.grounded && Math.abs(d) > 0) {
        const pen = d > 0 ? (p[axis] + HW) - s.min[axis] : (p[axis] - HW) - s.max[axis];
        if (tryMoveSolid(s, axis === 'x' ? pen : 0, axis === 'z' ? pen : 0)) continue;
      }
      if (d > 0) p[axis] = s.min[axis] - HW - 1e-4; else if (d < 0) p[axis] = s.max[axis] + HW + 1e-4;
      if (axis === 'x') P.vel.x = 0; else P.vel.z = 0;
    }
  }

  function moveY(d) {
    const p = P.pos; p.y += d; P.grounded = false;
    for (const s of W.solids) {
      if (!s.active || !overlap(p, s)) continue;
      if (d <= 0) { p.y = s.max.y; P.vel.y = 0; P.grounded = true; P.ground = s; }
      else { p.y = s.min.y - HH - 1e-4; P.vel.y = Math.min(0, P.vel.y); }
    }
    if (!P.grounded) {
      // grounded probe (standing exactly on a top surface)
      for (const s of W.solids) {
        if (!s.active) continue;
        if (Math.abs(p.y - s.max.y) < 0.02 && p.x + HW > s.min.x && p.x - HW < s.max.x && p.z + HW > s.min.z && p.z - HW < s.max.z && P.vel.y <= 0) { P.grounded = true; P.ground = s; }
      }
    }
    if (!P.grounded) P.ground = null;
  }

  // ---------- damage / respawn ----------
  function hurt(from) {
    if (P.inv > 0 || finished) return;
    P.hearts--; stats.hits++; P.inv = 1.3; hero.hurt(); hero.squash(-3); shake = 0.5; hitStop = 0.06; fx.hit(V(P.pos.x, P.pos.y + 1, P.pos.z)); sfx.hurt(); drawHud();
    dmg.classList.add('on'); setTimeout(() => dmg.classList.remove('on'), 60);
    if (from) { const k = V(P.pos.x - from.x, 0, P.pos.z - from.z); if (k.lengthSq() < 1e-4) k.set(0, 0, 1); k.normalize().multiplyScalar(7); P.vel.x = k.x; P.vel.z = k.z; }
    P.vel.y = 7; P.noCut = 0.4; P.climb = null;
    if (P.hearts <= 0) fail();
  }
  function fell() {
    sfx.splash(); fx.splash(V(P.pos.x, -1.3, P.pos.z), th.kill === 'lava'); shake = 0.35; P.hearts--; stats.hits++; drawHud();
    if (P.hearts <= 0) { fail(); return; }
    P.pos.copy(respawn); P.pos.y += 0.05; P.vel.set(0, 0, 0); P.inv = 1.3; hero.hurt(); P.climb = null;
  }

  // ---------- update ----------
  function step(dt) {
    time += dt;
    const inp = input.read();
    if (inp.look) { yawOff -= inp.look * 0.008; lastLook = time; }
    if (time - lastLook > 2.5) yawOff *= Math.pow(0.25, dt);
    const yaw = yawOff;

    // movers
    for (const m of W.movers) {
      m.t += dt; const k = (1 - Math.cos((m.t / m.period) * Math.PI * 2)) / 2;
      const nx = m.a.x + (m.b.x - m.a.x) * k, ny = m.a.y + (m.b.y - m.a.y) * k, nz = m.a.z + (m.b.z - m.a.z) * k;
      const s = m.s; s.delta.set(nx - (s.min.x + m.w / 2), ny - s.max.y, nz - (s.min.z + m.d / 2));
      s.min.add(s.delta); s.max.add(s.delta); s.mesh.position.set(nx, ny - 0.25, nz);
    }
    // fallers: idle -> shake -> fall -> respawn
    for (const f of W.fallers) {
      const s = f.s; s.delta.set(0, 0, 0);
      if (!f.state) f.state = 'idle';
      if (f.state === 'idle' && P.ground === s) { f.state = 'shake'; f.timer = 0.7; }
      if (f.state === 'shake') {
        f.timer -= dt; s.mesh.position.x = f.home.x + Math.sin(time * 60) * 0.05;
        if (f.timer <= 0) { f.state = 'fall'; f.timer = 3.5; f.down = 0; s.mesh.position.x = f.home.x; }
      } else if (f.state === 'fall') {
        f.timer -= dt; f.down += dt;
        const dy = -f.down * 14 * dt; s.delta.set(0, dy, 0); s.min.y += dy; s.max.y += dy; s.mesh.position.y += dy;
        if (s.max.y < f.home.y - 14) { s.active = false; s.mesh.visible = false; }
        if (f.timer <= 0) {
          f.state = 'idle'; s.active = true; s.mesh.visible = true;
          s.min.set(f.home.x - f.w / 2, f.home.y - 0.5, f.home.z - f.d / 2); s.max.set(f.home.x + f.w / 2, f.home.y, f.home.z + f.d / 2);
          s.mesh.position.set(f.home.x, f.home.y - 0.25, f.home.z);
          if (overlap(P.pos, s)) { s.active = false; f.state = 'fall'; f.timer = 1; f.down = 0; s.min.y -= 30; s.max.y -= 30; }
        }
      }
    }
    // ride moving/falling platforms
    if (P.ground && (P.ground.type === 'moving' || P.ground.type === 'falling')) P.pos.add(P.ground.delta);

    // ----- player control -----
    const fwd = V(-Math.sin(yaw), 0, -Math.cos(yaw)), right = V(Math.cos(yaw), 0, -Math.sin(yaw));
    const want = right.multiplyScalar(inp.x).add(fwd.multiplyScalar(inp.y));
    const wantLen = Math.min(1, want.length());

    if (inp.jump) P.buffer = 0.15; else P.buffer -= dt;
    P.coyote = P.grounded ? 0.12 : P.coyote - dt;

    // climbing
    P.climbCd = (P.climbCd || 0) - dt;
    if (!P.climb && P.climbCd <= 0) {
      for (const c of W.climbs) {
        const p = P.pos;
        if (p.x > c.min.x && p.x < c.max.x && p.z > c.min.z && p.z < c.max.z && p.y + 1 > c.min.y && p.y < c.top - 0.2) {
          const into = want.dot(c.dir);
          if (into > 0.35 && wantLen > 0.3) { P.climb = c; P.vel.set(0, 0, 0); P.facing = Math.atan2(c.dir.x, c.dir.z); }
        }
      }
    }
    let anim = 'idle';
    if (P.climb) {
      const c = P.climb;
      const up = Math.max(-1, Math.min(1, want.dot(c.dir) * 1.3));
      P.vel.set(0, up * CLIMB, 0);
      const side = V(c.dir.z, 0, -c.dir.x); const sv = want.dot(side) * 1.5;
      P.pos.x += side.x * sv * dt; P.pos.z += side.z * sv * dt;
      P.pos.y += P.vel.y * dt;
      P.pos.x = THREE.MathUtils.clamp(P.pos.x, c.min.x, c.max.x); P.pos.z = THREE.MathUtils.clamp(P.pos.z, c.min.z, c.max.z);
      anim = 'climb';
      if (P.pos.y >= c.top - 0.55) { // mount the ledge
        P.climb = null; P.climbCd = 0.6; P.noCut = 0.5; P.vel.set(c.dir.x * 4, 8, c.dir.z * 4);
      } else if (P.buffer > 0) { // leap off
        P.climb = null; P.climbCd = 0.6; P.buffer = 0; P.vel.set(-c.dir.x * 5, JUMP * 0.8, -c.dir.z * 5); sfx.jump();
      } else if (P.pos.y <= c.min.y + 0.01 && up < 0) { P.climb = null; P.climbCd = 0.4; }
      else if (Math.abs(up) < 0.1 && wantLen < 0.1) anim = 'climbIdle';
    } else {
      const acc = P.grounded ? ACCEL : AIR_ACCEL;
      const tvx = want.x * RUN, tvz = want.z * RUN;
      P.vel.x += THREE.MathUtils.clamp(tvx - P.vel.x, -acc * dt, acc * dt);
      P.vel.z += THREE.MathUtils.clamp(tvz - P.vel.z, -acc * dt, acc * dt);
      if (wantLen > 0.1) if (P.pendingHit <= 0 || P.aim == null) P.facing = lerpAngle(P.facing, Math.atan2(want.x, want.z), Math.min(1, dt * 11));
      if (P.buffer > 0 && P.coyote > 0) { P.vel.y = JUMP; P.buffer = 0; P.coyote = 0; P.grounded = false; P.ground = null; hero.squash(3.4); fx.dust(P.pos, 6, dustCol); sfx.jump(); }
      P.noCut = (P.noCut || 0) - dt;
      if (!inp.jumpHeld && P.vel.y > 3 && P.noCut <= 0) P.vel.y -= GRAV * 1.2 * dt; // short hop
      P.vel.y -= GRAV * dt; P.vel.y = Math.max(P.vel.y, -22);
      const sub = Math.ceil(Math.max(Math.abs(P.vel.x), Math.abs(P.vel.z), Math.abs(P.vel.y)) * dt / 0.25) || 1;
      fallV = P.vel.y;
      for (let i = 0; i < sub; i++) { moveAxis('x', P.vel.x * dt / sub); moveAxis('z', P.vel.z * dt / sub); moveY(P.vel.y * dt / sub); }
      if (P.grounded && !P.wasGrounded) { sfx.land(); const pw = Math.min(1.4, -fallV / 11); if (pw > 0.35) { hero.squash(-3.6 * pw); fx.land(P.pos, pw, dustCol); if (pw > 1) shake = Math.max(shake, 0.18); } }
      const sp = Math.hypot(P.vel.x, P.vel.z);
      stepT -= dt * sp; if (P.grounded && sp > 3 && stepT <= 0) { stepT = 1.5; fx.dust(P.pos, 2, dustCol); }
      anim = P.grounded ? (sp > 0.5 ? 'run' : 'idle') : (P.vel.y > 0 ? 'jump' : 'fall');
    }
    P.wasGrounded = P.grounded;
    hero.update(dt, P.climb ? 'climb' : anim, P.climb ? (anim === 'climbIdle' ? 0 : 1) : Math.min(1, Math.hypot(P.vel.x, P.vel.z) / RUN));
    if (P.pos.y < W.killY) fell();
    P.inv -= dt;

    // ----- attack / interact -----
    P.cd -= dt;
    if (inp.swap) swapWeapon();
    if (inp.attack) P.atkBuf = 0.18; else P.atkBuf = (P.atkBuf || 0) - dt; // a tap slightly early still counts
    if (P.atkBuf > 0 && P.cd <= 0 && !P.climb) {
      P.atkBuf = 0; const wp = WEAPONS[state.weapon] || WEAPONS[0], st = hero.attack() || wp.strikes[0]; P.strike = st; P.cd = Math.max(st.cd || wp.cd, st.hit + 0.05); P.pendingHit = st.hit; P.ranged = !!wp.ranged;
      // turn toward the closest target and step into the blow
      const tg = nearestEnemy(wp.ranged ? 15 : st.reach + 1.1, wp.ranged ? 0.35 : -0.2); if (tg) P.aim = Math.atan2(tg.pos.x - P.pos.x, tg.pos.z - P.pos.z); else P.aim = null; P.target = tg;
      if (!wp.ranged && P.grounded && wantLen < 0.2) { const f = P.aim ?? P.facing, d = tg ? tg.pos.distanceTo(P.pos) : 0; if (tg && d > 1.2) { P.vel.x += Math.sin(f) * 3.4; P.vel.z += Math.cos(f) * 3.4; } }
      if (wp.ranged) sfx.draw(); else sfx.swing(wp.key);
    }
    if (P.pendingHit > 0) {
      if (P.aim != null) P.facing = lerpAngle(P.facing, P.aim, Math.min(1, dt * 22));
      P.pendingHit -= dt;
      if (P.pendingHit <= 0) {
        P.pendingHit = -1; const st = P.strike;
        const f = V(Math.sin(P.facing), 0, Math.cos(P.facing));
        if (P.ranged) shoot(f);
        else {
          if (st.slam) { shake = Math.max(shake, 0.55); sfx.slam(); const at = V(P.pos.x + f.x * 1.2, P.pos.y + 0.05, P.pos.z + f.z * 1.2); fx.land(at, 1.5, dustCol); fx.burst(16, at, { color: [0xffd070, 0xff8a2a, 0xffffff], speed: 6, up: 3, g: 9, life: 0.45, size: 0.3, star: 1, add: 1 }); }
          for (const e of W.enemies) {
            if (!e.alive) continue;
            const rel = V(e.pos.x - P.pos.x, 0, e.pos.z - P.pos.z), d = rel.length() - (e.size - 1) * 0.5;
            if (d < st.reach && Math.abs(e.y - P.pos.y) < 1.5 + e.size * 0.3 && (d < 0.8 || rel.normalize().dot(f) > st.arc)) damageEnemy(e, st.slam ? rel.normalize() : f, st.dmg);
          }
        }
        for (const l of W.levers) if (!l.on && l.pos.distanceTo(P.pos) < 2.1) { l.on = true; sfx.lever(); say('The gate is opening!', 2); }
      }
    }
    // arrows in flight
    for (const a of arrows) {
      if (!a.live) continue; a.t += dt; const sp = 26 * dt;
      if (a.target && a.target.alive) { const d = V(a.target.pos.x - a.m.position.x, a.target.y + 0.6 * a.target.S.h * a.target.size - a.m.position.y, a.target.pos.z - a.m.position.z).normalize(); a.dir.lerp(d, Math.min(1, dt * 9)).normalize(); } else a.dir.y -= dt * 0.12;
      a.m.position.addScaledVector(a.dir, sp); a.m.lookAt(V().copy(a.m.position).add(a.dir));
      if (Math.floor(a.t * 60) % 2 === 0) fx.emit({ x: a.m.position.x, y: a.m.position.y, z: a.m.position.z, color: 0xffe9b0, size: 0.13, life: 0.22, a: 0.6, add: 1 });
      let gone = a.t > 0.9;
      for (const e of W.enemies) if (e.alive && Math.hypot(e.pos.x - a.m.position.x, e.pos.z - a.m.position.z) < 0.55 * e.size + 0.1 && Math.abs(e.y + 0.55 * e.S.h * e.size - a.m.position.y) < 0.62 * e.S.h * e.size) { damageEnemy(e, a.dir, 1); gone = true; break; }
      if (!gone) for (const o of W.solids) if (o.active && a.m.position.x > o.min.x && a.m.position.x < o.max.x && a.m.position.y > o.min.y && a.m.position.y < o.max.y && a.m.position.z > o.min.z && a.m.position.z < o.max.z) { gone = true; break; }
      if (gone) { a.live = false; a.m.visible = false; }
    }

    // ----- enemies: patrol, notice, stalk, wind up, strike, recover -----
    let danger = 0, eye = null, eyeD = 7;
    for (const e of W.enemies) {
      e.t += dt; const far = Math.abs(e.pos.z - P.pos.z) > 38; e.mesh.visible = !far && e.dead < 1; if (far) continue;
      if (!e.alive) { e.dead = Math.min(1, e.dead + dt / 1.15); e.vel.multiplyScalar(Math.pow(0.02, dt)); e.pos.addScaledVector(e.vel, dt); if (e.bar) e.bar.g.visible = false; e.c.update(dt, { pos: V(e.pos.x, e.base, e.pos.z), yaw: e.yaw, vel: e.vel, wind: 0, hit: 0, hurt: 0, dead: e.dead }); continue; }
      e.hitT -= dt; e.stT -= dt;
      const S = e.S, seg = V().subVectors(e.b, e.a), segLen = seg.length() || 1; seg.normalize();
      const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, dist = Math.hypot(dx, dz), dyP = Math.abs(P.pos.y - e.base), toP = Math.atan2(dx, dz), reach = S.reach * (0.55 + 0.45 * e.size);
      const sees = dist < S.aggro * (e.boss ? 1.4 : 1) && dyP < 1.8 && !finished; if (sees) danger = Math.max(danger, 1 - dist / 14); if (dist < eyeD && dyP < 2) { eyeD = dist; eye = e; }
      let sp = 0, want = e.yaw, face = null;
      if (e.st === 'patrol' || e.st === 'rest') {
        const rel = V().subVectors(e.pos, e.a).dot(seg);
        if (rel >= segLen && e.dir > 0) { e.dir = -1; e.st = 'rest'; e.stT = 0.5 + Math.random() * 0.9; } else if (rel <= 0 && e.dir < 0) { e.dir = 1; e.st = 'rest'; e.stT = 0.5 + Math.random() * 0.9; }
        if (e.st === 'rest') { if (e.stT <= 0) e.st = 'patrol'; } else { sp = e.speed * 0.6 * (0.85 + 0.15 * Math.sin(e.t * 1.3)); want = Math.atan2(seg.x * e.dir, seg.z * e.dir); }
        if (sees) { e.st = 'notice'; e.stT = 0.35; }
      } else if (e.st === 'notice') { face = toP; if (e.stT <= 0) e.st = 'stalk'; }
      else if (e.st === 'stalk') {
        want = toP; face = toP; sp = dist > reach * 0.85 ? e.speed : 0; if (!sees && dist > S.aggro * 1.3) e.st = 'patrol';
        if (dist < reach && dyP < 1.3 && e.stT <= 0) { e.st = 'wind'; e.stT = e.boss ? 0.62 : 0.5; sfx.hiss(e.kind); }
      } else if (e.st === 'wind') { face = toP; if (e.stT <= 0) { e.st = 'strike'; e.stT = 0.3; e.did = false; e.aim = toP; } }
      else if (e.st === 'strike') {
        const k = 1 - e.stT / 0.3; e.hit = Math.sin(Math.min(1, k * 1.15) * Math.PI); face = e.aim;
        if (!e.did && k > 0.25) { const off = Math.abs(Math.atan2(Math.sin(toP - e.yaw), Math.cos(toP - e.yaw))); if (dist < reach + 0.35 && dyP < 1.1 && off < 0.9) { e.did = true; hurt(e.pos); } }
        if (e.stT <= 0) { e.st = 'recover'; e.stT = e.boss ? 0.7 : 0.9; }
      } else if (e.st === 'recover') { face = toP; if (e.stT <= 0) { e.st = 'stalk'; e.stT = 0.2 + Math.random() * 0.5; } }
      if (e.st !== 'strike') e.hit = Math.max(0, e.hit - dt * 6);
      // steering: bodies turn at a limited rate and speed up and slow down smoothly
      const head = S.side && sp > 0 ? (face ?? want + Math.PI / 2 * e.dir) : face ?? want, d = Math.atan2(Math.sin(head - e.yaw), Math.cos(head - e.yaw)), tr = (e.st === 'strike' ? 2 : 5.5) * dt; e.yaw += Math.max(-tr, Math.min(tr, d * Math.min(1, dt * 9)));
      if (e.hitT > 0.0) { e.vel.x = e.kb.x; e.vel.z = e.kb.z; e.kb.multiplyScalar(Math.pow(0.02, dt)); }
      else { const al = S.side || S.dy ? 1 : Math.max(0, Math.cos(Math.atan2(Math.sin(want - e.yaw), Math.cos(want - e.yaw)))), mv = S.side || S.dy ? want : e.yaw, ac = Math.min(1, dt * 6); e.vel.x += (Math.sin(mv) * sp * al - e.vel.x) * ac; e.vel.z += (Math.cos(mv) * sp * al - e.vel.z) * ac; }
      const ox = e.pos.x, oz = e.pos.z, pr = V(ox + e.vel.x * dt - e.a.x, 0, oz + e.vel.z * dt - e.a.z), along = THREE.MathUtils.clamp(pr.dot(seg), -1, segLen + 1), perp = V().subVectors(pr, V(seg.x, 0, seg.z).multiplyScalar(along)); if (perp.length() > 1.5) perp.setLength(1.5); // stay on the ledge
      e.pos.set(e.a.x + seg.x * along + perp.x, e.base, e.a.z + seg.z * along + perp.z);
      e.real = e.real || V(); if (dt > 0) e.real.set((e.pos.x - ox) / dt, 0, (e.pos.z - oz) / dt);
      e.y = e.base + (S.dy || 0) * e.size;
      e.c.update(dt, { pos: e.pos, yaw: e.yaw, vel: e.real, wind: e.st === 'wind' ? 1 : 0, atk: e.st === 'wind' ? Math.max(0.01, 0.5 - 0.5 * e.stT / (e.boss ? 0.62 : 0.5)) : e.st === 'strike' ? 1 - 0.5 * Math.max(0, e.stT) / 0.3 : 0, hit: e.hit, hurt: Math.max(0, e.hitT / 0.35), dead: 0 });
      if (e.bar) { e.bar.g.position.set(e.pos.x, e.y + (S.h + 0.28) * e.size, e.pos.z); e.bar.f.scale.x += (Math.max(0.001, 0.86 * e.hp / e.maxHp) * e.bar.w - e.bar.f.scale.x) * Math.min(1, dt * 12); }
      // stomping, and bumping into the body
      const rad = S.r * e.size + 0.14, top = e.y + S.h * e.size;
      if (dist < rad + 0.12 && P.pos.y < top + 0.3 && P.pos.y + HH > e.y) {
        if (P.vel.y < -1 && P.pos.y > e.y + 0.6 * S.h * e.size) { damageEnemy(e, V(0, 0, 0), 2); P.vel.y = 9; P.noCut = 0.4; sfx.jump(); }
        else if (dist < rad * 0.8) hurt(e.pos);
      }
    }
    setBattle(danger > 0 ? 0.45 + danger * 0.55 : 0);
    if (hero.lookAt) hero.lookAt(eye && eye.alive ? Math.atan2(Math.sin(Math.atan2(eye.pos.x - P.pos.x, eye.pos.z - P.pos.z) - P.facing), Math.cos(Math.atan2(eye.pos.x - P.pos.x, eye.pos.z - P.pos.z) - P.facing)) : 0);

    // ----- hazards -----
    const mid = V(P.pos.x, P.pos.y + 0.8, P.pos.z);
    for (const z of W.hazards) {
      if (z.kind === 'spikes') { if (overlap(P.pos, z)) hurt(V(P.pos.x, 0, P.pos.z + 1)); }
      else if (z.kind === 'log') {
        const a = Math.sin(time * z.speed + z.phase) * 1.1;
        z.mesh.userData.pivot.rotation.z = a;
        const off = z.axis === 'x' ? V(Math.sin(a) * z.len, -Math.cos(a) * z.len, 0) : V(0, -Math.cos(a) * z.len, -Math.sin(a) * z.len);
        z.pos.copy(z.pivot).add(off);
        const lenDir = z.axis === 'x' ? V(0, 0, 1) : V(1, 0, 0);
        const rel = V().subVectors(mid, z.pos); const t = THREE.MathUtils.clamp(rel.dot(lenDir), -1.3, 1.3);
        const closest = V().copy(z.pos).addScaledVector(lenDir, t);
        if (closest.distanceTo(mid) < 0.95) { const sw = z.axis === 'x' ? V(Math.cos(a) * Math.sign(Math.cos(time * z.speed + z.phase)) * 3, 0, 0) : V(0, 0, -Math.cos(a) * Math.sign(Math.cos(time * z.speed + z.phase)) * 3); hurt(V(P.pos.x - sw.x, 0, P.pos.z - sw.z)); }
      } else if (z.kind === 'boulder') {
        const k = ((time + z.phase) % z.period) / z.period;
        z.pos.lerpVectors(z.a, z.b, k); z.pos.y += z.r;
        z.mesh.position.copy(z.pos); z.mesh.visible = k < 0.96;
        const dir = V().subVectors(z.b, z.a).normalize();
        z.mesh.rotation.y = Math.atan2(dir.x, dir.z); z.roller.rotation.x += dt * 5;
        if (z.mesh.visible && z.pos.distanceTo(mid) < z.r + 0.5) hurt(V(P.pos.x - dir.x, 0, P.pos.z - dir.z));
      } else if (z.kind === 'fire') {
        const c = (time + z.phase) % z.period; z.on = c < z.period * 0.45;
        const s = z.on ? 1 + Math.sin(time * 30) * 0.08 : Math.max(0.05, 1 - (c - z.period * 0.45) * 8);
        z.flame.scale.set(z.on ? 1 : 0.4, Math.max(0.05, z.on ? s : 0.05), z.on ? 1 : 0.4); z.core.scale.copy(z.flame.scale);
        if (z.on && overlap(P.pos, z)) hurt(V(P.pos.x, 0, P.pos.z + 1));
      }
    }

    // ----- crates (gravity) & plates & gates -----
    for (const c of W.crates) {
      const s = c.s; c.vy = (c.vy || 0) - GRAV * dt;
      let dy = c.vy * dt; tmpBox.min.set(s.min.x + 0.02, s.min.y + dy, s.min.z + 0.02); tmpBox.max.set(s.max.x - 0.02, s.max.y + dy, s.max.z - 0.02);
      let landed = false;
      for (const o of W.solids) if (o !== s && o.active && boxOverlap(tmpBox, o)) { dy = o.max.y - s.min.y; landed = true; }
      s.min.y += dy; s.max.y += dy; if (landed) c.vy = 0;
      if (s.max.y < W.killY) { s.min.set(c.home.x - 0.55, c.home.y, c.home.z - 0.55); s.max.set(c.home.x + 0.55, c.home.y + 1.1, c.home.z + 0.55); c.vy = 0; say('The crate drifted back', 2); }
      s.mesh.position.set((s.min.x + s.max.x) / 2, s.min.y + 0.55, (s.min.z + s.max.z) / 2);
    }
    for (const pl of W.plates) {
      let on = false;
      for (const c of W.crates) { const cx = (c.s.min.x + c.s.max.x) / 2, cz = (c.s.min.z + c.s.max.z) / 2; if (Math.hypot(cx - pl.pos.x, cz - pl.pos.z) < 0.85 && Math.abs(c.s.min.y - pl.pos.y) < 0.35) on = true; }
      if (Math.hypot(P.pos.x - pl.pos.x, P.pos.z - pl.pos.z) < 0.8 && Math.abs(P.pos.y - pl.pos.y) < 0.3) on = true;
      if (on && !pl.on) sfx.lever();
      pl.on = on; pl.mesh.position.y = pl.pos.y + (on ? 0.02 : 0.08); pl.rune.material.color.set(on ? 0x3fff6a : 0x5a3a10);
    }
    for (const l of W.levers) { const a = l.mesh.userData.arm; a.rotation.z += ((l.on ? -0.7 : 0.7) - a.rotation.z) * Math.min(1, dt * 10); }
    for (const [id, g] of Object.entries(W.gates)) {
      const n = W.levers.filter((l) => l.gateId === id && l.on).length + W.plates.filter((p) => p.gateId === id && p.on).length;
      const want = n >= g.need ? 1 : 0;
      if (want === 1 && g.open === 0) sfx.gate();
      g.open = THREE.MathUtils.clamp(g.open + (want ? dt : -dt) * 0.9, 0, 1);
      g.mesh.position.y = g.top - g.open * 3.2;
      if (g.open > 0.6) g.s.active = false;
      else if (!overlap(P.pos, g.s)) g.s.active = true;
    }

    // ----- pickups -----
    for (const pk of W.pickups) {
      if (pk.taken) { if (pk.mesh.visible) { pk.mesh.position.y += dt * 4; pk.mesh.scale.multiplyScalar(Math.pow(0.01, dt)); if (pk.mesh.scale.x < 0.05) pk.mesh.visible = false; } continue; }
      pk.mesh.rotation.y = time * (pk.kind === 'coin' ? 3 : 1.5) + pk.phase;
      pk.mesh.position.y = pk.pos.y + Math.sin(time * 2.5 + pk.phase) * 0.12;
      const r = pk.kind === 'relic' ? 1.2 : 0.95;
      if (pk.pos.distanceTo(mid) < r) {
        pk.taken = true;
        if (pk.kind === 'coin') fx.coin(pk.mesh.position); else fx.gem(pk.mesh.position, pk.kind === 'relic' ? [0xffd23f, 0xffffff, 0xff9a1a] : pk.kind === 'heart' ? [0xff6a5a, 0xffffff] : undefined);
        if (pk.kind === 'coin') { stats.coins++; sfx.coin(); }
        else if (pk.kind === 'gem') { stats.gems++; sfx.gem(); }
        else if (pk.kind === 'relic') { stats.relics++; sfx.relic(); banner(`SUNSTONE ${stats.relics}/3`); }
        else if (pk.kind === 'heart') { if (P.hearts < 3) P.hearts++; sfx.reward(); }
        drawHud();
      }
    }
    // checkpoints
    for (const c of W.checkpoints) {
      if (!c.on && c.pos.distanceTo(P.pos) < 1.6) { c.on = true; c.mesh.userData.light(); fx.gem(V(c.pos.x, c.pos.y + 1.6, c.pos.z), [0xffd23f, 0xff8c1a, 0xffffff]); respawn.set(c.pos.x, c.pos.y + 0.05, c.pos.z + 0.2); sfx.checkpoint(); say('Checkpoint saved!', 2); }
      if (c.on && c.mesh.userData.flame) c.mesh.userData.flame.scale.y = 1 + Math.sin(time * 18) * 0.12;
    }
    // hints
    for (const ht of W.hints) if (!ht.shown && P.pos.z < ht.z) { ht.shown = true; say(ht.text, 4.5); }
    // lever prompt
    let near = null; for (const l of W.levers) if (!l.on && l.pos.distanceTo(P.pos) < 2.4) near = l;
    if (near && promptT <= 0) { prompt.textContent = 'Attack to pull the lever!'; prompt.style.display = ''; }
    else if (promptT <= 0) prompt.style.display = 'none';
    promptT -= dt;

    // chest
    if (W.chest && !W.chest.opened && W.chest.pos.distanceTo(P.pos) < 1.9) win();
  }

  function damageEnemy(e, f, dmg = 1) {
    if (!e.alive) return;
    const at = V(e.pos.x, e.y + 0.6 * e.S.h * e.size, e.pos.z), heavy = dmg > 1;
    sfx.hit(heavy); fx.hit(at); fx.burst(5, at, { color: [0xe8dcc0, 0xa89878], speed: 3, up: 2.5, g: 10, life: 0.5, size: 0.16 }); hitStop = heavy ? 0.075 : 0.045; shake = Math.max(shake, heavy ? 0.32 : 0.18);
    e.hp -= dmg; e.hitT = 0.35; const kb = (heavy ? 8 : 5.5) / e.size; e.kb = V(f.x * kb, 0, f.z * kb);
    if (!e.boss && (e.st === 'wind' || e.st === 'strike')) { e.st = 'recover'; e.stT = 0.5; } else if (e.st === 'patrol' || e.st === 'rest' || e.st === 'notice') e.st = 'stalk';
    if (!e.bar && e.maxHp > 1) e.bar = healthBar(e.boss ? 1.9 : 0.85);
    if (e.hp <= 0) killEnemy(e);
  }
  function healthBar(w) {
    const g = new THREE.Group(), mk = (c, sx, sy, o) => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ color: c, depthTest: false, transparent: true, opacity: o, fog: false, toneMapped: false })); p.scale.set(sx, sy, 1); p.renderOrder = 8; g.add(p); return p; };
    mk(0x0a1428, w, 0.13, 0.8); const f = mk(0xff4a30, w * 0.86, 0.07, 1); f.renderOrder = 9; f.center.set(0.5, 0.5); scene.add(g); return { g, f, w };
  }
  function killEnemy(e) {
    if (!e.alive) return;
    e.alive = false; e.dead = 0; e.vel.copy(e.kb || V()).multiplyScalar(0.8); fx.land(V(e.pos.x, e.base + 0.05, e.pos.z), 1.1, dustCol); fx.coin(V(e.pos.x, e.y + 0.8, e.pos.z)); sfx.enemyDie(); stats.enemies++; stats.coins += e.boss ? 40 : 3;
    if (e.boss) { stats.gems += 3; banner('GUARDIAN DEFEATED!'); sfx.relic(); shake = 0.6; fx.confetti(V(e.pos.x, e.y + 1, e.pos.z)); }
    drawHud();
  }

  // ---------- weapons ----------
  const arrows = Array.from({ length: 6 }, () => { const m = arrowMesh(); m.scale.setScalar(1.25); m.visible = false; scene.add(m); return { m, live: false, dir: V(), t: 0 }; });
  function nearestEnemy(range, cone) {
    let best = null, bs = 1e9; const f = V(Math.sin(P.facing), 0, Math.cos(P.facing));
    for (const e of W.enemies) { if (!e.alive || Math.abs(e.y - P.pos.y) > 2.2) continue; const r = V(e.pos.x - P.pos.x, 0, e.pos.z - P.pos.z), d = r.length(); if (d > range) continue; const c = r.normalize().dot(f); if (c < cone && d > 1.4) continue; const sc = d * (1.6 - c * 0.6); if (sc < bs) { bs = sc; best = e; } }
    return best;
  }
  function shoot(f) {
    const a = arrows.find((x) => !x.live) || arrows[0]; a.live = true; a.t = 0; a.target = P.target; a.dir.copy(f); a.m.visible = true; a.m.position.set(P.pos.x + f.x * 0.5, P.pos.y + 1.36, P.pos.z + f.z * 0.5); sfx.arrow();
  }
  function swapWeapon() {
    const own = [...state.weapons].sort((a, b) => a - b); state.weapon = own[(own.indexOf(state.weapon) + 1) % own.length]; save(); if (hero.setWeapon) hero.setWeapon(state.weapon); input.setWeapon(WEAPONS[state.weapon].icon); sfx.equip(); P.pendingHit = -1; P.cd = 0.15; say(WEAPONS[state.weapon].name, 1.2);
  }

  function lerpAngle(a, b, t) { let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI; if (d < -Math.PI) d += Math.PI * 2; return a + d * t; }

  // ---------- end states ----------
  function win() {
    finished = true; setBattle(0); if (hero.once) hero.once('win'); W.chest.opened = true; finishT = 0; sfx.win(); banner('TREASURE FOUND!'); [0, 350, 800].forEach((ms) => setTimeout(() => fx.confetti(V(W.chest.pos.x, W.chest.pos.y + 1, W.chest.pos.z)), ms));
    const stars = 1 + (stats.relics >= 3 ? 1 : 0) + (stats.hits === 0 ? 1 : 0);
    const coinsWon = stats.coins + stars * (exp ? 100 + endless * 10 : 100);
    let prevStars = 1;
    if (exp) {
      const E = state.endless; E.cleared = Math.max(E.cleared || 0, endless); E.best = Math.max(E.best || 0, endless);
      if (E.level === endless) E.level = endless + 1;
      if (endless % 5 === 0) state.gems += 10;
    } else {
      prevStars = state.stars[stage];
      state.stars[stage] = Math.max(prevStars, stars);
      state.best[stage] = Math.max(state.best[stage], stats.coins);
    }
    state.coins += coinsWon; state.gems += stats.gems; state.totalCoins += coinsWon;
    const q = questsToday(); q.coins += stats.coins; q.enemies += stats.enemies; q.wins += 1;
    const ups = addXp(100 + stars * 50);
    save();
    setTimeout(() => showResult(stars, coinsWon, ups, !exp && prevStars === 0 && stage % PER_WORLD === PER_WORLD - 1 && stage < STAGES - 1), 1900);
  }

  function showResult(stars, coinsWon, ups, unlockedNext) {
    input.dispose();
    const starRow = h('div', { class: 'result-stars' }, [0, 1, 2].map((k) => { const s = icon('star'); if (k >= stars) s.classList.add('off'); return s; }));
    const line = (ic, txt, ok) => h('div', { class: 'list-item' }, icon(ic), h('div', { class: 'grow' }, txt), ok == null ? null : h('span', {}, ok ? '✔' : '✖'));
    modal('STAGE CLEAR', h('div', {},
      starRow,
      line('star', 'Reached the treasure', true),
      line('relic', `Sunstone relics ${stats.relics}/3`, stats.relics >= 3),
      line('heart', `No hearts lost`, stats.hits === 0),
      h('div', { class: 'row', style: { justifyContent: 'center', gap: '16px', margin: '8px 0 12px' } },
        h('span', { class: 'row', style: { gap: '4px' } }, icon('coin'), `+${fmt(coinsWon)}`), h('span', { class: 'row', style: { gap: '4px' } }, icon('gem'), `+${stats.gems}`)),
      ups ? h('div', { style: { textAlign: 'center', color: '#ffd23f', marginBottom: '8px' } }, `LEVEL UP! You are level ${state.level}`) : null,
      unlockedNext ? h('div', { style: { textAlign: 'center', color: '#8ef05a', marginBottom: '8px' } }, `NEW WORLD: ${ISLANDS[(stage + 1) / PER_WORLD].name}!`) : null,
      exp && endless % 5 === 0 ? h('div', { style: { textAlign: 'center', color: '#c47dff', marginBottom: '8px' } }, 'Milestone bonus: +10 gems') : null,
      h('div', { style: { display: 'grid', gap: '10px' } },
        exp ? goldButton(`NEXT EXPEDITION ${endless + 1}`, () => replay(endless + 1), { cls: 'wide' }) : stage < STAGES - 1 ? goldButton(`NEXT STAGE ${stage + 2}`, () => replay(stage + 1), { cls: 'wide' }) : goldButton('YOU FINISHED ALL 100!', () => { closeModal(); go('map'); }, { cls: 'wide' }),
        exp ? greenButton('WORLD MAP', () => { closeModal(); go('map'); }) : h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } }, greenButton('PLAY AGAIN', () => replay()), greenButton('MAP', () => { closeModal(); go('map'); })))), { closable: false });
    document.querySelectorAll('.modal .list-item svg, .modal .row svg').forEach((s) => { s.style.width = '28px'; s.style.height = '28px'; });
  }

  function fail() {
    if (finished) return;
    finished = true; sfx.lose();
    state.coins += stats.coins; const q = questsToday(); q.coins += stats.coins; q.enemies += stats.enemies; save();
    setTimeout(() => {
      input.dispose();
      modal('OUT OF HEARTS', h('div', { style: { textAlign: 'center' } },
        h('p', { style: { fontFamily: 'system-ui', fontWeight: 600 } }, `You keep the ${stats.coins} coins you found.`),
        h('div', { style: { display: 'grid', gap: '10px' } },
          goldButton('TRY AGAIN', () => replay(), { cls: 'wide' }),
          greenButton('WORLD MAP', () => { closeModal(); go('map'); }))), { closable: false });
    }, 700);
  }

  function replay(next) {
    tickEnergy();
    if (state.energy < ENERGY_COST) { toast('Not enough energy'); closeModal(); go('map'); return; }
    state.energy -= ENERGY_COST; save(); closeModal();
    go('game', exp ? { endless: next || endless } : { stage: next ?? stage });
  }

  function pause() {
    if (finished) return;
    paused = true;
    modal('PAUSED', h('div', { style: { display: 'grid', gap: '10px' } },
      goldButton('RESUME', () => { closeModal(); paused = false; }, { cls: 'wide' }),
      greenButton('RESTART (5 energy)', () => replay()),
      greenButton('QUIT TO MAP', () => { closeModal(); go('map'); })), { onClose: () => { paused = false; } });
  }

  // ---------- camera ----------
  function updateCamera(dt, snap = false) {
    const D = P.climb ? 6 : 6.7, pitch = 0.37;
    const target = V(P.pos.x, P.pos.y + 1.4, P.pos.z);
    const yaw = yawOff;
    const want = V(target.x + Math.sin(yaw) * D * Math.cos(pitch), target.y + D * Math.sin(pitch) + 0.6, target.z + Math.cos(yaw) * D * Math.cos(pitch));
    const look = V(target.x - Math.sin(yaw) * 2.2, target.y, target.z - Math.cos(yaw) * 2.2);
    if (finished && W.chest) { want.set(W.chest.pos.x + 2.5, W.chest.pos.y + 3, W.chest.pos.z + 5.5); look.set(W.chest.pos.x, W.chest.pos.y + 1, W.chest.pos.z); }
    const k = snap ? 1 : 1 - Math.pow(0.0015, dt);
    camPos.lerp(want, k); camLook.lerp(look, k);
    camera.position.copy(camPos);
    if (shake > 0.01) { const s = shake * shake * 0.9, q = performance.now() * 0.05; camera.position.x += Math.sin(q) * s; camera.position.y += Math.sin(q * 1.3 + 1) * s; shake = Math.max(0, shake - dt * 1.4); }
    camera.lookAt(camLook);
    const fov = 60 + Math.min(1, Math.hypot(P.vel.x, P.vel.z) / RUN) * 3; if (Math.abs(fov - camera.fov) > 0.02) { camera.fov += (fov - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); }
    sky.position.set(P.pos.x * 0.9, 0, P.pos.z); rim.position.set(P.pos.x - 6, P.pos.y + 7, P.pos.z - 12); rim.target.position.copy(P.pos);
    sun.position.set(P.pos.x + 11, P.pos.y + 14, P.pos.z + 3); sun.target.position.set(P.pos.x, P.pos.y, P.pos.z - 3);
  }
  updateCamera(0, true);
  P.facing = Math.PI;
  window.__game = { P, W, hero, fx, marks: isl.marks, stats, respawn, exp, sim: (n) => { for (let i = 0; i < n; i++) { if (!finished) step(1 / 60); input.endFrame(); } }, get finished() { return finished; } };
  try { renderer.compile(scene, camera); } catch (e) { /* ignore */ }

  setView({
    scene, camera,
    update(dt, el) {
      if (hitStop > 0) hitStop -= dt;
      else if (!paused && !finished) { step(dt); input.endFrame(); }
      else if (finished && W.chest && W.chest.opened) {
        finishT += dt; W.chest.mesh.userData.open(Math.min(1, finishT * 1.2));
        hero.update(dt, 'idle'); P.facing = lerpAngle(P.facing, 0, dt * 4);
      }
      if (!paused) { motes(dt, P.pos); fx.update(dt, renderer.domElement.height); }
      tickWind(el, P.pos); progFill.style.width = `${Math.round(100 * THREE.MathUtils.clamp((W.start.z - P.pos.z) / (W.start.z + courseLen), 0, 1))}%`;
      hero.group.position.copy(P.pos); hero.group.rotation.y = P.facing;
      if (sea.userData.scroll) { sea.userData.scroll.offset.x = el * 0.01; sea.userData.scroll.offset.y = el * 0.006; }
      for (const a of W.animated) { if (a.userData.scroll) a.userData.scroll.offset.y = el * 0.8; if (a.userData.flame) a.userData.flame.scale.y = 1 + Math.sin(el * 17 + a.id) * 0.12; }
      updateCamera(dt);
    },
    dispose() { input.dispose(); disposeScene(scene); },
  });
  return () => { input.dispose(); };
}
