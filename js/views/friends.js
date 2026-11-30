// Friends: account, weekly league, head-to-head, feed with reactions, nudges/flexes, "while you were away", day recap.
import { S, R, get, day, touch, render, scoreOf, streak, level, week, hist, afterSave, save } from '../store.js';
import { todayK, addDays, wkStart, pdk, esc, fmt, num, tierOf, TIER_L, WIN, rankOf, liftDone, achievements } from '../core.js';
import { A, CH, I, $, openSheet, setSheet, closeSheet, toast, haptic, avatar, ago, share, confetti, avPicker } from '../ui.js';
import { Social, ping, signup, login, logout, updateMe, loadFriends, addFriend, respond, loadFeed, post, react, nudge, loadInbox, inboxSeen, socialErr, deleteMe } from '../social.js';
import { findEx, MUSCLES } from '../exercises.js';
import { holdString, duoStreak } from '../duo.js';
import { on } from '../store.js';
import { artFriends } from '../art.js';

const RX = ['🔥', '💪', '👏', '😤'];
// Reactions are stored as emoji (that's what the server and older clients send); they're shown as words.
const RXL = { '🔥': 'Respect', '💪': 'Flex', '👏': 'Clap', '😤': 'Hype' };
const F = { tab: 'feed', loading: false, err: '' };
const name = u => esc((u && (u.display || u.handle)) || 'Someone');
const first = u => esc(((u && (u.display || u.handle)) || 'They').split(' ')[0]);

export function vFriends() {
  const el = $('#v-friends');
  let h = `<div class="top"><div><div class="sub">${Social.on ? '@' + esc(Social.auth.me.handle) : 'Train together'}</div><h1>Friends</h1></div>${Social.on ? `<div class="row"><button class="iconbtn" data-act="inviteSheet" aria-label="Add friends">${I.plus}</button><button class="iconbtn" data-act="refreshSocial" aria-label="Refresh">${I.swap}</button></div>` : ''}</div>`;
  if (!Social.on) { el.innerHTML = h + joinHTML(); return; }
  const inb = Social.inbox || {};
  const req = (inb.requests || Social.incoming || []);
  if (req.length) h += `<div class="card"><div class="chd"><h3>Friend requests</h3></div><div class="list">${req.map(u => `<div class="li">${avatar(u.avatar, 'md', u.display)}<span><span class="t">${name(u)}</span><span class="s">@${esc(u.handle)}</span></span><span class="row" style="gap:6px"><button class="btn xs" data-act="frAccept" data-arg="${esc(u.handle)}">Accept</button><button class="btn xs ghost" data-act="frDecline" data-arg="${esc(u.handle)}">${I.x}</button></span></div>`).join('')}</div></div>`;
  if (!Social.friends.length && !req.length) h += `<div class="empty">${artFriends()}<b>Add your first friend</b><span>A league needs at least two.</span><button class="btn sm mt" data-act="inviteSheet">Invite friends</button></div>`;
  else h += vsCard() + leagueCard();
  h += `<div class="seg">${[['feed', 'Feed'], ['inbox', 'Inbox' + (newCount() ? ' · ' + newCount() : '')]].map(([k, n]) => `<button class="${F.tab === k ? 'on' : ''}" data-act="frTab" data-arg="${k}">${n}</button>`).join('')}</div>`;
  h += F.tab === 'feed' ? feedHTML() : inboxHTML();
  el.innerHTML = h;
}
const newCount = () => { const i = Social.inbox || {}; return (i.nudges || []).filter(x => x.new).length + (i.reactions || []).filter(x => x.new).length; };

