import { h } from '../ui/components.js';
import { icon } from '../ui/icons.js';
import { uiScale } from '../three/renderer.js';

// Keyboard + on-screen joystick/buttons + drag-to-look. Read `state` each frame, then call endFrame().
export function createInput(root, canvas) {
  const st = { x: 0, y: 0, jump: false, jumpHeld: false, attack: false, swap: false, look: 0, lookY: 0 };
  const keys = new Set();
  const kd = (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(e.code)) {
      if (e.code === 'Space') { st.jump = true; st.jumpHeld = true; }
      if (e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'Enter' || e.code === 'KeyE') st.attack = true;
      if (e.code === 'KeyC' || e.code === 'Tab') { e.preventDefault(); st.swap = true; }
    }
    keys.add(e.code);
  };
  const ku = (e) => { keys.delete(e.code); if (e.code === 'Space') st.jumpHeld = false; };
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku);

  // joystick
  const knob = h('div', { class: 'knob' });
  const joy = h('div', { class: 'joy' }, knob);
  let joyId = null, jx = 0, jy = 0;
  const setKnob = (e) => {
    const r = joy.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    let dx = e.clientX - cx, dy = e.clientY - cy; const max = r.width / 2 - 10; const len = Math.hypot(dx, dy);
    if (len > max) { dx *= max / len; dy *= max / len; }
    const s = uiScale(); knob.style.transform = `translate(${dx / s}px, ${dy / s}px)`; jx = dx / max; jy = -dy / max;
  };
  joy.addEventListener('pointerdown', (e) => { joyId = e.pointerId; joy.setPointerCapture(e.pointerId); setKnob(e); });
  joy.addEventListener('pointermove', (e) => { if (e.pointerId === joyId) setKnob(e); });
  const joyEnd = (e) => { if (e.pointerId === joyId) { joyId = null; jx = jy = 0; knob.style.transform = ''; } };
  joy.addEventListener('pointerup', joyEnd); joy.addEventListener('pointercancel', joyEnd);

  const mkBtn = (cls, ic, label, onDown, onUp) => {
    const b = h('button', { class: `act-btn ${cls}` }, icon(ic));
    b.title = label;
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.classList.add('pressed'); onDown(); });
    const up = () => { b.classList.remove('pressed'); onUp && onUp(); };
    b.addEventListener('pointerup', up); b.addEventListener('pointercancel', up); b.addEventListener('pointerleave', up);
    return b;
  };
  const jumpB = mkBtn('jump', 'jump', 'Jump', () => { st.jump = true; st.jumpHeld = true; }, () => { st.jumpHeld = false; });
  const atkB = mkBtn('attack', 'sword', 'Attack', () => { st.attack = true; });

  const swapB = mkBtn('swap', 'spear', 'Change weapon', () => { st.swap = true; });

  // drag anywhere on the 3D view to look around
  let lookId = null, lx = 0, ly = 0;
  const ld = (e) => { if (lookId != null) return; lookId = e.pointerId; lx = e.clientX; ly = e.clientY; };
  const lm = (e) => { if (e.pointerId !== lookId) return; st.look += (e.clientX - lx); st.lookY += (e.clientY - ly); lx = e.clientX; ly = e.clientY; };
  const lu = (e) => { if (e.pointerId === lookId) lookId = null; };
  canvas.addEventListener('pointerdown', ld); window.addEventListener('pointermove', lm); window.addEventListener('pointerup', lu);

  const hint = h('div', { class: 'rotate-hint stroke' }, 'drag to look');
  root.append(joy, jumpB, atkB, swapB, hint);
  setTimeout(() => hint.remove(), 5000);

  return {
    state: st,
    setWeapon(ic) { swapB.innerHTML = ''; swapB.append(icon(ic)); atkB.innerHTML = ''; atkB.append(icon(ic)); },
    read() {
      let x = jx, y = jy;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
      if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
      const len = Math.hypot(x, y); if (len > 1) { x /= len; y /= len; }
      st.x = x; st.y = y;
      if (keys.has('KeyQ')) st.look -= 4; if (keys.has('KeyR')) st.look += 4;
      return st;
    },
    endFrame() { st.jump = false; st.attack = false; st.swap = false; st.look = 0; st.lookY = 0; },
    dispose() {
      window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku);
      canvas.removeEventListener('pointerdown', ld); window.removeEventListener('pointermove', lm); window.removeEventListener('pointerup', lu);
    },
  };
}
