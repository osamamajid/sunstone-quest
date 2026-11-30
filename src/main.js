import './styles.css';
// Diagnostics: log every shader before the GPU driver compiles it (visible in Android logcat).
(() => {
  const P = (window.WebGL2RenderingContext || window.WebGLRenderingContext).prototype;
  const orig = P.compileShader; let n = 0;
  P.compileShader = function (sh) {
    try {
      const src = this.getShaderSource(sh) || '';
      const defs = (src.match(/#define [A-Z_0-9]+/g) || []).map((d) => d.slice(8)).filter((d) => !/^(SHADER_|PRECISION|HIGH|GAMMA|LINEAR|SRGB|USE_FOG$)/.test(d)).slice(0, 40).join(',');
      const kind = this.getShaderParameter(sh, this.SHADER_TYPE) === this.VERTEX_SHADER ? 'VS' : 'FS';
      console.log(`SQPROBE ${++n} ${kind} ${src.length} ${defs}`);
      try { localStorage.setItem('sq_last_shader', `${n} ${kind} ${src.length} ${defs}`); } catch (e) { /* ignore */ }
    } catch (e) { /* ignore */ }
    return orig.call(this, sh);
  };
})();
// If the previous launch died while compiling a shader, show which one (read by the test device).
try {
  const last = localStorage.getItem('sq_last_shader'), ok = localStorage.getItem('sq_render_ok');
  if (last && !ok) { const d = document.createElement('div'); d.id = 'sq-diag'; d.textContent = 'CRASHED-ON: ' + last; d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:99;background:#000;color:#0f0;font:11px monospace;padding:4px;word-break:break-all'; document.body.append(d); }
  localStorage.removeItem('sq_render_ok');
  setTimeout(() => { try { localStorage.setItem('sq_render_ok', '1'); } catch (e) { /* ignore */ } }, 8000);
} catch (e) { /* ignore */ }

import { mountMenu } from './screens/menu.js';
import { mountLobby } from './screens/lobby.js';
import { mountMap } from './screens/map.js';
import { mountGame } from './game/game.js';
import { closeModal } from './ui/components.js';
import { state, tickEnergy } from './state.js';
import { setAudioSettings, stopMusic, playMusic, resumeMusic } from './audio.js';

const ui = document.getElementById('ui');
const fade = document.getElementById('fade');
const SCREENS = { menu: mountMenu, lobby: mountLobby, map: mountMap, game: mountGame };
let cleanup = null, current = null, busy = false;

setAudioSettings(state.settings);
tickEnergy();

export function go(name, params = {}) {
  if (busy) return;
  busy = true;
  fade.classList.add('on');
  setTimeout(() => {
    closeModal();
    if (cleanup) { try { cleanup(); } catch (e) { console.error(e); } }
    ui.innerHTML = '';
    if (current === 'game' && name !== 'game') playMusic('jungle', 220);
    current = name;
    try { cleanup = SCREENS[name](ui, go, params) || null; }
    catch (e) { console.error(e); ui.innerHTML = `<div class="panel" style="margin:40% 10%;padding:16px">Something went wrong: ${e.message}</div>`; }
    setTimeout(() => { fade.classList.remove('on'); busy = false; }, 60);
  }, 220);
}

// Android back button / browser back: step back through the screens.
const pushGuard = () => { try { history.pushState(null, ''); } catch (e) { /* sandboxed frame */ } };
window.addEventListener('popstate', () => {
  if (document.querySelector('.modal-back')) { closeModal(); pushGuard(); return; }
  if (current === 'game' || current === 'map') go(current === 'game' ? 'map' : 'lobby');
  else if (current === 'lobby') go('menu');
  pushGuard();
});
pushGuard();

document.addEventListener('visibilitychange', () => { if (document.hidden) stopMusic(); else resumeMusic(); });
window.__go = go; // used by automated tests
let qs; try { qs = new URLSearchParams(location.search); } catch (e) { qs = new URLSearchParams(''); }
go(qs.get('screen') || 'menu', { island: Number(qs.get('island') || 0), endless: Number(qs.get('endless') || 0) });