function joinHTML() {
  if (Social.status === 'nosetup') return `<div class="card"><div class="empty"><b>Friends server not set up yet</b><span class="small">Everything else works on your own. To turn on friends, run <code>supabase/form-schema.sql</code> once in your Supabase project (SQL Editor → Run). It takes about a minute.</span><button class="btn sm ghost mt" data-act="refreshSocial">Check again</button></div></div>`;
  if (Social.status === 'down') return `<div class="card"><div class="empty">${I.cloud}<b>Can’t reach the friends server</b><span class="small">You might be offline. Everything you log is saved on this phone.</span><button class="btn sm ghost mt" data-act="refreshSocial">Try again</button></div></div>`;
  return `<div class="card">${artFriends()}
    <div class="feats"><div class="feat"><span class="fi">${I.bell}</span><span><b>Know when they train</b><span>See who trained today.</span></span></div>
    <div class="feat"><span class="fi">${I.wave}</span><span><b>Nudge, cheer, flex</b><span>One tap to push a friend.</span></span></div>
    <div class="feat"><span class="fi">${I.trophy}</span><span><b>Weekly league</b><span>Highest week wins.</span></span></div>
    <div class="feat"><span class="fi">${I.target}</span><span><b>Private by default</b><span>Meals and weight are never shared.</span></span></div></div>
    <div class="col mt2"><button class="btn wide" data-act="joinSheet">Create your profile</button><button class="btn ghost wide" data-act="loginSheet">I already have one</button></div></div>`;
}
A.joinSheet = () => {
  const a = S.profile.avatar || {}; S.profile.avatar = a;
  openSheet('join', 'Your profile', `<div class="center">${avatar(a, 'lg', ($('#jdn') || {}).value || S.profile.name)}</div>${avPicker(a, S.profile.name, 'avE', 'avB')}
  <div class="field mt2"><span>Display name</span><input id="jdn" value="${esc(S.profile.name)}" placeholder="Alex"></div>
  <div class="field mt"><span>Username</span><input id="jh" placeholder="alex_lifts" autocapitalize="off" autocorrect="off" value="${esc((S.profile.name || '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 16))}"></div>
  <p class="faint small">Friends add you by username. You’ll get a sign-in code for your other devices.</p><div id="jerr"></div><button class="btn wide mt" data-act="joinGo">Create profile</button>`);
};
A.avE = t => { S.profile.avatar = { t }; const v = [$('#jdn') && $('#jdn').value, $('#jh') && $('#jh').value]; A.joinSheet(); if (v[0] != null) { $('#jdn').value = v[0]; $('#jh').value = v[1]; } };
A.avB = i => { S.profile.avatar = { g: +i }; const v = [$('#jdn') && $('#jdn').value, $('#jh') && $('#jh').value]; A.joinSheet(); if (v[0] != null) { $('#jdn').value = v[0]; $('#jh').value = v[1]; } };
A.joinGo = async (a, btn) => {
  const dn = $('#jdn').value.trim(), hd = $('#jh').value.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,20}$/.test(hd)) { $('#jerr').innerHTML = `<div class="err">${socialErr({ code: 'handle_format' })}</div>`; return; }
  btn.disabled = true; btn.textContent = 'Creating…';
  try {
    const r = await signup(hd, dn || hd, S.profile.avatar);
    if (dn) S.profile.name = S.profile.name || dn; S.profile.social = 'friends'; save();
    await syncStats(true); await loadFriends();
    setSheet(`<div class="col"><div class="badge-big">${I.check}</div><h3 class="sht">You’re in, @${esc(hd)}</h3><p class="muted small" style="margin:0">Your sign-in code for other devices. Screenshot it or save it in your passwords.</p><div class="codebox">${esc(r.code)}</div><button class="btn wide mt" data-act="inviteSheet">Invite friends</button><button class="btn ghost wide" data-act="closeSheet">Later</button></div>`);
    render();
  } catch (e) { btn.disabled = false; btn.textContent = 'Create profile'; $('#jerr').innerHTML = `<div class="err">${esc(socialErr(e))}</div>`; }
};
A.loginSheet = () => openSheet('login', 'Sign in', `<div class="field"><span>Username</span><input id="lh" autocapitalize="off" autocorrect="off"></div><div class="field mt"><span>Sign-in code</span><input id="lc" autocapitalize="characters" class="mono" style="letter-spacing:.1em"></div><div id="lerr"></div><button class="btn wide mt2" data-act="loginGo">Sign in</button>`);
A.loginGo = async (a, btn) => { btn.disabled = true; try { await login($('#lh').value, $('#lc').value); S.profile.social = 'friends'; save(); closeSheet(); await refresh(); toast('Signed in'); } catch (e) { btn.disabled = false; $('#lerr').innerHTML = `<div class="err mt">${esc(socialErr(e))}</div>`; } };

/* ---------- invite ---------- */
const link = () => location.origin + location.pathname.replace(/[^/]*$/, '') + '?add=' + encodeURIComponent(Social.auth.me.handle);
A.inviteSheet = () => openSheet('invite', 'Add friends', `<div class="field"><span>Your invite link</span><div class="codebox sm ell">${esc(link())}</div></div>
  <div class="row mt"><button class="btn grow" data-act="shareInvite">${I.share} Share link</button><button class="btn ghost" data-act="copyInvite" aria-label="Copy">${I.copy}</button></div>
  <div class="sec"><div class="lab">Or add by username</div><div class="row"><input id="addh" placeholder="username" autocapitalize="off" autocorrect="off"><button class="btn" data-act="addGo">Add</button></div><div id="adderr"></div></div>
  ${Social.outgoing.length ? `<div class="sec"><div class="lab">Waiting on</div><div class="list">${Social.outgoing.map(u => `<div class="li">${avatar(u.avatar, 'sm', u.display)}<span><span class="t">${name(u)}</span><span class="s">@${esc(u.handle)}</span></span><span class="pill">Pending</span></div>`).join('')}</div></div>` : ''}`);
