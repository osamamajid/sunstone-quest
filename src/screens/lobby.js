import * as THREE from 'three';
import { h, goldButton, counter, sideButton, navBar, bar, toast } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { renderer, setView, size, disposeScene } from '../three/renderer.js';
import { M, skyTexture, tex } from '../three/materials.js';
import { createHero } from '../three/hero.js';
import { palm, temple, bush, fern, rock, chest, cloudSprite, pillar, torch } from '../three/props.js';
import { AVATARS, state, save, xpNeeded, unclaimedQuests, canSpin, chestReadyIn, CHEST_COOLDOWN_MS } from '../state.js';
import { openShop, openQuests, openMail, openPass, openOutfits, openSettings, openSpin, onEconomyChange, passUnclaimed, openAvatars, openWeapons } from './modals.js';
import { growGrass, tickWind, skyline, createParticles, ambient } from '../three/fx.js';
import { portrait } from '../three/portrait.js';
import { sfx } from '../audio.js';

export function mountLobby(ui, go) {
  const scene = new THREE.Scene();
  scene.background = skyTexture('#3b8fdc', '#9fd8ff', '#f4f0c0');
  scene.fog = new THREE.Fog(0xb8e0d0, 18, 60);
  const { w, h: hh } = size();
  const camera = new THREE.PerspectiveCamera(40, w / hh, 0.1, 200);
  camera.position.set(0, 1.75, 5.2); camera.lookAt(0, 1.16, 0);

  scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x56703a, 1.25));
  const sun = new THREE.DirectionalLight(0xfff2d6, 2.6); sun.position.set(4, 9, 6); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5 }); scene.add(sun);
  const rim = new THREE.DirectionalLight(0xffe2a0, 2.4); rim.position.set(-5, 4, -6); scene.add(rim);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), M.tex('dirt', 14)); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const grass = new THREE.Mesh(new THREE.RingGeometry(6, 40, 40), M.tex('grass', 10)); grass.rotation.x = -Math.PI / 2; grass.position.y = 0.01; scene.add(grass);
  // stone pedestal
  const pt = tex('stone').clone(); pt.needsUpdate = true; pt.repeat.set(4, 0.25); const pedM = new THREE.MeshStandardMaterial({ map: pt, roughness: 0.9 });
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.5, 0.35, 32), pedM); ped.position.y = 0.17; ped.receiveShadow = true; ped.castShadow = true; scene.add(ped);
  const pedTop = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.05, 32), M.std(0xe6d3a4)); pedTop.position.y = 0.37; pedTop.receiveShadow = true; scene.add(pedTop);

  skyline(scene, { fog: 0xb8e0d0, tint: 0x4f9a86, sunPos: [30, 48], sunSize: 80 });
  let sd = 11; growGrass(scene, [{ x: -4.6, z: -1.5, w: 5.4, d: 10, top: 0 }, { x: 4.6, z: -1.5, w: 5.4, d: 10, top: 0 }], () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, { max: 1400, density: 12 });
  const fx = createParticles(scene, 80), motes = ambient(fx, 'jungle');
  const t = temple(0.9); t.position.set(-2, 0, -16); scene.add(t);
  const hut = new THREE.Group();
  const hb = new THREE.Mesh(new THREE.BoxGeometry(3, 2.2, 3), M.tex('wood', 1, 0xc08a50)); hb.position.y = 1.6; hut.add(hb);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.8, 4), M.std(0xc9a24a, { flatShading: true })); roof.position.y = 3.6; roof.rotation.y = Math.PI / 4; hut.add(roof);
  for (const x of [-1.2, 1.2]) for (const z of [-1.2, 1.2]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), M.std(0x6d3c16)); s.position.set(x, 0.5, z); hut.add(s); }
  hut.position.set(5.2, 0, -5); hut.rotation.y = -0.6; scene.add(hut);
  for (const [x, z] of [[-3.2, -2.5], [3.6, -1.5]]) { const p = pillar(2.6, x < 0); p.position.set(x, 0, z); scene.add(p); }
  const sways = [];
  for (const [x, z, hg, l] of [[-5.6, -2.5, 5.5, 0.3], [5.4, -0.5, 5, -0.35], [-6.5, -6, 6, 0.15], [7, -8, 6, -0.2], [-1, -9, 5, 0.1]]) { const p = palm(hg, l, x); p.position.set(x, 0, z); scene.add(p); sways.push(p.userData.sway); }
  for (let i = 0; i < 14; i++) { const b = i % 2 ? bush(0.8) : fern(1.3); const s = i % 3 ? 1 : -1; b.position.set(s * (2.6 + Math.random() * 4), 0, -1 - Math.random() * 8); scene.add(b); }
  for (const x of [-2.4, 2.4]) { const tr = torch(false); tr.position.set(x, 0, -1.4); scene.add(tr); }
  const mystery = chest(state.lastChestTs ? 'wood' : 'purple'); mystery.position.set(1.85, 0, 1.2); mystery.rotation.y = -0.5; mystery.scale.setScalar(0.65); scene.add(mystery);
  const clouds = [];
  for (let i = 0; i < 5; i++) { const c = cloudSprite(7); c.position.set(-16 + i * 8, 9 + Math.random() * 3, -30); scene.add(c); clouds.push(c); }

  const rest = (x) => x; // stands in the stance of the equipped weapon
  let hero = rest(createHero(state.outfit)); hero.group.position.y = 0.4; scene.add(hero.group);
  let rotY = 0, dragX = null;
  const swapHero = () => { scene.remove(hero.group); hero = rest(createHero(state.outfit)); hero.group.position.y = 0.4; hero.group.rotation.y = rotY; scene.add(hero.group); updateAvatar(); };

  // show a weapon's whole combo on the pedestal, then go back to the equipped one
  let demo = null; const tryWeapon = (id) => { if (!hero.setWeapon) return; hero.setWeapon(id); demo = { t: 0.35, n: 0, id }; };

  // drag on the stage to spin the hero
  const cv = renderer.domElement;
  const down = (e) => { dragX = e.clientX; };
  const move = (e) => { if (dragX != null) { rotY += (e.clientX - dragX) * 0.012; dragX = e.clientX; } };
  const up = () => { dragX = null; };
  cv.addEventListener('pointerdown', down); window.addEventListener('pointermove', move); window.addEventListener('pointerup', up);

  let chestOpen = 0;
  setView({
    scene, camera,
    update(dt, el) {
      if (demo && (demo.t -= dt) <= 0) { const k = hero.weapon.strikes.length; if (demo.n >= k * 2) { demo = null; hero.setWeapon(state.weapon); } else { const st = hero.attack(); sfx.swing(hero.weapon.key); demo.n++; demo.t = st.dur + (demo.n === k * 2 ? 0.8 : 0.12); } }
      hero.update(dt, 'idle'); tickWind(el); motes(dt, { x: 0, y: 0.5, z: 2 }); fx.update(dt, renderer.domElement.height);
      if (dragX == null) rotY += (0 - rotY) * Math.min(1, dt * 1.5);
      hero.group.rotation.y = rotY;
      sways.forEach((s, i) => (s.rotation.z = Math.sin(el + i) * 0.05));
      clouds.forEach((c) => { c.position.x += dt * 0.5; if (c.position.x > 22) c.position.x = -22; });
      mystery.position.y = chestReadyIn() === 0 ? Math.abs(Math.sin(el * 3)) * 0.12 : 0;
      mystery.userData.open(chestOpen);
      scene.traverse((o) => { if (o.userData.flame) o.userData.flame.scale.y = 1 + Math.sin(el * 17 + o.id) * 0.12; });
    },
    dispose() { cv.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); disposeScene(scene); },
  });

  // ----- UI -----
  const avatar = h('div', { class: 'avatar' });
  const nameEl = h('div', { class: 'nm stroke' }, AVATARS[state.avatar].name);
  const lvl = h('div', { class: 'lv stroke' });
  const xp = bar(0, '', true);
  const coins = counter('coin', state.coins, openShop);
  const gems = counter('gem', state.gems, openShop);
  const spinFree = h('span', { class: 'free stroke' });
  const quest = sideButton('quest', 'QUEST', openQuests);
  const mail = sideButton('mail', 'MAIL', openMail);
  const pass = sideButton('pass', 'PASS', openPass);
  const mainBtn = goldButton('PLAY', () => onMain(), { cls: 'wide' });

  function refresh() {
    coins.set(state.coins); gems.set(state.gems);
    lvl.textContent = `Level ${state.level}`;
    xp.set(state.xp / xpNeeded(), `${state.xp}/${xpNeeded()}`);
    spinFree.textContent = canSpin() ? 'FREE' : 'DONE';
    quest.setBadge(unclaimedQuests()); mail.setBadge(state.mailClaimed ? 0 : 1); pass.setBadge(passUnclaimed());
    const ms = chestReadyIn();
    mainBtn.textContent = ms === 0 ? 'CLAIM CHEST' : 'PLAY';
  }
  onEconomyChange(refresh);

  function onMain() {
    if (chestReadyIn() > 0) { go('map'); return; }
    const reward = { coins: 250 + Math.floor(Math.random() * 6) * 50, gems: Math.random() < 0.5 ? 5 : 0 };
    state.coins += reward.coins; state.gems += reward.gems; state.lastChestTs = Date.now(); save();
    sfx.reward();
    let k = 0; const iv = setInterval(() => { k += 0.08; chestOpen = Math.min(1, k); if (k > 2.2) { chestOpen = 0; clearInterval(iv); } }, 30);
    toast(`Chest: +${reward.coins} coins${reward.gems ? ` +${reward.gems} gems` : ''}`);
    refresh();
  }

  const ss = h('div', { class: 'screen' },
    h('div', { class: 'topbar' },
      h('div', {}, h('div', { class: 'profile' }, avatar, h('div', {}, nameEl, lvl)), h('div', { class: 'xpbar' }, xp.el)),
      h('div', { style: { marginLeft: 'auto', display: 'flex', flexDirection: 'column', gap: '6px', alignItems: 'flex-end' } }, h('div', { class: 'row', style: { gap: '6px' } }, coins.el, gems.el))),
    h('div', { class: 'spin-chip', style: { right: 'calc(12px + var(--safe-right))', top: '56px' }, onClick: () => { sfx.click(); openSpin(); } },
      icon('wheel'), h('div', {}, h('div', { class: 'stroke', style: { fontSize: '13px' } }, 'DAILY SPIN'), spinFree)),
    h('div', { class: 'side-col two', style: { left: 'calc(12px + var(--safe-left))', top: '92px' } }, sideButton('shop', 'SHOP', openShop).el, quest.el, pass.el, sideButton('axe', 'WEAPONS', () => openWeapons(() => hero.setWeapon && hero.setWeapon(state.weapon), tryWeapon)).el),
    h('div', { class: 'side-col', style: { right: 'calc(12px + var(--safe-right))', top: '112px' } }, mail.el, sideButton('friend', 'HEROES', () => openAvatars(swapHero)).el, sideButton('bag', 'OUTFITS', () => openOutfits(swapHero)).el),
    h('button', { class: 'arrow-btn', style: { left: '29%', top: '46%' }, html: icon('arrowL').outerHTML, onClick: () => cycle(-1) }),
    h('button', { class: 'arrow-btn', style: { right: '29%', top: '46%' }, html: icon('arrowR').outerHTML, onClick: () => cycle(1) }),
    h('div', { style: { position: 'absolute', right: 'calc(12px + var(--safe-right))', width: '210px', bottom: '14px' } }, mainBtn),
    navBar('lobby', (k) => {
      if (k === 'map') go('map'); else if (k === 'shop') openShop(); else if (k === 'bag') openOutfits(swapHero); else if (k === 'more') openSettings();
    }));
  ss.querySelector('.spin-chip svg').style.cssText = 'width:40px;height:40px';
  ui.append(ss);
  refresh();
  const iv = setInterval(refresh, 1000);

  function cycle(d) {
    sfx.click();
    state.avatar = (state.avatar + d + AVATARS.length) % AVATARS.length; save();
    toast(`${AVATARS[state.avatar].name}: ${AVATARS[state.avatar].title}`);
    swapHero();
  }

  // Render the hero's head into the avatar badge.
  function updateAvatar() { avatar.innerHTML = ''; avatar.append(portrait(state.avatar, state.outfit, 96)); nameEl.textContent = AVATARS[state.avatar].name; }
  updateAvatar();
  return () => { clearInterval(iv); onEconomyChange(() => {}); };
}
