// Lock In screens: the contract card on Today, the "you're late" sheet that opens every time you come back with
// something overdue, the morning reckoning for yesterday's misses, and the setup sheet.
import { S, R, save, day, touch, render } from '../store.js';
import { todayK, addDays, esc, pdk, routineName } from '../core.js';
import { A, CH, I, $, openSheet, setSheet, closeSheet, toast, toggle, haptic } from '../ui.js';
import { lockOn, lockWeek, orders, overdue, reckoningDue, lockRecord, LV } from '../lock.js';
import { pushSync, pushOnNow } from '../push.js';
import { Social, post } from '../social.js';
import { calOn, calSync } from '../calsync.js';

const late = n => (n >= 90 ? Math.round(n / 60) + ' h' : n + ' min') + ' late';
const GO = { breakfast: 'mealNow', lunch: 'mealNow', dinner: 'mealNow', wo: 'startPlanned', cardio: 'cardio' };

/* ---------- Today: the contract ---------- */
export function lockCard() {
  if (!lockOn(S) || R.day !== todayK()) return '';
  const wk = lockWeek(S), os = orders(S), rec = lockRecord(S), L = S.lock;
  const bar = (n, v, t, u = '') => `<div class="lkb"><div class="row between small"><span>${n}</span><b>${v}${u}<span class="faint"> / ${t}${u}</span></b></div><div class="pbar c-${v >= t ? 'win' : 'accent'}" style="height:6px"><i style="width:${Math.min(100, (v / (t || 1)) * 100)}%"></i></div></div>`;
  const ic = o => o.s === 'done' ? `<span class="lki ok">${I.check}</span>` : o.s === 'late' ? `<span class="lki bad">!</span>` : `<span class="lki">${I.clock}</span>`;
  const sub = o => o.s === 'done' ? (o.skip ? 'Skipped' : 'Done') : o.s === 'late' ? late(o.late) : o.at;
  return `<div class="card lockc"><div class="row between"><span class="dlab">${I.flame}LOCKED IN · ${LV[L.lvl].toUpperCase()}</span><button class="link small" data-act="lockSetup">Edit</button></div>
    <div class="g2 mt">${S.modules.train ? bar('Lifts this week', wk.lifts, wk.liftT) : ''}${S.modules.cardio ? bar('Cardio', wk.cmin, wk.cardioT, ' min') : ''}</div>
    ${wk.lost ? `<p class="small bad mt">${wk.liftT} lifts can’t happen this week anymore. Get as close as you can.</p>` : wk.tight ? `<p class="small bad mt">${wk.liftsLeft} lift${wk.liftsLeft > 1 ? 's' : ''} in ${wk.left} day${wk.left > 1 ? 's' : ''}. No more rest days this week.</p>` : ''}
    <div class="lab faint small b mt">TODAY</div>
    <div class="lko">${os.map(o => `<button class="lkr ${o.s}" data-act="${o.s === 'done' ? 'noop' : GO[o.id]}" data-arg="${GO[o.id] === 'mealNow' ? o.id : ''}">${ic(o)}<span class="grow ell">${esc(o.n)}</span><span class="small ${o.s === 'late' ? 'bad' : 'faint'}">${sub(o)}</span></button>`).join('')}</div>
    ${rec.days.length ? `<div class="lkrec mt">${rec.days.map(x => `<i class="${x.clean ? 'c' : 'm'}" title="${x.k}"></i>`).join('')}<span class="faint small">${rec.run ? rec.run + ' clean day' + (rec.run > 1 ? 's' : '') + ' in a row' : 'Last ' + rec.days.length + ' days'}</span></div>` : ''}</div>`;
}
A.noop = () => {};

