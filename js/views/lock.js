// Lock In screens: the contract card on Today, the "you're late" sheet that opens every time you come back with
// something overdue, the morning reckoning for yesterday's misses, and the setup sheet.
import { S, R, save, day, touch, render, scoreOf } from '../store.js';
import { todayK, addDays, esc, pdk, routineName, MEAL_L } from '../core.js';
import { A, CH, I, $, openSheet, setSheet, closeSheet, toast, toggle, haptic } from '../ui.js';
import { lockOn, lockWeek, orders, overdue, reckoningDue, lockRecord, LV } from '../lock.js';
import { pushSync, pushOnNow } from '../push.js';
import { Social, post } from '../social.js';
import { calOn, calSync } from '../calsync.js';

const dur = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ' ' + (n % 60) : ''}` : n + ' min';
const late = n => dur(n) + ' late';
const nowMin = () => { const t = new Date(); return t.getHours() * 60 + t.getMinutes(); };
const toM = hm => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : 0; };
const until = (at, nm) => { const n = toM(at) - nm; return n > 0 ? 'In ' + dur(n) : 'Due now'; };
const hms = s => [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(x => String(x).padStart(2, '0')).join(':');
const GO = { breakfast: 'mealNow', lunch: 'mealNow', dinner: 'mealNow', wo: 'startPlanned', cardio: 'cardio' };

/* ---------- Today: the contract ---------- */
export function lockCard() {
  if (!lockOn(S) || R.day !== todayK()) return '';
  const wk = lockWeek(S), os = orders(S), rec = lockRecord(S), L = S.lock, nm = nowMin();
  const lateN = os.filter(o => o.s === 'late').length, owed = os.filter(o => o.s === 'next').length, first = os.find(o => o.s === 'late');
  const hl = !lateN && !owed ? `<em class="ok">All clear.</em> ${os.length} of ${os.length}.` : `${lateN ? `<em>${lateN} late.</em> ` : ''}${owed ? `${owed} to go.` : 'Nothing else today.'}`;
  const deck = first ? `${esc(first.n)} was due ${first.at}. ${first.id === 'wo' || first.id === 'cardio' ? 'Go now' : 'Log it before anything else'}.`
    : wk.lost ? `${wk.liftT} lifts can’t happen this week anymore. Get as close as you can.`
    : wk.tight ? `${wk.liftsLeft} lift${wk.liftsLeft > 1 ? 's' : ''} in ${wk.left} day${wk.left > 1 ? 's' : ''}. No more rest days this week.`
    : owed ? `Next: ${esc(os.find(o => o.s === 'next').n)} at ${os.find(o => o.s === 'next').at}.` : 'Every order done. Tomorrow starts at ' + esc(L.wake) + '.';
  const ic = o => o.s === 'done' ? `<span class="lki">${I.check}</span>` : o.s === 'late' ? `<span class="lki">!</span>` : `<span class="lki"></span>`;
  const sub = o => o.s === 'done' ? (o.skip ? 'Skipped' : 'Done' + (o.done ? ' ' + o.done : '')) : o.s === 'late' ? late(o.late) : until(o.at, nm);
  return `<div class="card lockc"><div class="lkh"><span class="dlab">${I.lock}Locked in · ${LV[L.lvl]}</span><button class="link" data-act="lockSetup">Edit</button></div>
    <div class="lkhl">${hl}</div><p class="deck">${deck}</p>
    <div class="lkw">${S.modules.train ? `<div class="lkb"><span class="lab">Lifts / wk</span><span class="blocks">${Array.from({ length: wk.liftT }, (_, i) => `<i class="${i < wk.lifts ? 'f' : ''}"></i>`).join('')}</span><span class="v">${wk.lifts}<span> / ${wk.liftT}</span></span></div>` : ''}
      ${S.modules.cardio ? `<div class="lkb"><span class="lab">Cardio / wk</span><span class="meter"><i style="width:${Math.min(100, (wk.cmin / (wk.cardioT || 1)) * 100)}%"></i></span><span class="v">${wk.cmin}<span> / ${wk.cardioT} min</span></span></div>` : ''}</div>
    <div class="lko"><div class="lhd lab"><span>Due</span><span></span><span>Order</span><span>Status</span></div>
      ${os.map(o => `<button class="lkr ${o.s}" data-act="${o.s === 'done' ? 'noop' : GO[o.id]}" data-arg="${GO[o.id] === 'mealNow' ? o.id : ''}"><span class="tm">${o.at}</span>${ic(o)}<span class="nm ell">${esc(o.n)}</span><span class="st">${sub(o)}</span></button>`).join('')}</div>
    ${rec.days.length ? `<div class="lkrec">${rec.days.map(x => `<i class="${x.clean ? '' : 'm'}" title="${x.k}"></i>`).join('')}<span>${rec.run ? rec.run + ' clean day' + (rec.run > 1 ? 's' : '') + ' running' : 'Last ' + rec.days.length + ' days'}</span></div>` : ''}</div>`;
}
A.noop = () => {};

/* ---------- you're late: opens every time you come back with something overdue ---------- */
let gateAt = 0;
export function lockGate(force) {
  if (!lockOn(S) || !S.onboarded || (!force && !$('#sheetwrap').hidden)) return false;
  if (!force && Date.now() - gateAt < 4 * 60000) return false; // not on every flick back to the app
  const os = overdue(S); if (!os.length) return false;
  gateAt = Date.now();
  openSheet('lockgate', null, gateHTML(os), { full: true, cls: 'gate' });
  gateTick(); try { navigator.vibrate && navigator.vibrate([12, 60, 12]); } catch (e) {}
  return true;
}
let gateT = 0;
function gateTick() {
  clearInterval(gateT);
  gateT = setInterval(() => { const el = $('#gclk'); if (!el) { clearInterval(gateT); return; } const t = new Date(), s = (t.getHours() * 60 + t.getMinutes() - toM(el.dataset.at)) * 60 + t.getSeconds(); el.textContent = hms(Math.max(0, s)); }, 1000);
}
function gateHTML(os) {
  const f = os.slice().sort((a, b) => toM(a.at) - toM(b.at))[0], t = new Date(), now = String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0');
  const secs = Math.max(0, ((t.getHours() * 60 + t.getMinutes()) - toM(f.at)) * 60 + t.getSeconds());
  return `<div class="gtop"><span>Lock In · ${LV[S.lock.lvl]} · ${now}</span><button class="x" data-act="closeSheet" aria-label="Close">${I.x}</button></div>
  <h2>You’re<br>late.</h2><div class="clock" id="gclk" data-at="${f.at}">${hms(secs)}</div><div class="lab">Since ${esc(f.n.toLowerCase())} was due · ${f.at}</div>
  ${S.lock.why ? `<p class="why"><small>You said</small>“${esc(S.lock.why)}”</p>` : ''}
  <div class="gl">${os.map(o => { const mv = o.id === 'wo' || o.id === 'cardio'; return `<div class="gr"><div><b>${esc(o.n)}</b><span>Due ${o.at} · ${late(o.late)}</span></div><div class="row" style="gap:6px"><button class="btn" data-act="gateGo" data-arg="${o.id}">${mv ? 'Start' : 'Log it'}</button>${mv ? '' : `<button class="btn ghost" data-act="gateSkip" data-arg="${o.id}">Skipped</button>`}</div></div>`; }).join('')}</div>
  ${S.lock.stake ? `<p class="stake">On the line: ${esc(S.lock.stake)}</p>` : ''}<p class="back">Closing this doesn’t clear it. It comes back every time you open Built.</p>`;
}
A.gateGo = id => { closeSheet(); const f = A[GO[id]]; if (f) f(id); };
A.gateSkip = t => { const d = day(todayK()); d.skip = { ...(d.skip || {}), [t]: true }; touch(todayK()); haptic(); toast('Marked skipped. It still counts as a miss'); const os = overdue(S); if (os.length) setSheet(gateHTML(os)); else closeSheet(); render(); };

/* ---------- the reckoning: yesterday's misses, answered before anything else ---------- */
const WHY = ['No time', 'Too tired', 'Forgot', 'Didn’t feel like it', 'Sick or hurt', 'Ate and didn’t log'];
const RK = { why: '', fix: '' };
export function reckonOpen() {
  const r = reckoningDue(S); if (!r) return false;
  RK.why = ''; RK.fix = '';
  openSheet('reckon', 'Reckoning', reckonHTML(r), { full: true, cls: 'reck' });
  return true;
}
A.reckon = () => { if (!reckonOpen()) toast('Nothing to answer for'); };
function reckonHTML(r) {
  const wo = r.miss.find(x => x.id === 'wo'), it = r.items || r.miss.map(x => ({ ...x, missed: true })), done = it.filter(x => !x.missed).length;
  const sc = scoreOf(r.k), pct = done / (it.length || 1), names = r.miss.map(x => x.id === 'wo' ? x.n : MEAL_L[x.id].toLowerCase());
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' and ' + names.at(-1) : names[0];
  return `<div class="kick">${pdk(r.k).toLocaleDateString('en-CA', { weekday: 'long', day: 'numeric', month: 'short' })} · Lock In · ${LV[S.lock.lvl]}</div>
  <h2>Yesterday:<br><em>${done} of ${it.length}.</em></h2>
  <p class="deck">You missed ${esc(list)}. Day closed at ${sc.total}. ${pct <= 0.5 ? 'Not good enough.' : 'Close. Not enough.'}</p>
  <div class="box">${it.map(o => o.missed ? `<div><small class="ms">${esc(o.n)}</small><b class="x2">Missed</b></div>` : `<div><small>${esc(o.n)}</small><b>${esc(o.at)}</b></div>`).join('')}</div>
  <div class="q">What happened?</div><div class="chips">${WHY.map(w => `<button class="chip ${RK.why === w ? 'on' : ''}" data-act="rkWhy" data-arg="${esc(w)}">${esc(w)}</button>`).join('')}</div>
  ${wo ? `<div class="q">Make up ${esc(wo.n)}</div><div class="seg">${[['today', 'Today'], ['tmr', 'Tomorrow'], ['no', 'Let it go']].map(([k, n]) => `<button class="${RK.fix === k ? 'on' : ''}" data-act="rkFix" data-arg="${k}">${n}</button>`).join('')}</div>` : ''}
  <p class="rule"><b>Never miss twice.</b> One miss is an accident. Two is the start of a new habit.</p>
  <button class="btn wide mt" data-act="rkDone" ${!RK.why || (wo && !RK.fix) ? 'disabled' : ''}>Own it</button>
  ${S.lock.shame && Social.on ? `<p class="foot">Friends will see this miss in the feed</p>` : ''}`;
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
