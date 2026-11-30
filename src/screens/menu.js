import * as THREE from 'three';
import { h, goldButton, bar } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { renderer, setView, size, disposeScene } from '../three/renderer.js';
import { M, skyTexture } from '../three/materials.js';
import { createHero } from '../three/hero.js';
import { palm, temple, waterfall, torch, jaguarCub, chest, bush, fern, rock, cloudSprite, pillar, water } from '../three/props.js';
import { state } from '../state.js';
import { sfx, playMusic } from '../audio.js';

const TIPS = [
  'Tip: Swing your staff near a lever to pull it.',
  'Tip: Find all 3 Sunstone relics in a stage for an extra star.',
  'Tip: Jump on a creature to knock it out.',
  'Tip: Touch a totem to save your progress in a stage.',
  'Tip: Push crates onto stone plates to open gates.',
];

export function mountMenu(ui, go) {
  const scene = new THREE.Scene();
  scene.background = skyTexture('#3b8fdc', '#a6dcff', '#fff2c8');
  scene.fog = new THREE.Fog(0xcfe9e0, 30, 80);
  const { w, h: hh } = size();
  const camera = new THREE.PerspectiveCamera(52, w / hh, 0.1, 200);
  camera.position.set(0, 2.9, 9.8); camera.lookAt(0, 4.6, -6);

  scene.add(new THREE.HemisphereLight(0xdff2ff, 0x4a6a2a, 1.2));
  const sun = new THREE.DirectionalLight(0xfff0cc, 2.4); sun.position.set(-8, 14, 6); sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -12, right: 12, top: 12, bottom: -12 }); scene.add(sun);

  // ground: stone plaza + grass
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), M.tex('grass', 18)); grass.rotation.x = -Math.PI / 2; grass.receiveShadow = true; scene.add(grass);
  const path = new THREE.Mesh(new THREE.PlaneGeometry(4, 22), M.tex('stone', 3)); path.rotation.x = -Math.PI / 2; path.position.set(0, 0.02, -2); path.receiveShadow = true; scene.add(path);

  const t = temple(1.15); t.position.set(0, 0, -16); scene.add(t);
  for (const x of [-7.5, 7.5]) {
    const cliff = rock(5, 0x6f7a5a); cliff.position.set(x * 1.35, 2, -15); cliff.scale.set(5, 9, 4); scene.add(cliff);
    const wf = waterfall(2.2, 10); wf.position.set(x * 1.15, 0.5, -12.5); scene.add(wf);
  }
  const pond = water(30, 0x2bb3c9); pond.position.set(0, 0.05, -11); pond.scale.set(1, 0.18, 1); scene.add(pond);
  for (const x of [-3.2, 3.2]) { const p = pillar(3.6, x > 0); p.position.set(x, 0, -6); scene.add(p); }

  const palms = [[-5.5, 1, 6, 0.3], [5.8, 0.5, 6.5, -0.3], [-8, -5, 7, 0.2], [8.5, -4, 7, -0.25], [-4, -9, 5, 0.1], [5, -10, 5.5, -0.1]];
  const sways = [];
  for (const [x, z, hgt, l] of palms) { const p = palm(hgt, l, Math.random() * 6); p.position.set(x, 0, z); scene.add(p); sways.push(p.userData.sway); }
  for (let i = 0; i < 16; i++) { const b = Math.random() > 0.5 ? bush(0.9) : fern(1.4); const s = Math.random() > 0.5 ? 1 : -1; b.position.set(s * (3 + Math.random() * 5), 0, -Math.random() * 12 + 4); scene.add(b); }

  // explorer seen from behind, torch held high, cub at his side
  const hero = createHero(state.outfit); hero.group.position.set(-0.9, 0, 3.6); hero.group.rotation.y = Math.PI + 0.25; scene.add(hero.group);
  const tr = torch(true); tr.scale.setScalar(0.6); tr.rotation.z = 0.2; hero.arms[0].add(tr); tr.position.set(0, -0.95, 0); tr.rotation.x = Math.PI;
  const flame = tr.userData.flame;
  const cub = jaguarCub(); cub.position.set(0.5, 0, 3.6); cub.rotation.y = Math.PI - 0.4; scene.add(cub);
  const ch = chest(); ch.position.set(2.4, 0, 3.2); ch.rotation.y = -0.7; ch.userData.open(0.25); scene.add(ch);

  const clouds = [];
  for (let i = 0; i < 7; i++) { const c = cloudSprite(8 + Math.random() * 6); c.position.set(-25 + i * 8, 14 + Math.random() * 6, -40); scene.add(c); clouds.push(c); }

  setView({
    scene, camera,
    update(dt, el) {
      hero.update(dt, 'idle');
      hero.arms[0].rotation.x = -2.7; hero.arms[0].rotation.z = 0.25;
      if (flame) flame.scale.y = 1 + Math.sin(el * 18) * 0.12;
      cub.userData.tail.rotation.z = Math.sin(el * 3) * 0.4;
      cub.userData.head.rotation.y = Math.sin(el * 0.7) * 0.3;
      sways.forEach((s, i) => { s.rotation.z = Math.sin(el * 0.9 + i) * 0.05; });
      clouds.forEach((c) => { c.position.x += dt * 0.6; if (c.position.x > 30) c.position.x = -30; });
      camera.position.x = Math.sin(el * 0.15) * 0.4;
      camera.lookAt(0, 4.6, -6);
    },
    dispose() { disposeScene(scene); },
  });

  // ----- UI -----
  const loading = bar(0, '0%');
  const start = goldButton('START ADVENTURE', () => { sfx.unlock(); playMusic('jungle', 220); go('lobby'); }, { cls: 'wide', arrows: true });
  start.style.visibility = 'hidden';
  const tip = h('div', { class: 'tip' }, TIPS[Math.floor(Math.random() * TIPS.length)]);
  const logo = h('div', { class: 'logo-wrap' },
    h('div', { class: 'logo' },
      icon('sun', 'sun'),
      h('span', { class: 'leaf', style: { left: '-18px', top: '8px', transform: 'rotate(-30deg)' } }),
      h('span', { class: 'leaf', style: { right: '-18px', top: '14px', transform: 'rotate(200deg)' } }),
      h('span', { class: 'leaf', style: { left: '-10px', bottom: '-6px', transform: 'rotate(20deg)' } }),
      h('span', { class: 't1' }, 'SUNSTONE'), h('span', { class: 't2' }, 'QUEST'),
      h('div', { class: 'ribbon' }, 'JUNGLE RELICS')));
  ui.append(h('div', { class: 'screen' }, logo,
    h('div', { class: 'menu-bottom' }, start, h('div', { class: 'sub stroke' }, 'EXPLORE • DISCOVER • COLLECT'), loading.el, tip)));

  // Warm up shaders while the bar fills, then reveal the button.
  let p = 0;
  const iv = setInterval(() => {
    p = Math.min(1, p + 0.06 + Math.random() * 0.05);
    loading.set(p, `${Math.round(p * 100)}%`);
    if (p >= 1) { clearInterval(iv); loading.el.style.display = 'none'; start.style.visibility = 'visible'; }
  }, 60);
  try { renderer.compile(scene, camera); } catch (e) { /* not fatal */ }
  return () => clearInterval(iv);
}
