// Seasons and Wrapped: the season sheet, the full-screen Wrapped story, and a shareable image of it.
import { S, save, on } from '../store.js';
import { todayK, addDays, pdk, fmt, esc } from '../core.js';
import { A, I, $, openSheet, closeSheet, toast, avatar, download, haptic, confetti } from '../ui.js';
import { seasonOf, seasonStats, TIERS, EPOCH, LEN } from '../season.js';

const md = k => pdk(k).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' });
const range = st => `${md(st.start)} – ${md(st.end)}`;

/* ---------- season card + sheet ---------- */
export function seasonCard() {
  if (!on('seasons')) return '';
  const se = seasonOf(), st = seasonStats(S, se.n), nx = st.next, ti = TIERS.findIndex(t => t[0] === st.tier[0]);
  const need = nx ? nx[1] - st.wins : 0;
  return `<button class="seasonc" data-act="seasonSheet"><span class="bib"><span class="lab">Season</span><b>${String(se.n).padStart(2, '0')}</b><span class="lab">Wk ${se.week} / 6</span></span>
    <span class="sinfo"><span class="lab">Tier</span><span class="tierbig">${st.tier[0]}</span>
    <span class="ladder">${TIERS.map((t, i) => `<i class="${i <= ti ? 'f' : i === ti + 1 ? 'c' : ''}"></i>`).join('')}</span><span class="lab">${TIERS.map(t => `<span>${({ Bronze: 'Brz', Silver: 'Slv', Gold: 'Gld', Platinum: 'Plt', Diamond: 'Dia' })[t[0]] || t[0].slice(0, 3)}</span>`).join('')}</span>
    <span class="small muted sline">${nx ? `${need} more win${need === 1 ? '' : 's'} to ${nx[0]}.` : 'Top tier. Hold it.'} ${se.left} day${se.left === 1 ? '' : 's'} left.</span></span></button>`;
}
A.seasonSheet = () => {
  const se = seasonOf(), st = seasonStats(S, se.n);
  const past = []; for (let n = se.n - 1; n >= 1; n--) { const p = seasonOf(addDays(EPOCH, (n - 1) * LEN)); if (p.end < (S.profile.start || todayK())) break; past.push(seasonStats(S, n)); }
  openSheet('season', `Season ${se.n}`, `<p class="muted small" style="margin-top:-6px">${range(st)} · Seasons are 6 weeks and everyone’s on the same one. Your tier comes from wins (days at 70+). When it ends you get a Wrapped to share.</p>
  <div class="tiers mt">${TIERS.map(t => `<div class="${st.tier[0] === t[0] ? 'on' : ''} ${st.wins >= t[1] ? 'got' : ''}"><i></i><b>${t[0]}</b><small>${t[1]}+ wins</small></div>`).join('')}</div>
  <div class="hstats"><div class="hs"><small>Wins</small><b>${st.wins}</b></div><div class="hs"><small>Workouts</small><b>${st.workouts}</b></div><div class="hs"><small>Best run</small><b>${st.streak}<em>d</em></b></div></div>
  <button class="btn wide mt2" data-act="wrapNow" data-arg="${se.n}">${I.play} Watch your season so far</button>
  ${past.length ? `<div class="sec"><div class="lab">Past seasons</div><div class="list">${past.map(p => `<button class="li noic" data-act="wrapNow" data-arg="${p.n}"><span><span class="t">Season ${p.n} · ${p.tier[0]}</span><span class="s">${range(p)} · ${p.wins} wins · ${p.workouts} workouts</span></span><span class="chev">${I.play}</span></button>`).join('')}</div></div>` : ''}`);
};
A.wrapNow = n => { closeSheet(); openWrapped(+n, false); };

