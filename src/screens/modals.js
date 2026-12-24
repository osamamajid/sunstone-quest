// Feature popups shared by the lobby and the map: shop, quests, mail, star pass, outfits, settings, daily spin.
import { h, modal, closeModal, goldButton, greenButton, toast, bar, fmt } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { AVATARS, state, save, ENERGY_MAX, OUTFITS, QUEST_DEFS, questsToday, totalStars, canSpin, markSpun, resetSave } from '../state.js';
import { sfx, setAudioSettings } from '../audio.js';
import { WEAPONS } from '../three/weapons.js';
import { portrait } from '../three/portrait.js';

let refresh = () => {};
export function onEconomyChange(fn) { refresh = fn; }
const changed = () => { save(); refresh(); };

function give(r) {
  if (r.coins) state.coins += r.coins;
  if (r.gems) state.gems += r.gems;
  if (r.energy) state.energy = Math.min(ENERGY_MAX + 30, state.energy + r.energy);
  sfx.reward(); changed();
}
const rewardText = (r) => [r.coins && `${fmt(r.coins)} coins`, r.gems && `${r.gems} gems`, r.energy && `${r.energy} energy`].filter(Boolean).join(' + ');

export function openShop() {
  const items = [
    { ic: 'heart', name: 'Full Energy', sub: `Refill to ${ENERGY_MAX}`, cost: 20, gem: true, buy: () => { state.energy = Math.max(state.energy, ENERGY_MAX); } },
    { ic: 'coin', name: '1,000 Coins', sub: 'Pouch of gold', cost: 15, gem: true, buy: () => { state.coins += 1000; } },
    { ic: 'coin', name: '5,000 Coins', sub: 'Treasure sack', cost: 60, gem: true, buy: () => { state.coins += 5000; } },
    { ic: 'gem', name: '10 Gems', sub: 'Trade coins for gems', cost: 2000, gem: false, buy: () => { state.gems += 10; } },
  ];
  modal('SHOP', h('div', {}, items.map((it) => {
    const can = (it.gem ? state.gems : state.coins) >= it.cost;
    return h('div', { class: 'list-item' }, icon(it.ic, ''), h('div', { class: 'grow' }, h('div', {}, it.name), h('div', { class: 'sub' }, it.sub)),
      greenButton(h('span', { class: 'row', style: { gap: '4px' } }, icon(it.gem ? 'gem' : 'coin'), fmt(it.cost)), () => {
        if ((it.gem ? state.gems : state.coins) < it.cost) { toast(it.gem ? 'Not enough gems' : 'Not enough coins'); return; }
        if (it.gem) state.gems -= it.cost; else state.coins -= it.cost;
        it.buy(); sfx.reward(); changed(); toast(`Bought ${it.name}!`); openShop();
      }, can ? '' : 'dim'));
  }), h('div', { class: 'sub tiny', style: { textAlign: 'center', marginTop: '6px', color: '#b9cbe6' } }, 'All items are bought with in-game currency only.')));
  document.querySelectorAll('.modal .list-item svg:first-child').forEach((s) => { s.style.width = '40px'; s.style.height = '40px'; });
  document.querySelectorAll('.modal .btn-green svg').forEach((s) => { s.style.width = '20px'; s.style.height = '20px'; });
}

export function openQuests() {
  const q = questsToday();
  modal('DAILY QUESTS', h('div', {}, QUEST_DEFS.map((d) => {
    const prog = Math.min(d.goal, q[d.id]); const done = prog >= d.goal; const claimed = q.claimed.includes(d.id);
    const b = bar(prog / d.goal, `${prog}/${d.goal}`);
    return h('div', { class: 'list-item' }, icon('quest'), h('div', { class: 'grow' }, h('div', { style: { fontSize: '14px' } }, d.text), h('div', { class: 'sub' }, 'Reward: ' + rewardText(d.reward)), b.el),
      claimed ? h('span', { class: 'sub' }, '✔ Done') : greenButton('CLAIM', () => { if (!done) { toast('Keep exploring!'); return; } q.claimed.push(d.id); give(d.reward); toast(rewardText(d.reward)); openQuests(); }));
  }), h('div', { class: 'sub tiny', style: { textAlign: 'center', color: '#b9cbe6', marginTop: '4px' } }, 'New quests every day.')));
  styleIcons();
}

export function openMail() {
  const r = { coins: 1000, gems: 50 };
  modal('MAIL', h('div', {},
    h('div', { class: 'list-item' }, icon('mail'), h('div', { class: 'grow' }, h('div', {}, 'Welcome, Explorer!'), h('div', { class: 'sub' }, 'A gift to start your quest: ' + rewardText(r))),
      state.mailClaimed ? h('span', { class: 'sub' }, '✔ Claimed') : greenButton('CLAIM', () => { state.mailClaimed = true; give(r); toast(rewardText(r)); openMail(); })),
    h('div', { class: 'list-item' }, icon('info'), h('div', { class: 'grow' }, h('div', {}, 'How to play'),
      h('div', { class: 'sub' }, 'Joystick to run • Green button to jump • Red button to attack and pull levers • Small blue button to change weapon. Hold forward on vines to climb.')))));
  styleIcons();
}

