// Lock In: a weekly contract (lifts and cardio), today's non-negotiables, what's overdue right now, and yesterday's
// misses that you have to answer for. Pure: node tests import it. The server escalates reminders from lockState().
import { addDays, todayK, wkStart, dayDiff, liftDone, cardioMin, planned, routineName, MEAL_L, LOCK_DEF } from './core.js';
import { mealTimes, workoutTime } from './habits.js';

export { LOCK_DEF };
export const lockOn = S => !!(S.lock && S.lock.on);
export const LV = { hard: 'Hard', brutal: 'Brutal' };
// Minutes after the due time that each follow-up goes out. The push server (lifted-push) keeps the same table.
export const STAGES = { hard: { meal: [0, 45, 120], wo: [0, 45, 105], cardio: [0, 90] }, brutal: { meal: [0, 30, 60, 120], wo: [0, 30, 60, 105, 165], cardio: [0, 45, 90] } };
const MEAL3 = ['breakfast', 'lunch', 'dinner'];
const toMin = hm => { const m = /^(\d{1,2}):(\d{2})$/.exec(hm || ''); return m ? +m[1] * 60 + +m[2] : null; };
const nowMin = (now = new Date()) => now.getHours() * 60 + now.getMinutes();
const hhmm = ms => { if (!ms) return ''; const t = new Date(ms); return String(t.getHours()).padStart(2, '0') + ':' + String(t.getMinutes()).padStart(2, '0'); };
// When something got done, as HH:MM, if we know.
export function doneAt(d, id) {
  if (!d) return '';
  if (id === 'wo') return d.wo && (d.wo.end || d.wo.start) ? hhmm(d.wo.end || d.wo.start) : '';
  const ts = (d.meals || []).filter(m => m.type === id && /^\d{1,2}:\d{2}$/.test(m.t || '')).map(m => m.t.padStart(5, '0')).sort();
  return ts[0] || '';
}
export const mealDone = (d, t) => !!(d && ((d.meals || []).some(m => m.type === t) || (d.skip && d.skip[t])));

// This week (Mon–Sun) against the contract.
export function lockWeek(S, today = todayK()) {
  const L = S.lock || LOCK_DEF, ws = wkStart(today), gone = dayDiff(ws, today), left = 7 - gone; // days left, counting today
  let lifts = 0, cmin = 0;
  for (let i = 0; i <= gone; i++) { const d = S.days[addDays(ws, i)]; if (!d) continue; if (liftDone(d)) lifts++; cmin += cardioMin(d); }
  const d = S.days[today], liftsLeft = Math.max(0, L.lifts - lifts), cardioLeft = Math.max(0, L.cardio - cmin);
  const avail = left - (d && liftDone(d) ? 1 : 0); // a day you already lifted can't take another lift
  const cardioToday = d ? cardioMin(d) : 0;
  // what today has to cover so the rest of the week stays possible
  const need = Math.max(10, Math.ceil((cardioLeft + cardioToday) / left / 5) * 5), cNeed = cardioLeft ? Math.max(0, Math.min(cardioLeft, need - cardioToday)) : 0;
  return { lifts, liftT: L.lifts, cmin, cardioT: L.cardio, left, liftsLeft, cardioLeft, cardioToday, cNeed,
    lost: liftsLeft > avail, tight: liftsLeft > 0 && liftsLeft >= avail };
}

