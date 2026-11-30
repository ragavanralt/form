// Train: weekly plan, routines, exercise library with muscle diagrams, live workout sessions, AI import.
import { S, R, day, get, touch, render, hist, scoreOf, on } from '../store.js';
import { todayK, addDays, wkStart, pdk, esc, fmt, uid, num, nint, DOW, DOWL, planned, routineName, liftDone, prCheck, overload, e1rm, tierOf } from '../core.js';
import { A, CH, I, $, openSheet, setSheet, closeSheet, toast, haptic, beep, confetti, pickFiles, Sheet } from '../ui.js';
import { EXERCISES, MUSCLES, GROUPS, EQUIP, PROGRAMS, CARDIO, CARDIO_MET, findEx, allEx, groupOf } from '../exercises.js';
import { bodyMap, heatMap } from '../body.js';
import { exDrawing } from '../draw.js';
import { levelUps } from '../build.js';
import { line, spark } from '../charts.js';
import { aiOn, importWorkouts, errMsg } from '../ai.js';
import { postWorkout } from './friends.js';
import { artRest, artWorkouts } from '../art.js';

const exInfo = n => findEx(n, S.customEx) || { n, p: ['other'], s: [], e: '', c: '' };
const thumb = n => exDrawing(exInfo(n));
const unit = () => S.profile.units || 'kg';

export function vTrain() {
  const t = todayK(), ws = wkStart(t), h = hist();
  const wkDays = Array.from({ length: 7 }, (_, i) => addDays(ws, i));
  let x = `<div class="top"><div><div class="sub">${h.sessions.length} workouts</div><h1>Train</h1></div><div class="row"><button class="iconbtn" data-act="library" aria-label="Exercise library">${I.book}</button><button class="iconbtn" data-act="importSheet" aria-label="Import">${I.upload}</button></div></div>`;
  x += `<div class="week">${wkDays.map(k => { const fx = planned(S, k), done = liftDone(get(k)); return `<button class="wd ${k === t ? 'today' : ''} ${done ? 'done' : ''}" data-act="planDay" data-arg="${k}"><span>${DOW[pdk(k).getDay()][0]}</span><b>${pdk(k).getDate()}</b><i class="d ${done ? 'done' : fx === 'rest' ? '' : k < t ? 'miss' : 'plan'}"></i></button>`; }).join('')}</div>`;
  const d = get(t), fx = planned(S, t);
  const aw = activeWo();
  if (aw) x += `<button class="hcard c-train hero" data-act="openSession"><div class="hh"><span>${I.timer}In progress</span><i>${I.chev}</i></div><div class="vv">${esc(aw.name)}</div></button>`;
  else if (liftDone(d)) x += `<button class="hcard c-train" data-act="sessionDetail" data-arg="${t}"><div class="hh"><span>${I.check}Done today</span><i>${I.chev}</i></div><div class="vv">${esc(d.wo.name)}</div></button>`;
  else if (fx !== 'rest') { const r = S.routines.find(q => q.id === fx); x += `<div class="hcard c-train hero"><div class="hh"><span>${I.dumb}Today</span><i>${r ? r.ex.length + ' exercises' : ''}</i></div><div class="vv">${esc(routineName(S, fx))}</div><div class="row mt"><button class="btn grow" data-act="startPlanned">${I.play} Start</button><button class="btn ghost" data-act="pickWorkout">Other</button></div></div>`; }
  else { const art = h.sessions.length ? artRest() : ''; x += `<button class="hcard c-train${art ? ' wrest' : ''}" data-act="pickWorkout"><div class="hh"><span>${I.moon}Rest day</span><i>Train anyway${I.chev}</i></div>${art}<div class="vv">Recover</div>${art ? '<span class="sub2">Nothing planned today. Muscle grows on days like this.</span>' : ''}</button>`; }
  const vol = {}; h.sessions.filter(s => s.date >= ws).forEach(s => s.ex.forEach(e => { const info = exInfo(e.name); info.p.forEach(m => { vol[m] = (vol[m] || 0) + e.sets; }); info.s.forEach(m => { vol[m] = (vol[m] || 0) + e.sets * 0.5; }); }));
  const hv = {}; Object.keys(vol).forEach(m => { hv[m] = Math.min(1, vol[m] / 12); });
  x += `<div class="hcard c-train"><div class="hh"><span>${I.target}This week</span></div><div class="exhero" style="padding:4px 0 0">${heatMap(hv)}</div></div>`;
  x += `<div class="sect"><h2>Routines</h2><button class="link" data-act="routineNew">New</button></div>`;
  x += S.routines.length ? `<div class="card tight"><div class="list">${S.routines.map(r => { const days = Object.entries(S.plan).filter(([, v]) => v === r.id).map(([k2]) => DOW[k2]); return `<button class="exrow" data-act="routine" data-arg="${r.id}"><span class="th">${thumb((r.ex[0] || {}).name || 'Lat Pulldown')}</span><span><b>${esc(r.name)}</b><span>${days.length ? days.join(' · ') : r.ex.length + ' exercises'}</span></span><span class="chev">${I.chev}</span></button>`; }).join('')}</div></div><button class="btn line wide" data-act="programs">Browse programs</button>`
    : `<div class="card empty">${I.dumb}<b>No routines yet</b><span>Pick a program or import your own.</span><div class="row wrap"><button class="btn sm" data-act="programs">Programs</button><button class="btn sm ghost" data-act="importSheet">Import</button></div></div>`;
  if (h.sessions.length) {
    const top = Object.entries(h.map).sort((a, b) => b[1].length - a[1].length).slice(0, 6);
    x += `<div class="sect"><h2>Lifts</h2></div><div class="card tight"><div class="list">${top.map(([n, rows]) => `<button class="exrow" data-act="exDetail" data-arg="${esc(n)}"><span class="th">${thumb(n)}</span><span><b>${esc(n)}</b><span>${rows.at(-1).top.w} × ${rows.at(-1).top.r}</span></span><span>${spark(rows.slice(-10).map(r => r.e1), { w: 64, h: 24 })}</span></button>`).join('')}</div></div>`;
    x += `<div class="sect"><h2>History</h2><button class="link" data-act="histAll">All</button></div><div class="card tight"><div class="list">${h.sessions.slice(-5).reverse().map(s => `<button class="li noic" data-act="sessionDetail" data-arg="${s.date}"><span><span class="t">${esc(s.name)}</span><span class="s">${pdk(s.date).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })}${s.prs ? ' · ' + s.prs + ' PR' : ''}</span></span><span class="r">${fmt(s.vol)} ${unit()}</span></button>`).join('')}</div></div>`;
  }
  else x += `<div class="sect"><h2>History</h2></div><div class="empty">${artWorkouts()}<b>No workouts yet</b><span>Finish your first session and your lifts, records and volume show up here.</span></div>`;
  x += `<button class="btn ghost wide mt" data-act="logPast">${I.plus} Log a past workout</button>`;
  $('#v-train').innerHTML = x;
}

/* ---------- plan ---------- */
A.planDay = k => {
  const fx = planned(S, k), dow = pdk(k).getDay();
  openSheet('plan', DOWL[dow] + ', ' + pdk(k).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }), `<div class="lab faint small b" style="margin-bottom:8px">THIS DAY ONLY</div><div class="row wrap" style="gap:6px">${[['rest', 'Rest'], ...S.routines.map(r => [r.id, r.name])].map(([id, n]) => `<button class="chip ${fx === id ? 'on' : ''}" data-act="planSet" data-arg="${k}|${id}|once">${esc(n)}</button>`).join('')}</div>
  <div class="lab faint small b" style="margin:18px 0 8px">EVERY ${DOWL[dow].toUpperCase()}</div><div class="row wrap" style="gap:6px">${[['rest', 'Rest'], ...S.routines.map(r => [r.id, r.name])].map(([id, n]) => `<button class="chip ${S.plan[dow] === id ? 'on' : ''}" data-act="planSet" data-arg="${k}|${id}|always">${esc(n)}</button>`).join('')}</div>
  ${k === todayK() && fx !== 'rest' ? `<button class="btn wide mt2" data-act="startPlanned">${I.play} Start ${esc(routineName(S, fx))}</button>` : ''}`);
};
A.planSet = a => { const [k, id, mode] = a.split('|'); if (mode === 'always') { S.plan[pdk(k).getDay()] = id; delete S.planOv[k]; } else S.planOv[k] = id; touch(); closeSheet(); render(); toast(mode === 'always' ? 'Weekly plan updated' : 'Changed for this day'); };
A.planMenu = () => A.planDay(todayK());

