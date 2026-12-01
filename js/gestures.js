// Touch gestures: drag a sheet down to close it, and swipe sideways on a main screen to move between tabs.
import { R } from './store.js';
import { A, $, $$, closeSheet } from './ui.js';

const NOGRAB = 'input,textarea,select,[contenteditable],input[type=range],[data-noswipe]';
// Something under the finger scrolls sideways on its own (chip rows, photo strips, charts), so the swipe is its.
function scrollsX(el, stop) {
  for (; el && el !== stop; el = el.parentElement) {
    if (el.scrollWidth > el.clientWidth + 2) { const o = getComputedStyle(el).overflowX; if (o === 'auto' || o === 'scroll') return true; }
  }
  return false;
}

/* ---------- sheets: drag down to close ---------- */
function sheetDrag() {
  const sh = $('#sheet'), wrap = $('#sheetwrap'), scrim = $('#sheetwrap .scrim');
  let y0 = 0, x0 = 0, t0 = 0, dy = 0, on = false, dead = false;
  sh.addEventListener('touchstart', e => {
    if (e.touches.length !== 1 || e.target.closest(NOGRAB)) { dead = true; return; }
    dead = false; on = false; dy = 0;
    y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = Date.now();
  }, { passive: true });
  sh.addEventListener('touchmove', e => {
    if (dead) return;
    const d = e.touches[0].clientY - y0, dx = e.touches[0].clientX - x0;
    if (!on) {
      // only when the sheet is scrolled to the top and the finger is clearly going down
      if (d < 8 || Math.abs(dx) > d || sh.scrollTop > 0) { if (Math.abs(d) > 8 || Math.abs(dx) > 8) dead = true; return; }
      on = true; y0 = e.touches[0].clientY; sh.style.transition = 'none';
    }
    dy = Math.max(0, e.touches[0].clientY - y0);
    e.preventDefault();
    sh.style.transform = `translateY(${dy}px)`;
    if (scrim) scrim.style.opacity = String(Math.max(0.2, 1 - dy / 500));
  }, { passive: false });
  const end = () => {
    if (!on) return; on = false;
    const v = dy / Math.max(1, Date.now() - t0), shut = dy > 120 || (dy > 40 && v > 0.5);
    sh.style.transition = 'transform .22s cubic-bezier(.2,.8,.2,1)';
    if (scrim) scrim.style.transition = 'opacity .22s';
    if (shut) {
      sh.style.transform = `translateY(${sh.offsetHeight + 40}px)`; if (scrim) scrim.style.opacity = '0';
      setTimeout(() => { closeSheet(); reset(); }, 200);
    } else { sh.style.transform = ''; if (scrim) scrim.style.opacity = ''; setTimeout(reset, 230); }
  };
  const reset = () => { sh.style.transition = ''; sh.style.transform = ''; if (scrim) { scrim.style.transition = ''; scrim.style.opacity = ''; } };
  sh.addEventListener('touchend', end); sh.addEventListener('touchcancel', end);
  // a new sheet should never open half-dragged
  new MutationObserver(() => { if (!wrap.hidden && !on) reset(); }).observe(wrap, { attributes: true, attributeFilter: ['hidden'] });
}

/* ---------- main screens: swipe left/right for the next/previous tab ---------- */
function tabSwipe() {
  const views = $('#views');
  let x0 = 0, y0 = 0, t0 = 0, ok = false;
  views.addEventListener('touchstart', e => {
    const t = e.touches[0], w = window.innerWidth;
    ok = e.touches.length === 1 && $('#sheetwrap').hidden && t.clientX > 20 && t.clientX < w - 20 && !e.target.closest(NOGRAB) && !scrollsX(e.target, views);
    x0 = t.clientX; y0 = t.clientY; t0 = Date.now();
  }, { passive: true });
  views.addEventListener('touchend', e => {
    if (!ok) return; ok = false;
    const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 70 || Math.abs(dy) > Math.abs(dx) * 0.5 || Date.now() - t0 > 700) return;
    const order = $$('#tabbar .tab').map(b => b.dataset.arg), i = order.indexOf(R.cur), j = i + (dx < 0 ? 1 : -1);
    if (i < 0 || j < 0 || j >= order.length) return;
    A.go(order[j]);
    const v = $('#v-' + order[j]); if (v) { v.classList.remove('swl', 'swr'); void v.offsetWidth; v.classList.add(dx < 0 ? 'swl' : 'swr'); }
  }, { passive: true });
}

export function initGestures() { sheetDrag(); tabSwipe(); }