export const PASS_TIERS = [
  { stars: 1, reward: { coins: 300 } }, { stars: 3, reward: { gems: 15 } }, { stars: 6, reward: { coins: 1500 } },
  { stars: 9, reward: { gems: 30 } }, { stars: 12, reward: { coins: 3000, gems: 20 } }, { stars: 15, reward: { gems: 100 } },
  { stars: 30, reward: { coins: 4000 } }, { stars: 60, reward: { gems: 120 } }, { stars: 100, reward: { coins: 8000, gems: 60 } }, { stars: 150, reward: { gems: 200 } }, { stars: 220, reward: { coins: 15000, gems: 150 } }, { stars: 300, reward: { gems: 500 } },
];
export function passUnclaimed() { state.passClaimed = state.passClaimed || []; return PASS_TIERS.filter((t, i) => totalStars() >= t.stars && !state.passClaimed.includes(i)).length; }
export function openPass() {
  state.passClaimed = state.passClaimed || [];
  const ts = totalStars();
  modal('STAR PASS', h('div', {},
    h('div', { style: { textAlign: 'center', marginBottom: '6px' } }, `You have ${ts} / 300 stars`),
    PASS_TIERS.map((t, i) => {
      const got = state.passClaimed.includes(i), ok = ts >= t.stars;
      return h('div', { class: 'list-item' }, h('div', { class: 'row', style: { gap: '2px', width: '52px' } }, icon('star'), h('span', {}, t.stars)),
        h('div', { class: 'grow' }, rewardText(t.reward)),
        got ? h('span', { class: 'sub' }, '✔') : greenButton(ok ? 'CLAIM' : 'LOCKED', () => { if (!ok) return; state.passClaimed.push(i); give(t.reward); toast(rewardText(t.reward)); openPass(); }));
    })));
  styleIcons(26);
}

export function openOutfits(onEquip) {
  modal('OUTFITS', h('div', {}, OUTFITS.map((o) => {
    const own = state.outfits.includes(o.id), eq = state.outfit === o.id;
    const sw = h('div', { style: { width: '40px', height: '40px', borderRadius: '10px', border: '2px solid #fff', background: `linear-gradient(${o.band} 0 30%, ${o.tunic} 30% 70%, ${o.accent} 70%)` } });
    let btn;
    if (eq) btn = h('span', { class: 'sub' }, 'EQUIPPED');
    else if (own) btn = greenButton('WEAR', () => { state.outfit = o.id; changed(); onEquip && onEquip(); openOutfits(onEquip); });
    else btn = greenButton(h('span', { class: 'row', style: { gap: '4px' } }, icon(o.gemPrice ? 'gem' : 'coin'), fmt(o.price)), () => {
      const have = o.gemPrice ? state.gems : state.coins;
      if (have < o.price) { toast(o.gemPrice ? 'Not enough gems' : 'Not enough coins'); return; }
      if (o.gemPrice) state.gems -= o.price; else state.coins -= o.price;
      state.outfits.push(o.id); state.outfit = o.id; sfx.reward(); changed(); onEquip && onEquip(); toast(`${o.name} unlocked!`); openOutfits(onEquip);
    });
    return h('div', { class: 'list-item' }, sw, h('div', { class: 'grow' }, o.name), btn);
  })));
  document.querySelectorAll('.modal .btn-green svg').forEach((s) => { s.style.width = '20px'; s.style.height = '20px'; });
}

export function openWeapons(onEquip, onTry) {
  modal('WEAPONS', h('div', { style: { maxHeight: '64vh', overflowY: 'auto' } }, WEAPONS.map((w) => {
    const own = state.weapons.includes(w.id), eq = state.weapon === w.id; let btn;
    if (eq) btn = h('span', { class: 'sub' }, 'EQUIPPED');
    else if (own) btn = greenButton('USE', (e) => { state.weapon = w.id; sfx.equip(); changed(); onEquip && onEquip(); openWeapons(onEquip, onTry); });
    else btn = greenButton(h('span', { class: 'row', style: { gap: '4px' } }, icon(w.gemPrice ? 'gem' : 'coin'), fmt(w.price)), () => {
      if ((w.gemPrice ? state.gems : state.coins) < w.price) { toast(w.gemPrice ? 'Not enough gems' : 'Not enough coins'); return; }
      if (w.gemPrice) state.gems -= w.price; else state.coins -= w.price;
      state.weapons.push(w.id); state.weapon = w.id; sfx.reward(); changed(); onEquip && onEquip(); toast(`${w.name} unlocked!`); openWeapons(onEquip, onTry);
    });
    return h('div', { class: `list-item weapon-item ${eq ? 'on' : ''}` }, icon(w.icon), h('div', { class: 'grow', onClick: () => { closeModal(); onTry && onTry(w.id); } }, h('div', {}, w.name), h('div', { class: 'sub' }, w.info), h('div', { class: 'sub', style: { color: '#ffd84a' } }, '▶ Tap to preview')), btn);
  })));
  styleIcons(40); document.querySelectorAll('.modal .btn-green svg').forEach((s) => { s.style.width = '20px'; s.style.height = '20px'; });
}

