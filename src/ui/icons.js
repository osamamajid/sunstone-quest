// Hand-drawn SVG icon set in the game's style (gold, navy, saturated accents).
const S = (body, vb = '0 0 64 64') => `<svg viewBox="${vb}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;

export const icons = {
  coin: S(`<defs><radialGradient id="gc" cx=".35" cy=".3"><stop offset="0" stop-color="#fff6b8"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#d98a00"/></radialGradient></defs>
    <circle cx="32" cy="32" r="26" fill="#9a5600"/><circle cx="32" cy="30" r="25" fill="url(#gc)" stroke="#a86000" stroke-width="3"/>
    <circle cx="32" cy="30" r="17" fill="none" stroke="#c77a00" stroke-width="2.5"/><path d="M32 18l3.6 7.6 8.2 1-6 5.7 1.5 8.2L32 36.6l-7.3 3.9 1.5-8.2-6-5.7 8.2-1z" fill="#fff3a0" stroke="#c77a00" stroke-width="1.5"/>`),
  gem: S(`<path d="M18 12h28l12 14-26 30L6 26z" fill="#7b2fd6"/><path d="M18 12h28l12 14H6z" fill="#c47dff"/><path d="M6 26h52L32 56z" fill="#8f3ff0"/>
    <path d="M18 12l6 14h16l6-14M24 26l8 30 8-30" fill="none" stroke="#e8c8ff" stroke-width="2"/><path d="M20 15l-6 9" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`),
  heart: S(`<path d="M32 56S6 40 6 22C6 13 13 7 21 7c5 0 9 3 11 7 2-4 6-7 11-7 8 0 15 6 15 15 0 18-26 34-26 34z" fill="#e8392f" stroke="#7a1008" stroke-width="3"/>
    <path d="M15 17c2-4 6-5 9-4" stroke="#ffb3a8" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  star: S(`<path d="M32 5l8 17 18.5 2.3-13.6 12.9L48.4 56 32 46.8 15.6 56l3.5-18.8L5.5 24.3 24 22z" fill="#ffd23f" stroke="#a35a00" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M32 13l5 11" stroke="#fff6b8" stroke-width="3" stroke-linecap="round"/>`),
  gift: S(`<rect x="8" y="26" width="48" height="32" rx="4" fill="#e8392f" stroke="#7a1008" stroke-width="3"/><rect x="5" y="18" width="54" height="12" rx="3" fill="#ff5a4d" stroke="#7a1008" stroke-width="3"/>
    <rect x="28" y="18" width="8" height="40" fill="#ffd23f" stroke="#a35a00" stroke-width="2"/><path d="M32 18c-6-12-20-10-14-2 3 3 14 2 14 2zm0 0c6-12 20-10 14-2-3 3-14 2-14 2z" fill="#ffd23f" stroke="#a35a00" stroke-width="2.5"/>`),
  shop: S(`<rect x="10" y="26" width="44" height="30" rx="3" fill="#f4e3c4" stroke="#5a3214" stroke-width="3"/><rect x="24" y="38" width="16" height="18" fill="#3f6fb0" stroke="#5a3214" stroke-width="2.5"/>
    <path d="M6 26l6-16h40l6 16z" fill="#e8392f" stroke="#7a1008" stroke-width="3"/><path d="M18 10l-3 16M32 10v16M46 10l3 16" stroke="#fff" stroke-width="5"/>`),
  pass: S(`<path d="M32 4l24 9v18c0 14-10 24-24 29C18 55 8 45 8 31V13z" fill="#e8392f" stroke="#7a1008" stroke-width="3"/><path d="M32 12l16 6v13c0 9-7 16-16 20-9-4-16-11-16-20V18z" fill="#ffd23f" stroke="#a35a00" stroke-width="2.5"/>
    <path d="M32 20l3.5 7 7.5 1-5.5 5 1.4 7.5L32 37l-6.9 3.5 1.4-7.5-5.5-5 7.5-1z" fill="#e8392f"/>`),
  mail: S(`<rect x="6" y="14" width="52" height="38" rx="5" fill="#fff" stroke="#24467c" stroke-width="3"/><path d="M8 17l24 20 24-20" fill="#e2e8f2" stroke="#24467c" stroke-width="3" stroke-linejoin="round"/>
    <path d="M6 50l18-17M58 50L40 33" stroke="#24467c" stroke-width="3"/><circle cx="50" cy="16" r="7" fill="#e8392f"/>`),
  quest: S(`<path d="M14 8h34c4 0 6 3 6 6v38c0 3-2 6-6 6H18c-4 0-6-3-6-6V14" fill="#f4e3c4" stroke="#5a3214" stroke-width="3"/><path d="M12 14c0-4 2-6 5-6s5 2 5 6v4H12z" fill="#d9b98a" stroke="#5a3214" stroke-width="3"/>
    <path d="M26 22h20M26 31h20M26 40h14" stroke="#7a4a1f" stroke-width="3" stroke-linecap="round"/><path d="M40 46l4 4 8-10" stroke="#3fae2a" stroke-width="4" fill="none" stroke-linecap="round"/>`),
  friend: S(`<circle cx="23" cy="22" r="10" fill="#ffcf9e" stroke="#5a3214" stroke-width="3"/><path d="M5 54c0-12 8-18 18-18s18 6 18 18z" fill="#3f6fb0" stroke="#163060" stroke-width="3"/>
    <circle cx="44" cy="24" r="8" fill="#ffcf9e" stroke="#5a3214" stroke-width="3"/><path d="M36 38c3-2 5-2 8-2 9 0 15 6 15 16H43" fill="#3fae2a" stroke="#1f6e17" stroke-width="3"/>`),
  home: S(`<path d="M8 30L32 8l24 22" fill="none" stroke="#7a1008" stroke-width="5" stroke-linecap="round"/><path d="M14 28l18-16 18 16v26H14z" fill="#f4e3c4" stroke="#5a3214" stroke-width="3"/>
    <path d="M10 31L32 11l22 20" fill="none" stroke="#e8392f" stroke-width="4" stroke-linecap="round"/><rect x="26" y="38" width="12" height="16" fill="#a8652c" stroke="#5a3214" stroke-width="2.5"/>`),
  map: S(`<path d="M6 14l16-6 20 6 16-6v42l-16 6-20-6-16 6z" fill="#f4e3c4" stroke="#5a3214" stroke-width="3" stroke-linejoin="round"/><path d="M22 8v42M42 14v42" stroke="#c9a679" stroke-width="2.5"/>
    <path d="M12 40c6-2 8-10 16-10s10 8 18-2" stroke="#e8392f" stroke-width="3" fill="none" stroke-dasharray="3 4"/><path d="M44 22l6 6m0-6l-6 6" stroke="#e8392f" stroke-width="4" stroke-linecap="round"/>`),
  bag: S(`<path d="M18 22c0-10 6-14 14-14s14 4 14 14" fill="none" stroke="#5a3214" stroke-width="5"/><rect x="8" y="20" width="48" height="36" rx="10" fill="#c0782f" stroke="#5a3214" stroke-width="3"/>
    <rect x="18" y="30" width="28" height="14" rx="4" fill="#a35e20" stroke="#5a3214" stroke-width="2.5"/><circle cx="32" cy="37" r="3" fill="#ffd23f"/>`),
  gear: S(`<path d="M27 4h10l2 7 6 3 7-3 7 7-3 7 3 6 7 2v10l-7 2-3 6 3 7-7 7-7-3-6 3-2 7H27l-2-7-6-3-7 3-7-7 3-7-3-6-7-2V27l7-2 3-6-3-7 7-7 7 3 6-3z" transform="scale(.82) translate(7 7)" fill="#ffd23f" stroke="#a35a00" stroke-width="3.5" stroke-linejoin="round"/>
    <circle cx="32" cy="32" r="8" fill="#24467c" stroke="#a35a00" stroke-width="3"/>`),
  back: S(`<path d="M40 10L16 32l24 22" fill="none" stroke="#fff3c4" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`),
  info: S(`<circle cx="32" cy="32" r="26" fill="none" stroke="#fff3c4" stroke-width="6"/><rect x="28" y="27" width="8" height="20" rx="3" fill="#fff3c4"/><circle cx="32" cy="18" r="5" fill="#fff3c4"/>`),
  lock: S(`<path d="M20 28v-8c0-8 5-13 12-13s12 5 12 13v8" fill="none" stroke="#c9d3e3" stroke-width="6"/><rect x="12" y="27" width="40" height="30" rx="6" fill="#5b6b86" stroke="#1d2638" stroke-width="3"/>
    <circle cx="32" cy="40" r="4" fill="#1d2638"/><rect x="30" y="41" width="4" height="8" fill="#1d2638"/>`),
  trophy: S(`<path d="M18 8h28v14c0 10-6 18-14 18s-14-8-14-18z" fill="#ffd23f" stroke="#a35a00" stroke-width="3"/><path d="M18 14H8c0 10 5 14 11 14M46 14h10c0 10-5 14-11 14" fill="none" stroke="#a35a00" stroke-width="3.5"/>
    <rect x="28" y="40" width="8" height="8" fill="#d98a00"/><rect x="18" y="48" width="28" height="8" rx="2" fill="#a8652c" stroke="#5a3214" stroke-width="2.5"/>`),
  level: S(`<path d="M32 4l24 9v18c0 14-10 24-24 29C18 55 8 45 8 31V13z" fill="#ffd23f" stroke="#a35a00" stroke-width="3"/><path d="M32 13l16 6v12c0 9-7 16-16 20-9-4-16-11-16-20V19z" fill="#e8392f" stroke="#7a1008" stroke-width="2"/>
    <path d="M24 34l8-10 8 10M24 42l8-10 8 10" stroke="#ffd23f" stroke-width="4" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`),
  event: S(`<path d="M32 4l24 9v18c0 14-10 24-24 29C18 55 8 45 8 31V13z" fill="#e8392f" stroke="#7a1008" stroke-width="3"/><path d="M34 12L22 36h10l-4 16 14-26H32z" fill="#ffd23f" stroke="#a35a00" stroke-width="2" stroke-linejoin="round"/>`),
  jump: S(`<path d="M32 10L12 32h12v18h16V32h12z" fill="#fff" stroke="#145010" stroke-width="3" stroke-linejoin="round"/>`),
  sword: S(`<path d="M46 6l12 0 0 12-26 26-12-12z" fill="#e9eef7" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/><path d="M14 36l14 14-4 4-14-14z" fill="#ffd23f" stroke="#7a4a00" stroke-width="3"/>
    <path d="M12 50l-6 8" stroke="#7a4a1f" stroke-width="7" stroke-linecap="round"/>`),
  spear: S(`<path d="M10 56L42 22" stroke="#4a2608" stroke-width="8" stroke-linecap="round"/><path d="M10 56L42 22" stroke="#b9793c" stroke-width="4" stroke-linecap="round"/><path d="M58 5L36 16l12 12z" fill="#e9eef7" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/><path d="M36 20l8 8" stroke="#e8392f" stroke-width="5" stroke-linecap="round"/>`),
  bow: S(`<path d="M14 8c30 2 42 14 42 44" fill="none" stroke="#4a2608" stroke-width="8" stroke-linecap="round"/><path d="M14 8c30 2 42 14 42 44" fill="none" stroke="#b9793c" stroke-width="4" stroke-linecap="round"/><path d="M14 8l42 44" stroke="#fff3c4" stroke-width="2.5"/><path d="M12 54L46 20" stroke="#e9eef7" stroke-width="4"/><path d="M52 12l-3 13-10-10z" fill="#e9eef7" stroke="#2a3346" stroke-width="2.5"/><path d="M8 58l3-10 7 7z" fill="#e8392f"/>`),
  axe: S(`<path d="M14 58L40 16" stroke="#4a2608" stroke-width="9" stroke-linecap="round"/><path d="M14 58L40 16" stroke="#b9793c" stroke-width="5" stroke-linecap="round"/><path d="M30 14c8-8 20-10 28-4 0 12-6 24-16 28-1-8-5-16-12-24z" fill="#e9eef7" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/>`),
  daggers: S(`<path d="M8 6l24 24-5 5L10 18z" fill="#e9eef7" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/><path d="M56 6L32 30l5 5 17-17z" fill="#e9eef7" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/><path d="M22 38l14-12M42 38L28 26" stroke="#ffd23f" stroke-width="5" stroke-linecap="round"/><path d="M34 37l14 18M30 37L16 55" stroke="#9c2a1c" stroke-width="7" stroke-linecap="round"/>`),
  hammer: S(`<path d="M14 58l22-30" stroke="#4a2608" stroke-width="9" stroke-linecap="round"/><path d="M14 58l22-30" stroke="#b9793c" stroke-width="5" stroke-linecap="round"/><path d="M24 14l14-10 22 28-14 10z" fill="#c4d0dc" stroke="#2a3346" stroke-width="3" stroke-linejoin="round"/><path d="M27 18l14-10M43 38l14-10" stroke="#ffd23f" stroke-width="5"/>`),
  pause: S(`<rect x="16" y="12" width="11" height="40" rx="3" fill="#fff3c4"/><rect x="37" y="12" width="11" height="40" rx="3" fill="#fff3c4"/>`),
  relic: S(`<circle cx="32" cy="32" r="14" fill="#ffd23f" stroke="#a35a00" stroke-width="3"/>
    <g stroke="#ffb300" stroke-width="5" stroke-linecap="round"><path d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M52 12l-6 6M12 52l6-6"/></g>
    <circle cx="27" cy="29" r="2.5" fill="#6b3500"/><circle cx="37" cy="29" r="2.5" fill="#6b3500"/><path d="M26 37c4 3 8 3 12 0" stroke="#6b3500" stroke-width="2.5" fill="none" stroke-linecap="round"/>`),
  chestL: S(`<rect x="6" y="28" width="52" height="28" rx="4" fill="#a8652c" stroke="#3e1f08" stroke-width="3"/><path d="M6 30c0-14 10-20 26-20s26 6 26 20z" fill="#c07a37" stroke="#3e1f08" stroke-width="3"/>
    <rect x="6" y="28" width="52" height="6" fill="#ffd23f" stroke="#a35a00" stroke-width="2"/><rect x="27" y="26" width="10" height="13" rx="2" fill="#ffd23f" stroke="#a35a00" stroke-width="2"/>`),
  chestP: S(`<rect x="6" y="28" width="52" height="28" rx="4" fill="#7b2fd6" stroke="#2c0d55" stroke-width="3"/><path d="M6 30c0-14 10-20 26-20s26 6 26 20z" fill="#a855f7" stroke="#2c0d55" stroke-width="3"/>
    <rect x="6" y="28" width="52" height="6" fill="#ffd23f" stroke="#a35a00" stroke-width="2"/><rect x="27" y="26" width="10" height="13" rx="2" fill="#ffd23f" stroke="#a35a00" stroke-width="2"/><circle cx="20" cy="18" r="3" fill="#fff"/>`),
  sun: S(`<g stroke="#a35a00" stroke-width="2.5" fill="#ffd23f"><path d="M32 2l5 10H27zM32 62l-5-10h10zM2 32l10-5v10zM62 32l-10 5V27zM10.8 10.8l10.6 3.5-7.1 7.1zM53.2 53.2l-10.6-3.5 7.1-7.1zM53.2 10.8l-3.5 10.6-7.1-7.1zM10.8 53.2l3.5-10.6 7.1 7.1z"/></g>
    <circle cx="32" cy="32" r="17" fill="#ffd23f" stroke="#a35a00" stroke-width="3"/><circle cx="32" cy="32" r="12" fill="#f2a400" stroke="#a35a00" stroke-width="2"/>
    <circle cx="27.5" cy="30" r="2.2" fill="#6b3500"/><circle cx="36.5" cy="30" r="2.2" fill="#6b3500"/><path d="M27 36c3 2.5 7 2.5 10 0" stroke="#6b3500" stroke-width="2.2" fill="none" stroke-linecap="round"/>`),
  arrowL: S(`<path d="M4 23L28 3v11h26v18H28v11z" fill="#ffd23f" stroke="#a35a00" stroke-width="3" stroke-linejoin="round"/><path d="M28 9v7h22" stroke="#fff6b8" stroke-width="3" fill="none"/>`, '0 0 58 46'),
  arrowR: S(`<path d="M54 23L30 3v11H4v18h26v11z" fill="#ffd23f" stroke="#a35a00" stroke-width="3" stroke-linejoin="round"/><path d="M30 9v7H8" stroke="#fff6b8" stroke-width="3" fill="none"/>`, '0 0 58 46'),
  wheel: S(`<circle cx="32" cy="32" r="28" fill="#ffd23f" stroke="#a35a00" stroke-width="3"/>
    <path d="M32 32L32 6A26 26 0 0 1 54.5 19z" fill="#e8392f"/><path d="M32 32L54.5 19A26 26 0 0 1 54.5 45z" fill="#3f6fb0"/><path d="M32 32L54.5 45A26 26 0 0 1 32 58z" fill="#3fae2a"/>
    <path d="M32 32L32 58A26 26 0 0 1 9.5 45z" fill="#a855f7"/><path d="M32 32L9.5 45A26 26 0 0 1 9.5 19z" fill="#e8392f"/><path d="M32 32L9.5 19A26 26 0 0 1 32 6z" fill="#3f6fb0"/>
    <circle cx="32" cy="32" r="7" fill="#ffd23f" stroke="#a35a00" stroke-width="2.5"/>`),
};

export function icon(name, cls = '') {
  const span = document.createElement('span');
  span.innerHTML = icons[name] || '';
  const svg = span.firstChild;
  if (cls) svg.setAttribute('class', cls);
  return svg;
}
