// Progress: trends, calendar heatmap, nutrition and body charts, training volume, achievements, weekly recap.
import { S, R, get, scoreOf, streak, level, week, hist, save, on } from '../store.js';
import { seasonCard } from './wrapped.js';
import { todayK, addDays, wkStart, pdk, esc, fmt, totals, cardioMin, tierOf, TIER_L, WIN, achievements, weightTrend, rankOf, liftDone, planned, DOW } from '../core.js';
import { lockOn, lockRecord } from '../lock.js';
import { A, I, $, openSheet, setSheet, toast, confetti } from '../ui.js';
import { line, bars, heat } from '../charts.js';
import { aiOn, coachNote, errMsg } from '../ai.js';
import { post } from '../social.js';
import { Social } from '../social.js';

const P = { range: 30 };
const lbl = k => pdk(k).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
// axis label: the first one carries the month, the rest are day numbers
const axl = (k, i) => (i === 0 ? pdk(k).getDate() + ' ' + pdk(k).toLocaleDateString('en-CA', { month: 'short' }) : String(pdk(k).getDate()));

export function vProgress() {
  const t = todayK(), n = P.range, ks = Array.from({ length: n }, (_, i) => addDays(t, i - n + 1)).filter(k => k >= S.profile.start || k === t);
  const scs = ks.map(k => scoreOf(k)), past = scs.filter(s => s.k < t || s.total >= 45);
  const avg = past.length ? Math.round(past.reduce((a, s) => a + s.total, 0) / past.length) : 0;
  const wins = past.filter(s => s.total >= WIN).length, lv = level(), h = hist();
  // the same window before this one, for the comparators
  const pk = Array.from({ length: n }, (_, i) => addDays(t, i - 2 * n + 1)).filter(k => k >= S.profile.start), ps = pk.map(k => scoreOf(k));
  const pavg = ps.length ? Math.round(ps.reduce((a, s) => a + s.total, 0) / ps.length) : null, pwins = ps.filter(s => s.total >= WIN).length;
  const ses = h.sessions.filter(s => s.date >= ks[0]), wos = ses.length, prs = ses.reduce((a, s) => a + (s.prs || 0), 0);
  const pprs = h.sessions.filter(s => pk.length && s.date >= pk[0] && s.date < ks[0]).reduce((a, s) => a + (s.prs || 0), 0);
  const plan = ks.filter(k => k <= t && planned(S, k) !== 'rest').length;
  const delta = (v, p) => (p == null || !ps.length ? '' : v === p ? '= 0' : (v > p ? '▲ ' : '▼ ') + Math.abs(v - p));
  const tier = tierOf(avg), dlab = n + ' d';
  let x = `<div class="top"><div><div class="sub">${on('levels') ? `Level ${lv.level} · ${rankOf(lv.level)}` : 'Your trends'}</div><h1>Progress</h1></div>${on('recap') ? `<button class="iconbtn" data-act="weekRecap" aria-label="Weekly recap">${I.calendar}</button>` : ''}</div>
  ${seasonCard()}
  <div class="seg">${[[7, '7 days'], [30, '30 days'], [90, '90 days']].map(([v, l]) => `<button class="${P.range === v ? 'on' : ''}" data-act="pRange" data-arg="${v}">${l}</button>`).join('')}</div>
  <div class="hero4" style="padding-top:0"><div class="gauge"><span class="lab"><span>Average day score · ${dlab}</span><span>/ 100</span></span><b class="big">${avg}</b>
    <span class="gx"><span class="pill ${tier}">${TIER_L[tier]} avg</span><span class="cmp">${pavg != null ? `<b>${delta(avg, pavg)}</b> vs prior ${dlab}<br>` : ''}<b>${wins}</b> win${wins === 1 ? '' : 's'} of ${past.length}</span></span></div></div>
  <div class="stats"><div class="stat"><small>Wins</small><b>${wins}</b><span class="dl">${delta(wins, pwins)}</span></div>
    ${S.modules.train ? `<div class="stat"><small>Workouts</small><b>${wos}</b><span class="dl">${plan ? 'of ' + plan + ' plan' : ''}</span></div><div class="stat"><small>PRs</small><b>${prs}</b><span class="dl">${delta(prs, pprs)}</span></div>` : ''}
    ${lockOn(S) ? (() => { const r = lockRecord(S, t, n); return r.days.length ? `<div class="stat"><small>Lock In clean days</small><b>${r.clean}</b><span class="dl">of ${r.days.length}</span></div>` : ''; })() : ''}</div>`;
  x += `<div class="card"><div class="chd2"><span>Day score</span><b>Win line ${WIN}</b></div>${line(scs.map((s, i) => ({ x: axl(s.k, i), y: s.k <= t ? s.total : null })), { min: 0, max: 100, goal: WIN, area: true, dots: n <= 7 })}
    <div class="legend"><span><i></i>Score</span><span><i class="d"></i>Win</span><span><i class="s t"></i>Today</span></div></div>`;
  // heatmap: last 18 weeks aligned to Monday
  const startH = addDays(wkStart(t), -7 * 17), cells = [];
  for (let k = startH; k <= addDays(wkStart(t), 6); k = addDays(k, 1)) cells.push({ k, v: k > t || k < S.profile.start ? null : scoreOf(k).total, today: k === t });
  x += `<div class="card"><div class="chd2"><span>Consistency</span><b>18 wk</b></div><div class="row heatw"><div class="lab hdays"><span>M</span><span></span><span>W</span><span></span><span>F</span><span></span><span>S</span></div><div class="grow">${heat(cells)}</div></div>
    <div class="legend"><span>Less</span><span class="hkey">${[0, 1, 2, 3, 4].map(l => `<i class="hc l${l}"></i>`).join('')}</span><span>More</span></div></div>`;
  if (S.modules.food) {
    const T = S.targets, tots = ks.map(k => totals(get(k))), logged = tots.filter(q => q.cal > 0);
    const a = q => (logged.length ? Math.round(logged.reduce((s, z) => s + z[q], 0) / logged.length) : 0);
    const pct = (v, g) => (g ? Math.round((v / g) * 100) + '%' : '');
    const sl = tots.slice(-Math.min(n, 30)), off = ks.length - sl.length;
    x += `<div class="card c-food"><div class="chd2"><span>Protein / day</span><b>Target ${T.pro} g</b></div>${bars(sl.map((q, i) => ({ x: n <= 7 || i % 5 === 0 || i === sl.length - 1 ? (n <= 7 ? DOW[pdk(ks[off + i]).getDay()] : String(pdk(ks[off + i]).getDate())) : '', y: q.p })), { goal: T.pro, h: 120, cur: sl.length - 1 })}
      <div class="stats mt"><div class="stat"><small>Calories avg</small><b>${fmt(a('cal'))} kcal</b><span class="dl">${pct(a('cal'), T.cal)}</span></div><div class="stat"><small>Protein avg</small><b>${a('p')} g</b><span class="dl">${pct(a('p'), T.pro)}</span></div><div class="stat"><small>Carbs avg</small><b>${a('c')} g</b><span class="dl">${pct(a('c'), T.carb)}</span></div><div class="stat"><small>Fat avg</small><b>${a('f')} g</b><span class="dl">${pct(a('f'), T.fat)}</span></div></div></div>`;
  }
  if (S.modules.weight) {
    const wt = weightTrend(S, Math.max(n, 30), t).slice(-Math.max(n, 30)); const has = wt.filter(z => z.w);
    if (has.length) { const f = wt.find(z => z.t != null), l = wt.at(-1); const ch = f && l && l.t != null ? l.t - f.t : 0; const u = S.profile.units;
      x += `<div class="card"><div class="chd2"><span>Weight</span><b>${l && l.t != null ? l.t.toFixed(1) + ' ' + u + ' · ' : ''}${ch <= 0 ? '▼' : '▲'} ${Math.abs(ch).toFixed(1)} / ${wt.length} d</b></div>${line(wt.map((z, i) => ({ x: axl(z.k, i), y: z.w || null })), { second: wt.map(z => ({ y: z.t != null ? +z.t.toFixed(2) : null })), extra: wt.filter(z => z.t != null).map(z => z.t), fmt: v => v.toFixed(1), h: 130 })}
      <div class="legend"><span><i></i>Daily</span><span><i class="d"></i>Trend</span></div></div>`; }
  }
  if (S.modules.train && h.sessions.length) {
    const wks = Array.from({ length: 8 }, (_, i) => addDays(wkStart(t), -7 * (7 - i)));
    const vol = wks.map(ws => h.sessions.filter(s => s.date >= ws && s.date < addDays(ws, 7)).reduce((a, s) => a + s.vol, 0));
    const best = vol.slice(0, 7).reduce((b, v, i) => (v > vol[b] ? i : b), 0), k1 = v => (v >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v)));
    x += `<div class="card c-train"><div class="chd2"><span>Volume</span><b>${S.profile.units} / week</b></div>${bars(wks.map((ws, i) => ({ x: i === 0 || pdk(ws).getDate() <= 7 ? lbl(ws) : String(pdk(ws).getDate()), y: vol[i] })), { labels: true, fmt: k1, h: 150, hl: vol[best] ? best : -1, cur: 7 })}
      <div class="legend">${vol[best] ? `<span><i class="s"></i>Best week ${k1(vol[best])}</span>` : ''}<span>This week in progress</span></div></div>`;
  }
  if (on('coach')) x += `<div class="card"><div class="chd2"><span>Coach</span><b>This week</b></div><div id="coachOut">${S.seen.coach && S.seen.coach.d === t ? coachHTML(S.seen.coach) : `<button class="btn sm ${aiOn() ? '' : 'ghost'}" data-act="coach" ${aiOn() ? '' : 'disabled'}>Read my week</button>`}</div></div>`;
  const ach = achievements(S), got = ach.filter(a2 => a2.got).length;
  if (on('badges')) x += `<div class="sect"><h2>Badges</h2><span class="r">${got} / ${ach.length}</span></div><div class="ach">${ach.map((a2, i) => `<button class="ac ${a2.got ? 'got' : ''}" data-act="badgeInfo" data-arg="${i}"><span class="md">${a2.got ? I.check : ''}</span><span class="ell">${esc(a2.n)}</span></button>`).join('')}</div>`;
  $('#v-progress').innerHTML = x;
}
A.badgeInfo = i => { const a = achievements(S)[+i]; if (a) toast(`${a.n}: ${a.d}${a.got ? '' : ' (not yet)'}`); };
A.pRange = v => { P.range = +v; vProgress(); };
const coachHTML = c => `<b class="coachh">${esc(c.headline)}</b><p class="muted" style="margin:6px 0 0;font-size:14px">${esc(c.body)}</p>`;
A.coach = async (a, btn) => {
  btn.disabled = true; btn.innerHTML = '<span class="spin"></span> Reading…';
  const t = todayK(), days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6)).map(k => { const s = scoreOf(k), tt = totals(s.d); return { date: k, score: s.total, kcal: tt.cal, protein: tt.p, trained: liftDone(s.d), planned: s.fx !== 'rest', cardio_min: cardioMin(s.d), steps: s.d.steps, weight: s.d.weight || null }; });
  try { const r = await coachNote({ goal: S.profile.goal, targets: S.targets, days, streak: streak().streak }); S.seen.coach = { d: t, headline: r.headline, body: r.body }; save(); $('#coachOut').innerHTML = coachHTML(S.seen.coach); }
  catch (e) { $('#coachOut').innerHTML = `<div class="err">${esc(errMsg(e))}</div>`; }
};