/* ---------- programs ---------- */
A.programs = () => openSheet('progs', 'Programs', `<p class="muted small" style="margin-top:-6px">Proven starting points. Everything is editable after.</p><div class="col mt">${Object.entries(PROGRAMS).map(([id, p]) => `<button class="rt" data-act="useProgram" data-arg="${id}"><span><b>${p.n}</b><span class="faint small" style="display:block">${p.d}</span></span><span class="chev">${I.chev}</span></button>`).join('')}</div>`);
export function applyProgram(id, replacePlan = true) {
  const p = PROGRAMS[id]; if (!p) return;
  const ids = {};
  Object.entries(p.r).forEach(([key, [name, ex]]) => { const r = { id: uid(), name, ex: ex.map(([n, s, rp]) => ({ name: n, sets: s, reps: rp, note: '' })) }; S.routines.push(r); ids[key] = r.id; });
  if (replacePlan) { for (let i = 0; i < 7; i++) S.plan[i] = 'rest'; Object.entries(p.days).forEach(([dw, key]) => { S.plan[dw] = ids[key]; }); }
}
A.useProgram = id => { applyProgram(id); touch(); closeSheet(); render(); toast(PROGRAMS[id].n + ' added to your week'); };

/* ---------- routines ---------- */
let ED = null;
A.routineNew = () => { ED = { id: uid(), name: 'New routine', ex: [], fresh: true }; routineEditor(); };
A.routine = id => { const r = S.routines.find(x => x.id === id); if (!r) return; ED = JSON.parse(JSON.stringify(r)); routineEditor(); };
function routineEditor() {
  openSheet('routine', '', `<div class="field"><span>Name</span><input value="${esc(ED.name)}" data-ch="rName" style="font-size:20px;font-weight:700"></div>
  <div class="sec"><div class="lab">Exercises</div><div class="list">${ED.ex.map((e, i) => `<div class="exrow" style="grid-template-columns:52px minmax(0,1fr) auto"><button class="th" data-act="exDetail" data-arg="${esc(e.name)}">${thumb(e.name)}</button><span><b class="ell">${esc(e.name)}</b><span class="row" style="gap:6px;margin-top:4px"><input type="number" inputmode="numeric" value="${e.sets}" data-ch="rSets" data-i="${i}" style="width:56px;padding:6px;text-align:center;font-size:14px"> <span class="faint small">sets of</span> <input value="${esc(e.reps)}" data-ch="rReps" data-i="${i}" style="width:74px;padding:6px;text-align:center;font-size:14px"></span></span><span class="col" style="gap:4px"><button class="x" data-act="rUp" data-arg="${i}" aria-label="Move up" style="transform:rotate(-90deg)">${I.chev}</button><button class="x" data-act="rDel" data-arg="${i}" aria-label="Remove">${I.x}</button></span></div>`).join('') || '<p class="muted small">No exercises yet.</p>'}</div>
  <button class="btn ghost wide mt" data-act="exPick" data-arg="routine">+ Add exercise</button></div>
  <div class="row mt2">${!ED.fresh ? `<button class="btn danger" data-act="rRemove" aria-label="Delete routine">${I.trash}</button>` : ''}<button class="btn ghost grow" data-act="rStart">${I.play} Start now</button><button class="btn grow" data-act="rSave">Save</button></div>`, { full: true });
}
CH.rName = el => { ED.name = el.value; };
CH.rSets = el => { ED.ex[+el.dataset.i].sets = Math.max(1, nint(el.value) || 1); };
CH.rReps = el => { ED.ex[+el.dataset.i].reps = el.value; };
A.rUp = i => { i = +i; if (i > 0) { [ED.ex[i - 1], ED.ex[i]] = [ED.ex[i], ED.ex[i - 1]]; routineEditor(); } };
A.rDel = i => { ED.ex.splice(+i, 1); routineEditor(); };
A.rSave = () => { const i = S.routines.findIndex(r => r.id === ED.id); const r = { id: ED.id, name: ED.name.trim() || 'Routine', ex: ED.ex }; if (i >= 0) S.routines[i] = r; else S.routines.push(r); touch(); closeSheet(); render(); toast('Routine saved'); };
A.rRemove = () => { if (!confirm('Delete this routine? Past workouts stay in your history.')) return; S.routines = S.routines.filter(r => r.id !== ED.id); Object.keys(S.plan).forEach(k => { if (S.plan[k] === ED.id) S.plan[k] = 'rest'; }); touch(); closeSheet(); render(); };
A.rStart = () => { A.rSave(); startWorkout(ED.id); };

