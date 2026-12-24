// Player progress, economy and persistence (localStorage, works in the Android WebView too).
const KEY = 'sunstone-quest-save-v1';
export const ENERGY_MAX = 30;
export const ENERGY_COST = 5;
export const ENERGY_REGEN_MS = 4 * 60 * 1000;
export const CHEST_COOLDOWN_MS = 4 * 60 * 60 * 1000;

export const ISLANDS = [
  { id: 0, name: 'SUNSTONE ISLE', theme: 'sand' },
  { id: 1, name: 'EMERALD JUNGLE', theme: 'jungle' },
  { id: 2, name: 'PIRATE BAY', theme: 'pirate' },
  { id: 3, name: 'VOLCANO KEEP', theme: 'volcano' },
  { id: 4, name: 'FROST PEAKS', theme: 'frost' },
  { id: 5, name: 'AUTUMN WOODS', theme: 'autumn' },
  { id: 6, name: 'CRYSTAL CAVES', theme: 'crystal' },
  { id: 7, name: 'SUNSET DESERT', theme: 'desert' },
  { id: 8, name: 'MOONLIT SWAMP', theme: 'swamp' },
  { id: 9, name: 'SKY TEMPLE', theme: 'sky' },
];

// The campaign: 10 worlds x 10 stages.
export const PER_WORLD = 10, STAGES = ISLANDS.length * PER_WORLD;
const zeros = () => Array(STAGES).fill(0);

export const AVATARS = [
  { id: 0, name: 'Kai', title: 'The Trailblazer', skin: 0xe8a77a, hair: 0x5a3418, eyes: 0x6b3a12, style: 'spiky', accent: 0xe8392f },
  { id: 1, name: 'Lina', title: 'The Climber', skin: 0xf2c4a0, hair: 0x9a3b1a, eyes: 0x2f6e3a, style: 'ponytail', accent: 0xffd23f },
  { id: 2, name: 'Zuri', title: 'The Relic Hunter', skin: 0x8a5a3c, hair: 0x1e1410, eyes: 0x3a2010, style: 'puffs', accent: 0x3fae2a },
  { id: 3, name: 'Rafi', title: 'The Cartographer', skin: 0xc98b62, hair: 0x241a14, eyes: 0x3a2618, style: 'hat', accent: 0xe8392f },
  { id: 4, name: 'Mika', title: 'The Swift', skin: 0xf6d6bc, hair: 0xe8c060, eyes: 0x2b5fa8, style: 'bob', accent: 0xa855f7 },
];

export const OUTFITS = [
  { id: 0, name: 'Jungle Scout', tunic: '#3f8f3a', band: '#2f9a3a', accent: '#e8392f', price: 0 },
  { id: 1, name: 'Desert Nomad', tunic: '#d9a441', band: '#c0392b', accent: '#2b6cb0', price: 1500 },
  { id: 2, name: 'Ocean Raider', tunic: '#2b6cb0', band: '#f2c230', accent: '#ffffff', price: 60, gemPrice: true },
  { id: 3, name: 'Lava Warden', tunic: '#8e2b1a', band: '#ff8c1a', accent: '#ffd23f', price: 4000 },
  { id: 4, name: 'Frost Ranger', tunic: '#e9f2fb', band: '#3aa0d8', accent: '#3f6fb0', price: 120, gemPrice: true },
];

const today = () => new Date().toISOString().slice(0, 10);

function fresh() {
  return {
    name: 'Explorer', xp: 0, level: 1, coins: 500, gems: 20,
    energy: ENERGY_MAX, energyTs: Date.now(),
    stars: zeros(), best: zeros(), freeWorlds: 0,
    outfits: [0], outfit: 0, avatar: 0, weapons: [0, 1, 2], weapon: 0,
    endless: { level: 1, best: 0, cleared: 0, salt: Math.floor(Math.random() * 1e9), seeds: {}, sigs: [] },
    lastSpinDay: '', lastChestTs: 0, mailClaimed: false,
    quests: { day: today(), coins: 0, enemies: 0, wins: 0, claimed: [] },
    settings: { sound: true, music: true, quality: 'auto' },
    totalCoins: 0,
  };
}

export const state = load();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(Object.assign(fresh(), JSON.parse(raw)));
  } catch (e) { /* storage blocked: play without saving */ }
  return fresh();
}

// Saves from the 5-island version: each island becomes the first stage of its world, and worlds already open stay open.
function migrate(s) {
  if (s.stars.length === STAGES) return s;
  const stars = zeros(), best = zeros(); let free = 0;
  s.stars.forEach((v, i) => { stars[i * PER_WORLD] = v; best[i * PER_WORLD] = (s.best && s.best[i]) || 0; if (v > 0) free = Math.min(ISLANDS.length - 1, i + 1); });
  return Object.assign(s, { stars, best, freeWorlds: free });
}

export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
}

export function tickEnergy() {
  const now = Date.now();
  if (state.energy >= ENERGY_MAX) { state.energyTs = now; return 0; }
  const gained = Math.floor((now - state.energyTs) / ENERGY_REGEN_MS);
  if (gained > 0) {
    state.energy = Math.min(ENERGY_MAX, state.energy + gained);
    state.energyTs += gained * ENERGY_REGEN_MS;
    save();
  }
  return state.energy >= ENERGY_MAX ? 0 : ENERGY_REGEN_MS - (now - state.energyTs);
}

export function xpNeeded(level = state.level) { return 300 + level * 150; }
export function addXp(n) {
  state.xp += n;
  let ups = 0;
  while (state.xp >= xpNeeded()) { state.xp -= xpNeeded(); state.level++; ups++; state.gems += 10; }
  save();
  return ups;
}

export function questsToday() {
  if (state.quests.day !== today()) state.quests = { day: today(), coins: 0, enemies: 0, wins: 0, claimed: [] };
  return state.quests;
}

export const QUEST_DEFS = [
  { id: 'coins', text: 'Collect 150 coins in stages', goal: 150, reward: { coins: 300 } },
  { id: 'enemies', text: 'Defeat 8 jungle creatures', goal: 8, reward: { gems: 10 } },
  { id: 'wins', text: 'Complete 3 stages', goal: 3, reward: { coins: 500, gems: 5 } },
];

export function unclaimedQuests() {
  const q = questsToday();
  return QUEST_DEFS.filter((d) => q[d.id] >= d.goal && !q.claimed.includes(d.id)).length;
}

export function totalStars() { return state.stars.reduce((a, b) => a + b, 0); }
export function stageUnlocked(s) { return s === 0 || state.stars[s] > 0 || state.stars[s - 1] > 0 || (s % PER_WORLD === 0 && s / PER_WORLD <= state.freeWorlds); }
export function islandUnlocked(i) { return stageUnlocked(i * PER_WORLD); }
export function worldStars(i) { return state.stars.slice(i * PER_WORLD, (i + 1) * PER_WORLD).reduce((a, b) => a + b, 0); }
export function canSpin() { return state.lastSpinDay !== today(); }
export function markSpun() { state.lastSpinDay = today(); save(); }
export function chestReadyIn() { return Math.max(0, state.lastChestTs + CHEST_COOLDOWN_MS - Date.now()); }

export function resetSave() { localStorage.removeItem(KEY); location.reload(); }
