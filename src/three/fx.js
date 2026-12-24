import * as THREE from 'three';
import { mat } from './materials.js';

// Visual effects shared by every scene: particles, grass, skyline, sun glow, swing trail.
// Everything is generated in code and kept to a handful of draw calls for phones.

// ---------- particles (one draw call) ----------
const VS = `attribute vec4 aCol; attribute vec3 aP; varying vec4 vC; varying vec2 vK; uniform float uH;
void main(){ vC=aCol; vK=aP.yz; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(160.0,aP.x*uH/max(0.1,-mv.z)); }`;
const FS = `precision mediump float; varying vec4 vC; varying vec2 vK;
void main(){ vec2 p=gl_PointCoord*2.0-1.0; float r=length(p); float a;
 if(vK.x>0.5){ float s=max(0.0,1.0-abs(p.x)*7.0)*max(0.0,1.0-abs(p.y))+max(0.0,1.0-abs(p.y)*7.0)*max(0.0,1.0-abs(p.x)); a=min(1.0,s+max(0.0,1.0-r*2.6)); }
 else a=1.0-smoothstep(0.45,1.0,r);
 a*=vC.a; gl_FragColor=vec4(vC.rgb*a, a*(1.0-vK.y)); }`;

export function createParticles(scene, max = 260) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 4), par = new Float32Array(max * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aCol', new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aP', new THREE.BufferAttribute(par, 3).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS, uniforms: { uH: { value: 900 } }, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  });
  const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 5; scene.add(pts);
  const list = Array.from({ length: max }, () => ({ life: 0 })); let head = 0;
  const c = new THREE.Color();
  const R = (a) => (Math.random() * 2 - 1) * a;

  function emit(o) {
    const p = list[head]; head = (head + 1) % max;
    c.set(o.color ?? 0xffffff); // keep display-space values: the shader writes them directly
    c.convertLinearToSRGB();
    Object.assign(p, { x: o.x, y: o.y, z: o.z, vx: o.vx || 0, vy: o.vy || 0, vz: o.vz || 0, g: o.g || 0, drag: o.drag || 0, life: o.life || 0.6, max: o.life || 0.6, size: o.size || 0.2, grow: o.grow || 0, a: o.a ?? 1, star: o.star ? 1 : 0, add: o.add ? 1 : 0, r: c.r, gr: c.g, b: c.b, wob: o.wob || 0 });
  }
  function burst(n, at, o) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, s = (o.speed || 2) * (0.5 + Math.random() * 0.7);
      const colr = Array.isArray(o.color) ? o.color[i % o.color.length] : o.color;
      emit({ ...o, color: colr, x: at.x + R(o.spread || 0), y: at.y + R(o.spreadY || 0), z: at.z + R(o.spread || 0), vx: Math.cos(a) * s, vy: (o.up || 0) * (0.5 + Math.random()) , vz: Math.sin(a) * s, life: (o.life || 0.6) * (0.7 + Math.random() * 0.6), size: (o.size || 0.2) * (0.6 + Math.random() * 0.8) });
    }
  }
  const api = {
    emit, burst,
    dust: (at, n = 3, color = 0xe8dcb8) => burst(n, at, { color, speed: 0.7, up: 0.9, life: 0.5, size: 0.34, grow: 0.7, a: 0.5, drag: 2, spread: 0.12 }),
    land: (at, power = 1, color = 0xe8dcb8) => burst(Math.round(8 + 6 * power), at, { color, speed: 2.6 * power, up: 0.7, life: 0.5, size: 0.4, grow: 0.9, a: 0.55, drag: 4 }),
    coin: (at) => { burst(9, at, { color: [0xffe680, 0xffc22e, 0xffffff], speed: 2.4, up: 2.6, g: 6, life: 0.55, size: 0.3, star: 1, add: 1 }); emit({ ...at, x: at.x, y: at.y, z: at.z, color: 0xffd860, size: 0.9, grow: 1.4, life: 0.2, a: 0.5, add: 1 }); },
    gem: (at, color = [0xd89bff, 0x9a4dff, 0xffffff]) => burst(18, at, { color, speed: 3, up: 3.2, g: 5, life: 0.8, size: 0.36, star: 1, add: 1 }),
    hit: (at) => { emit({ x: at.x, y: at.y, z: at.z, color: 0xfff2c0, size: 1.7, grow: 2, life: 0.14, a: 0.9, add: 1 }); burst(10, at, { color: [0xffffff, 0xffd23f, 0xff8c1a], speed: 5, up: 2, g: 8, life: 0.35, size: 0.32, star: 1, add: 1, drag: 2 }); },
    poof: (at, color = [0xffffff, 0xd8d0ff]) => burst(16, at, { color, speed: 2.2, up: 2, life: 0.6, size: 0.55, grow: 0.8, a: 0.8, drag: 3, spread: 0.2, spreadY: 0.2 }),
    splash: (at, lava) => burst(26, at, { color: lava ? [0xffd23f, 0xff6a1a] : [0xffffff, 0xaee9ff], speed: 2.6, up: 7, g: 16, life: 0.8, size: 0.32, a: 0.9, add: lava ? 1 : 0 }),
    confetti: (at) => burst(50, at, { color: [0xffd23f, 0xff5a4d, 0x6fe04a, 0x5ab8ff, 0xd89bff], speed: 3.4, up: 8, g: 7, drag: 0.8, life: 1.8, size: 0.24, spread: 0.3 }),
    update(dt, viewH) {
      m.uniforms.uH.value = viewH;
      for (let i = 0; i < max; i++) {
        const p = list[i], i3 = i * 3, i4 = i * 4;
        if (p.life <= 0) { col[i4 + 3] = 0; par[i3] = 0; continue; }
        p.life -= dt; const k = Math.max(0, p.life / p.max), d = Math.max(0, 1 - p.drag * dt);
        p.vy -= p.g * dt; p.vx *= d; p.vz *= d; if (p.drag) p.vy *= d;
        p.x += (p.vx + (p.wob ? Math.sin(p.life * 2 + i) * p.wob : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        pos[i3] = p.x; pos[i3 + 1] = p.y; pos[i3 + 2] = p.z;
        col[i4] = p.r; col[i4 + 1] = p.gr; col[i4 + 2] = p.b; col[i4 + 3] = p.a * (p.wob ? Math.min(1, k * 4, (1 - k) * 4) : Math.min(1, k * 1.8));
        par[i3] = p.size * (1 + p.grow * (1 - k)) * (p.star ? 0.4 + 0.6 * k : 1); par[i3 + 1] = p.star; par[i3 + 2] = p.add;
      }
      g.attributes.position.needsUpdate = g.attributes.aCol.needsUpdate = g.attributes.aP.needsUpdate = true;
    },
  };
  return api;
}

/** Drifting motes that match the island: pollen, embers or snow. Call every frame. */
export function ambient(fx, kind) {
  let acc = 0;
  const S = {
    jungle: { rate: 9, color: [0xfff6b0, 0xe8ffb0], size: 0.09, vy: 0.12, add: 1, a: 0.9 },
    volcano: { rate: 20, color: [0xffb03a, 0xff6a1a, 0xffe08a], size: 0.11, vy: 1.3, add: 1, a: 1 },
    crystal: { rate: 14, color: [0xc8a0ff, 0x8fd8ff, 0xffb0f0], size: 0.1, vy: 0.25, add: 1, a: 1 },
    fireflies: { rate: 13, color: [0xd8ff7a, 0xa0ffb0], size: 0.12, vy: 0.1, add: 1, a: 1 },
    frost: { rate: 26, color: [0xffffff], size: 0.12, vy: -1.2, add: 0, a: 0.95 },
  }[kind] || null;
  return (dt, c) => {
    if (!S) return; acc += dt * S.rate;
    while (acc > 1) {
      acc -= 1;
      fx.emit({ x: c.x + (Math.random() - 0.5) * 13, y: c.y + (S.vy < 0 ? 3 + Math.random() * 3 : Math.random() * 3.5), z: c.z - 9 + Math.random() * 12, vy: S.vy * (0.6 + Math.random() * 0.8), vx: 0.25, color: S.color[Math.floor(Math.random() * S.color.length)], size: S.size * (0.6 + Math.random()), life: 4, a: S.a, add: S.add, wob: 0.6 });
    }
  };
}

// ---------- wind-blown grass (one instanced draw call) ----------
const wind = { value: 0 }, pusher = { value: new THREE.Vector3(0, -99, 0) };
export function tickWind(t, heroPos) { wind.value = t; if (heroPos) pusher.value.copy(heroPos); }

function tuftGeo() {
  const P = [], N = [], C = [], base = new THREE.Color(0x4a9a2a), tip = new THREE.Color(0xa6e052);
  for (let i = 0; i < 6; i++) {
    const a = i * 2.4, r = 0.05 + (i % 3) * 0.07, h = 0.2 + ((i * 7) % 5) * 0.035, w = 0.042;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, dx = Math.cos(a + 1.2) * w, dz = Math.sin(a + 1.2) * w, lx = Math.cos(a) * 0.1, lz = Math.sin(a) * 0.1;
    P.push(cx - dx, 0, cz - dz, cx + dx, 0, cz + dz, cx + lx, h, cz + lz);
    for (let k = 0; k < 3; k++) { N.push(0, 1, 0); const c = k === 2 ? tip : base; C.push(c.r, c.g, c.b); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
function flowerGeo() {
  const P = [], N = [], C = [], pet = new THREE.Color(0xffffff), mid = new THREE.Color(0xffc22e), stem = new THREE.Color(0x4e9a2e);
  const tri = (a, b, c, col) => { P.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { N.push(0, 1, 0); C.push(col.r, col.g, col.b); } };
  const y = 0.3; tri([-0.015, 0, 0], [0.015, 0, 0], [0, y, 0], stem);
  for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283, b = a + 0.55, e = a - 0.55; tri([0, y, 0], [Math.cos(e) * 0.11, y + 0.04, Math.sin(e) * 0.11], [Math.cos(b) * 0.11, y + 0.04, Math.sin(b) * 0.11], pet); }
  for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283, b = a + 1.571; tri([0, y + 0.07, 0], [Math.cos(b) * 0.045, y + 0.05, Math.sin(b) * 0.045], [Math.cos(a) * 0.045, y + 0.05, Math.sin(a) * 0.045], mid); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}
const swayMat = () => mat('sway', () => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uWind = wind; s.uniforms.uPush = pusher;
    // blades are lit like the ground they grow from, on both faces
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    s.vertexShader = 'uniform float uWind; uniform vec3 uPush;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      vec3 ip = instanceMatrix[3].xyz; float bend = position.y * position.y * 5.0;
      transformed.x += (sin(uWind*1.8 + ip.x*0.7 + ip.z*0.5) * 0.16 + sin(uWind*4.1 + ip.z*2.0) * 0.05) * bend;
      vec3 away = ip - uPush; float near = max(0.0, 1.0 - length(away) / 0.9);
      transformed.xz += normalize(away.xz + 0.001) * near * bend * 0.9; transformed.y *= 1.0 - near * 0.5;
      #endif`);
  };
  return m;
});

/** areas: [{x,z,w,d,top}] ; keeps the middle of each area clear when path > 0 */
export function growGrass(scene, areas, rand, { path = 0, max = 3000, density = 5.5, flowers = true, tint = 0xffffff } = {}) {
  const total = areas.reduce((s, a) => s + a.w * a.d, 0); if (!total) return null;
  const dens = Math.min(density, max / total), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color();
  const spots = [];
  for (const a of areas) {
    const n = Math.floor(a.w * a.d * dens);
    for (let i = 0; i < n; i++) {
      const lx = (rand() - 0.5) * (a.w - 0.2), lz = (rand() - 0.5) * (a.d - 0.2);
      const clear = path && a.w > 3.4 ? path / 2 + 0.12 * Math.sin((a.z + lz) * 1.7) : 0;
      if (Math.abs(lx) < clear) continue;
      spots.push([a.x + lx, a.top, a.z + lz, Math.min(1, (Math.abs(lx) - clear) / 1.2)]);
    }
  }
  const grass = [], fl = [];
  for (const s of spots) (flowers && rand() < 0.035 ? fl : grass).push(s);
  const make = (arr, geo, isF) => {
    if (!arr.length) return;
    const im = new THREE.InstancedMesh(geo, swayMat(), arr.length); im.receiveShadow = true; im.frustumCulled = false;
    const petals = [0xffffff, 0xff8fb8, 0xffe14a, 0xb8a0ff];
    arr.forEach((s, i) => {
      const k = isF ? 0.9 + rand() * 0.5 : (0.65 + rand() * 0.6) * (0.6 + 0.6 * s[3]);
      q.setFromAxisAngle(up, rand() * 6.28); M4.compose(new THREE.Vector3(s[0], s[1], s[2]), q, new THREE.Vector3(k, k, k)); im.setMatrixAt(i, M4);
      im.setColorAt(i, isF ? c.set(petals[Math.floor(rand() * 4)]) : c.set(tint).multiplyScalar(0.8 + rand() * 0.35));
    });
    scene.add(im);
  };
  make(grass, tuftGeo(), false); make(fl, flowerGeo(), true);
  return grass.length + fl.length;
}

// ---------- skyline: layered mountains and a sun glow ----------
function ridgeTex(color, seedN, jag) {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d');
  let s = seedN; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const ph = [r() * 6, r() * 6, r() * 6]; const col = new THREE.Color(color).getStyle();
  g.beginPath(); g.moveTo(0, 256);
  for (let x = 0; x <= 1024; x += 8) {
    const u = x / 1024 * 6.283; const y = 120 - Math.sin(u * 2 + ph[0]) * 42 - Math.sin(u * 5 + ph[1]) * 24 - Math.abs(Math.sin(u * 9 + ph[2])) * jag;
    g.lineTo(x, y);
  }
  g.lineTo(1024, 256); g.closePath(); g.fillStyle = col; g.fill();
  const gr = g.createLinearGradient(0, 60, 0, 256); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,.55)');
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = gr; g.fillRect(0, 0, 1024, 256);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function skyline(scene, { fog = 0xbfe6ff, tint = 0x5f9a8a, sun = 0xfff0c0, sunPos = [-26, 34], sunSize = 70, y = -16 } = {}) {
  const g = new THREE.Group(), base = new THREE.Color(fog), t = new THREE.Color(tint);
  const add = (z, w, h, k, seedN, jag) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: ridgeTex(base.clone().lerp(t, k), seedN, jag), transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    m.position.set(0, y + h * 0.18, z); m.renderOrder = -3; g.add(m); return m;
  };
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: sun, transparent: true, depthWrite: false, depthTest: false, fog: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  glow.position.set(sunPos[0], sunPos[1], -170); glow.scale.setScalar(sunSize); glow.renderOrder = -5; g.add(glow);
  add(-160, 340, 80, 0.35, 77, 10); add(-140, 300, 56, 0.65, 4211, 22);
  scene.add(g); return g;
}
let _glow;
function glowTex() {
  if (_glow) return _glow;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.1, 'rgba(255,255,255,.95)'); r.addColorStop(0.16, 'rgba(255,255,255,.42)'); r.addColorStop(0.45, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 256, 256); _glow = new THREE.CanvasTexture(c); return _glow;
}

// ---------- staff swing trail ----------
export function swingTrail() {
  const n = 28, P = [], C = [], I = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n, a = -1.5 + k * 3.0; // in front of the hero, right to left
    for (const [r, al] of [[0.75, 0], [1.75, 1]]) { P.push(Math.sin(a) * r, 0, Math.cos(a) * r); const v = k * k * (al ? 1 : 0.15); C.push(v, v * 0.86, v * 0.45); }
    if (i < n) { const b = i * 2; I.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.position.y = 0.95; m.visible = false; m.frustumCulled = false; return m;
}