/* ---------- exercise library ---------- */
const LIB = { q: '', g: 'All', e: '', mode: 'browse' };
A.library = () => { LIB.mode = 'browse'; openSheet('lib', 'Exercises', libHTML(), { full: true }); };
A.exPick = mode => { LIB.mode = mode; openSheet('lib', 'Add exercise', libHTML(), { full: true }); };
function libHTML() {
  const q = LIB.q.toLowerCase();
  const list = allEx(S.customEx).filter(x => (LIB.g === 'All' || (GROUPS[LIB.g] || []).includes(x.p[0])) && (!LIB.e || x.e === LIB.e) && (!q || x.n.toLowerCase().includes(q) || x.p.some(m => (MUSCLES[m] || '').toLowerCase().includes(q))));
  return `<input type="search" placeholder="Search ${EXERCISES.length + S.customEx.length} exercises or a muscle" value="${esc(LIB.q)}" data-ch="libQ" id="libq">
  <div class="chips mt">${['All', ...Object.keys(GROUPS)].map(g => `<button class="chip ${LIB.g === g ? 'on' : ''}" data-act="libG" data-arg="${g}">${g}</button>`).join('')}</div>
  <div class="chips mt">${['', ...EQUIP].map(e => `<button class="chip ${LIB.e === e ? 'on' : ''}" data-act="libE" data-arg="${e}">${e || 'Any equipment'}</button>`).join('')}</div>
  <div class="list mt">${list.slice(0, 120).map(x => `<button class="exrow" data-act="${LIB.mode === 'browse' ? 'exDetail' : 'exAdd'}" data-arg="${esc(x.n)}"><span class="th">${thumb(x.n)}</span><span><b>${esc(x.n)}</b><span>${x.p.map(m => MUSCLES[m] || m).join(', ')} · ${x.e}</span></span>${LIB.mode === 'browse' ? `<span class="chev">${I.chev}</span>` : `<span class="iconbtn" style="width:32px;height:32px">${I.plus}</span>`}</button>`).join('') || '<p class="muted small center">No match.</p>'}</div>
  <button class="btn line wide mt" data-act="exCustom">Create a custom exercise</button>`;
}
CH.libQ = el => { LIB.q = el.value; const p = el.selectionStart; setSheet(libHTML()); const n = $('#libq'); if (n) { n.focus(); n.setSelectionRange(p, p); } };
A.libG = g => { LIB.g = g; setSheet(libHTML()); };
A.libE = e => { LIB.e = e; setSheet(libHTML()); };
A.exAdd = n => {
  const x = exInfo(n); const reps = ['abs', 'obliques', 'calves', 'delts', 'rdelt', 'biceps', 'triceps', 'forearms'].includes(x.p[0]) ? '10–15' : '8–12';
  if (LIB.mode === 'routine') { ED.ex.push({ name: n, sets: 3, reps, note: '' }); routineEditor(); }
  else if (LIB.mode === 'session') { const w = curWo(); if (!w) return; w.ex.push(prefill(mkEx({ name: n, sets: 3, reps }), curK())); tw(); openSession(); }
};
A.exCustom = () => { setSheet(`<div class="col"><div class="field"><span>Name</span><input id="cxn" placeholder="Cable Y-Raise"></div><div class="field"><span>Main muscle</span><select id="cxm">${Object.entries(MUSCLES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><div class="field"><span>Equipment</span><select id="cxe">${EQUIP.map(e => `<option>${e}</option>`).join('')}</select></div><button class="btn wide" data-act="exCustomSave">Save exercise</button><button class="btn ghost wide" data-act="libBack">Back</button></div>`); };
A.exCustomSave = () => { const n = ($('#cxn').value || '').trim(); if (!n) return; S.customEx.push({ n, p: [$('#cxm').value], s: [], e: $('#cxe').value, c: '' }); touch(); LIB.q = n; setSheet(libHTML()); };
A.libBack = () => setSheet(libHTML());
A.exDetail = n => {
  const x = exInfo(n), rows = hist().map[n] || [];
  const best = rows.length ? rows.reduce((b, r) => (r.e1 > b.e1 ? r : b), rows[0]) : null;
  openSheet('ex', esc(n), `<div class="exhero draw">${exDrawing(x, { anim: on('anim') })}</div>
  <div class="row wrap mt" style="gap:6px">${x.p.map(m => `<span class="pill win">${MUSCLES[m] || m}</span>`).join('')}${x.s.map(m => `<span class="pill">${MUSCLES[m] || m}</span>`).join('')}${x.e ? `<span class="pill">${x.e}</span>` : ''}</div>
  ${x.c ? `<div class="note mt"><span class="lab">How to</span><br>${esc(x.c)}</div>` : ''}
  ${rows.length ? `<div class="hstats"><div class="hs"><small>Est. 1RM</small><b>${Math.round(best.e1)}<em>${unit()}</em></b></div><div class="hs"><small>Best set</small><b>${best.top.w} × ${best.top.r}</b></div><div class="hs"><small>Sessions</small><b>${rows.length}</b></div></div>
  <div class="card mt2"><div class="chd2"><span>Estimated 1RM</span><b>${unit()}</b></div>${line(rows.slice(-20).map(r => ({ x: pdk(r.date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' }), y: Math.round(r.e1) })), { dots: true, area: true })}</div>
  <div class="list mt">${rows.slice(-8).reverse().map(r => `<div class="li noic"><span><span class="t">${pdk(r.date).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })}</span><span class="s">${r.sets.map(s => s.w + ' × ' + s.r).join(' · ')}</span></span><span class="r">${fmt(r.vol)}</span></div>`).join('')}</div>` : '<p class="muted small mt">No history yet. Your sets and records show up here.</p>'}`, { full: true });
};

/* ---------- sessions ---------- */
function mkEx(e) { const info = exInfo(e.name); return { id: uid(), name: e.name, muscle: info.p[0], reps: e.reps || '8–12', note: e.note || '', rest: +e.rest || 0, sets: Array.from({ length: +e.sets || 3 }, () => ({ w: '', r: '', k: 'N', done: false })) }; }
// Fill each set with last time's weight and reps (warm-ups aside), so a normal session is just ticking boxes.
function prefill(e, before = todayK()) {
  const last = (hist().map[e.name] || []).filter(x => x.date < before).at(-1); if (!last) return e;
  e.sets.forEach((s, i) => { const p = last.sets[i] || last.sets.at(-1); if (p && !s.w && !s.r && !s.done) { s.w = String(p.w); s.r = String(p.r); } });
  return e;
}
export function startWorkout(rid, name) {
  EDK = null;
  if (activeWo()) { openSession(); return; }
  const t = todayK(), d = day(t);
  if (liftDone(d) && !confirm('You already finished a workout today. Start another? It replaces today’s.')) return;
  const r = S.routines.find(x => x.id === rid);
  d.wo = { id: uid(), rid: r ? r.id : '', name: r ? r.name : name || 'Workout', status: 'active', start: Date.now(), end: 0, ex: r ? r.ex.map(mkEx) : [] };
  d.wo.ex.forEach(e => prefill(e, t));
  touch(t); closeSheet(); openSession(); render();
}
A.startPlanned = () => { const fx = planned(S, todayK()); if (fx === 'rest') { A.pickWorkout(); return; } startWorkout(fx); };
A.pickWorkout = () => openSheet('pickwo', 'Start a workout', `<div class="col">${S.routines.map(r => `<button class="rt" data-act="startR" data-arg="${r.id}"><span><b>${esc(r.name)}</b><span class="faint small" style="display:block">${r.ex.length} exercises</span></span><span class="chev">${I.play}</span></button>`).join('')}<button class="rt" data-act="startEmpty"><span><b>Empty workout</b><span class="faint small" style="display:block">Add exercises as you go</span></span><span class="chev">${I.plus}</span></button></div>${!S.routines.length ? `<button class="btn ghost wide mt" data-act="programs">Browse programs</button>` : ''}`);
A.startR = id => startWorkout(id);
A.startEmpty = () => startWorkout('', 'Workout');
A.openSession = () => { EDK = null; openSession(); };
// EDK is set while editing a finished or past workout; otherwise the session is today's active one.
let EDK = null;
// The live workout is today's, or one started last night that's still going past midnight.
export function activeKey() {
  const t = todayK(), d = get(t); if (d.wo && d.wo.status === 'active') return t;
  const y = addDays(t, -1), w = get(y).wo; if (w && w.status === 'active' && Date.now() - (w.start || 0) < 12 * 3600000) return y;
  return '';
}
const activeWo = () => { const k = activeKey(); return k ? get(k).wo : null; };
const curWo = () => (EDK ? get(EDK).wo || null : activeWo());
const curK = () => EDK || activeKey() || todayK();
const tw = () => touch(curK());
// Whether you were on the live workout screen. Saved so that when the phone kills the app in the
// background and it relaunches, you land back on the workout instead of Today. Only a manual
// close (X, tapping outside, Escape, or switching tabs) clears it; see app.js.
const UI_KEY = 'form2:ui';
export function onWorkout(v) { try { if (v === undefined) return localStorage.getItem(UI_KEY) !== 'off'; localStorage.setItem(UI_KEY, v ? 'on' : 'off'); } catch (e) {} return true; }
export function resumeWorkout() { if (!onWorkout()) return false; if (CL) { openCardio(); return true; } if (!activeWo()) return false; EDK = null; openSession(); return true; }
function openSession() {
  const w = curWo(); if (!w) return;
  if (!EDK) onWorkout(true);
  const kind = Sheet.kind; const sc = kind === 'session' ? $('#sheet').scrollTop : 0;
  openSheet('session', (EDK ? 'Edit · ' : '') + esc(w.name), sessionHTML(w), { full: true, onClose: () => { if (EDK) { EDK = null; render(); } paintDock(); } });
  const x = $('#sheet .shead .x'); if (x) { x.insertAdjacentHTML('beforebegin', `<span class="row shbtns"><button class="iconbtn" data-act="woMenu" aria-label="Workout options">${I.dots}</button></span>`); $('#sheet .shbtns').appendChild(x); }
  if (kind === 'session') $('#sheet').scrollTop = sc;
  paintDock();
}
function sessionHTML(w) {
  const h = hist(), t = todayK();
  const done = w.ex.reduce((a, e) => a + e.sets.filter(s => s.done).length, 0), all = w.ex.reduce((a, e) => a + e.sets.length, 0);
  const vol = w.ex.reduce((a, e) => a + e.sets.filter(s => s.done && s.k !== 'W').reduce((b, s) => b + num(s.w) * num(s.r), 0), 0);
  const prs = w.ex.reduce((a, e) => a + e.sets.filter(s => s.pr).length, 0);
  const cur = w.ex.flatMap(e => e.sets).find(s => !s.done);
  const prev = ghostSession(w), pd = prev && prev.end && prev.start ? prev.end - prev.start : 0;
  const head = EDK
    ? `<div class="lab mt">${pdk(EDK).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })}</div><div class="field mt"><span>Duration (minutes)</span><input type="number" inputmode="numeric" value="${w.end && w.start ? Math.round((w.end - w.start) / 60000) : ''}" placeholder="60" data-ch="woDur"></div>`
    : `<div class="wohead mt"><button class="big${Date.now() - w.start >= 3600000 ? ' h' : ''}" id="welap" data-act="woTime" aria-label="Fix the start time">${clockOf(w.start)}</button><div class="gx"><span class="lab">Elapsed</span><span class="cmp">${pd >= 60000 && pd < 6 * 3600000 ? `Last ${esc(w.name)} <b>${clock(pd)}</b><br>` : ''}<button data-act="restSet">Rest <b>${restLbl(S.settings.rest)}</b> per set</button></span></div></div>`;
  return `<div class="wohero c-train">${head}
  <div class="hstats"><div class="hs"><small>Sets</small><b>${done}<em>/ ${all}</em></b></div><div class="hs"><small>Volume</small><b>${fmt(vol)}<em>${unit()}</em></b></div><div class="hs"><small>PRs</small><b>${prs}</b></div></div>
  ${all ? `<div class="setbar" aria-label="${done} of ${all} sets">${w.ex.map(e => e.sets.map(s => `<i class="${s.pr ? 'p' : s.done ? 'f' : ''}"></i>`).join('')).join('<i class="g"></i>')}</div>` : ''}</div>
  ${ghostBar(w)}
  <div class="session mt2">${w.ex.map((e, i) => { const o = overload(h, e.name, e.reps, t); const exDone = e.sets.length && e.sets.every(s => s.done); return `<div class="sx ${exDone ? 'done' : ''}">
    <div class="sxh"><button class="th" data-act="exDetail" data-arg="${esc(e.name)}">${thumb(e.name)}</button><span><b>${esc(e.name)}</b><span>${e.sets.length} × ${esc(e.reps)}${e.rest ? ' · rest ' + restLbl(e.rest) : ''}</span></span><button class="x" data-act="exMenu" data-arg="${i}" aria-label="Exercise options">${I.dots}</button></div>
    ${e.note ? `<div class="note small" style="margin:6px 0 0">${esc(e.note)}</div>` : ''}<div class="hint">${esc(o.line)}${o.next ? ` · try <b>${o.next.w} × ${o.next.r}</b>` : ''}${ghostDelta(e)}</div>${o.stall ? `<div class="note small" style="margin-top:6px">${esc(o.stall)}</div>` : ''}
    <div class="sets"><div class="set h"><span>Set</span><span>Prev</span><span>${unit()}</span><span>Reps</span><span></span></div>
    ${e.sets.map((s, j) => { const prev = (h.map[e.name] || []).filter(r => r.date !== t).at(-1); const pv = prev && (prev.sets[j] || null); const pr = s.pr ? ' class="pr"' : ''; return `<div class="set ${s.done ? 'done' : ''} ${!EDK && s === cur ? 'cur' : ''}"><button class="k ${s.k}" data-act="setKind" data-arg="${i}|${j}">${s.k !== 'N' ? s.k : j + 1 - e.sets.slice(0, j).filter(x => x.k === 'W').length}</button><span class="pv">${pv ? pv.w + '×' + pv.r : '–'}</span><input type="number" inputmode="decimal"${pr} value="${esc(s.w)}" placeholder="${pv ? pv.w : '0'}" data-ch="setW" data-i="${i}" data-j="${j}"><input type="number" inputmode="numeric"${pr} value="${esc(s.r)}" placeholder="${s.ph || (pv ? pv.r : '') || String(e.reps).split(/[–-]/)[0]}" data-ch="setR" data-i="${i}" data-j="${j}"><button class="ck" data-act="setDone" data-arg="${i}|${j}" aria-label="Complete set">${I.check}</button></div>${s.pr ? `<div style="margin:6px 0 2px 44px"><span class="prtag">${esc(s.pr)}</span></div>` : ''}`; }).join('')}</div>
    <div class="setfoot"><button class="btn xs ghost" data-act="setAdd" data-arg="${i}">+ Set</button>${e.sets.length > 1 ? `<button class="btn xs ghost" data-act="setRem" data-arg="${i}">− Set</button>` : ''}</div></div>`; }).join('')}</div>
  <button class="btn ghost wide mt" data-act="exPick" data-arg="session">+ Add exercise</button>
  <p class="lab center mt">Tap a set number: W warm-up · D drop · F failure</p>
  <div class="row mt2"><button class="btn danger" data-act="woDiscard" aria-label="${EDK ? 'Delete' : 'Discard'} workout">${I.trash}</button><button class="btn grow" data-act="${EDK ? 'woSave' : 'woFinish'}">${EDK ? 'Save changes' : 'Finish workout'}</button></div>`;
}
const elapsed = s => { const m = Math.floor((Date.now() - s) / 60000); return m >= 60 ? Math.floor(m / 60) + ' h ' + (m % 60) + ' min' : m + ' min'; };
// The session clock: m:ss, or h:mm:ss past an hour.
const clockOf = s => clock(Math.max(0, Date.now() - (s || Date.now())));
// Typing in a set fills the sets below it that you haven't touched or finished yet.
function fillDown(el, f) {
  const w = curWo(); if (!w) return;
  const i = +el.dataset.i, j = +el.dataset.j, e = w.ex[i], s0 = e.sets[j]; s0[f] = el.value; s0['e' + f] = 1;
  e.sets.forEach((s, j2) => { if (j2 <= j || s.done || s['e' + f] || s.k === 'W') return; s[f] = el.value; const inp = document.querySelector(`[data-ch="set${f.toUpperCase()}"][data-i="${i}"][data-j="${j2}"]`); if (inp) inp.value = el.value; });
  tw();
}
CH.setW = el => fillDown(el, 'w');
CH.setR = el => fillDown(el, 'r');
CH.woDur = el => { const w = curWo(); if (!w) return; if (!w.start) w.start = pdk(curK()).getTime() + 12 * 3600000; w.end = w.start + Math.max(0, nint(el.value)) * 60000; tw(); };
const KINDS = { N: 'W', W: 'D', D: 'F', F: 'N' }, KIND_L = { N: 'Working set', W: 'Warm-up set', D: 'Drop set', F: 'Set to failure' };
A.setKind = a => { const [i, j] = a.split('|').map(Number); const s = curWo().ex[i].sets[j]; s.k = KINDS[s.k] || 'N'; if (s.k === 'W') s.pr = ''; toast(KIND_L[s.k]); tw(); openSession(); };
const restLbl = v => (v < 60 ? v + 's' : Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0'));
const ISO = ['abs', 'obliques', 'calves', 'biceps', 'triceps', 'delts', 'rdelt', 'forearms'];
const restFor = e => e.rest || (ISO.includes(exInfo(e.name).p[0]) ? Math.min(S.settings.rest, 75) : S.settings.rest);
A.setDone = a => {
  const [i, j] = a.split('|').map(Number), w = curWo(), e = w.ex[i], s = e.sets[j];
  if (!s.done) {
    if (!s.w) { const inp = document.querySelector(`[data-ch="setW"][data-i="${i}"][data-j="${j}"]`); s.w = inp && inp.placeholder !== '0' ? inp.placeholder : s.w; }
    if (!s.r) { const inp = document.querySelector(`[data-ch="setR"][data-i="${i}"][data-j="${j}"]`); s.r = inp ? inp.placeholder : ''; }
    if (!num(s.r)) { toast('Add the reps first'); return; }
    s.done = true; s.pr = s.k === 'W' || EDK ? '' : prCheck(hist(), e.name, num(s.w), num(s.r), curK());
    if (s.pr) { haptic([20, 40, 20]); confetti(60); toast(s.pr + '! ' + e.name); }
    else haptic(12);
    if (!EDK && !w.cAsk && cardioWanted() && w.ex.every(x => x.sets.every(y => y.done))) { w.cAsk = 1; endRest(); tw(); cardioAsk(); return; }
    if (!EDK && S.settings.autoRest !== false) startRest(restFor(e));
  } else { s.done = false; s.pr = ''; }
  tw(); openSession();
};
A.setAdd = i => { const e = curWo().ex[+i]; const last = e.sets.at(-1) || {}; e.sets.push({ w: last.w || '', r: '', k: 'N', done: false }); tw(); openSession(); };
A.setRem = i => { const e = curWo().ex[+i]; e.sets.pop(); tw(); openSession(); };
A.exMenu = i => { i = +i; const w = curWo(), e = w.ex[i]; openSheet('exm', esc(e.name), `<div class="list"><button class="li noic" data-act="exNote" data-arg="${i}"><span><span class="t">${e.note ? 'Edit note' : 'Add note'}</span>${e.note ? `<span class="s">${esc(e.note)}</span>` : ''}</span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="exRest" data-arg="${i}"><span><span class="t">Rest time</span><span class="s">${restLbl(restFor(e))}${e.rest ? '' : ' (default)'}</span></span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="exDetail" data-arg="${esc(e.name)}"><span class="t">History and how-to</span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="exSwap" data-arg="${i}"><span class="t">Swap exercise</span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="exMove" data-arg="${i}|-1"><span class="t">Move up</span><span></span></button><button class="li noic" data-act="exMove" data-arg="${i}|1"><span class="t">Move down</span><span></span></button><button class="li noic" data-act="exRemove" data-arg="${i}"><span class="t bad">Remove</span><span></span></button></div><button class="btn ghost wide mt" data-act="openSession">Back to workout</button>`); };
A.exMove = a => { const [i, d] = a.split('|').map(Number), w = curWo(), j = i + d; if (j < 0 || j >= w.ex.length) { openSession(); return; } [w.ex[i], w.ex[j]] = [w.ex[j], w.ex[i]]; tw(); openSession(); };
A.exRemove = i => { curWo().ex.splice(+i, 1); tw(); openSession(); };
let swapIdx = -1;
A.exSwap = i => { swapIdx = +i; const cur = exInfo(curWo().ex[swapIdx].name); const alts = allEx(S.customEx).filter(x => x.p[0] === cur.p[0] && x.n !== cur.n); openSheet('swap', 'Swap for', `<div class="list">${alts.map(x => `<button class="exrow" data-act="exSwapTo" data-arg="${esc(x.n)}"><span class="th">${thumb(x.n)}</span><span><b>${esc(x.n)}</b><span>${x.e}</span></span><span class="chev">${I.chev}</span></button>`).join('')}</div>`); };
A.exSwapTo = n => { const w = curWo(), e = w.ex[swapIdx]; const ne = prefill(mkEx({ name: n, sets: e.sets.length, reps: e.reps }), curK()); ne.was = e.was || e.name; w.ex[swapIdx] = ne; tw(); openSession(); };
A.exNote = i => { const e = curWo().ex[+i]; const n = prompt('Note for ' + e.name + ' (seat height, grip, cues…)', e.note || ''); if (n != null) { e.note = n.trim(); tw(); } openSession(); };
A.exRest = i => { const e = curWo().ex[+i]; openSheet('exr', 'Rest for ' + esc(e.name), `<div class="row wrap" style="gap:6px">${[[0, 'Default'], [45, '0:45'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [150, '2:30'], [180, '3:00'], [240, '4:00'], [300, '5:00']].map(([v, l]) => `<button class="chip ${(e.rest || 0) === v ? 'on' : ''}" data-act="exRestSet" data-arg="${i}|${v}">${l}</button>`).join('')}</div><p class="faint small mt">Default is ${restLbl(S.settings.rest)}, shorter for small muscles. Saved to the routine when you finish.</p>`); };
A.exRestSet = a => { const [i, v] = a.split('|').map(Number); curWo().ex[i].rest = v; tw(); openSession(); };
A.woRename = () => { const w = curWo(); const n = prompt('Workout name', w.name); if (n) { w.name = n.trim(); tw(); } openSession(); };
A.woDiscard = () => { if (!confirm(EDK ? 'Delete this workout? This can’t be undone.' : 'Discard this workout? Sets you logged will be deleted.')) return; const d = day(curK()); d.wo = null; tw(); if (!EDK) endRest(); EDK = null; closeSheet(); render(); };
A.woMenu = () => { const w = curWo(); openSheet('wom', esc(w.name), `<div class="list"><button class="li noic" data-act="woRename"><span class="t">Rename</span><span class="chev">${I.chev}</span></button>${EDK ? '' : `<button class="li noic" data-act="woTime"><span><span class="t">Fix the start time</span><span class="s">Started ${elapsed(w.start)} ago</span></span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="cardioAsk"><span><span class="t">Finish with cardio</span><span class="s">Saves the workout and starts a live timer</span></span><span class="chev">${I.run}</span></button><button class="li noic" data-act="restSet"><span><span class="t">Rest timer</span><span class="s">${S.settings.autoRest === false ? 'Manual' : 'Starts after each set'} · ${restLbl(S.settings.rest)}</span></span><span class="chev">${I.chev}</span></button>`}<button class="li noic" data-act="woSaveR"><span><span class="t">Save as a new routine</span><span class="s">Keep this lineup for next time</span></span><span class="chev">${I.chev}</span></button><button class="li noic" data-act="woDiscard"><span class="t bad">${EDK ? 'Delete workout' : 'Discard workout'}</span><span></span></button></div><button class="btn ghost wide mt" data-act="openSessionKeep">Back to workout</button>`); };
A.openSessionKeep = () => openSession();
A.woTime = () => { const w = curWo(); openSheet('wot', 'Started how long ago?', `<div class="field"><span>Minutes ago</span><input id="wotm" type="number" inputmode="numeric" value="${Math.round((Date.now() - w.start) / 60000)}"></div><div class="row wrap mt" style="gap:6px">${[0, 15, 30, 45, 60, 90].map(m => `<button class="chip" data-act="woTimeSet" data-arg="${m}">${m ? m + ' min' : 'Just now'}</button>`).join('')}</div><button class="btn wide mt2" data-act="woTimeSet">Save</button>`); };
A.woTimeSet = m => { const w = curWo(); const v = m != null && m !== '' ? +m : nint(($('#wotm') || {}).value); w.start = Date.now() - Math.max(0, v) * 60000; tw(); toast('Start time fixed'); openSession(); };
const toggleBtn = (act, on) => `<button class="toggle ${on ? 'on' : ''}" data-act="${act}" role="switch" aria-checked="${on}"></button>`;
A.restSet = () => openSheet('rst', 'Rest timer', `<div class="li noic"><span><span class="t">Start after each set</span><span class="s">Off means you start it yourself</span></span>${toggleBtn('restAuto', S.settings.autoRest !== false)}</div>
  <div class="lab faint small b mt2">DEFAULT REST</div><div class="row wrap mt" style="gap:6px">${[45, 60, 90, 120, 150, 180, 240, 300].map(v => `<button class="chip ${S.settings.rest === v ? 'on' : ''}" data-act="restLen" data-arg="${v}">${restLbl(v)}</button>`).join('')}</div>
  <div class="field mt"><span>Custom (seconds)</span><input type="number" inputmode="numeric" placeholder="e.g. 75" data-ch="restCustom"></div>
  <div class="li noic mt"><span><span class="t">Sound when rest ends</span></span>${toggleBtn('restSound', S.settings.sound)}</div>
  <div class="row mt2" style="gap:8px"><button class="btn ghost grow" data-act="restStart">Start ${restLbl(S.settings.rest)} now</button><button class="btn grow" data-act="${activeWo() ? 'openSessionKeep' : 'closeSheet'}">Done</button></div>`);
A.restAuto = () => { S.settings.autoRest = S.settings.autoRest === false; touch(); A.restSet(); };
A.restSound = () => { S.settings.sound = !S.settings.sound; touch(); A.restSet(); };
A.restLen = v => { S.settings.rest = +v; touch(); A.restSet(); };
CH.restCustom = el => { const v = nint(el.value); if (v >= 10 && v <= 900) { S.settings.rest = v; touch(); } };
A.restStart = () => { startRest(S.settings.rest); if (activeWo()) openSession(); else closeSheet(); };
A.woSaveR = () => { const w = curWo(); const n = prompt('Routine name', w.name + (S.routines.some(r => r.name === w.name) ? ' 2' : '')); if (!n) { openSession(); return; } S.routines.push({ id: uid(), name: n.trim(), ex: w.ex.map(e => ({ name: e.name, sets: e.sets.filter(s => s.k !== 'W').length || e.sets.length, reps: e.reps, note: e.note || '', rest: e.rest || 0 })) }); tw(); toast('Saved as ' + n.trim()); openSession(); };
A.woSave = () => {
  const w = curWo(); if (!w) return;
  const k = curK();
  w.ex.forEach(e => { e.sets = e.sets.filter(s => s.done || num(s.r)); e.sets.forEach(s => { if (num(s.r)) s.done = true; }); });
  w.ex = w.ex.filter(e => e.sets.length);
  if (!w.ex.length) { if (!confirm('No sets with reps. Delete this workout?')) { openSession(); return; } day(k).wo = null; }
  else { w.status = 'done'; if (!w.start) w.start = pdk(k).getTime() + 12 * 3600000; if (!w.end || w.end < w.start) w.end = w.start + 3600000; }
  tw(); EDK = null; closeSheet(); render(); toast('Workout saved');
  if (k === todayK()) postWorkout(k);
};
A.woEdit = k => { const d = get(k); if (!d.wo) return; if (d.wo.status === 'active') { EDK = null; openSession(); return; } EDK = k; openSession(); };
A.logPast = () => { const y = addDays(todayK(), -1); openSheet('lpast', 'Log a past workout', `<div class="field"><span>Date</span><input id="lpd" type="date" value="${y}" max="${todayK()}"></div><div class="lab faint small b mt2">WHAT YOU DID</div><div class="col mt">${S.routines.map(r => `<button class="rt" data-act="logPastGo" data-arg="${r.id}"><span><b>${esc(r.name)}</b><span class="faint small" style="display:block">${r.ex.length} exercises</span></span><span class="chev">${I.chev}</span></button>`).join('')}<button class="rt" data-act="logPastGo" data-arg=""><span><b>Empty workout</b><span class="faint small" style="display:block">Add exercises yourself</span></span><span class="chev">${I.plus}</span></button></div>`); };
A.logPastGo = rid => {
  const k = ($('#lpd') || {}).value || addDays(todayK(), -1);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || k > todayK()) { toast('Pick a date up to today'); return; }
  const d = day(k);
  if (d.wo && !confirm('There’s already a workout on that day. Replace it?')) return;
  const r = S.routines.find(x => x.id === rid), st = pdk(k).getTime() + 12 * 3600000;
  d.wo = { id: uid(), rid: r ? r.id : '', name: r ? r.name : 'Workout', status: 'done', start: st, end: st + 3600000, ex: r ? r.ex.map(mkEx) : [] };
  d.wo.ex.forEach(e => prefill(e, k));
  touch(k); EDK = k; openSession();
};
A.histAll = () => { const ss = hist().sessions.slice().reverse(); openSheet('hall', 'All workouts', `<div class="list">${ss.map(s2 => `<button class="li noic" data-act="sessionDetail" data-arg="${s2.date}"><span><span class="t">${esc(s2.name)}</span><span class="s">${pdk(s2.date).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} · ${s2.sets} sets</span></span><span class="chev">${I.chev}</span></button>`).join('')}</div><button class="btn ghost wide mt" data-act="logPast">${I.plus} Log a past workout</button>`, { full: true }); };
A.woFinish = () => {
  // Finishing by hand also offers cardio, once, if it wasn't offered on the last set.
  const w = curWo();
  if (w && !EDK && !w.cAsk && cardioWanted() && w.ex.some(e => e.sets.some(s => s.done || num(s.r)))) { w.cAsk = 1; tw(); endRest(); cardioAsk(); return; }
  const k = finishLift(); if (!k) return; summary(k, true); postWorkout(k); };
// Saves the live workout as done. Returns its day, or '' if there was nothing to save.
function finishLift() {
  const w = curWo(); if (!w) return ''; const k = curK();
  if (!w.ex.some(e => e.sets.some(s => s.done || num(s.r)))) { toast('Complete at least one set first'); openSession(); return ''; }
  // the lineup goes back into the routine as planned, including exercises skipped today
  const lineup = w.ex.map(e => ({ name: e.name, sets: e.sets.filter(s => s.k !== 'W').length || e.sets.length, reps: e.reps, note: e.note, rest: e.rest || 0 }));
  w.ex.forEach(e => { e.sets = e.sets.filter(s => s.done || num(s.r)); });
  w.ex = w.ex.filter(e => e.sets.length);
  w.ex.forEach(e => e.sets.forEach(s => { if (!s.done && num(s.r)) { s.done = true; s.pr = prCheck(hist(), e.name, num(s.w), num(s.r), k); } }));
  w.status = 'done'; w.end = Date.now();
  // remember the edited lineup back into the routine
  const r = S.routines.find(x => x.id === w.rid);
  if (r) r.ex = lineup;
  tw(); endRest(); closeSheet(); render();
  return k;
}
A.sessionDetail = k => summary(k, false);
function summary(k, fresh) {
  const w = get(k).wo; if (!w) return;
  const sets = w.ex.reduce((a, e) => a + e.sets.filter(s => s.done && s.k !== 'W').length, 0);
  const vol = w.ex.reduce((a, e) => a + e.sets.filter(s => s.done && s.k !== 'W').reduce((b, s) => b + num(s.w) * num(s.r), 0), 0);
  const prs = w.ex.flatMap(e => e.sets.filter(s => s.pr).map(s => ({ n: e.name, s })));
  const mus = [...new Set(w.ex.flatMap(e => exInfo(e.name).p))], sec = [...new Set(w.ex.flatMap(e => exInfo(e.name).s))].filter(m => !mus.includes(m));
  if (fresh) { confetti(prs.length ? 160 : 90); beep(988, 0.15); }
  openSheet('sum', fresh ? 'Workout complete' : esc(w.name), `<div class="exhero">${bodyMap(mus, sec)}</div>
  ${summaryExtras(k, w, vol)}<div class="hstats"><div class="hs"><small>Time</small><b>${w.end && w.start ? Math.round((w.end - w.start) / 60000) : '–'}<em>min</em></b></div><div class="hs"><small>Volume</small><b>${fmt(vol)}<em>${unit()}</em></b></div><div class="hs"><small>Sets</small><b>${sets}</b></div></div>
  ${prs.length ? `<div class="card mt2"><div class="chd"><h3>${I.trophy} ${prs.length} personal record${prs.length > 1 ? 's' : ''}</h3></div><div class="list">${prs.map(p => `<div class="li noic"><span><span class="t">${esc(p.n)}</span><span class="s">${esc(p.s.pr)}</span></span><span class="prtag">${p.s.w} × ${p.s.r}</span></div>`).join('')}</div></div>` : ''}
  <div class="list mt">${w.ex.map(e => `<div class="li noic"><span><span class="t">${esc(e.name)}</span><span class="s">${e.sets.filter(s => s.done).map(s => (s.k === 'W' ? 'W ' : '') + s.w + ' × ' + s.r).join(' · ')}</span></span><span></span></div>`).join('')}</div>
  ${sumCardio(k, fresh)}${fresh ? `<p class="lab center mt">${scoreOf(k).total} day score · training points locked in</p>` : ''}
  <div class="row mt" style="gap:8px"><button class="btn ghost grow" data-act="woEdit" data-arg="${k}">Edit workout</button><button class="btn grow" data-act="closeSheet">Done</button></div>`, { full: true });
}

/* ---------- rest timer dock ---------- */
const REST = { end: 0, total: 0, t: null };
function startRest(sec) { REST.total = sec; REST.end = Date.now() + sec * 1000; clearInterval(REST.t); REST.t = setInterval(tick, 250); paintDock(); }
function endRest() { REST.end = 0; clearInterval(REST.t); paintDock(); }
function tick() { const left = Math.ceil((REST.end - Date.now()) / 1000); if (left <= 0) { if (S.settings.sound) beep(880, 0.2); haptic([30, 60, 30]); endRest(); return; } const el = $('#restT'); if (el) el.textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0'); const e2 = $('#welap'); const w = activeWo(); if (e2 && w && !EDK) e2.textContent = clockOf(w.start); const m = $('#restM'); if (m && REST.total) m.style.width = Math.min(100, (1 - left / REST.total) * 100) + '%'; }
export function paintDock() {
  const dk = $('#dock'), w = activeWo(), sheetOpen = !$('#sheetwrap').hidden;
  if (REST.end > Date.now()) {
    const left = Math.ceil((REST.end - Date.now()) / 1000), nx = w ? w.ex.flatMap(e => e.sets.map((x, j) => ({ e, x, j }))).find(q => !q.x.done) : null;
    dk.hidden = false; dk.style.bottom = ''; dk.style.zIndex = sheetOpen ? 66 : 29;
    dk.innerHTML = `<div class="dock c-train"><span><span class="lab">Rest</span><span class="t" id="restT">${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</span></span><span><span class="lab nx">${nx ? `Next: ${esc(nx.e.name)} ${nx.x.k === 'W' ? 'W' : nx.j + 1 - nx.e.sets.slice(0, nx.j).filter(y => y.k === 'W').length}` : 'Last set done'}</span><span class="meter"><i id="restM" style="width:${REST.total ? Math.min(100, (1 - left / REST.total) * 100) : 0}%"></i></span></span><span class="row" style="gap:6px"><button class="btn xs" data-act="restAdd" data-arg="-15">−15</button><button class="btn xs" data-act="restAdd" data-arg="15">+15</button><button class="btn xs solid" data-act="restSkip">Skip</button></span></div>`; return;
  }
  if (CL && !sheetOpen) { dk.hidden = false; dk.style.bottom = ''; dk.style.zIndex = 29; dk.innerHTML = `<button class="dock go c-move" data-act="cardioOpen"><span><span class="lab">${CL.run ? 'Cardio' : 'Paused'}</span><span class="t" id="ctD">${clock(cardioMs())}</span></span><span><b class="ell">${esc(CL.type)}</b><span class="lab">Tap to open</span></span><span class="chev">${I.chev}</span></button>`; return; }
  if (w && !sheetOpen) { dk.hidden = false; dk.style.bottom = ''; dk.style.zIndex = 29; dk.innerHTML = `<button class="dock go c-train" data-act="openSession"><span><span class="lab">Workout</span><span class="t">${clockOf(w.start).replace(/:\d\d$/, '')}</span></span><span><b class="ell">${esc(w.name)}</b><span class="lab">Tap to continue</span></span><span class="chev">${I.chev}</span></button>`; return; }
  dk.hidden = true; dk.innerHTML = '';
}
A.restAdd = n => { REST.end += +n * 1000; if (REST.end <= Date.now()) endRest(); else tick(); };
A.restSkip = () => endRest();

/* ---------- AI import ---------- */
A.importSheet = () => openSheet('import', 'Import your training', `<p class="muted small" style="margin-top:-6px">Paste your plan or log from anywhere (Notes, Strong, Hevy, a spreadsheet, a coach’s PDF text), or add screenshots. The AI turns it into routines and history.</p>
  <textarea id="imtx" placeholder="Push: Incline DB press 3x8, Pec deck 2x12…&#10;or&#10;Oct 12 Bench 185x5, 185x5, 175x7…" style="min-height:150px"></textarea>
  <div class="row mt"><button class="btn ghost grow" data-act="imPics">${I.cam} Add screenshots</button></div><div id="impics" class="faint small mt"></div>
  ${aiOn() ? '' : '<div class="note mt">Turn on AI in Settings to import. It takes a free Gemini key.</div>'}
  <button class="btn wide mt2" data-act="imGo" ${aiOn() ? '' : 'disabled'}>${I.ai} Read it</button>`, { full: true });
let IMF = [];
A.imPics = async () => { IMF = await pickFiles('image/*', true); $('#impics').textContent = IMF.length ? IMF.length + ' screenshot' + (IMF.length > 1 ? 's' : '') + ' attached' : ''; };
let IMR = null;
A.imGo = async () => {
  const tx = ($('#imtx') || {}).value || '';
  if (!tx.trim() && !IMF.length) { toast('Paste something or add a screenshot'); return; }
  setSheet(`<div class="thinking"><span class="spin"></span>Reading your training…</div>`);
  try { IMR = await importWorkouts(tx, IMF); } catch (e) { setSheet(`<div class="err">${esc(errMsg(e))}</div><button class="btn wide mt" data-act="importSheet">Try again</button>`); return; }
  const rs = IMR.routines || [], ss = IMR.sessions || [];
  setSheet(`${rs.length ? `<div class="lab faint small b">ROUTINES</div><div class="col mt">${rs.map(r => `<div class="rt"><span><b>${esc(r.name)}</b><span class="faint small" style="display:block">${(r.ex || []).map(e => esc(e.name) + ' ' + e.sets + '×' + esc(e.reps)).join(' · ')}</span></span><span class="pill">${r.day >= 0 && r.day <= 6 ? DOW[r.day] : ''}</span></div>`).join('')}</div>` : ''}
  ${ss.length ? `<div class="lab faint small b mt2">HISTORY</div><p class="muted small">${ss.length} past workout${ss.length > 1 ? 's' : ''}${IMR.unit ? ' in ' + IMR.unit : ''}.</p>` : ''}
  ${IMR.notes ? `<div class="note mt">${esc(IMR.notes)}</div>` : ''}
  ${!rs.length && !ss.length ? '<div class="err">Couldn’t find workouts in that. Try pasting more detail.</div>' : `<label class="row mt2" style="gap:10px"><input type="checkbox" id="implan" checked style="width:20px;height:20px"> Use the days for my weekly plan</label><button class="btn wide mt" data-act="imSave">Import</button>`}`);
};
A.imSave = () => {
  const usePlan = ($('#implan') || {}).checked; let nr = 0, ns = 0;
  (IMR.routines || []).forEach(r => { const id = uid(); S.routines.push({ id, name: r.name || 'Routine', ex: (r.ex || []).map(e => ({ name: (findEx(e.name, S.customEx) || {}).n || e.name, sets: +e.sets || 3, reps: String(e.reps || '8–12'), note: e.note || '' })) }); nr++; if (usePlan && r.day >= 0 && r.day <= 6) S.plan[r.day] = id; });
  (IMR.sessions || []).forEach(s => { if (!/^\d{4}-\d{2}-\d{2}$/.test(s.date || '')) return; const d = day(s.date); if (d.wo) return; const conv = IMR.unit && IMR.unit !== unit() ? (IMR.unit === 'lb' ? 1 / 2.2046 : 2.2046) : 1; d.wo = { id: uid(), name: s.name || 'Workout', status: 'done', start: 0, end: 0, ex: (s.ex || []).map(e => ({ id: uid(), name: (findEx(e.name, S.customEx) || {}).n || e.name, muscle: exInfo(e.name).p[0], reps: '8–12', note: '', sets: (e.sets || []).map(x => ({ w: String(Math.round(num(x.w) * conv * 2) / 2), r: String(nint(x.r)), k: 'N', done: true, pr: '' })) })) }; ns++; if (s.date < S.profile.start) S.profile.start = s.date; });
  touch(); closeSheet(); render(); toast(`Imported ${nr} routine${nr === 1 ? '' : 's'}${ns ? ' and ' + ns + ' workouts' : ''}`);
};

/* ---------- ghost race: you vs your last session of each exercise ---------- */
function ghostSets(name) { const k = curK(); const last = (hist().map[name] || []).filter(r => r.date < k).at(-1); return last ? last.sets : null; }
const vol = sets => sets.reduce((a, s) => a + num(s.w) * num(s.r), 0);
// The ghost lifts last time's volume at last time's pace: it starts at 0 when you start and moves
// every second, finishing at last time's total after last time's duration (or ~2.5 min a set if unknown).
// The ghost is your last run of this same workout, whole: swapping or adding exercises today doesn't
// shrink it, and everything you lift today counts for you. With no earlier run, it races each exercise's last time.
const doneVol = sets => vol(sets.filter(s => s.done && s.k !== 'W'));
function ghostSession(w) {
  const k = curK(), ks = Object.keys(S.days).filter(d => d < k).sort();
  for (let i = ks.length - 1; i >= 0; i--) { const o = S.days[ks[i]].wo; if (o && o.status === 'done' && Array.isArray(o.ex) && ((w.rid && o.rid === w.rid) || o.name === w.name)) return o; }
  return null;
}
const exGhost = e => ghostSets(e.name) || (e.was ? ghostSets(e.was) : null);
function ghostOf(w) {
  const Y = w.ex.reduce((a, e) => a + doneVol(e.sets), 0);
  let G = 0, n = 0, dur = 0;
  const prev = ghostSession(w);
  if (prev) { prev.ex.forEach(e => { const ss = (e.sets || []).filter(x => x.done && x.k !== 'W'); G += vol(ss); n += ss.length; }); dur = prev.end && prev.start ? prev.end - prev.start : 0; }
  if (!G) w.ex.forEach(e => { const g = exGhost(e); if (g) { G += vol(g); n += g.length; } });
  if (!G) return null;
  if (!(dur >= 10 * 60000 && dur <= 4 * 3600000)) dur = Math.max(10, n) * 150000;
  const live = !EDK && w.status === 'active' && w.start;
  const at = live ? Math.round(G * Math.min(1, Math.max(0, Date.now() - w.start) / dur)) : G;
  return { G: Math.round(G), Y: Math.round(Y), at, live };
}
function ghostText(g) {
  const u = unit();
  if (g.Y >= g.G && g.Y) return `You passed last time’s total by <b class="up">${fmt(g.Y - g.G)} ${u}</b>`;
  if (!g.live) return `Last time’s volume. ${fmt(g.G - g.Y)} ${u} to pass it`;
  const d = g.Y - g.at;
  return (d === 0 ? 'Neck and neck with your ghost' : d > 0 ? `Ahead of your ghost by <b class="up">${fmt(d)} ${u}</b>` : `Ghost is <b class="down">${fmt(-d)} ${u}</b> ahead`) + ` · finish line ${fmt(g.G)}`;
}
function ghostBar(w) {
  if (!on('ghost')) return '';
  const g = ghostOf(w); if (!g) return '';
  const max = Math.max(g.G, g.Y, 1);
  return `<div class="race ${g.live ? 'live' : ''}" id="race"><div class="lane"><span>You</span><div class="track"><i style="width:${(g.Y / max) * 100}%"></i></div><b class="n">${fmt(g.Y)}</b></div><div class="lane ghost"><span>Ghost</span><div class="track"><i id="ghI" style="width:${(g.at / max) * 100}%"></i></div><b class="n" id="ghN">${fmt(g.at)}</b></div><div class="ft" id="ghT">${ghostText(g)}</div></div>`;
}
// Every second while the live workout is open: move the ghost and the workout clock.
function liveTick() {
  if (CL) { const t = clock(cardioMs()); ['#ctT', '#ctD'].forEach(q => { const el = $(q); if (el) el.textContent = t; }); const kc = $('#ctK'); if (kc) kc.textContent = cardioKcal(cardioMs()); }
  if (Sheet.kind !== 'session' || EDK || $('#sheetwrap').hidden) return;
  const w = activeWo(); if (!w) return;
  const el = $('#welap'); if (el) { el.textContent = clockOf(w.start); el.classList.toggle('h', Date.now() - w.start >= 3600000); }
  if (!$('#race') || !on('ghost')) return;
  const g = ghostOf(w); if (!g) return;
  const max = Math.max(g.G, g.Y, 1);
  $('#ghI').style.width = (g.at / max) * 100 + '%'; $('#ghN').textContent = fmt(g.at); $('#ghT').innerHTML = ghostText(g);
}
setInterval(liveTick, 1000);
function ghostDelta(e) {
  if (!on('ghost')) return '';
  const g = exGhost(e), mine = e.sets.filter(s => s.done && s.k !== 'W'); if (!g || !mine.length) return '';
  const d = Math.round(vol(mine) - vol(g.slice(0, mine.length)));
  return ` · <b class="${d >= 0 ? 'up' : 'down'}">${d >= 0 ? '+' : '−'}${fmt(Math.abs(d))} ${unit()} vs ghost</b>`;
}
function summaryExtras(k, w, v) {
  let out = '';
  if (on('build') && S.modules.train) { const ups = levelUps(S, k); if (ups.length) out += `<div class="ups mt">${ups.map(u => `<button class="upc" data-act="muscle" data-arg="${u.id}"><small>Level up</small><b>${esc(u.n)}</b><span>${u.from} → ${u.to}</span></button>`).join('')}</div>`; }
  if (on('ghost')) { const prev = hist().sessions.filter(s => s.name === w.name && s.date < k).at(-1); if (prev && prev.vol) { const d = v - prev.vol; out += `<div class="note mt">${d >= 0 ? `You beat your ghost by <b>${fmt(d)} ${unit()}</b> (+${Math.round((d / prev.vol) * 100)}%)` : `Your ghost won by ${fmt(-d)} ${unit()}. Next time`} · last ${esc(w.name)} was ${pdk(prev.date).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}</div>`; } }
  return out;
}
export { exInfo, thumb };

/* ---------- live cardio: a timer you start and stop, so the minutes are what you actually did ---------- */
// Kept in its own key so it survives the phone killing the app. Time comes from timestamps, not a counter.
const CKEY = 'form2:cardio';
let CL = (() => { try { return JSON.parse(localStorage.getItem(CKEY) || 'null'); } catch (e) { return null; } })();
function setCL(v) { CL = v; try { if (v) localStorage.setItem(CKEY, JSON.stringify(v)); else localStorage.removeItem(CKEY); } catch (e) {} }
export const liveCardio = () => !!CL;
const cardioMs = () => (CL ? CL.acc + (CL.run ? Date.now() - CL.run : 0) : 0);
const clock = ms => { const t = Math.floor(ms / 1000), h = Math.floor(t / 3600), m = Math.floor((t % 3600) / 60), x = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`; };
const kcalFor = (type, min) => Math.round(((CARDIO_MET[type] || 5) * 3.5 * (+S.profile.weightKg || 75)) / 200 * min);
const cardioKcal = ms => '~' + kcalFor(CL ? CL.type : '', ms / 60000) + ' kcal';
// Offered after the last set if you're cutting or you track cardio.
// You're cutting, you track cardio, or you've logged any cardio in the last 30 days.
const cardioWanted = () => !!(S.modules.cardio || S.profile.goal === 'cut' || (S.profile.goals || []).includes('fat') || Array.from({ length: 30 }, (_, i) => get(addDays(todayK(), -i))).some(d => (d.cardio || []).length));
// Your usual: the type you've logged most often (ties go to the most recent).
function usualCardio() {
  const n = {}, last = {};
  Object.keys(S.days).sort().forEach((k, i) => (S.days[k].cardio || []).forEach(c => { n[c.type] = (n[c.type] || 0) + 1; last[c.type] = i; }));
  const best = Object.keys(n).filter(t => CARDIO.includes(t)).sort((a, b) => n[b] - n[a] || last[b] - last[a])[0];
  return best || 'Incline walk';
}
function cardioAsk() {
  const u = usualCardio(), goal = +S.targets.cardio || 0, did = (get(todayK()).cardio || []).reduce((a, c) => a + (+c.min || 0), 0), left = Math.max(0, goal - did);
  const w = activeWo(), all = w && w.ex.length && w.ex.every(e => e.sets.every(x => x.done));
  openSheet('cask', all ? 'All sets done' : 'Finish with cardio?', `<p class="muted" style="margin-top:-6px">${S.profile.goal === 'cut' ? 'Cutting? ' : ''}Finish with cardio${left && S.modules.cardio ? `: <b style="color:var(--ink)">${left} min</b> left on today’s goal` : ''}. Your workout gets saved and a live timer starts.</p>
  <button class="btn wide mt2" data-act="cardioGo" data-arg="${esc(u)}|fin">${I.play} Start ${esc(u.toLowerCase())}</button>
  <div class="lab faint small b mt2">OR SOMETHING ELSE</div><div class="row wrap mt" style="gap:6px">${CARDIO.filter(t => t !== u).map(t => `<button class="chip" data-act="cardioGo" data-arg="${esc(t)}|fin">${esc(t)}</button>`).join('')}</div>
  <div class="row mt2" style="gap:8px"><button class="btn ghost grow" data-act="openSessionKeep">Back to workout</button><button class="btn ghost grow" data-act="woFinish">Finish, no cardio</button></div>`);
}
A.cardioAsk = () => cardioAsk();
// "type|fin": fin means save the live lift first; its summary shows once the cardio is done.
A.cardioGo = a => {
  const [type, fin] = String(a || '').split('|');
  if (CL) { openCardio(); return; }
  let wk = '';
  if (fin && activeWo()) { EDK = null; wk = finishLift(); if (!wk) return; postWorkout(wk); }
  setCL({ type: CARDIO.includes(type) ? type : 'Other', day: todayK(), start: Date.now(), acc: 0, run: Date.now(), wk });
  haptic(15); openCardio(); render();
};
A.cardioOpen = () => openCardio();
let wakeL = null;
function openCardio() {
  if (!CL) return;
  onWorkout(true);
  const ms = cardioMs(), goal = +S.targets.cardio || 0;
  openSheet('cardioLive', esc(CL.type), `<div class="wohead mt"><b class="big${CL.run ? '' : ' paused'}" id="ctT">${clock(ms)}</b><div class="gx"><span class="lab">${CL.run ? 'Live' : 'Paused'}</span><span class="cmp"><b id="ctK">${cardioKcal(ms)}</b>${goal && S.modules.cardio ? `<br>Goal <b>${goal} min</b>` : ''}</span></div></div>
  <div class="note small mt">Only the time on this clock gets logged. Lock your phone if you like, it keeps counting.</div>
  <div class="row mt2" style="gap:8px"><button class="btn ghost grow" data-act="cardioPause">${CL.run ? 'Pause' : 'Resume'}</button><button class="btn grow" data-act="cardioStop">${I.check} Finish</button></div>
  <button class="btn line wide mt" data-act="cardioDiscard">Discard</button>`, { full: true, onClose: () => { releaseWake(); paintDock(); } });
  paintDock();
  try { if (navigator.wakeLock && !wakeL) navigator.wakeLock.request('screen').then(l => { wakeL = l; }).catch(() => {}); } catch (e) {}
}
function releaseWake() { try { if (wakeL) wakeL.release(); } catch (e) {} wakeL = null; }
A.cardioPause = () => { if (!CL) return; if (CL.run) setCL({ ...CL, acc: CL.acc + Date.now() - CL.run, run: 0 }); else setCL({ ...CL, run: Date.now() }); haptic(10); openCardio(); };
A.cardioDiscard = () => { if (!CL || !confirm('Discard this cardio? Nothing gets logged.')) return; const wk = CL.wk; setCL(null); closeSheet(); render(); if (wk) summary(wk, true); };
A.cardioStop = () => {
  if (!CL) return;
  const c = CL, ms = cardioMs(), min = Math.round(ms / 60000);
  setCL(null); closeSheet();
  if (min >= 1) {
    day(c.day).cardio.push({ id: uid(), type: c.type, min, kcal: kcalFor(c.type, min), live: true, start: c.start, end: Date.now() });
    touch(c.day); haptic([20, 40, 20]);
  }
  render();
  if (c.wk) summary(c.wk, true);
  toast(min >= 1 ? `${min} min ${c.type.toLowerCase()} logged` : 'Under a minute, nothing logged');
};
function sumCardio(k, fresh) {
  const cs = (get(k).cardio || []).filter(c => c.live);
  if (cs.length) return `<div class="list mt">${cs.map(c => `<div class="li"><span class="ic c-move">${I.run}</span><span><span class="t">${esc(c.type)}</span><span class="s">${c.min} min · ~${c.kcal} kcal · timed</span></span></div>`).join('')}</div>`;
  return fresh && k === todayK() && cardioWanted() && !CL ? `<button class="btn ghost wide mt" data-act="cardioGo" data-arg="${esc(usualCardio())}">${I.run} Start ${esc(usualCardio().toLowerCase())} now</button>` : '';
}
