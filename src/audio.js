// Sound effects are synthesized with WebAudio; the music is a set of loops in public/audio.
let ctx = null, master = null, musicGain = null;
const settings = { sound: true, music: true };

export function setAudioSettings(s) {
  Object.assign(settings, s);
  if (musicGain) musicGain.gain.value = settings.music ? 0.75 : 0;
}

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -6; lim.ratio.value = 12; lim.attack.value = 0.003; lim.release.value = 0.15; master.connect(lim); lim.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = settings.music ? 0.75 : 0; musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, dest } = {}) {
  if (!settings.sound && !dest) return;
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, { vol = 0.25, freq = 1200, delay = 0 } = {}) {
  if (!settings.sound) return;
  const c = ensure(); if (!c) return;
  const t = c.currentTime + delay;
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
  const d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = c.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}

export const sfx = {
  unlock: () => ensure(),
  click: () => tone(660, 0.07, { type: 'triangle', vol: 0.18 }),
  coin: () => { tone(988, 0.08, { type: 'square', vol: 0.09 }); tone(1319, 0.16, { type: 'square', vol: 0.09, delay: 0.06 }); },
  gem: () => [1047, 1319, 1568, 2093].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.14, delay: i * 0.05 })),
  relic: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.16, delay: i * 0.07 })),
  jump: () => tone(300, 0.18, { type: 'square', vol: 0.08, slide: 400 }),
  land: () => noise(0.08, { vol: 0.15, freq: 500 }),
  swing: (k) => { const heavy = k === 'hammer' || k === 'axe'; noise(heavy ? 0.24 : 0.14, { vol: 0.24, freq: heavy ? 1100 : 3200 }); if (k === 'sword' || k === 'daggers') tone(2100, 0.12, { type: 'triangle', vol: 0.05, slide: 900 }); },
  slam: () => { tone(95, 0.45, { type: 'sine', vol: 0.55, slide: -60 }); noise(0.35, { vol: 0.4, freq: 500 }); },
  draw: () => tone(150, 0.26, { type: 'sawtooth', vol: 0.03, slide: 110 }),
  arrow: () => { tone(520, 0.12, { type: 'triangle', vol: 0.18, slide: -330 }); noise(0.16, { vol: 0.16, freq: 4200 }); },
  equip: () => { tone(1500, 0.07, { type: 'triangle', vol: 0.12, slide: 700 }); tone(2300, 0.14, { type: 'triangle', vol: 0.08, delay: 0.05 }); },
  hiss: (k) => { // each enemy warns with its own voice before it strikes
    if (k === 'golem') { tone(70, 0.4, { type: 'sawtooth', vol: 0.12, slide: 30 }); noise(0.35, { vol: 0.16, freq: 420 }); }
    else if (k === 'mummy') tone(150, 0.45, { type: 'sawtooth', vol: 0.07, slide: -55 });
    else if (k === 'mask') { tone(520, 0.35, { type: 'triangle', vol: 0.09, slide: 380 }); tone(545, 0.35, { type: 'triangle', vol: 0.07, slide: 360 }); }
    else if (k === 'guard') { noise(0.2, { vol: 0.14, freq: 1500 }); tone(880, 0.16, { type: 'triangle', vol: 0.06, slide: -200 }); }
    else for (let i = 0; i < 5; i++) tone(1300 + (i * 397) % 700, 0.035, { type: 'triangle', vol: 0.13, delay: i * 0.05 }); // rattling bones
  },
  hit: (heavy) => { if (heavy) tone(110, 0.22, { type: 'sine', vol: 0.4, slide: -60 }); tone(180, 0.15, { type: 'sawtooth', vol: 0.15, slide: -100 }); noise(0.1, { vol: 0.2, freq: 900 }); },
  hurt: () => { tone(420, 0.25, { type: 'square', vol: 0.12, slide: -260 }); },
  enemyDie: () => { tone(500, 0.2, { type: 'triangle', vol: 0.15, slide: -350 }); noise(0.15, { vol: 0.15 }); },
  lever: () => { noise(0.12, { vol: 0.25, freq: 700 }); tone(220, 0.12, { type: 'square', vol: 0.08, delay: 0.08 }); },
  gate: () => { noise(0.9, { vol: 0.3, freq: 300 }); },
  checkpoint: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.2, { type: 'triangle', vol: 0.15, delay: i * 0.08 })),
  win: () => [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.28, { type: 'triangle', vol: 0.18, delay: i * 0.11 })),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, { type: 'triangle', vol: 0.16, delay: i * 0.16 })),
  splash: () => noise(0.5, { vol: 0.35, freq: 1500 }),
  spin: () => { for (let i = 0; i < 18; i++) tone(900, 0.03, { type: 'square', vol: 0.05, delay: i * (0.06 + i * 0.012) }); },
  reward: () => [880, 1109, 1319, 1760].forEach((f, i) => tone(f, 0.22, { type: 'triangle', vol: 0.16, delay: i * 0.07 })),
};