A.shareInvite = () => share(`Add me on Built, the fitness app I’m using. Let’s keep each other honest: ${link()}`, 'Join me on Built');
A.copyInvite = async () => { try { await navigator.clipboard.writeText(link()); toast('Link copied'); } catch (e) { toast('Copy failed'); } };
A.addGo = async (a, btn) => { const hd = ($('#addh').value || '').trim().replace(/^@/, ''); if (!hd) return; btn.disabled = true; try { const r = await addFriend(hd); toast(r.status === 'accepted' ? 'You’re now friends' : 'Request sent'); await loadFriends(); A.inviteSheet(); render(); } catch (e) { btn.disabled = false; $('#adderr').innerHTML = `<div class="err mt">${esc(socialErr(e))}</div>`; } };
export async function handleAddParam() {
  const p = new URLSearchParams(location.search).get('add'); if (!p) return;
  history.replaceState(null, '', location.pathname);
  if (!Social.on) { S._pendingAdd = p; toast('Create your profile to add @' + p); return; }
  if (Social.auth.me.handle === p) return;
  try { const r = await addFriend(p); toast(r.status === 'accepted' ? 'You and @' + p + ' are now friends' : 'Friend request sent to @' + p); await loadFriends(); render(); } catch (e) { toast(socialErr(e)); }
}
A.frAccept = async h => { try { await respond(h, true); haptic(); toast('Friend added'); await refresh(); } catch (e) { toast(socialErr(e)); } };
A.frDecline = async h => { try { await respond(h, false); await refresh(); } catch (e) { toast(socialErr(e)); } };

/* ---------- league + head to head ---------- */
function myWeekStats() { const w = week(); return { pts: w.pts, W: w.W }; }
const fWeek = f => { const s = f.stats || {}; return s.ws === wkStart(todayK()) ? s.week || 0 : 0; };
function leagueCard() {
  const me = Social.auth.me, mw = myWeekStats().pts;
  const rows = [{ u: me, pts: mw, me: true }, ...Social.friends.map(f => ({ u: f, pts: fWeek(f) }))].sort((a, b) => b.pts - a.pts);
  const daysLeft = 7 - ((new Date().getDay() + 6) % 7) - 1;
  const cut = rows.length >= 4 ? 1 : -1; // top 2 promote once there are enough of you
  return `<div class="card"><div class="chd"><h3>${I.trophy}Weekly league</h3><span class="r">${cut >= 0 ? 'Top 2 promote · ' : ''}${daysLeft ? daysLeft + ' day' + (daysLeft > 1 ? 's' : '') + ' left' : 'Last day'}</span></div><div class="lb">${rows.map((r, i) => `<button class="lbr ${r.me ? 'me' : ''} ${i === cut ? 'cut' : ''}" ${r.me ? '' : `data-act="friend" data-arg="${esc(r.u.handle)}"`}><span class="rk">${String(i + 1).padStart(2, '0')}</span>${r.me ? meAv(r.u, 'sm') : avatar(r.u.avatar, 'sm', r.u.display)}<span><b>${r.me ? 'You' : name(r.u)}</b><span class="ell">${r.u && r.u.avatar && r.u.avatar.ti ? `<span class="ttl sm">${esc(r.u.avatar.ti)}</span> ` : ''}${r.me ? streak().streak + ' day streak' : statLine(r.u)}</span></span><span class="pts">${fmt(r.pts)}<small>PTS</small></span></button>`).join('')}</div></div>`;
}
// You: the plain ink disc with your initial, unless you picked a character.
const meAv = (u, size) => { const a = (u && u.avatar) || {}; return a.t ? avatar(a, size, u.display) : `<span class="av ${size} me">${esc(((u && (u.display || u.handle)) || S.profile.name || 'Y').trim().charAt(0).toUpperCase())}</span>`; };
function statLine(f) { const s = f.stats || {}; const parts = []; if (s.day === todayK()) parts.push(s.score + ' today'); if (s.streak) parts.push(s.streak + ' day streak'); if (s.lastWo === todayK()) parts.push('trained'); return parts.join(' · ') || 'Quiet today'; }
function vsCard() {
  if (!Social.friends.length) return '';
  const mw = myWeekStats().pts;
  const rival = Social.friends.slice().sort((a, b) => Math.abs(fWeek(a) - mw) - Math.abs(fWeek(b) - mw))[0];
  const rw = fWeek(rival), me = Social.auth.me, tot = mw + rw || 1;
  const lead = mw - rw, rs = rival.stats || {};
  const myDay = scoreOf(todayK()).total, theirDay = rs.day === todayK() ? rs.score || 0 : 0;
  const msg = lead > 0 ? `You’re up ${fmt(lead)} on ${first(rival)} this week.` : lead < 0 ? `${first(rival)} is ${fmt(-lead)} ahead. ${theirDay > myDay ? 'They’re winning today too.' : 'Today’s your chance.'}` : 'Dead even this week.';
  return `<div class="card vsc"><div class="chd2"><span>Rival · this week</span><b>Mon–Sun</b></div>
  <div class="vs"><div class="side"><b class="n">${fmt(mw)}</b><span>You · ${myDay} today</span></div><div class="mid">VS</div><button class="side" data-act="friend" data-arg="${esc(rival.handle)}"><b class="n">${fmt(rw)}</b><span>${first(rival)} · ${theirDay} today</span></button></div>
  <div class="vsbar"><i style="width:${(mw / tot) * 100}%"></i><i class="r" style="width:${(rw / tot) * 100}%"></i></div>
  <p class="small muted" style="margin:10px 0 0">${msg}</p>
  <div class="row mt">${lead >= 0 ? `<button class="btn sm grow" data-act="sendNudge" data-arg="${esc(rival.handle)}|flex">Flex on ${first(rival)}</button>` : ''}<button class="btn sm ${lead >= 0 ? 'ghost' : ''} grow" data-act="sendNudge" data-arg="${esc(rival.handle)}|nudge">Nudge</button></div></div>`;
}