/* ---------- you're late: opens every time you come back with something overdue ---------- */
let gateAt = 0;
export function lockGate(force) {
  if (!lockOn(S) || !S.onboarded || (!force && !$('#sheetwrap').hidden)) return false;
  if (!force && Date.now() - gateAt < 4 * 60000) return false; // not on every flick back to the app
  const os = overdue(S); if (!os.length) return false;
  gateAt = Date.now();
  openSheet('lockgate', 'You’re late', gateHTML(os));
  return true;
}
function gateHTML(os) {
  return `<p class="muted small" style="margin-top:-6px">${S.lock.why ? `You said: “${esc(S.lock.why)}”` : 'This is what you signed up for.'}</p>
  <div class="list mt">${os.map(o => `<div class="li"><span class="ic c-${o.id === 'wo' ? 'train' : o.id === 'cardio' ? 'move' : 'food'}">${o.id === 'wo' ? I.dumb : o.id === 'cardio' ? I.run : I.cam}</span><span><span class="t">${esc(o.n)}</span><span class="s bad">${late(o.late)}</span></span>
    <span class="row" style="gap:6px"><button class="btn xs" data-act="gateGo" data-arg="${o.id}">${o.id === 'wo' || o.id === 'cardio' ? 'Start' : 'Log it'}</button>${o.id === 'wo' || o.id === 'cardio' ? '' : `<button class="btn xs ghost" data-act="gateSkip" data-arg="${o.id}">Skipped</button>`}</span></div>`).join('')}</div>
  ${S.lock.stake ? `<p class="faint small mt">On the line: ${esc(S.lock.stake)}</p>` : ''}`;
}
A.gateGo = id => { closeSheet(); const f = A[GO[id]]; if (f) f(id); };
A.gateSkip = t => { const d = day(todayK()); d.skip = { ...(d.skip || {}), [t]: true }; touch(todayK()); haptic(); toast('Marked skipped. It still counts as a miss'); const os = overdue(S); if (os.length) setSheet(gateHTML(os)); else closeSheet(); render(); };

/* ---------- the reckoning: yesterday's misses, answered before anything else ---------- */
const WHY = ['No time', 'Too tired', 'Forgot', 'Didn’t feel like it', 'Sick or hurt', 'Ate and didn’t log'];
const RK = { why: '', fix: '' };
export function reckonOpen() {
  const r = reckoningDue(S); if (!r) return false;
  RK.why = ''; RK.fix = '';
  openSheet('reckon', 'Yesterday', reckonHTML(r));
  return true;
}
A.reckon = () => { if (!reckonOpen()) toast('Nothing to answer for'); };
function reckonHTML(r) {
  const wo = r.miss.find(x => x.id === 'wo');
  return `<p class="muted" style="margin-top:-4px">${pdk(r.k).toLocaleDateString('en-CA', { weekday: 'long' })} you missed:</p>
  <div class="list">${r.miss.map(x => `<div class="li noic"><span class="t">${esc(x.n)}</span><span class="bad b">Missed</span></div>`).join('')}</div>
  <div class="lab mt2">What happened?</div><div class="row wrap" style="gap:8px">${WHY.map(w => `<button class="chip ${RK.why === w ? 'on' : ''}" data-act="rkWhy" data-arg="${esc(w)}">${esc(w)}</button>`).join('')}</div>
  ${wo ? `<div class="lab mt2">Make up ${esc(wo.n)}</div><div class="seg">${[['today', 'Today'], ['tmr', 'Tomorrow'], ['no', 'Let it go']].map(([k, n]) => `<button class="${RK.fix === k ? 'on' : ''}" data-act="rkFix" data-arg="${k}">${n}</button>`).join('')}</div>` : ''}
  <p class="faint small mt">Never miss twice. One miss is an accident, two is the start of a new habit.</p>
  <button class="btn wide mt" data-act="rkDone" ${!RK.why || (wo && !RK.fix) ? 'disabled' : ''}>Own it</button>
  ${S.lock.shame && Social.on ? `<p class="faint tiny center mt">Your friends will see this miss in the feed.</p>` : ''}`;
}
A.rkWhy = w => { RK.why = w; setSheet(reckonHTML(reckoningDue(S))); };
A.rkFix = f => { RK.fix = f; setSheet(reckonHTML(reckoningDue(S))); };
A.rkDone = async () => {
  const r = reckoningDue(S); if (!r || !RK.why) return;
  const wo = r.miss.find(x => x.id === 'wo');
  if (wo && RK.fix && RK.fix !== 'no') { const k = RK.fix === 'today' ? todayK() : addDays(todayK(), 1); S.planOv[k] = wo.fx; }
  S.lock.log[r.k] = { miss: r.miss.map(x => x.n), why: RK.why, fix: RK.fix || '' };
  save(); haptic(); closeSheet(); render();
  toast(wo && RK.fix === 'today' ? `${wo.n} is back on for today` : wo && RK.fix === 'tmr' ? `${wo.n} is on tomorrow` : 'Logged. Don’t miss twice');
  if (S.lock.shame && Social.on) { try { await post('miss', r.k, '', { miss: r.miss.map(x => x.n).join(', '), why: RK.why }); } catch (e) {} }
};