// What a day still owed at the end of it: the planned workout, and any of the three meals you didn't log.
export function missesOf(S, k) {
  const d = S.days[k] || {}, out = [], fx = planned(S, k);
  if (S.modules.train && fx !== 'rest' && !liftDone(d)) out.push({ id: 'wo', n: routineName(S, fx), fx });
  if (S.modules.food) MEAL3.forEach(t => { if (!mealDone(d, t)) out.push({ id: t, n: MEAL_L[t] + ' log' }); });
  return out;
}
// Yesterday's misses you haven't answered yet. Answering is how you get back into the app.
export function reckoningDue(S, today = todayK()) {
  if (!lockOn(S)) return null;
  const k = addDays(today, -1), L = S.lock;
  if (!L.since || k < L.since || (L.log && L.log[k])) return null;
  const miss = missesOf(S, k);
  if (!miss.length) return null;
  const d = S.days[k] || {}, fx = planned(S, k), all = [];
  if (S.modules.food) MEAL3.slice(0, 1).forEach(t => all.push(t));
  if (S.modules.train && fx !== 'rest') all.push('wo');
  if (S.modules.food) MEAL3.slice(1).forEach(t => all.push(t));
  const items = all.map(id => { const m = miss.find(x => x.id === id); return m ? { id, n: id === 'wo' ? m.n : MEAL_L[id], missed: true } : { id, n: id === 'wo' ? routineName(S, fx) : MEAL_L[id], missed: false, at: doneAt(d, id) || (id !== 'wo' && d.skip && d.skip[id] ? 'Skipped' : 'Done') }; });
  return { k, miss, items };
}

// Today's list: each meal, the workout, cardio. Status: done, late (past due), next (still to come).
export function orders(S, today = todayK(), now = new Date()) {
  const d = S.days[today] || {}, mt = mealTimes(S, today), m = nowMin(now), out = [], wk = lockWeek(S, today);
  const st = (done, at, grace = 30) => done ? 'done' : toMin(at) != null && m > toMin(at) + grace ? 'late' : 'next';
  if (S.modules.food) MEAL3.forEach(t => out.push({ id: t, n: MEAL_L[t], at: mt[t].at, s: st(mealDone(d, t), mt[t].at), done: doneAt(d, t), skip: !!(d.skip && d.skip[t]), late: Math.max(0, m - toMin(mt[t].at)) }));
  const fx = planned(S, today);
  if (S.modules.train && fx !== 'rest') { const at = workoutTime(S, today).at; out.push({ id: 'wo', n: routineName(S, fx), at, s: st(liftDone(d), at, 45), done: doneAt(d, 'wo'), late: Math.max(0, m - toMin(at)) }); }
  if (S.modules.cardio && lockOn(S) && (wk.cNeed || wk.cardioToday)) { const at = S.lock.cardioAt; out.push({ id: 'cardio', n: wk.cNeed ? `${wk.cNeed} min cardio` : 'Cardio', at, s: st(!wk.cNeed, at, 60), late: Math.max(0, m - toMin(at)) }); }
  return out.sort((a, b) => (toMin(a.at) || 0) - (toMin(b.at) || 0));
}
export const overdue = (S, today = todayK(), now = new Date()) => orders(S, today, now).filter(o => o.s === 'late');

// What the push server needs to escalate.
export function lockState(S, today = todayK()) {
  if (!lockOn(S)) return null;
  const L = S.lock, wk = lockWeek(S, today), r = reckoningDue(S, today);
  return { lvl: L.lvl, wake: L.wake, bed: L.bed, cAt: L.cardioAt, why: String(L.why || '').slice(0, 80), stake: String(L.stake || '').slice(0, 60),
    wk: { l: wk.lifts, lt: wk.liftT, c: wk.cmin, ct: wk.cardioT, left: wk.left, lost: wk.lost, tight: wk.tight }, cNeed: wk.cNeed,
    miss: r ? r.miss.map(x => x.n) : [], skip: Object.keys((S.days[today] || {}).skip || {}) };
}

// The record: how many of the last n days were clean (nothing missed) since Lock In started.
export function lockRecord(S, today = todayK(), n = 14) {
  const L = S.lock || LOCK_DEF, out = [];
  for (let i = n; i >= 1; i--) { const k = addDays(today, -i); if (!L.since || k < L.since) continue; const miss = missesOf(S, k); out.push({ k, clean: !miss.length, miss, ans: (L.log || {})[k] }); }
  let run = 0; for (let i = out.length - 1; i >= 0 && out[i].clean; i--) run++;
  return { days: out, clean: out.filter(x => x.clean).length, run };
}
