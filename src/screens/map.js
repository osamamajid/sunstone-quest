import * as THREE from 'three';
import { h, goldButton, counter, sideButton, bar, modal, closeModal, toast, fmt } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { renderer, setView, size, uiScale, disposeScene } from '../three/renderer.js';
import { M, skyTexture } from '../three/materials.js';
import { maple, crystals, cactus, mushroom, pillar, palm, temple, bush, rock, pine, ship, boat, barrel, cloudSprite, water, waterfall, coin, relic } from '../three/props.js';
import { stageName } from '../game/procgen.js';
import { state, save, ISLANDS, PER_WORLD, STAGES, stageUnlocked, worldStars, islandUnlocked, totalStars, tickEnergy, ENERGY_MAX, ENERGY_COST } from '../state.js';
import { openShop, openQuests, openPass, openSpin, onEconomyChange } from './modals.js';
import { sfx } from '../audio.js';

// the trail runs from left to right across the sea
const flat = ([x, z]) => [(10 - z) * 0.95, x * 0.72 + 0.2];
const POS = [[-1.6, 10], [2.2, 3], [-2.2, -4], [2.2, -11], [-1.8, -18], [2.2, -25], [-2.2, -32], [2.2, -39], [-2.0, -46], [0.8, -53.5]].map(flat);
const X0 = 5, X1 = POS[POS.length - 1][0] - 4;

function islandBase(r, topMat, rimCol = 0xe8c98a) {
  const g = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.05, r * 1.2, 0.8, 24), M.std(rimCol, { roughness: 0.95 })); rim.position.y = -0.2; rim.receiveShadow = true; g.add(rim);
  const top = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.98, 0.5, 24), topMat); top.position.y = 0.15; top.receiveShadow = true; top.castShadow = true; g.add(top);
  const cliff = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.15, r * 0.6, 2.4, 16), M.std(0x7a6a52, { flatShading: true })); cliff.position.y = -1.8; g.add(cliff);
  return g;
}

