import * as THREE from 'three';

// One shared WebGL renderer; screens hand it a {scene, camera, update} view.
const canvas = document.getElementById('gl');
const app = document.getElementById('app');

export const renderer = window.__renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

const isMobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.6 : 2));

let view = null;
let last = performance.now();
let elapsed = 0;

export function size() { return { w: app.clientWidth, h: app.clientHeight }; }

const uiRoot = document.getElementById('ui');
export const uiScale = () => app.clientHeight / 400;

function resize() {
  const { w, h } = size();
  renderer.setSize(w, h, false);
  // the interface is laid out for a 400px high landscape screen and scaled to fit any size
  const s = uiScale(); Object.assign(uiRoot.style, { width: `${w / s}px`, height: `${h / s}px`, transform: `scale(${s})` });
  if (view && view.camera) { const c = view.camera; c.aspect = w / h; if (view.shift) c.setViewOffset(w, h, view.shift * w, 0, w, h); c.updateProjectionMatrix(); }
  if (view && view.onResize) view.onResize(w, h);
}
window.addEventListener('resize', resize);

export function setView(v) {
  if (view && view.dispose) view.dispose();
  view = v;
  resize();
}

// Adaptive quality: if frames are slow for a while, lower the pixel ratio once.
let slowFrames = 0, downgraded = false;
renderer.setAnimationLoop(() => {
  const now = performance.now(); const dt = Math.min((now - last) / 1000, 1 / 20); last = now;
  elapsed += dt;
  if (!view) return;
  if (view.update) view.update(dt, elapsed);
  renderer.render(view.scene, view.camera);
  if (!downgraded) {
    slowFrames = dt > 1 / 40 ? slowFrames + 1 : Math.max(0, slowFrames - 1);
    if (slowFrames > 90) { downgraded = true; renderer.setPixelRatio(1); renderer.shadowMap.enabled = isMobile ? false : true; resize(); }
  }
});

export function disposeScene(scene) {
  scene.traverse((o) => {
    if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { if (!m.userData.shared) m.dispose(); });
    }
  });
}