/* ---------- the story ---------- */
let W = null;
function slides(st) {
  const name = S.profile.name || 'You', out = [];
  out.push({ bg: 'intro', k: `Season ${st.n}${st.done ? '' : ' so far'}`, big: 'Wrapped', s: `${name} · ${range(st)}`, av: true });
  out.push({ bg: 'a', k: 'You showed up', big: `${st.showed}<small>/${st.days}</small>`, s: `days logged. Your longest run was ${st.streak} day${st.streak === 1 ? '' : 's'} in a row.` });
  if (st.workouts) out.push({ bg: 'b', k: 'Under the bar', big: fmt(st.workouts), s: `workouts, ${Math.round(st.mins / 60)} hours, and ${fmt(st.vol)} ${S.profile.units} moved. That’s about ${Math.max(1, Math.round(st.vol / (S.profile.units === 'lb' ? 3300 : 1500)))} cars.` });
  if (st.lift) out.push({ bg: 'c', k: 'Biggest jump', big: `+${Math.round(st.lift.pct * 100)}%`, s: `${esc(st.lift.name)}: estimated max went from ${st.lift.from} to ${st.lift.to} ${S.profile.units}.${st.prs ? ` Plus ${st.prs} PR${st.prs === 1 ? '' : 's'} along the way.` : ''}` });
  if (st.levels) out.push({ bg: 'd', k: 'Your build grew', big: `+${st.levels}`, s: `muscle levels.${st.top ? ` Most work went to your ${esc(st.top.n.toLowerCase())}.` : ''}`, chips: st.ups.slice(0, 4).map(u => `${esc(u.n)} ${u.from}→${u.to}`) });
  if (st.avgPro) out.push({ bg: 'e', k: 'Fuel', big: `${st.avgPro}<small>g</small>`, s: `protein on an average day. You hit your target ${st.proDays} time${st.proDays === 1 ? '' : 's'}.` });
  if (st.bestDay) out.push({ bg: 'f', k: 'Best day', big: String(st.bestDay.total), s: `${pdk(st.bestDay.k).toLocaleDateString('en-CA', { weekday: 'long', month: 'long', day: 'numeric' })}.${st.favDay ? ` ${st.favDay}s were your gym day.` : ''}` });
  out.push({ bg: 'tier', k: st.done ? 'You finished' : 'You’re on track for', big: st.tier[0], s: `${st.wins} wins this season.${st.next && !st.done ? ` ${st.next[1] - st.wins} more for ${st.next[0]}.` : ''}`, end: true });
  return out;
}
export function openWrapped(n, auto) {
  const st = seasonStats(S, n); if (!st.days) return;
  if (auto) { S.seen.wrapped = Math.max(S.seen.wrapped || 0, n); save(); }
  W = { st, sl: slides(st), i: 0, t: null };
  let el = $('#wrapped'); if (!el) { el = document.createElement('div'); el.id = 'wrapped'; document.body.appendChild(el); }
  el.hidden = false; document.body.style.overflow = 'hidden';
  paint();
}
function paint() {
  const el = $('#wrapped'), s = W.sl[W.i], st = W.st;
  clearTimeout(W.t);
  el.innerHTML = `<div class="wr bg-${s.bg}"><div class="wbars">${W.sl.map((_, i) => `<i class="${i < W.i ? 'done' : i === W.i ? 'now' : ''}"></i>`).join('')}</div>
    <button class="wx" data-act="wrapClose" aria-label="Close">${I.x}</button>
    <div class="wbody">${s.av ? `<div class="wav">${avatar(S.profile.avatar || {}, 'lg', S.profile.name)}</div>` : ''}<span class="wk">${s.k}</span><b class="wbig ${/^[A-Za-z]/.test(s.big) ? 'word' : ''}">${s.big}</b><p class="ws">${s.s}</p>${s.chips ? `<div class="wchips">${s.chips.map(c => `<span>${c}</span>`).join('')}</div>` : ''}
    ${s.end ? `<div class="wgrid"><div><small>Workouts</small><b>${st.workouts}</b></div><div><small>Wins</small><b>${st.wins}</b></div><div><small>PRs</small><b>${st.prs}</b></div><div><small>Best run</small><b>${st.streak}</b></div></div><div class="row mt2" style="gap:10px;justify-content:center"><button class="btn" data-act="wrapShare">${I.share} Share</button><button class="btn ghost" data-act="wrapClose">Done</button></div>` : ''}</div>
    ${s.end ? '' : '<button class="wnav wprev" data-act="wrapPrev" aria-label="Back"></button><button class="wnav wnext" data-act="wrapNext" aria-label="Next"></button>'}</div>`;
  if (s.end) { confetti(120); haptic([20, 40, 20]); } else W.t = setTimeout(() => A.wrapNext(), 5200);
}
A.wrapNext = () => { if (!W) return; if (W.i < W.sl.length - 1) { W.i++; paint(); } };
A.wrapPrev = () => { if (!W) return; if (W.i > 0) { W.i--; paint(); } };
A.wrapClose = () => { if (W) clearTimeout(W.t); W = null; const el = $('#wrapped'); if (el) { el.hidden = true; el.innerHTML = ''; } document.body.style.overflow = ''; };