/* ---------- feed ---------- */
function feedHTML() {
  if (F.loading && !Social.feed.length) return `<div class="col"><div class="skel" style="height:96px"></div><div class="skel" style="height:96px"></div></div>`;
  if (!Social.feed.length) return `<div class="empty">${I.run}<b>Nothing yet</b><span>Workouts, PRs, streaks and closed days from you and your friends land here.</span></div>`;
  return `<div class="feed">${Social.feed.map(postHTML).join('')}</div>`;
}
function postHTML(p) {
  const u = p.user, d = p.data || {};
  let body = '';
  if (p.kind === 'workout') body = `<h4>${esc(d.name || 'Workout')}</h4><div class="kv"><div><small>Volume</small>${fmt(d.vol || 0)} ${esc(d.unit || 'kg')}</div><div><small>Sets</small>${d.sets || 0}</div><div><small>Time</small>${d.min ? d.min + ' min' : '–'}</div></div>${(d.prs || []).length ? `<div class="prs">${d.prs.slice(0, 4).map(x => `<b>PR</b> ${esc(x.n)} ${x.w} × ${x.r}`).join(' · ')}</div>` : ''}${(d.muscles || []).length ? `<div class="chips mt">${d.muscles.slice(0, 5).map(m => `<span class="pill">${esc(MUSCLES[m] || m)}</span>`).join('')}</div>` : ''}`;
  else if (p.kind === 'day') body = `<h4>${d.score >= WIN ? 'Won the day' : 'Closed the day'} at ${d.score}</h4><div class="kv"><div><small>Score</small>${d.score}</div><div><small>Result</small>${TIER_L[tierOf(d.score)]}</div><div><small>Streak</small>${d.streak ? d.streak + ' d' : '–'}</div></div>${d.parts ? `<p class="small muted" style="margin:6px 0 0">${esc(d.parts)}</p>` : ''}`;
  else if (p.kind === 'streak') body = `<h4>${d.n} day streak</h4>`;
  else if (p.kind === 'level') body = `<h4>Reached level ${d.level}</h4><span class="muted small">${esc(d.rank || '')}</span>`;
  else if (p.kind === 'miss') body = `<h4>${esc(d.miss || 'Missed')}</h4>${d.why ? `<p class="small muted" style="margin:4px 0 0">“${esc(d.why)}”</p>` : ''}`;
  else if (p.kind === 'badge') body = `<h4>${esc(d.n)}</h4><span class="muted small">${esc(d.d || '')}</span>`;
  else body = `<h4>${esc(p.kind)}</h4>`;
  const rx = p.reactions || {};
  return `<div class="post ${p.kind === 'miss' ? 'miss' : p.kind === 'workout' ? 'c-train' : ''}"><div class="ph">${p.mine ? meAv(u, 'md') : avatar(u.avatar, 'md', u.display)}<span><b>${p.mine ? 'You' : name(u)}</b><span>${ago(p.at)} · ${kindLabel(p.kind)}</span></span>${!p.mine ? `<button class="chev" data-act="friend" data-arg="${esc(u.handle)}" aria-label="Profile">${I.chev}</button>` : '<span></span>'}</div>
  <div class="body2">${body}</div>
  <div class="reacts">${RX.map(e => `<button class="rx ${p.my === e ? 'on' : ''}" data-act="react" data-arg="${p.id}|${e}">${RXL[e]}${rx[e] ? ' ' + rx[e] : ''}</button>`).join('')}${(p.by || []).length && p.mine ? `<span class="faint tiny">${esc(p.by.slice(0, 3).join(', '))}${p.by.length > 3 ? ' +' + (p.by.length - 3) : ''}</span>` : ''}</div></div>`;
}
const kindLabel = k => ({ workout: 'Workout', day: 'Day closed', streak: 'Streak', level: 'Level up', badge: 'Badge', miss: 'Lock In miss' })[k] || k;
A.react = async a => {
  const [id, e] = a.split('|'); const p = Social.feed.find(x => String(x.id) === id); if (!p) return;
  const rx = p.reactions = p.reactions || {};
  if (p.my) { rx[p.my] = Math.max(0, (rx[p.my] || 1) - 1); if (!rx[p.my]) delete rx[p.my]; }
  if (p.my === e) p.my = null; else { p.my = e; rx[e] = (rx[e] || 0) + 1; }
  haptic(); vFriends();
  try { await react(+id, e); } catch (err) { toast(socialErr(err)); }
};