/* ---------- setup ---------- */
A.lockSetup = () => { S.lock.asked = true; save(); openSheet('lock', 'Lock In', setupHTML(), { full: true }); };
function setupHTML() {
  const L = S.lock, f = (k, label, type, extra = '') => `<label class="field"><span>${label}</span><input type="${type}" value="${esc(L[k])}" data-ch="lkSet" data-k="${k}" ${extra}></label>`;
  return `<p class="muted small" style="margin-top:-6px">Built stops being polite. Reminders keep coming until you log, the gym reminder follows up until you go, and every morning you answer for what you missed yesterday.</p>
  <div class="card tight mt"><div class="li noic"><span><span class="t">Lock In</span><span class="s">${L.on ? 'On since ' + pdk(L.since).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }) : 'Off'}</span></span>${toggle('lkOn', L.on)}</div></div>
  <div class="lab mt2">How hard</div><div class="seg">${Object.entries(LV).map(([k, n]) => `<button class="${L.lvl === k ? 'on' : ''}" data-act="lkLvl" data-arg="${k}">${n}</button>`).join('')}</div>
  <p class="faint small">${L.lvl === 'brutal' ? 'Up to 4 follow-ups per meal and workout, every 30–60 min, until it’s done.' : 'Two follow-ups per meal and workout: at 45 min and 2 hours late.'}</p>
  <div class="lab mt2">The contract, every week</div>
  <div class="g2">${f('lifts', 'Lifts', 'number', 'inputmode="numeric" min="1" max="7"')}${f('cardio', 'Cardio minutes', 'number', 'inputmode="numeric" min="0" step="5"')}</div>
  <div class="lab mt2">Your day</div>
  <div class="g3">${f('wake', 'Up at', 'time')}${f('bed', 'Bed at', 'time')}${f('cardioAt', 'Cardio at', 'time')}</div>
  <p class="faint small">Nothing before you’re up or after bed. Meal and gym times come from Notifications.</p>
  <div class="lab mt2">Why you’re doing this</div>${f('why', 'Shows up in your reminders', 'text', 'maxlength="80" placeholder="Summer. Done being soft."')}
  <div class="lab mt2">What’s on the line</div>${f('stake', 'Shown when you’re about to miss', 'text', 'maxlength="60" placeholder="$20 to my brother"')}
  <div class="card tight mt"><div class="li noic"><span><span class="t">Tell friends when I miss</span><span class="s">${Social.on ? 'Your misses go in the friends feed' : 'Sign in on the Friends tab first'}</span></span>${toggle('lkShame', L.shame)}</div></div>
  <div class="lab mt2">Calendar alarms too</div>
  <div class="card tight"><button class="li noic" data-act="setCal"><span><span class="t">${calOn() ? 'Your Built calendar has alarms' : 'Add the Built calendar'}</span><span class="s">Meals, gym and cardio show up as events that alarm, plus each follow-up. They drop off once you log.</span></span><span class="chev">${I.chev}</span></button></div>
  <p class="faint small">iPhone hides alerts from subscribed calendars by default. Turn them on: Settings → Apps → Calendar → Calendar Accounts → Subscribed Calendars → Built → turn off <b>Remove Alerts</b>.</p>
  ${pushOnNow() ? '' : `<div class="note mt">Notifications are off on this phone, so most of this can’t reach you. <button class="link" data-act="setRemind">Turn them on</button></div>`}
  <button class="btn wide mt2" data-act="closeSheet">Done</button>`;
}
const redraw = () => { save(); pushSync(); calSync(1000); setSheet(setupHTML()); render(); };
A.lkOn = () => { const L = S.lock; L.on = !L.on; if (L.on && !L.since) L.since = todayK(); if (L.on) { const N = S.settings.notif = S.settings.notif || {}; ['morning', 'meals', 'workout', 'recap', 'streak'].forEach(k => { N[k] = true; }); } haptic(); redraw(); if (L.on) toast('Locked in. No more excuses'); };
A.lkLvl = v => { S.lock.lvl = v; redraw(); };
A.lkShame = () => { S.lock.shame = !S.lock.shame; redraw(); };
CH.lkSet = el => { const k = el.dataset.k, L = S.lock; let v = el.value; if (k === 'lifts') v = Math.max(0, Math.min(7, Math.round(+v || 0))); if (k === 'cardio') v = Math.max(0, Math.min(1000, Math.round(+v || 0))); if ((k === 'wake' || k === 'bed' || k === 'cardioAt') && !/^\d{2}:\d{2}$/.test(v)) return; L[k] = v; save(); pushSync(); render(); };
export const lockAsk = () => { if (!S.onboarded || S.lock.asked || !$('#sheetwrap').hidden) return false; A.lockSetup(); return true; };