// ---------- war music ----------
// Orchestral loops made by tools/music/build.py. Every stage theme has two stems started together: 'march' always
// plays and 'battle' (fast drums, snare, brass) fades in when enemies are near: see setBattle().
const LOOP = { calm: 40, 'jungle-march': 22.857143, 'jungle-battle': 22.857143, 'volcano-march': 21.818182, 'volcano-battle': 21.818182, 'frost-march': 24, 'frost-battle': 24 }, PAD = 0.25;
const files = {}; let playing = [], battleGain = null, lastMusic = null, token = 0, battleNow = -1;
const load = (n) => (files[n] ||= fetch(`./audio/${n}.mp3`).then((r) => { if (!r.ok) throw new Error(n); return r.arrayBuffer(); }).then((b) => ensure().decodeAudioData(b)).catch((e) => { delete files[n]; throw e; }));

export function resumeMusic() { if (lastMusic && !playing.length) playMusic(...lastMusic); }
/** mode 'war' = the marching score of a stage; otherwise the calm theme of the menus */
export async function playMusic(mood = 'jungle', root = 220, mode = 'calm') {
  const key = mode === 'war' ? (LOOP[mood + '-march'] ? mood : 'jungle') : 'calm';
  if (playing.length && playing.key === key) { setBattle(0); lastMusic = [mood, root, mode]; return; } // already on: do not restart it
  stopMusic(); lastMusic = [mood, root, mode]; const my = token, c = ensure(); if (!c) return;
  const names = key === 'calm' ? ['calm'] : [key + '-march', key + '-battle']; let bufs; try { bufs = await Promise.all(names.map(load)); } catch { return; }
  if (my !== token) return; // the player moved on while it was loading
  const t = c.currentTime + 0.08; battleNow = -1;
  playing = bufs.map((b, i) => {
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = PAD; s.loopEnd = PAD + LOOP[names[i]]; s.connect(g); g.connect(musicGain);
    g.gain.setValueAtTime(0.0001, t); if (i === 0) g.gain.linearRampToValueAtTime(1, t + 0.5); else battleGain = g; s.start(t, PAD); return { s, g };
  }); playing.key = key;
}
/** 0 = no danger, 1 = in the middle of a fight */
export function setBattle(x) {
  if (!battleGain || !ctx) return; const v = Math.round(Math.max(0, Math.min(1, x)) * 10) / 10; if (v === battleNow) return;
  const up = v > battleNow; battleNow = v; battleGain.gain.cancelScheduledValues(ctx.currentTime); battleGain.gain.setTargetAtTime(v * 0.9 + 0.0001, ctx.currentTime, up ? 0.35 : 1.6); // rises fast, calms down slowly
}
export function stopMusic() { token++; if (ctx) for (const p of playing) { p.g.gain.cancelScheduledValues(ctx.currentTime); p.g.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.12); p.s.stop(ctx.currentTime + 0.7); } playing = []; battleGain = null; }