function buildIsland(i) {
  const g = new THREE.Group();
  if (i === 0) {
    g.add(islandBase(2.3, M.tex('grass', 2)));
    const t = temple(0.3); t.position.set(0, 0.4, -0.4); g.add(t);
    for (const [x, z] of [[-1.6, 0.6], [1.5, 0.9], [1.4, -1.2], [-1.3, -1.2]]) { const p = palm(4, 0.3, x * 3); p.scale.setScalar(0.42); p.position.set(x, 0.4, z); g.add(p); }
  } else if (i === 1) {
    g.add(islandBase(2.5, M.tex('grass', 2, 0x9adf7a), 0xc8b07a));
    const t = temple(0.22); t.position.set(-0.3, 0.4, -0.6); g.add(t);
    const wf = waterfall(0.7, 2.2); wf.position.set(1.2, -1.8, 2.2); wf.rotation.y = 0.4; g.add(wf);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; const p = palm(4, 0.25, a); p.scale.setScalar(0.32 + Math.random() * 0.12); p.position.set(Math.cos(a) * 1.8, 0.4, Math.sin(a) * 1.8); g.add(p); }
    for (let k = 0; k < 6; k++) { const b = bush(0.35, 0x2f8a2a); b.position.set((Math.random() - .5) * 3, 0.4, (Math.random() - .5) * 3); g.add(b); }
  } else if (i === 2) {
    g.add(islandBase(2.2, M.tex('sand', 2)));
    const s = ship(); s.scale.setScalar(0.32); s.position.set(0.8, 0.3, 0.3); s.rotation.y = -0.6; g.add(s);
    for (const [x, z] of [[-1.4, 0.8], [-1.1, -1.2]]) { const p = palm(4, 0.35, x); p.scale.setScalar(0.4); p.position.set(x, 0.4, z); g.add(p); }
    for (let k = 0; k < 3; k++) { const b = barrel(); b.scale.setScalar(0.4); b.position.set(-0.4 + k * 0.35, 0.4, 1.4); g.add(b); }
  } else if (i === 3) {
    g.add(islandBase(2.4, M.tex('basalt', 2), 0x4a3a34));
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2, 2.6, 12), M.tex('basalt', 2)); cone.position.y = 1.7; cone.castShadow = true; g.add(cone);
    const lava = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 12), new THREE.MeshBasicMaterial({ color: 0xff7a1a })); lava.position.y = 3.02; g.add(lava);
    const gl = new THREE.PointLight(0xff6a1a, 6, 6); gl.position.y = 3.4; g.add(gl);
    for (let k = 0; k < 4; k++) { const r = rock(0.5, 0x3d3434); r.position.set(Math.cos(k * 1.6) * 1.7, 0.5, Math.sin(k * 1.6) * 1.7); g.add(r); }
    g.userData.lava = lava;
  } else if (i >= 5) {
    const [top, tint, rim] = [['grass', 0xffb45a, 0xb08050], ['crystal', 0xffffff, 0x5a4a90], ['sand', 0xffe0b0, 0xd8a060], ['grass', 0x8aa87a, 0x5a6a48], ['grass', 0xe8ffd0, 0xe8e4d8]][i - 5];
    g.add(islandBase(2.4, M.tex(top, 2, tint), rim));
    const ring = (n, r, make) => { for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + 0.4, p = make(k); p.position.set(Math.cos(a) * r, 0.4, Math.sin(a) * r); g.add(p); } };
    if (i === 5) { ring(8, 1.7, () => maple(1.3 + Math.random() * 0.5)); const t = temple(0.2); t.position.set(0, 0.4, -0.2); g.add(t); }
    if (i === 6) { ring(6, 1.55, () => crystals(0.8 + Math.random() * 0.5)); const c = crystals(2.1); c.position.set(0, 0.4, 0); g.add(c); }
    if (i === 7) { ring(5, 1.65, () => cactus(0.55 + Math.random() * 0.2)); for (let k = 0; k < 3; k++) { const y = new THREE.Mesh(new THREE.ConeGeometry(0.85 - k * 0.22, 1.2 - k * 0.3, 4), M.tex('stone', 1, 0xffd8a0)); y.position.set([0, 0.95, -0.85][k], 1 - k * 0.15, [-0.3, 0.45, 0.5][k]); y.rotation.y = Math.PI / 4; y.castShadow = true; g.add(y); } }
    if (i === 8) { ring(7, 1.6, () => mushroom(0.6 + Math.random() * 0.45)); const m = mushroom(1.7); m.position.set(0, 0.4, -0.2); g.add(m); }
    if (i === 9) { const t = temple(0.32); t.position.set(0, 0.4, -0.3); g.add(t); ring(6, 1.8, (k) => { const p = pillar(2.4, k % 2); p.scale.setScalar(0.5); return p; }); for (let k = 0; k < 5; k++) { const c = cloudSprite(2.4); c.position.set(Math.cos(k * 1.26) * 2.5, -0.2, Math.sin(k * 1.26) * 2.5); g.add(c); } }
  } else {
    g.add(islandBase(2.4, M.tex('snow', 2), 0xdde8f4));
    for (const [x, z, s] of [[-0.6, -0.5, 3.4], [0.8, -0.8, 2.6], [0.1, 0.6, 2]]) {
      const m = new THREE.Mesh(new THREE.ConeGeometry(0.9 * s / 2.6, s, 7), M.std(0x8fa2b8, { flatShading: true })); m.position.set(x, 0.4 + s / 2, z); m.castShadow = true; g.add(m);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.42 * s / 2.6, s * 0.42, 7), M.std(0xffffff, { flatShading: true })); cap.position.set(x, 0.4 + s * 0.79, z); g.add(cap);
    }
    for (let k = 0; k < 5; k++) { const p = pine(1.1); const a = k * 1.3 + 2; p.position.set(Math.cos(a) * 1.7, 0.4, Math.sin(a) * 1.7); g.add(p); }
  }
  return g;
}

