// All sound is synthesized with WebAudio: no audio files to ship or license.
let ctx = null, master = null, musicGain = null, musicTimer = null;
const settings = { sound: true, music: true };

export function setAudioSettings(s) {
  Object.assign(settings, s);
  if (musicGain) musicGain.gain.value = settings.music ? 0.16 : 0;
}

function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = settings.music ? 0.16 : 0; musicGain.connect(master);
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
  swing: () => noise(0.15, { vol: 0.2, freq: 2500 }),
  hit: () => { tone(180, 0.15, { type: 'sawtooth', vol: 0.15, slide: -100 }); noise(0.1, { vol: 0.2, freq: 900 }); },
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

// Light marimba-style jungle loop.
const SCALES = { jungle: [0, 3, 5, 7, 10], frost: [0, 2, 3, 7, 8], volcano: [0, 1, 5, 7, 8] };
let lastMusic = null;
export function resumeMusic() { if (lastMusic && !musicTimer) playMusic(...lastMusic); }
export function playMusic(mood = 'jungle', root = 220) {
  stopMusic(); lastMusic = [mood, root];
  const c = ensure(); if (!c) return;
  const sc = SCALES[mood] || SCALES.jungle;
  let step = 0;
  const pattern = [0, 2, 4, 2, 3, 1, 4, 0, 0, 2, 4, 3, 1, 2, 0, 4];
  musicTimer = setInterval(() => {
    if (!settings.music) return;
    const deg = pattern[step % pattern.length];
    const oct = step % 8 === 0 ? 0.5 : 1;
    const f = root * oct * Math.pow(2, sc[deg] / 12);
    tone(f, 0.35, { type: 'triangle', vol: 0.5, dest: musicGain });
    if (step % 4 === 0) tone(root / 2, 0.5, { type: 'sine', vol: 0.6, dest: musicGain });
    if (step % 2 === 1) tone(2400, 0.03, { type: 'square', vol: 0.05, dest: musicGain });
    step++;
  }, 230);
}
export function stopMusic() { if (musicTimer) clearInterval(musicTimer); musicTimer = null; }