/* ---------- inbox ---------- */
function inboxHTML() {
  const i = Social.inbox || {}; const items = [];
  (i.nudges || []).forEach(n => items.push({ at: n.at, new: n.new, h: `${avatar(n.from.avatar, 'sm', n.from.display)}<span><b>${nudgeText(n)}</b><span class="faint small" style="display:block">${ago(n.at)}${n.msg ? ' · “' + esc(n.msg) + '”' : ''}</span></span>${n.kind === 'nudge' || n.kind === 'flex' ? `<button class="btn xs ghost" data-act="sendNudge" data-arg="${esc(n.from.handle)}|${n.kind === 'flex' ? 'flex' : 'cheer'}">${n.kind === 'flex' ? 'Flex back' : 'On it'}</button>` : '<span></span>'}` }));
  (i.reactions || []).forEach(r => items.push({ at: r.at, new: r.new, h: `${avatar(r.from.avatar, 'sm', r.from.display)}<span><b>${name(r.from)}: ${esc(RXL[r.emoji] || r.emoji)} on your ${kindLabel(r.kind).toLowerCase()}</b><span class="faint small" style="display:block">${ago(r.at)}${r.data && r.data.name ? ' · ' + esc(r.data.name) : ''}</span></span><span></span>` }));
  items.sort((a, b) => new Date(b.at) - new Date(a.at));
  if (!items.length) return `<div class="empty">${I.bell}<b>All quiet</b><span>Nudges and reactions from friends show up here.</span></div>`;
  return `<div class="inbox">${items.map(x => `<div class="inb ${x.new ? 'new' : ''}">${x.h}</div>`).join('')}</div>`;
}
const nudgeText = n => ({ nudge: `${name(n.from)} nudged you`, flex: `${name(n.from)} is flexing on you`, cheer: `${name(n.from)} is cheering you on`, challenge: `${name(n.from)} challenged you` })[n.kind] || name(n.from);
A.frTab = async t => { F.tab = t; vFriends(); if (t === 'inbox' && newCount()) { try { await inboxSeen(); } catch (e) {} } };