/* ---------- share image (1080 × 1920, drawn on a canvas) ---------- */
export async function card(st) {
  try { await document.fonts.load('850 100px "Mona Sans"'); await document.fonts.load('500 40px "JetBrains Mono"'); } catch (e) {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920;
  const x = c.getContext('2d'), INK = '#0E0D0B', PAPER = '#EDEAE3', GREY = '#A39F96', LINE = '#3A3732';
  const F = (w, s, cond) => { try { x.fontStretch = cond ? 'condensed' : 'normal'; } catch (e) {} return `${w} ${s}px "Mona Sans", -apple-system, sans-serif`; }, M = (w, s) => `${w} ${s}px "JetBrains Mono", ui-monospace, monospace`;
  const rule = (y, h = 3, col = PAPER) => { x.fillStyle = col; x.fillRect(90, y, 900, h); };
  x.fillStyle = INK; x.fillRect(0, 0, 1080, 1920);
  x.fillStyle = GREY; x.font = M(500, 30); x.fillText(('Built · Season ' + st.n + (st.done ? ' · Wrapped' : ' · so far')).toUpperCase(), 90, 150);
  rule(180);
  x.fillStyle = PAPER; x.font = F(780, 84); x.fillText(S.profile.name || 'My season', 90, 290);
  x.fillStyle = GREY; x.font = M(500, 32); x.fillText(range(st).toUpperCase(), 90, 350);
  x.fillStyle = PAPER; x.fillRect(90, 410, 900, 230); // the tier is an achievement, not a record: paper, not Blaze
  x.fillStyle = INK; x.font = M(700, 30); x.fillText('TIER', 120, 460);
  x.font = F(880, 150, 1); x.fillText(st.tier[0].toUpperCase(), 116, 610);
  x.fillStyle = PAPER; x.font = M(500, 32); x.fillText(`${st.wins} WINS · ${st.showed} OF ${st.days} DAYS LOGGED`, 90, 710);
  const cells = [['Workouts', fmt(st.workouts)], ['Volume', st.vol >= 10000 ? Math.round(st.vol / 1000) + 'k' : fmt(st.vol)], ['PRs', fmt(st.prs)], ['Best run', st.streak + 'd'], ['Muscle levels', '+' + st.levels], ['Protein / day', st.avgPro ? st.avgPro + 'g' : '–']];
  cells.forEach(([l, v], i) => {
    const cx = 90 + (i % 2) * 460, cy = 790 + Math.floor(i / 2) * 250;
    x.fillStyle = LINE; x.fillRect(cx, cy, 430, 2);
    x.fillStyle = GREY; x.font = M(500, 28); x.fillText(l.toUpperCase(), cx, cy + 56);
    x.fillStyle = PAPER; x.font = F(850, 130, 1); x.fillText(v, cx - 4, cy + 190);
  });
  if (st.lift) { rule(1580, 2, LINE); x.fillStyle = GREY; x.font = M(500, 28); x.fillText('BIGGEST JUMP', 90, 1636); x.fillStyle = PAPER; x.font = F(720, 52); x.fillText(`${st.lift.name}  +${Math.round(st.lift.pct * 100)}%`, 90, 1708); }
  rule(1770); x.fillStyle = GREY; x.font = M(500, 28); x.fillText('MADE WITH BUILT', 90, 1830);
  return new Promise(r => c.toBlob(r, 'image/png'));
}
A.wrapShare = async () => {
  if (!W) return;
  const st = W.st, blob = await card(st); if (!blob) { toast('Couldn’t make the image'); return; }
  const file = new File([blob], `built-season-${st.n}.png`, { type: 'image/png' });
  try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: `Season ${st.n} Wrapped` }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = file.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000); toast('Image saved');
};
export { download };
