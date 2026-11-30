import * as THREE from 'three';

// Procedural canvas textures and a shared material cache, so every scene
// draws from the same palette and nothing has to be downloaded.
const cache = new Map();

function canvasTex(w, h, draw, { repeat = 1, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let seed = 1234;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

function speckle(g, w, h, colors, n, rmin, rmax) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[Math.floor(rnd() * colors.length)];
    g.globalAlpha = 0.25 + rnd() * 0.5;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rmin + rnd() * (rmax - rmin), 0, Math.PI * 2); g.fill();
  }
  g.globalAlpha = 1;
}

export const textures = {
  stone: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#8b8a72'; g.fillRect(0, 0, w, h);
    const rows = 4;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * 32;
      for (let x = -64; x < w; x += 64) {
        const sh = 120 + Math.floor(rnd() * 40);
        g.fillStyle = `rgb(${sh},${sh - 4},${sh - 30})`;
        g.fillRect(x + off + 3, r * 64 + 3, 58, 58);
      }
    }
    speckle(g, w, h, ['#5c5a45', '#a7a58a', '#6d7a3a'], 400, 1, 4);
    speckle(g, w, h, ['#4f8a2e', '#6fae3a'], 50, 4, 12); // moss
    g.strokeStyle = 'rgba(40,38,25,.6)'; g.lineWidth = 4;
    for (let r = 0; r <= rows; r++) { g.beginPath(); g.moveTo(0, r * 64); g.lineTo(w, r * 64); g.stroke(); }
  }),
  sand: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#e8c98a'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#d4b06c', '#f5dca5', '#c9a35e'], 900, 1, 3);
  }),
  grass: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#5fae3a'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#4e9a2e', '#77c447', '#3f8a26', '#8fd458'], 1100, 1, 5);
  }),
  dirt: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#b88a55'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#9c7041', '#cfa36d', '#8a6236'], 900, 1, 4);
    for (let i = 0; i < 30; i++) { g.fillStyle = '#a8a08a'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 6 + rnd() * 10, 4 + rnd() * 6, rnd() * 3, 0, 7); g.fill(); }
  }),
  wood: () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9a5b2a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(${60 + rnd() * 40},${30 + rnd() * 20},10,${0.2 + rnd() * 0.3})`; g.fillRect(0, y, w, 2); }
    g.fillStyle = 'rgba(40,20,5,.7)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h);
  }),
  snow: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#eef5fb'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#d5e4f2', '#ffffff', '#c3d8ec'], 700, 1, 4);
  }),
  basalt: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#3d3434'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#2a2323', '#544848', '#6a3a2a'], 900, 1, 5);
    g.strokeStyle = 'rgba(255,120,30,.55)'; g.lineWidth = 2;
    for (let i = 0; i < 10; i++) { g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (rnd() - .5) * 60; y += (rnd() - .5) * 60; g.lineTo(x, y); } g.stroke(); }
  }),
  tunic: (base = '#3f8f3a', band = '#e8392f', accent = '#ffd23f') => canvasTex(256, 128, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    g.fillStyle = band; g.fillRect(0, 44, w, 40);
    g.fillStyle = accent;
    for (let x = 0; x < w; x += 24) { g.beginPath(); g.moveTo(x, 64); g.lineTo(x + 12, 50); g.lineTo(x + 24, 64); g.lineTo(x + 12, 78); g.closePath(); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, 40, w, 4); g.fillRect(0, 84, w, 4);
    g.fillStyle = accent; for (let x = 6; x < w; x += 16) { g.fillRect(x, 18, 6, 6); g.fillRect(x + 4, 104, 6, 6); }
  }, { repeat: 1 }),
  band: (c1 = '#2f9a3a', c2 = '#e8392f', c3 = '#ffd23f') => canvasTex(128, 32, (g, w, h) => {
    g.fillStyle = c1; g.fillRect(0, 0, w, h); g.fillStyle = c2; g.fillRect(0, 11, w, 10);
    g.fillStyle = c3; for (let x = 0; x < w; x += 12) { g.fillRect(x, 14, 5, 4); }
  }),
  leaf: () => canvasTex(128, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const grad = g.createLinearGradient(0, 0, w, 0); grad.addColorStop(0, '#2f8a2a'); grad.addColorStop(.5, '#6fcf3f'); grad.addColorStop(1, '#2f8a2a');
    g.fillStyle = grad; g.beginPath(); g.moveTo(w / 2, 0);
    for (let i = 0; i <= 10; i++) { const y = i / 10 * h; const ww = Math.sin(i / 10 * Math.PI) * w * 0.5; g.lineTo(w / 2 + ww, y); g.lineTo(w / 2 + ww * .55, y + h / 22); }
    for (let i = 10; i >= 0; i--) { const y = i / 10 * h; const ww = Math.sin(i / 10 * Math.PI) * w * 0.5; g.lineTo(w / 2 - ww * .55, y + h / 22); g.lineTo(w / 2 - ww, y); }
    g.fill(); g.strokeStyle = '#2a6e1d'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.stroke();
  }, { repeat: 1 }),
  cloud: () => canvasTex(256, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) {
      const x = 40 + rnd() * 176, y = 50 + rnd() * 40, r = 20 + rnd() * 30;
      const gr = g.createRadialGradient(x, y - r * .3, 2, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.7, 'rgba(245,250,255,.95)'); gr.addColorStop(1, 'rgba(220,235,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }, { repeat: 1 }),
  glow: () => canvasTex(64, 64, (g, w, h) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,240,180,1)'); gr.addColorStop(.35, 'rgba(255,190,60,.6)'); gr.addColorStop(1, 'rgba(255,140,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: 1 }),
  shadow: () => canvasTex(64, 64, (g) => {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  }, { repeat: 1 }),
  water: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#1a9bc4'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 3;
    for (let i = 0; i < 40; i++) { const x = rnd() * w, y = rnd() * h; g.beginPath(); g.arc(x, y, 6 + rnd() * 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  }),
  waterfall: () => canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#7fd6f0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(255,255,255,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 3, 20 + rnd() * 50); }
  }),
  lava: () => canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#ff5a00'; g.fillRect(0, 0, w, h); speckle(g, w, h, ['#ffd23f', '#ff8c1a', '#c42a00'], 400, 4, 18);
  }),
};

export function tex(name, ...args) {
  const key = name + args.join(',');
  if (!cache.has(key)) cache.set(key, textures[name](...args));
  return cache.get(key);
}

export function mat(key, make) {
  if (!cache.has('m:' + key)) { const m = make(); m.userData.shared = true; cache.set('m:' + key, m); }
  return cache.get('m:' + key);
}

export const M = {
  std: (color, opts = {}) => mat(`std${color}${JSON.stringify(opts)}`, () => new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: 0, ...opts })),
  tex: (name, repeat = 1, color = 0xffffff, extra = {}) => mat(`tex${name}${repeat}${color}`, () => {
    const t = tex(name).clone(); t.needsUpdate = true; t.repeat.set(repeat, repeat);
    return new THREE.MeshStandardMaterial({ map: t, color, roughness: 0.9, ...extra });
  }),
  gold: () => mat('gold', () => new THREE.MeshStandardMaterial({ color: 0xffc82e, metalness: 0.65, roughness: 0.28, emissive: 0x5a3500, emissiveIntensity: 0.35 })),
  gem: () => mat('gem', () => new THREE.MeshStandardMaterial({ color: 0xb14dff, metalness: 0.2, roughness: 0.1, emissive: 0x4a0f8a, emissiveIntensity: 0.6, flatShading: true })),
  skin: () => mat('skin', () => new THREE.MeshStandardMaterial({ color: 0xe8a77a, roughness: 0.55 })),
};

// Sky gradient used as scene.background
export function skyTexture(top, mid, bottom) {
  return canvasTex(4, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, top); gr.addColorStop(0.55, mid); gr.addColorStop(1, bottom);
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, { repeat: 1 });
}

export const THEMES = {
  sand: { sky: ['#3a8fe0', '#8fd0ff', '#ffe9b8'], fog: 0xbfe6ff, ground: 'sand', top: 'grass', water: 0x1fb3c9, kill: 'water', sun: 0xfff1d0, amb: 0xcfe8ff, groundCol: 0x6a8f2f, music: 'jungle', root: 220 },
  jungle: { sky: ['#2f7fc8', '#9fd8c0', '#e6f5c8'], fog: 0xa8d8b0, ground: 'dirt', top: 'grass', water: 0x1c9c8c, kill: 'water', sun: 0xfff0c8, amb: 0xbfeac8, groundCol: 0x4f8a2a, music: 'jungle', root: 196 },
  pirate: { sky: ['#2a6fd0', '#86c8ff', '#fff0d0'], fog: 0xc4e4ff, ground: 'sand', top: 'sand', water: 0x168fd0, kill: 'water', sun: 0xffffff, amb: 0xd0e8ff, groundCol: 0xd9b874, music: 'jungle', root: 247 },
  volcano: { sky: ['#2a1420', '#8a3a2a', '#ff9a4a'], fog: 0x6a3020, ground: 'basalt', top: 'basalt', water: 0xff5a00, kill: 'lava', sun: 0xffc090, amb: 0xff9070, groundCol: 0x3d3434, music: 'volcano', root: 175 },
  frost: { sky: ['#4a7ac8', '#b8dcff', '#f2f8ff'], fog: 0xdcecff, ground: 'snow', top: 'snow', water: 0x6fc8e8, kill: 'water', sun: 0xf0f6ff, amb: 0xd8e8ff, groundCol: 0xeef5fb, music: 'frost', root: 262 },
};