export function mountMap(ui, go) {
  const scene = new THREE.Scene();
  scene.background = skyTexture('#1f6fb8', '#4fb0e0', '#9fe0f0');
  scene.fog = new THREE.Fog(0x6fc8e8, 40, 90);
  const { w, h: hh } = size();
  const camera = new THREE.PerspectiveCamera(36, w / hh, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x2a6a8a, 1.3));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4); sun.position.set(6, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 12, bottom: -12 }); scene.add(sun); scene.add(sun.target);

  const sea = water(140, 0x9ff0ff); scene.add(sea);
  const deep = new THREE.Mesh(new THREE.PlaneGeometry(140, 140), M.std(0x0e6a9a)); deep.rotation.x = -Math.PI / 2; deep.position.y = -3; scene.add(deep);

  const islands = ISLANDS.map((isl, i) => {
    const g = buildIsland(i); g.position.set(POS[i][0], 0.3, POS[i][1]); scene.add(g);
    // shallow ring
    const ring = new THREE.Mesh(new THREE.RingGeometry(2.4, 3.6, 32), new THREE.MeshBasicMaterial({ color: 0x8ff0f0, transparent: true, opacity: 0.35 }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(POS[i][0], 0.06, POS[i][1]); scene.add(ring);
    return g;
  });

  // coin-bead path between islands
  const pts = POS.map(([x, z]) => new THREE.Vector3(x, 0.45, z));
  const mids = [];
  for (let i = 0; i < pts.length - 1; i++) { mids.push(pts[i]); mids.push(new THREE.Vector3((pts[i].x + pts[i + 1].x) / 2, 0.45, (pts[i].z + pts[i + 1].z) * 0.15)); }
  mids.push(pts[pts.length - 1]);
  const curve = new THREE.CatmullRomCurve3(mids);
  const N = 150; const beads = [];
  const lit = M.gold(), dim = M.std(0x7a8a9a, { metalness: .3 });
  for (let k = 0; k <= N; k++) {
    const p = curve.getPoint(k / N);
    let near = false; for (const q of pts) if (p.distanceTo(q) < 2.6) near = true;
    if (near) continue;
    const c = coin(); c.scale.setScalar(0.55); c.rotation.x = -Math.PI / 2; c.position.copy(p);
    const seg = Math.min(ISLANDS.length - 2, Math.floor(k / N * (ISLANDS.length - 1) + 0.0001));
    c.material = islandUnlocked(seg + 1) ? lit : dim;
    scene.add(c); beads.push(c);
  }

  const boats = [];
  for (const [x, z] of [[-5.5, 6], [5, -6], [-5, -14], [5, -31], [-5, -40]].map(flat)) { const b = boat(); b.scale.setScalar(0.5); b.position.set(x, 0.1, z); scene.add(b); boats.push(b); }
  const s2 = ship(); s2.scale.setScalar(0.4); s2.position.set(-1.5, 0, 4.4); s2.rotation.y = 0.8; scene.add(s2);
  const clouds = [];
  for (let i = 0; i < 14; i++) { const c = cloudSprite(6); c.position.set(-6 + i * 5.6, 2.5 + Math.random() * 1.5, -9.5 - Math.random() * 5); scene.add(c); clouds.push(c); }

  // camera pans along the map; start at the newest unlocked island
  let cur = 0; for (let i = 0; i < ISLANDS.length; i++) if (islandUnlocked(i)) cur = i;
  let camX = THREE.MathUtils.clamp(POS[cur][0], X0, X1), targetX = camX, dragX = null, moved = 0;
  const placeCam = () => { camera.position.set(camX, 15.5, 12.5); camera.lookAt(camX, 0, 0.55); };
  placeCam();

  const cv = renderer.domElement;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const down = (e) => { dragX = e.clientX; moved = 0; };
  const move = (e) => { if (dragX == null) return; const d = e.clientX - dragX; dragX = e.clientX; moved += Math.abs(d); targetX = THREE.MathUtils.clamp(targetX - d * 0.034 / uiScale(), X0, X1); };
  const up = (e) => {
    if (dragX != null && moved < 8) {
      const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(islands, true)[0];
      if (hit) { let o = hit.object; while (o.parent && !islands.includes(o)) o = o.parent; openLevel(islands.indexOf(o)); }
    }
    dragX = null;
  };
  cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);

  // ----- UI -----
  const tags = ISLANDS.map((isl, i) => {
    const locked = !islandUnlocked(i);
    const el = h('div', { class: `island-tag ${locked ? 'locked' : ''}`, onClick: () => openLevel(i) },
      locked ? icon('lock', 'lock') : null,
      h('div', { class: 'stroke' }, locked ? isl.name : `${i + 1}. ${isl.name}`),
      locked ? h('div', { class: 'stroke tiny' }, 'LOCKED') : h('div', { class: 'st stroke' }, '★ ', `${worldStars(i)}/${PER_WORLD * 3}`));
    return el;
  });
  const energy = counter('heart', 0, () => openShop());
  const timer = h('div', { class: 'tiny stroke', style: { textAlign: 'center', marginTop: '2px' } });
  const ts = totalStars();
  const prog = bar(ts / (STAGES * 3), '', true);
  const progLabel = h('span', { class: 'stroke' });
  state.mapChests = state.mapChests || [];
  const chestBtn = (idx, need, ic) => h('button', {
    style: { background: 'none', border: 'none', padding: 0, width: '48px', height: '48px', cursor: 'pointer', filter: totalStars() >= need && !state.mapChests.includes(idx) ? 'drop-shadow(0 0 8px #ffd23f)' : 'none' },
    html: icon(ic).outerHTML,
    onClick: () => {
      sfx.click();
      if (state.mapChests.includes(idx)) { toast('Already opened'); return; }
      if (totalStars() < need) { toast(`Collect ${need} stars to open`); return; }
      state.mapChests.push(idx); const r = idx ? { coins: 5000, gems: 100 } : { coins: 1500, gems: 25 };
      state.coins += r.coins; state.gems += r.gems; save(); sfx.reward(); toast(`+${fmt(r.coins)} coins +${r.gems} gems`);
    },
  });

  function refresh() {
    const ms = tickEnergy();
    energy.set(state.energy); energy.el.querySelector('.val').textContent = `${state.energy}/${ENERGY_MAX}`;
    timer.textContent = ms ? `+1 in ${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}` : 'FULL';
    progLabel.textContent = `MAP PROGRESS ★ ${totalStars()}/${STAGES * 3}`;
  }
  onEconomyChange(refresh);

  const side = (ic, lbl, fn) => sideButton(ic, lbl, fn).el;
  ui.append(h('div', { class: 'screen' },
    tags,
    h('div', { class: 'map-top' },
      h('div', { class: 'row' }, h('button', { class: 'wood-btn', html: icon('back').outerHTML, onClick: () => { sfx.click(); go('lobby'); } }), h('div', { style: { marginLeft: '8px' } }, energy.el, timer)),
      h('span', { class: 'plaque' }, 'WORLD MAP'),
      h('button', { class: 'wood-btn', html: icon('info').outerHTML, onClick: () => { sfx.click(); help(); } })),
    h('div', { class: 'side-col', style: { left: 'calc(12px + var(--safe-left))', top: '84px' } }, side('trophy', 'PASS', openPass), side('level', 'QUESTS', openQuests), side('event', 'SPIN', openSpin)),
    h('div', { style: { position: 'absolute', right: 'calc(12px + var(--safe-right))', width: '43%', bottom: '14px' } },
      goldButton(h('span', { class: 'row', style: { justifyContent: 'center', gap: '8px' } }, h('span', { style: { fontSize: '26px', lineHeight: '20px' } }, '∞'), `ENDLESS ${state.endless.level}`, h('span', { class: 'row', style: { gap: '2px', fontSize: '15px' } }, icon('heart'), ENERGY_COST)), () => {
        if (!islandUnlocked(1)) { toast('Clear stage 1 to unlock'); return; }
        tickEnergy();
        if (state.energy < ENERGY_COST) { toast('Not enough energy'); openShop(); return; }
        state.energy -= ENERGY_COST; save(); go('game', { endless: state.endless.level });
      }, { cls: 'wide' })),
    h('div', { class: 'panel map-progress' }, chestBtn(0, 30, 'chestL'), h('div', { class: 'mid' }, progLabel, prog.el), chestBtn(1, 150, 'chestP'))));
  refresh();
  const iv = setInterval(refresh, 1000);

  function help() {
    modal('HOW TO PLAY', h('div', { style: { fontFamily: 'system-ui', fontWeight: 600, fontSize: '14px', lineHeight: 1.5 } },
      h('p', {}, 'There are 10 worlds with 10 stages each. Tap an island to choose a stage. Each stage costs 5 energy; energy refills over time.'),
      h('p', {}, '★ Reach the treasure chest   ★ Find all 3 Sunstone relics   ★ Finish without losing a heart'),
      h('p', {}, 'Clear a stage to unlock the next one. Clear all 10 to reach a new world.')));
  }

  function openLevel(i) {
    sfx.click();
    const isl = ISLANDS[i], first = i * PER_WORLD;
    if (!islandUnlocked(i)) { toast(`Finish ${ISLANDS[i - 1].name} first`); return; }
    let sel = first; for (let k = 0; k < PER_WORLD; k++) if (stageUnlocked(first + k)) sel = first + k;
    const nameEl = h('div', { class: 'stage-name stroke' }), info = h('div', { class: 'stage-info' });
    const cells = Array.from({ length: PER_WORLD }, (_, k) => {
      const n = first + k, open = stageUnlocked(n);
      return h('button', { class: `stage-cell ${open ? '' : 'locked'} ${k === PER_WORLD - 1 ? 'final' : ''}`, 'aria-label': `Stage ${n + 1}`, onClick: () => { if (!open) { toast(`Clear stage ${n} first`); return; } sfx.click(); sel = n; pickStage(); } },
        open ? h('b', {}, String(n + 1)) : icon('lock'), h('span', {}, [0, 1, 2].map((j) => { const st = icon('star'); if (j >= state.stars[n]) st.classList.add('off'); return st; })));
    });
    function pickStage() {
      cells.forEach((c, k) => c.classList.toggle('sel', first + k === sel)); nameEl.textContent = stageName(sel);
      info.textContent = state.best[sel] ? `Best: ${state.best[sel]} coins` : sel % PER_WORLD === PER_WORLD - 1 ? 'Final challenge of this world' : 'Not explored yet';
    }
    modal(`${i + 1}. ${isl.name}`, h('div', { style: { textAlign: 'center' } }, h('div', { class: 'stage-grid' }, cells), nameEl, info,
      goldButton(h('span', { class: 'row', style: { justifyContent: 'center', gap: '8px' } }, 'PLAY', h('span', { class: 'row', style: { gap: '2px', fontSize: '16px' } }, icon('heart'), ENERGY_COST)), () => {
        tickEnergy();
        if (state.energy < ENERGY_COST) { toast('Not enough energy'); openShop(); return; }
        state.energy -= ENERGY_COST; if (state.energy < ENERGY_MAX && state.energy + ENERGY_COST >= ENERGY_MAX) state.energyTs = Date.now(); save();
        closeModal(); go('game', { stage: sel });
      }, { cls: 'wide' })));
    pickStage();
    document.querySelectorAll('.modal .btn-gold svg').forEach((s) => { s.style.width = '22px'; s.style.height = '22px'; });
  }

  const v = new THREE.Vector3();
  setView({
    scene, camera,
    update(dt, el) {
      camX += (targetX - camX) * Math.min(1, dt * 6); placeCam();
      sea.position.x = Math.round(camX / 14) * 14; sun.position.set(camX + 6, 16, 8); sun.target.position.set(camX, 0, 0);
      if (sea.userData.scroll) sea.userData.scroll.offset.x = el * 0.01;
      beads.forEach((b, k) => { b.position.y = 0.45 + Math.sin(el * 3 + k * 0.5) * 0.05; });
      boats.forEach((b, k) => { b.position.y = 0.1 + Math.sin(el * 1.5 + k) * 0.06; b.rotation.z = Math.sin(el + k) * 0.08; });
      clouds.forEach((c) => { c.position.x += dt * 0.4; if (c.position.x > 72) c.position.x = -8; });
      islands.forEach((g, i) => { g.position.y = 0.3 + Math.sin(el * 0.8 + i) * 0.04; });
      const s = uiScale(), W = size().w / s, H = size().h / s;
      tags.forEach((t, i) => {
        v.set(POS[i][0], 0.3, POS[i][1] + 2.7).project(camera);
        t.style.left = `${(v.x * 0.5 + 0.5) * W}px`; t.style.top = `${(-v.y * 0.5 + 0.5) * H}px`;
        t.style.display = Math.abs(v.x) < 1.15 ? '' : 'none';
      });
    },
    dispose() { cv.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); disposeScene(scene); },
  });
  return () => { clearInterval(iv); onEconomyChange(() => {}); };
}
