import './styles.css';
import { mountMenu } from './screens/menu.js';
import { mountLobby } from './screens/lobby.js';
import { mountMap } from './screens/map.js';
import { mountGame } from './game/game.js';
import { closeModal } from './ui/components.js';
import { state, tickEnergy } from './state.js';
import { loadHeroes } from './three/hero.js';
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
const start = () => go(qs.get('screen') || 'menu', { stage: Number(qs.get('stage') || 0), endless: Number(qs.get('endless') || 0) });

// Characters load once behind a short loading screen; if a file is missing the game still starts with simple heroes.
const fill = document.createElement('i'), boot = document.createElement('div'); boot.className = 'boot';
boot.innerHTML = '<b>SUNSTONE WARRIORS</b><span></span>'; boot.querySelector('span').append(fill); document.getElementById('app').append(boot);
loadHeroes((k) => { fill.style.width = `${Math.round(k * 100)}%`; }).catch((e) => console.warn('heroes', e)).then(() => { start(); setTimeout(() => boot.remove(), 350); });