export function openAvatars(onPick) {
  modal('CHOOSE YOUR HERO', h('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0,1fr))', gap: '10px', maxHeight: '62vh', overflowY: 'auto', padding: '2px' } },
    AVATARS.map((a) => {
      const sel = state.avatar === a.id;
      const pic = h('div', { style: { width: '100%', aspectRatio: '1', borderRadius: '12px', overflow: 'hidden', border: `3px solid ${sel ? '#ffd23f' : 'rgba(255,255,255,.25)'}` } }, portrait(a.id, state.outfit, 128));
      return h('button', { class: 'panel', style: { padding: '8px', cursor: 'pointer', color: '#fff', fontFamily: 'inherit', textAlign: 'center' }, onClick: () => { sfx.click(); state.avatar = a.id; save(); onPick && onPick(); openAvatars(onPick); } },
        pic, h('div', { class: 'stroke', style: { marginTop: '6px', fontSize: '16px' } }, a.name), h('div', { class: 'sub', style: { fontSize: '11px', color: sel ? '#ffd23f' : '#b9cbe6' } }, sel ? 'SELECTED' : a.title));
    })));
}

export function openSettings() {
  const tog = (key, label) => greenButton(`${label}: ${state.settings[key] ? 'ON' : 'OFF'}`, () => { state.settings[key] = !state.settings[key]; setAudioSettings(state.settings); save(); openSettings(); });
  modal('SETTINGS', h('div', { style: { display: 'grid', gap: '10px' } },
    tog('sound', 'SOUND'), tog('music', 'MUSIC'),
    h('div', { class: 'list-item' }, h('div', { class: 'grow sub' }, 'Sunstone Quest: Jungle Relics v1.0. Your progress is saved on this device only. The game collects no personal data.')),
    greenButton('RESET PROGRESS', () => {
      modal('RESET?', h('div', { style: { textAlign: 'center' } }, h('p', {}, 'This deletes all stars, coins and outfits on this device.'),
        goldButton('YES, RESET', () => resetSave(), { cls: 'wide' })));
    })));
}

const WHEEL = [{ coins: 200 }, { gems: 5 }, { coins: 500 }, { energy: 10 }, { coins: 1000 }, { gems: 15 }, { coins: 300 }, { gems: 25 }];
const WHEEL_COL = ['#e8392f', '#3f6fb0', '#3fae2a', '#a855f7', '#e8392f', '#3f6fb0', '#3fae2a', '#a855f7'];
export function openSpin() {
  const n = WHEEL.length, seg = 360 / n;
  const grad = WHEEL_COL.map((c, i) => `${c} ${i * seg}deg ${(i + 1) * seg}deg`).join(',');
  const wheel = h('div', { class: 'wheel', style: { background: `conic-gradient(${grad})` } },
    WHEEL.map((r, i) => h('div', { class: 'seg stroke', style: { transform: `rotate(${i * seg + seg / 2 - 90}deg) translate(58px, -9px)` } }, r.coins ? fmt(r.coins) : r.gems ? `${r.gems}💎` : `${r.energy}⚡`)));
  const hub = h('div', { style: { position: 'absolute', left: '50%', top: '50%', width: '54px', height: '54px', margin: '-27px', borderRadius: '50%', background: 'radial-gradient(#fff1a6,#f2a400)', border: '4px solid #6b3500', zIndex: 1 } });
  const ready = canSpin();
  let spun = false;
  const btn = goldButton(ready ? 'SPIN!' : 'COME BACK TOMORROW', () => {
    if (!canSpin() || spun) return;
    spun = true; btn.disabled = true;
    const pick = Math.floor(Math.random() * n);
    const target = 360 * 6 + (360 - (pick * seg + seg / 2));
    wheel.style.transform = `rotate(${target}deg)`; sfx.spin(); markSpun();
    setTimeout(() => { give(WHEEL[pick]); toast('You won ' + rewardText(WHEEL[pick]) + '!'); btn.textContent = 'COME BACK TOMORROW'; }, 4100);
  }, { cls: 'wide' });
  btn.disabled = !ready;
  modal('DAILY SPIN', h('div', {}, h('div', { class: 'wheel-wrap' }, h('div', { class: 'wheel-pin' }), wheel, hub), btn));
}

function styleIcons(px = 38) { document.querySelectorAll('.modal .list-item > svg').forEach((s) => { s.style.width = px + 'px'; s.style.height = px + 'px'; s.style.flex = 'none'; }); document.querySelectorAll('.modal .row svg').forEach((s) => { s.style.width = '24px'; s.style.height = '24px'; }); }
export { closeModal };