/* ---------- friend profile + nudges ---------- */
A.friend = h => {
  const f = Social.friends.find(x => x.handle === h); if (!f) return;
  const s = f.stats || {}, today = s.day === todayK();
  const posts = Social.feed.filter(p => p.user.handle === h).slice(0, 6);
  const my = scoreOf(todayK()).total;
  const isDuo = S.duo.h === h, back = s.duo === Social.auth.me.handle;
  openSheet('friend', name(f), `<div class="prof">${avatar(f.avatar, 'lg', f.display)}<span><span class="lab">@${esc(f.handle)} · active ${ago(f.last_seen)}</span>${f.avatar && f.avatar.ti ? `<span class="ttl">${esc(f.avatar.ti)}</span>` : ''}</span></div>
  <div class="hstats"><div class="hs"><small>Today</small><b>${today ? s.score || 0 : '–'}</b></div><div class="hs"><small>Streak</small><b>${s.streak || 0}<em>d</em></b></div><div class="hs"><small>Level</small><b>${s.level || 1}</b></div></div>
  <div class="card mt2"><div class="vs"><div class="side"><b class="n">${my}</b><span>You today</span></div><div class="mid">VS</div><div class="side"><b class="n">${today ? s.score || 0 : 0}</b><span>${first(f)} today</span></div></div>
  <p class="muted small" style="margin:10px 0 0">${s.lastWo === todayK() ? `${first(f)} trained today${s.woName ? ' (' + esc(s.woName) + ')' : ''}.` : `${first(f)} hasn’t trained today.`} ${liftDone(get(todayK())) ? 'You have.' : S.modules.train ? 'Neither have you.' : ''}</p></div>
  <div class="g3 btns mt"><button class="btn ghost" data-act="sendNudge" data-arg="${esc(h)}|nudge">Nudge</button><button class="btn ghost" data-act="sendNudge" data-arg="${esc(h)}|cheer">Cheer</button><button class="btn ghost" data-act="sendNudge" data-arg="${esc(h)}|flex">Flex</button></div>
  ${on('duo') ? `<button class="btn ${isDuo ? 'line' : ''} wide mt" data-act="duoSet" data-arg="${isDuo ? '' : esc(h)}">${isDuo ? (back ? 'End our duo streak' : `Cancel duo invite`) : back ? `${first(f)} wants a duo streak. Start it` : `Start a duo streak with ${first(f)}`}</button>` : ''}
  ${posts.length ? `<div class="sec"><div class="lab">Recent</div><div class="feed">${posts.map(postHTML).join('')}</div></div>` : ''}`, { full: true });
};
const NUDGE_MSG = {
  nudge: () => liftDone(get(todayK())) ? 'I already trained. Your move.' : 'Get your workout in today.',
  cheer: () => 'You’ve got this.',
  flex: () => { const sc = scoreOf(todayK()).total, st = streak().streak; return `${sc} today, ${st} day streak. Catch me if you can.`; },
};
A.sendNudge = async a => {
  const [h, kind] = a.split('|');
  try { await nudge(h, kind, NUDGE_MSG[kind] ? NUDGE_MSG[kind]() : ''); haptic(20); toast({ nudge: 'Nudge sent', cheer: 'Cheer sent', flex: 'Flex sent' }[kind] || 'Sent'); } catch (e) { toast(socialErr(e)); }
};

/* ---------- syncing stats and posts ---------- */
let statTimer = null, lastStats = '';
export async function syncStats(force) {
  if (!Social.on) return;
  const t = todayK(), sc = scoreOf(t), st = streak(), lv = level(), w = week();
  const d = get(t), share2 = S.settings.share;
  const h = hist(); const last = h.sessions.at(-1);
  const stats = { day: t, score: share2.scores ? sc.total : 0, streak: st.streak, level: lv.level, ws: wkStart(t), week: share2.scores ? w.pts : 0, lastWo: last ? last.date : '', woName: liftDone(d) && share2.workouts ? d.wo.name : '', goal: S.profile.goal, hold: holdString(S, t), duo: on('duo') ? S.duo.h || '' : '' };
  const sig = JSON.stringify(stats);
  if (!force && sig === lastStats) return;
  lastStats = sig;
  try { await updateMe({ display: S.profile.name || undefined, avatar: S.profile.avatar, stats }); } catch (e) {}
}
afterSave.push(() => { if (!Social.on) return; clearTimeout(statTimer); statTimer = setTimeout(() => syncStats(), 2500); });
export async function postWorkout(k) {
  if (!Social.on || !S.settings.share.workouts) return;
  const w = get(k).wo; if (!w || w.status !== 'done') return;
  const done = w.ex.flatMap(e => e.sets.filter(s => s.done && s.k !== 'W').map(s => ({ e, s })));
  const prs = S.settings.share.prs ? done.filter(x => x.s.pr).map(x => ({ n: x.e.name, w: num(x.s.w), r: num(x.s.r) })) : [];
  const muscles = [...new Set(w.ex.flatMap(e => (findEx(e.name, S.customEx) || { p: [] }).p))];
  try { await post('workout', k, w.id, { name: w.name, min: w.end && w.start ? Math.round((w.end - w.start) / 60000) : 0, vol: Math.round(done.reduce((a, x) => a + num(x.s.w) * num(x.s.r), 0)), sets: done.length, prs, muscles, unit: S.profile.units }); syncStats(true); loadFeed().then(() => R.cur === 'friends' && vFriends()).catch(() => {}); } catch (e) {}
}
async function postMilestones() {
  if (!Social.on) return;
  const st = streak(), lv = level(), t = todayK();
  const seen = S.seen;
  if ([3, 7, 14, 30, 50, 100, 200, 365].includes(st.streak) && seen.lastStreakPost !== st.streak) { seen.lastStreakPost = st.streak; post('streak', t, String(st.streak), { n: st.streak }).catch(() => {}); }
  if (lv.level > (seen.lastLevelPost || 1)) { seen.lastLevelPost = lv.level; post('level', t, String(lv.level), { level: lv.level, rank: rankOf(lv.level) }).catch(() => {}); }
}

