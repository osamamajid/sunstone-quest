import * as THREE from 'three';
import { renderer, disposeScene } from './renderer.js';
import { createHero } from './hero.js';

// Renders a character's head-and-shoulders into a 2D canvas (avatar badges, character picker).
export function portrait(avatarId, outfitId, size = 96, bg = 0x3f8f4a) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  try {
    const rt = new THREE.WebGLRenderTarget(size, size); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); cam.position.set(0, 1.78, 2.6); cam.lookAt(0, 1.6, 0);
    const s = new THREE.Scene(); s.background = new THREE.Color(bg);
    s.add(new THREE.HemisphereLight(0xffffff, 0x446644, 2.4));
    const hero = createHero(outfitId, avatarId); hero.update(0, 'idle'); hero.shadow.visible = false; s.add(hero.group);
    renderer.setRenderTarget(rt); renderer.render(s, cam); renderer.setRenderTarget(null);
    const px = new Uint8Array(size * size * 4); renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
    const g = c.getContext('2d'); const img = g.createImageData(size, size); const row = size * 4;
    for (let y = 0; y < size; y++) img.data.set(px.subarray((size - 1 - y) * row, (size - y) * row), y * row);
    g.putImageData(img, 0, 0);
    rt.dispose(); disposeScene(s);
  } catch (e) { /* leave blank */ }
  c.style.cssText = 'width:100%;height:100%;display:block';
  return c;
}
