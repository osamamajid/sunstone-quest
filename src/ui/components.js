// Reusable UI building blocks shared by every screen.
import { icon } from './icons.js';
import { sfx } from '../audio.js';

export function h(tag, props = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'html') el.innerHTML = v;
    else el.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const tap = (fn) => (e) => { sfx.click(); fn && fn(e); };

export function goldButton(label, onClick, { cls = '', arrows = false } = {}) {
  return h('button', { class: `btn-gold stroke ${cls}`, onClick: tap(onClick) },
    arrows ? h('span', { class: 'arr' }, '◀') : null, label, arrows ? h('span', { class: 'arr' }, '▶') : null);
}

export function greenButton(label, onClick, cls = '') {
  return h('button', { class: `btn-green ${cls}`, onClick: tap(onClick) }, label);
}

/** Currency capsule: icon + value + green plus. Returns {el, set(v)} */
export function counter(iconName, value, onPlus) {
  const val = h('span', { class: 'val stroke' }, fmt(value));
  const el = h('div', { class: 'counter' }, icon(iconName, 'ic'), val, onPlus ? h('button', { class: 'plus', onClick: tap(onPlus) }, '+') : null);
  return { el, set: (v) => { val.textContent = fmt(v); } };
}

export function sideButton(iconName, label, onClick, badge = 0) {
  const b = h('span', { class: 'badge' }, String(badge));
  const el = h('button', { class: 'side-btn', onClick: tap(onClick) }, icon(iconName), h('span', { class: 'lbl' }, label));
  if (badge) el.append(b);
  return { el, setBadge(n) { if (n > 0) { b.textContent = n; el.append(b); } else b.remove(); } };
}

export function navBar(active, go) {
  const items = [['home', 'HOME', 'lobby'], ['map', 'ADVENTURE', 'map'], ['shop', 'SHOP', 'shop'], ['bag', 'OUTFITS', 'bag'], ['gear', 'MORE', 'more']];
  return h('div', { class: 'bottom-nav' }, items.map(([ic, lbl, key]) =>
    h('button', { class: `nav-btn ${key === active ? 'active' : ''}`, onClick: tap(() => go(key)) }, icon(ic), h('span', { class: 'stroke' }, lbl))));
}

export function bar(frac, label = '', gold = false) {
  const fill = h('i', { style: { width: `${Math.max(0, Math.min(1, frac)) * 100}%` } });
  const txt = h('b', {}, label);
  const el = h('div', { class: `bar ${gold ? 'gold' : ''}` }, fill, txt);
  return { el, set(f, l) { fill.style.width = `${Math.max(0, Math.min(1, f)) * 100}%`; if (l != null) txt.textContent = l; } };
}

let modalRoot = null;
export function modal(title, body, { onClose, closable = true } = {}) {
  closeModal();
  const box = h('div', { class: 'panel modal' },
    h('h2', {}, h('span', { class: 'plaque' }, title)),
    closable ? h('button', { class: 'close', onClick: tap(() => { closeModal(); onClose && onClose(); }) }, '✕') : null,
    h('div', { class: 'modal-body' }, body));
  modalRoot = h('div', { class: 'modal-back' }, box);
  document.getElementById('ui').append(modalRoot);
  return modalRoot;
}
export function closeModal() { if (modalRoot) { modalRoot.remove(); modalRoot = null; } }

export function toast(text) {
  const t = h('div', { class: 'toast stroke' }, text);
  document.getElementById('ui').append(t);
  setTimeout(() => t.remove(), 1900);
}

export function fmt(n) { return Math.floor(n).toLocaleString('en-US'); }