/* ---------- close the day ---------- */
A.closeDay = () => {
  const k = R.day, sc = scoreOf(k), st = streak(), tier = tierOf(sc.total), d = day(k);
  const wasClosed = d.closed;
  if (!d.closed) { d.closed = true; touch(k); }
  if (!wasClosed && sc.total >= WIN) confetti(110);
  const fr = Social.on ? Social.friends.map(f => ({ f, s: (f.stats || {}).day === k ? (f.stats || {}).score || 0 : null })).filter(x => x.s != null).sort((a, b) => b.s - a.s) : [];
  const beat = fr.filter(x => x.s < sc.total).length;
  openSheet('recap', k === todayK() ? 'Day closed' : pdk(k).toLocaleDateString('en-CA', { weekday: 'long', month: 'short', day: 'numeric' }), `<div class="gauge md mt"><span class="lab"><span>Day score</span><span>/ 100</span></span><b class="big">${sc.total}</b><span class="gx"><span class="pill ${tier}">${TIER_L[tier]}</span><span class="cmp"><b>${st.streak}</b> day streak</span></span></div>
  <div class="list mt2">${sc.parts.map(p => `<div class="li noic"><span class="t">${p.n}</span><span class="r ${p.f >= 0.999 ? 'b' : 'faint'}">${p.f >= 0.999 ? 'Done' : p.f > 0 ? 'Partly' : 'Not yet'}</span></div>`).join('')}</div>
  ${fr.length ? `<div class="card mt"><div class="chd"><h3>Friends today</h3><span class="r">${beat ? 'You beat ' + beat : 'Not your day'}</span></div><div class="list">${fr.slice(0, 5).map(x => `<div class="li">${avatar(x.f.avatar, 'sm', x.f.display)}<span><span class="t">${name(x.f)}</span></span><span class="r b">${x.s}</span></div>`).join('')}</div></div>` : ''}
  <div class="row mt2">${Social.on && S.settings.share.scores ? `<button class="btn grow" data-act="postDay" data-arg="${k}">${I.send} Post to friends</button>` : ''}<button class="btn ${Social.on ? 'ghost' : ''} grow" data-act="shareDay" data-arg="${k}">${I.share} Share</button></div>
  ${k === todayK() && S.modules.food ? `<button class="btn ghost wide mt" data-act="planMeals" data-arg="${addDays(k, 1)}">${I.calendar} Plan tomorrow’s meals</button>` : ''}
  ${wasClosed || k !== todayK() ? '' : '<p class="faint small mt">You can still log after closing. The score updates.</p>'}`);
  render();
};
A.postDay = async k => { const sc = scoreOf(k); try { await post('day', k, '', { score: sc.total, streak: streak().streak, parts: sc.parts.filter(p => p.f >= 0.99).map(p => p.n).join(', ') }); toast('Posted'); haptic(); closeSheet(); loadFeed().catch(() => {}); } catch (e) { toast(socialErr(e)); } };
A.shareDay = k => { const sc = scoreOf(k), st = streak(); share(`Built: ${sc.total}/100 today (${TIER_L[tierOf(sc.total)]}). ${st.streak} day streak.`); };

