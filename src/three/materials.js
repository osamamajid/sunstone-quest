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

function patches(g, w, h, colors, n, rmin, rmax, alpha) { // blurry painted blotches that tile
  for (let i = 0; i < n; i++) {
    const x = rnd() * w, y = rnd() * h, r = rmin + rnd() * (rmax - rmin), c = new THREE.Color(colors[i % colors.length]).getStyle().slice(4, -1);
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, `rgba(${c},${Math.min(1, alpha * 3)})`); gr.addColorStop(1, `rgba(${c},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
}
// Tiling cell pattern: paint(distance to centre, distance to edge, cell id 0..1) -> [r, g, b]
function cells(g, w, h, n, paint) {
  const pts = Array.from({ length: n }, () => [rnd() * w, rnd() * h, rnd()]), im = g.createImageData(w, h), T = 6.2832;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + Math.sin(y / h * T * 3) * 5 + Math.sin(y / h * T * 7 + 1) * 2.5, py = y + Math.sin(x / w * T * 3 + 2) * 5 + Math.sin(x / w * T * 8) * 2.5;
    let a = 1e9, b = 1e9, id = 0;
    for (const p of pts) { let dx = Math.abs(p[0] - px) % w, dy = Math.abs(p[1] - py) % h; if (dx > w / 2) dx = w - dx; if (dy > h / 2) dy = h - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = p[2]; } else if (d < b) b = d; }
    a = Math.sqrt(a); const c = paint(a, Math.sqrt(b) - a, id), i = (y * w + x) * 4;
    im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

// Matcaps: painted reflections, so gold and gems shine without an environment map.
function matcap(stops, spec) {
  return canvasTex(128, 128, (g, w, h) => {
    const gr = g.createLinearGradient(20, 0, 80, h); stops.forEach(([k, c]) => gr.addColorStop(k, c)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const s1 = g.createRadialGradient(44, 34, 0, 44, 34, 30); s1.addColorStop(0, spec); s1.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = s1; g.fillRect(0, 0, w, h);
    const s2 = g.createRadialGradient(64, 64, 46, 64, 64, 66); s2.addColorStop(0, 'rgba(255,255,255,0)'); s2.addColorStop(1, 'rgba(255,255,255,.35)'); g.fillStyle = s2; g.fillRect(0, 0, w, h);
  });
}

export const textures = {
  stone: () => canvasTex(256, 256, (g, w, h) => {
    // hand-painted blocks: warm face, lit top edge, dark bottom edge, moss in the joints
    g.fillStyle = '#5d5a48'; g.fillRect(0, 0, w, h);
    const block = (x, y, bw, bh) => {
      const k = rnd() * 26; g.fillStyle = `rgb(${168 + k},${158 + k},${128 + k * 0.8})`;
      for (const ox of [0, -w]) { rr(g, x + ox + 3, y + 3, bw - 6, bh - 6, 9); g.fill(); }
    };
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) block(c * 128 + (r % 2) * 64, r * 64, 128, 64);
    speckle(g, w, h, ['#8c8468', '#cfc6a2', '#a39a7c'], 160, 1, 3);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) for (const ox of [0, -w]) {
      const x = c * 128 + (r % 2) * 64 + ox, y = r * 64;
      g.fillStyle = 'rgba(255,250,215,.5)'; rr(g, x + 9, y + 4, 110, 5, 2); g.fill(); g.fillStyle = 'rgba(50,42,26,.32)'; rr(g, x + 6, y + 53, 116, 7, 3); g.fill();
    }
    for (let i = 0; i < 9; i++) { const x = rnd() * w, y = Math.floor(rnd() * 4) * 64; g.fillStyle = i % 2 ? '#6fa83c' : '#588f30'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + k * 6 - 15, y + rnd() * 6, 4 + rnd() * 6, 0, 7); g.fill(); } }
  }),
  sand: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#edcf92'; g.fillRect(0, 0, w, h); patches(g, w, h, ['#dfb973', '#f8e2b0', '#e4c281'], 40, 26, 80, 0.22);
    g.strokeStyle = 'rgba(190,140,70,.28)'; g.lineWidth = 3; for (let y = 16; y < h; y += 32) { g.beginPath(); for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x / w * 12.566 + y) * 6); g.stroke(); }
    speckle(g, w, h, ['#fff0c8', '#c79c58'], 220, 1, 3);
  }),
  grass: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#62ad38'; g.fillRect(0, 0, w, h);
    patches(g, w, h, ['#4f9a2c', '#7cc646', '#58a532', '#8ed152'], 46, 26, 80, 0.2);
    for (let i = 0; i < 900; i++) { const x = rnd() * w, y = rnd() * h, l = 6 + rnd() * 9; g.strokeStyle = ['#4b932a', '#86cc4c', '#a2de62'][i % 3]; g.globalAlpha = 0.5; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 2, y - l * .6, x + (rnd() - .5) * 8, y - l); g.stroke(); } g.globalAlpha = 1;
  }),
  dirt: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#b07a48'; g.fillRect(0, 0, w, h); patches(g, w, h, ['#96643a', '#c9925c', '#a06d40'], 44, 24, 76, 0.26);
    for (let y = 40; y < h; y += 128) { g.fillStyle = 'rgba(90,52,24,.2)'; g.fillRect(0, y, w, 14); g.fillStyle = 'rgba(255,214,150,.14)'; g.fillRect(0, y + 14, w, 5); }
    for (let i = 0; i < 34; i++) { const x = rnd() * w, y = rnd() * h, r = 7 + rnd() * 14; g.fillStyle = 'rgba(60,34,14,.35)'; g.beginPath(); g.ellipse(x, y + 4, r, r * .66, 0, 0, 7); g.fill(); g.fillStyle = ['#b9ab8e', '#a5967a', '#cbbd9e'][i % 3]; g.beginPath(); g.ellipse(x, y, r, r * .62, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(x - r * .2, y - r * .2, r * .5, r * .22, 0, 0, 7); g.fill(); }
  }),
  trail: () => canvasTex(256, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#d3a467';
    g.beginPath(); g.moveTo(30, 0); for (let y = 0; y <= h; y += 16) g.lineTo(34 + Math.sin(y / h * 12.566) * 14 + Math.sin(y / h * 37.7) * 7, y); for (let y = h; y >= 0; y -= 16) g.lineTo(w - 34 + Math.sin(y / h * 12.566 + 2) * 14 + Math.sin(y / h * 37.7 + 1) * 7, y); g.closePath(); g.fill();
    g.globalCompositeOperation = 'source-atop'; patches(g, w, h, ['#bd8a4e', '#e6bf85', '#c99758'], 26, 16, 50, 0.35);
    for (let i = 0; i < 16; i++) { const x = 40 + rnd() * (w - 80), y = rnd() * h, r = 6 + rnd() * 9; g.fillStyle = 'rgba(90,56,24,.35)'; g.beginPath(); g.ellipse(x, y + 3, r, r * .7, 0, 0, 7); g.fill(); g.fillStyle = '#e8d6b2'; g.beginPath(); g.ellipse(x, y, r, r * .66, 0, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
  }),
  wood: () => canvasTex(128, 128, (g, w, h) => {
    g.fillStyle = '#9a5b2a'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) { g.fillStyle = `rgba(${60 + rnd() * 40},${30 + rnd() * 20},10,${0.2 + rnd() * 0.3})`; g.fillRect(0, y, w, 2); }
    g.fillStyle = 'rgba(40,20,5,.7)'; for (let x = 0; x < w; x += 32) g.fillRect(x, 0, 3, h);
  }),
  snow: () => canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#eef6fd'; g.fillRect(0, 0, w, h); patches(g, w, h, ['#cfe2f5', '#ffffff', '#dbeafa'], 40, 30, 90, 0.35); speckle(g, w, h, ['#ffffff', '#b8d4ee'], 160, 1, 3);
  }),
  basalt: () => canvasTex(256, 256, (g, w, h) => {
    // cooled rock plates with glowing seams between them
    cells(g, w, h, 11, (a, e, n) => { const k = 0.8 + n * 0.45, l = Math.max(0, 1 - e / 2.6), s = Math.max(0, 1 - e / 11); return [66 * k + 90 * s + 150 * l, 52 * k + 22 * s + 130 * l, 54 * k + 40 * l]; });
    speckle(g, w, h, ['#2e2528', '#6a5658'], 160, 1, 3);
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
  crystal: () => canvasTex(256, 256, (g, w, h) => {
    cells(g, w, h, 13, (a, e, n) => { const k = 0.75 + n * 0.5, l = Math.max(0, 1 - e / 2.4), s = Math.max(0, 1 - e / 14); return [78 * k + 30 * s + 110 * l, 62 * k + 20 * s + 130 * l, 128 * k + 50 * s + 90 * l]; });
  }),
  cloudsea: () => canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#e4eefa'; g.fillRect(0, 0, w, h); patches(g, w, h, ['#ffffff', '#c4d8f0', '#ffffff', '#d8e6f8'], 70, 40, 110, 0.34); }),
  water: () => canvasTex(256, 256, (g, w, h) => {
    // soft caustic net
    cells(g, w, h, 34, (a, e) => { const l = Math.max(0, 1 - e / 4.5), k = 0.68 + 0.09 * Math.min(1, a / 26) + l * l * 0.28; return [128 * k + 100 * l * l, 240 * k, 255 * k]; });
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

const faded = new Map();
/** copy of a material that dissolves close to the camera, so trees never hide the hero */
export function nearFade(m) {
  if (faded.has(m)) return faded.get(m);
  const c = m.clone(); c.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      { float nf = smoothstep(5.0, 7.2, vViewPosition.z), n1 = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if (nf < n1 + 0.001) discard; }`);
  }; c.customProgramCacheKey = () => 'nearfade'; faded.set(m, c); faded.set(c, c); return c;
}
export const fadeTree = (g) => { g.traverse((o) => { if (o.isMesh && !Array.isArray(o.material)) o.material = nearFade(o.material); }); return g; };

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
  steel: () => mat('steel', () => new THREE.MeshMatcapMaterial({ matcap: matcap([[0, '#ffffff'], [0.3, '#c4d0dc'], [0.52, '#7d8b9a'], [0.66, '#48525e'], [1, '#b4c2d0']], 'rgba(255,255,255,1)') })),
  gold: () => mat('gold', () => new THREE.MeshMatcapMaterial({ matcap: matcap([[0, '#fff3a8'], [0.35, '#ffcb30'], [0.6, '#f09a10'], [0.75, '#b86008'], [1, '#ffb53a']], 'rgba(255,255,240,1)') })),
  gem: () => mat('gem', () => new THREE.MeshMatcapMaterial({ flatShading: true, matcap: matcap([[0, '#f3d2ff'], [0.35, '#c264ff'], [0.65, '#7a22e0'], [1, '#e29aff']], 'rgba(255,255,255,1)') })),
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
  autumn: { sky: ['#4a7fc0', '#f0c890', '#ffe6b8'], fog: 0xf0d0a0, ground: 'dirt', top: 'grass', topTint: 0xffb45a, water: 0x3a90a8, kill: 'water', sun: 0xffe0b0, amb: 0xffe4c0, groundCol: 0x9a6a30, music: 'jungle', root: 208, deco: 'maple', ridge: 0xa0603a },
  crystal: { sky: ['#160f38', '#4a2f8a', '#a878e0'], fog: 0x6a4cb0, ground: 'crystal', top: 'crystal', water: 0x5a7aff, kill: 'water', sun: 0xe0d0ff, amb: 0xb8a0ff, groundCol: 0x40307a, music: 'frost', root: 233, deco: 'crystal', ridge: 0x2a1c5a, motes: 'crystal' },
  desert: { sky: ['#c8603a', '#ffb070', '#ffe2a8'], fog: 0xffcf98, ground: 'dirt', top: 'sand', topTint: 0xffe0b0, water: 0xe0b070, kill: 'sand', sun: 0xffd8a0, amb: 0xffd8b0, groundCol: 0xc08a50, music: 'volcano', root: 196, deco: 'cactus', ridge: 0xa85a3a },
  swamp: { sky: ['#0c1a2c', '#1f4a4a', '#5a8a60'], fog: 0x3a6a5a, ground: 'dirt', top: 'grass', topTint: 0x9ab88a, water: 0x3a7a4a, kill: 'water', sun: 0xc8e0ff, amb: 0x90b8b0, groundCol: 0x2f4a30, music: 'jungle', root: 165, deco: 'mushroom', ridge: 0x1a3a3a, motes: 'fireflies', sunScale: 0.75 },
  sky: { sky: ['#3a8ff0', '#a8dcff', '#fff6e0'], fog: 0xdcefff, ground: 'stone', top: 'grass', topTint: 0xe8ffd0, water: 0xffffff, kill: 'cloud', sun: 0xfffaf0, amb: 0xe8f4ff, groundCol: 0xb8c8d8, music: 'frost', root: 294, deco: 'pillar', ridge: 0xb0c8e8 },
};