/* ---------- weekly recap ---------- */
export function recapDue() { const ws = addDays(wkStart(todayK()), -7); if (ws < wkStart(S.profile.start) || (S.seen.recap || '') >= ws) return null; return ws; }
A.weekRecap = ws => openRecap(ws && /^\d{4}/.test(ws) ? ws : addDays(wkStart(todayK()), -7));
export function openRecap(ws) {
  S.seen.recap = S.seen.recap > ws ? S.seen.recap : ws; save();
  const w = week(ws), prev = week(addDays(ws, -7)), h = hist();
  const wos = h.sessions.filter(s => s.date >= ws && s.date < addDays(ws, 7));
  const vol = wos.reduce((a, s) => a + s.vol, 0), prs = wos.reduce((a, s) => a + s.prs, 0);
  const diff = w.pts - prev.pts;
  if (w.W >= 5) confetti(100);
  const best = w.out.filter(Boolean).sort((a, b) => b.total - a.total)[0];
  const rank = Social.on ? [{ me: true, pts: w.pts }, ...Social.friends.map(f => ({ pts: (f.stats || {}).ws === ws ? f.stats.week || 0 : 0 }))].sort((a, b) => b.pts - a.pts).findIndex(r => r.me) + 1 : 0;
  openSheet('recap', 'Week of ' + lbl(ws), `<div class="gauge md mt"><span class="lab"><span>Points</span><span>${w.W} win${w.W === 1 ? '' : 's'}</span></span><b class="big">${fmt(w.pts)}</b><span class="gx"><span class="cmp"><b>${diff >= 0 ? '▲' : '▼'} ${fmt(Math.abs(diff))}</b><br>vs the week before</span></span></div>
  <div class="week mt2">${w.out.map((s, i) => `<div class="wd"><span>${['M', 'T', 'W', 'T', 'F', 'S', 'S'][i]}</span><b>${s ? s.total : '–'}</b><i class="d ${s ? tierOf(s.total) : ''}"></i></div>`).join('')}</div>
  <div class="hstats"><div class="hs"><small>Wins</small><b>${w.W}</b></div><div class="hs"><small>Workouts</small><b>${wos.length}</b></div><div class="hs"><small>PRs</small><b>${prs}</b></div></div>
  <div class="list mt">${best ? `<div class="li noic"><span><span class="t">Best day</span><span class="s">${pdk(best.k).toLocaleDateString('en-CA', { weekday: 'long' })}</span></span><span class="r b">${best.total}</span></div>` : ''}<div class="li noic"><span class="t">Volume lifted</span><span class="r b">${fmt(vol)} ${S.profile.units}</span></div>${rank ? `<div class="li noic"><span class="t">League finish</span><span class="r b">#${rank} of ${Social.friends.length + 1}</span></div>` : ''}</div>
  <p class="muted small mt">${w.W >= 6 ? 'Elite week. Do it again.' : w.W >= 4 ? 'Strong week. One more win next week and you’re flying.' : w.days ? 'New week, clean slate. Aim for four wins.' : 'Log a few days this week to start your streak.'}</p>
  <button class="btn wide mt" data-act="closeSheet">Start the new week</button>`);
}
