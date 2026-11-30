import * as THREE from 'three';
import { h, goldButton, counter, sideButton, bar, modal, closeModal, toast, fmt } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { renderer, setView, size, disposeScene } from '../three/renderer.js';
import { M, skyTexture } from '../three/materials.js';
import { palm, temple, bush, rock, pine, ship, boat, barrel, cloudSprite, water, waterfall, coin, relic } from '../three/props.js';
import { state, save, ISLANDS, islandUnlocked, totalStars, tickEnergy, ENERGY_MAX, ENERGY_COST } from '../state.js';
import { openShop, openQuests, openPass, openSpin, onEconomyChange } from './modals.js';
import { sfx } from '../audio.js';

const POS = [[-1.6, 10], [2.2, 3], [-2.2, -4], [2.2, -11], [-1.0, -18]];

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
  const camera = new THREE.PerspectiveCamera(42, w / hh, 0.1, 200);

  scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x2a6a8a, 1.3));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.4); sun.position.set(6, 16, 8); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 22, bottom: -22 }); scene.add(sun); scene.add(sun.target);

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
  for (let i = 0; i < pts.length - 1; i++) { mids.push(pts[i]); mids.push(new THREE.Vector3((pts[i].x + pts[i + 1].x) * 0.15, 0.45, (pts[i].z + pts[i + 1].z) / 2)); }
  mids.push(pts[pts.length - 1]);
  const curve = new THREE.CatmullRomCurve3(mids);
  const N = 70; const beads = [];
  const lit = M.gold(), dim = M.std(0x7a8a9a, { metalness: .3 });
  for (let k = 0; k <= N; k++) {
    const p = curve.getPoint(k / N);
    let near = false; for (const q of pts) if (p.distanceTo(q) < 2.6) near = true;
    if (near) continue;
    const c = coin(); c.scale.setScalar(0.55); c.rotation.x = -Math.PI / 2; c.position.copy(p);
    const seg = Math.min(4, Math.floor(k / N * 4 + 0.0001));
    c.material = islandUnlocked(seg + 1) ? lit : dim;
    scene.add(c); beads.push(c);
  }

  const boats = [];
  for (const [x, z] of [[-5.5, 6], [5, -6], [-5, -14]]) { const b = boat(); b.scale.setScalar(0.5); b.position.set(x, 0.1, z); scene.add(b); boats.push(b); }
  const s2 = ship(); s2.scale.setScalar(0.4); s2.position.set(5.5, 0, 9); s2.rotation.y = 0.8; scene.add(s2);
  const clouds = [];
  for (let i = 0; i < 8; i++) { const c = cloudSprite(6); c.position.set(-12 + Math.random() * 24, 7 + Math.random() * 3, 12 - i * 5); scene.add(c); clouds.push(c); }

  // camera pans along the map; start at the newest unlocked island
  let cur = 0; for (let i = 0; i < 5; i++) if (islandUnlocked(i)) cur = i;
  let camZ = THREE.MathUtils.clamp(POS[cur][1], -16, 8), targetZ = camZ, dragY = null, moved = 0;
  const placeCam = () => { camera.position.set(0, 25, camZ + 13); camera.lookAt(0, 0, camZ - 1); };
  placeCam();

  const cv = renderer.domElement;
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const down = (e) => { dragY = e.clientY; moved = 0; };
  const move = (e) => { if (dragY == null) return; const d = e.clientY - dragY; dragY = e.clientY; moved += Math.abs(d); targetZ = THREE.MathUtils.clamp(targetZ - d * 0.045, -16, 8); };
  const up = (e) => {
    if (dragY != null && moved < 8) {
      const r = cv.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      const hit = ray.intersectObjects(islands, true)[0];
      if (hit) { let o = hit.object; while (o.parent && !islands.includes(o)) o = o.parent; openLevel(islands.indexOf(o)); }
    }
    dragY = null;
  };
  cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);

  // ----- UI -----
  const tags = ISLANDS.map((isl, i) => {
    const locked = !islandUnlocked(i);
    const el = h('div', { class: `island-tag ${locked ? 'locked' : ''}`, onClick: () => openLevel(i) },
      locked ? icon('lock', 'lock') : null,
      h('div', { class: 'stroke' }, locked ? isl.name : `${i + 1}. ${isl.name}`),
      locked ? h('div', { class: 'stroke tiny' }, 'LOCKED') : h('div', { class: 'st stroke' }, '★ ', `${state.stars[i]}/3`));
    return el;
  });
  const energy = counter('heart', 0, () => openShop());
  const timer = h('div', { class: 'tiny stroke', style: { textAlign: 'center', marginTop: '2px' } });
  const ts = totalStars();
  const prog = bar(ts / 15, '', true);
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
    progLabel.textContent = `MAP PROGRESS ★ ${totalStars()}/15`;
  }
  onEconomyChange(refresh);

  const side = (ic, lbl, fn) => sideButton(ic, lbl, fn).el;
  ui.append(h('div', { class: 'screen' },
    tags,
    h('div', { class: 'map-top' },
      h('button', { class: 'wood-btn', html: icon('back').outerHTML, onClick: () => { sfx.click(); go('lobby'); } }),
      h('span', { class: 'plaque' }, 'WORLD MAP'),
      h('button', { class: 'wood-btn', html: icon('info').outerHTML, onClick: () => { sfx.click(); help(); } })),
    h('div', { style: { position: 'absolute', left: '10px', top: 'calc(62px + var(--safe-top))' } }, energy.el, timer),
    h('div', { class: 'side-col', style: { left: '10px', top: 'calc(120px + var(--safe-top))' } }, side('trophy', 'PASS', openPass), side('level', 'QUESTS', openQuests), side('event', 'SPIN', openSpin)),
    h('div', { style: { position: 'absolute', left: '10px', right: '10px', bottom: 'calc(84px + var(--safe-bottom))' } },
      goldButton(h('span', { class: 'row', style: { justifyContent: 'center', gap: '8px' } }, h('span', { style: { fontSize: '26px', lineHeight: '20px' } }, '∞'), `ENDLESS EXPEDITION ${state.endless.level}`, h('span', { class: 'row', style: { gap: '2px', fontSize: '15px' } }, icon('heart'), ENERGY_COST)), () => {
        if (!islandUnlocked(1)) { toast('Earn a star on SUNSTONE ISLE to unlock'); return; }
        tickEnergy();
        if (state.energy < ENERGY_COST) { toast('Not enough energy'); openShop(); return; }
        state.energy -= ENERGY_COST; save(); go('game', { endless: state.endless.level });
      }, { cls: 'wide' })),
    h('div', { class: 'panel map-progress' }, chestBtn(0, 7, 'chestL'), h('div', { class: 'mid' }, progLabel, prog.el), chestBtn(1, 15, 'chestP'))));
  refresh();
  const iv = setInterval(refresh, 1000);

  function help() {
    modal('HOW TO PLAY', h('div', { style: { fontFamily: 'system-ui', fontWeight: 600, fontSize: '14px', lineHeight: 1.5 } },
      h('p', {}, 'Tap an island to start its stage. Each stage costs 5 energy; energy refills over time.'),
      h('p', {}, '★ Reach the treasure chest   ★ Find all 3 Sunstone relics   ★ Finish without losing a heart'),
      h('p', {}, 'Earn at least one star on an island to unlock the next.')));
  }

  function openLevel(i) {
    sfx.click();
    const isl = ISLANDS[i];
    if (!islandUnlocked(i)) { toast(`Earn a star on ${ISLANDS[i - 1].name} first`); return; }
    const starsRow = h('div', { class: 'result-stars' }, [0, 1, 2].map((k) => { const s = icon('star'); if (k >= state.stars[i]) s.classList.add('off'); return s; }));
    modal(`${i + 1}. ${isl.name}`, h('div', { style: { textAlign: 'center' } }, starsRow,
      h('div', { style: { fontFamily: 'system-ui', fontWeight: 600, fontSize: '13px', color: '#cfe0ff', marginBottom: '10px' } },
        state.best[i] ? `Best: ${state.best[i]} coins` : 'Not explored yet'),
      goldButton(h('span', { class: 'row', style: { justifyContent: 'center', gap: '8px' } }, 'PLAY', h('span', { class: 'row', style: { gap: '2px', fontSize: '16px' } }, icon('heart'), ENERGY_COST)), () => {
        tickEnergy();
        if (state.energy < ENERGY_COST) { toast('Not enough energy'); openShop(); return; }
        state.energy -= ENERGY_COST; if (state.energy < ENERGY_MAX && state.energy + ENERGY_COST >= ENERGY_MAX) state.energyTs = Date.now(); save();
        closeModal(); go('game', { island: i });
      }, { cls: 'wide' })));
    document.querySelectorAll('.modal .btn-gold svg').forEach((s) => { s.style.width = '22px'; s.style.height = '22px'; });
  }

  const v = new THREE.Vector3();
  setView({
    scene, camera,
    update(dt, el) {
      camZ += (targetZ - camZ) * Math.min(1, dt * 6); placeCam();
      sun.position.set(6, 16, camZ + 8); sun.target.position.set(0, 0, camZ);
      if (sea.userData.scroll) sea.userData.scroll.offset.x = el * 0.01;
      beads.forEach((b, k) => { b.position.y = 0.45 + Math.sin(el * 3 + k * 0.5) * 0.05; });
      boats.forEach((b, k) => { b.position.y = 0.1 + Math.sin(el * 1.5 + k) * 0.06; b.rotation.z = Math.sin(el + k) * 0.08; });
      clouds.forEach((c) => { c.position.x += dt * 0.4; if (c.position.x > 14) c.position.x = -14; });
      islands.forEach((g, i) => { g.position.y = 0.3 + Math.sin(el * 0.8 + i) * 0.04; scene.traverse; });
      const { w: W, h: H } = size();
      tags.forEach((t, i) => {
        v.set(POS[i][0], i === 3 || i === 4 ? 4.5 : 3.2, POS[i][1] - 0.5).project(camera);
        t.style.left = `${(v.x * 0.5 + 0.5) * W}px`; t.style.top = `${(-v.y * 0.5 + 0.5) * H}px`;
        t.style.display = v.z < 1 && v.y > -0.55 && v.y < 0.7 ? '' : 'none';
      });
    },
    dispose() { cv.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); disposeScene(scene); },
  });
  return () => { clearInterval(iv); onEconomyChange(() => {}); };
}