/* ---------- refresh + away sheet ---------- */
export async function refresh() {
  if (!Social.on) { await ping(); if (R.cur === 'friends') vFriends(); return; }
  F.loading = true; if (R.cur === 'friends') vFriends();
  try { await Promise.all([loadFriends(), loadFeed(), loadInbox()]); Social.status = 'ready'; } catch (e) { if (e.code === 'nosetup') Social.status = 'nosetup'; else if (e.code === 'down') Social.status = 'down'; }
  F.loading = false; render(); postMilestones();
}
A.refreshSocial = () => refresh();
A.go_friends_hook = () => {};
// On open: show what friends did since you were last here.
export function awaySheet() {
  if (!Social.on || Social.status !== 'ready' || !$('#sheetwrap').hidden || !S.onboarded) return;
  const since = S.seen.feed || 0;
  const items = Social.feed.filter(p => !p.mine && new Date(p.at).getTime() > since && ['workout', 'day', 'streak', 'level'].includes(p.kind));
  const nud = ((Social.inbox || {}).nudges || []).filter(n => n.new);
  S.seen.feed = Date.now(); save();
  if (!items.length && !nud.length) return;
  const me = liftDone(get(todayK())), myScore = scoreOf(todayK()).total;
  const trained = [...new Map(items.filter(p => p.kind === 'workout' && p.day === todayK()).map(p => [p.user.handle, p])).values()];
  openSheet('away', 'While you were away', `${nud.map(n => `<div class="inb">${avatar(n.from.avatar, 'sm', n.from.display)}<span><b>${nudgeText(n)}</b><span class="faint small" style="display:block">${n.msg ? '“' + esc(n.msg) + '”' : ago(n.at)}</span></span><button class="btn xs" data-act="sendNudge" data-arg="${esc(n.from.handle)}|${n.kind === 'flex' ? 'flex' : 'cheer'}">${n.kind === 'flex' ? 'Flex back' : 'Reply'}</button></div>`).join('')}
  ${trained.length ? `<div class="card"><div class="chd"><h3>${trained.length === 1 ? first(trained[0].user) + ' trained today' : trained.length + ' friends trained today'}</h3><span class="r">${me ? 'So did you' : 'You haven’t yet'}</span></div><div class="list">${trained.map(p => `<div class="li">${avatar(p.user.avatar, 'sm', p.user.display)}<span><span class="t">${name(p.user)} · ${esc(p.data.name || 'Workout')}</span><span class="s">${fmt(p.data.vol || 0)} ${esc(p.data.unit || 'kg')}${(p.data.prs || []).length ? ' · ' + p.data.prs.length + ' PR' : ''}</span></span><button class="rx" data-act="react" data-arg="${p.id}|🔥">Respect</button></div>`).join('')}</div></div>` : ''}
  ${items.filter(p => p.kind !== 'workout').slice(0, 5).map(postHTML).join('')}
  <div class="row mt2">${!me && S.modules.train ? `<button class="btn grow" data-act="startPlanned">${I.play} Your turn</button>` : `<button class="btn grow" data-act="closeSheet">${myScore >= WIN ? 'Nice. Keep it going' : 'Let’s go'}</button>`}</div>`);
}
export const socialSignOut = async () => { await logout(); render(); };
export const socialDelete = async () => { await deleteMe(); render(); };

/* ---------- duo streak ---------- */
// Both pick each other, then both have to keep the day alive (45+). Shared through the synced stats.
export function duoInfo() {
  if (!on('duo') || !Social.on || !S.duo.h) return null;
  const f = Social.friends.find(x => x.handle === S.duo.h); if (!f) return null;
  const s = f.stats || {}, mutual = s.duo === Social.auth.me.handle;
  return { f, mutual, ...duoStreak(holdString(S), mutual ? s : null) };
}
export function duoCard() {
  if (R.day !== todayK()) return '';
  const x = duoInfo(); if (!x) return '';
  const me = Social.auth.me;
  if (!x.mutual) return `<button class="card duoc wait" data-act="friend" data-arg="${esc(x.f.handle)}"><div class="duoav">${avatar(me.avatar, 'sm', me.display)}${avatar(x.f.avatar, 'sm', x.f.display)}</div><span><b>Duo invite sent</b><span class="faint small" style="display:block">Waiting for ${first(x.f)} to pick you back</span></span><span class="chev">${I.chev}</span></button>`;
  const line = x.me && x.them ? 'Both done today. Streak safe' : x.them ? `${first(x.f)} did their part. Your move` : x.me ? `You did your part. Waiting on ${first(x.f)}` : 'Neither of you has hit 45 yet';
  return `<button class="card duoc" data-act="friend" data-arg="${esc(x.f.handle)}"><div class="duoav">${avatar(me.avatar, 'sm', me.display)}${avatar(x.f.avatar, 'sm', x.f.display)}</div><span><b>${x.n} day duo streak</b><span class="faint small" style="display:block">${line}</span></span><span class="duon ${x.me && x.them ? 'hot' : ''}"><i class="${x.me ? 'y' : ''}"></i><i class="${x.them ? 'y' : ''}"></i></span></button>`;
}
A.duoSet = h => { S.duo.h = h || ''; save(); syncStats(true); render(); closeSheet(); toast(h ? 'Duo invite sent. It starts when they pick you too' : 'Duo streak ended'); };
