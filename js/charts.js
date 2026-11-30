// Small SVG charts. Colours come from CSS classes, so they follow the theme: ink for data, grey for
// context, Blaze only for the one highlight (the last point, the best bar). No gradients.

// Rings: concentric arcs, one per item {f: 0..1, c?}. Kept for the few places that still want one.
export function rings(items, size = 168, stroke = 14, gap = 4) {
  const c = size / 2;
  let out = '';
  items.forEach((it, i) => {
    const r = c - stroke / 2 - i * (stroke + gap);
    if (r <= stroke / 2) return;
    const L = 2 * Math.PI * r, f = Math.max(0, Math.min(1, it.f || 0));
    out += `<circle cx="${c}" cy="${c}" r="${r}" class="rtrack" stroke-width="${stroke}"/>`;
    if (f > 0) out += `<circle cx="${c}" cy="${c}" r="${r}" class="rfill" stroke-width="${stroke}" stroke-dasharray="${(L * f).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`;
  });
  return `<svg class="rings" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" aria-hidden="true">${out}</svg>`;
}
// One ring with a label in the middle. (f, c, size, stroke, inner): c is ignored now; kept for old calls.
export function ring(f, c, size = 64, stroke = 7, inner = '') {
  return `<span class="ring1" style="width:${size}px;height:${size}px">${rings([{ f }], size, stroke)}<span class="rin">${inner}</span></span>`;
}
// Score dial: segmented arc split by score parts.
export function dial(parts, total, size = 210) {
  const c = size / 2, stroke = 16, r = c - stroke;
  const sweep = 270, start = 135;
  const arc = (a0, a1) => { const p = a => [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)]; const [x0, y0] = p(a0), [x1, y1] = p(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  let segs = '', a = start; const gapDeg = 2.2;
  parts.forEach(p => {
    const span = (p.w / 100) * sweep;
    const a0 = a + gapDeg / 2, a1 = a + span - gapDeg / 2;
    if (a1 > a0) {
      segs += `<path d="${arc(a0, a1)}" class="dtrack" stroke-width="${stroke}"/>`;
      if (p.f > 0) segs += `<path d="${arc(a0, a0 + (a1 - a0) * Math.min(1, p.f))}" class="dfill" stroke-width="${stroke}"/>`;
    }
    a += span;
  });
  const mark = a2 => { const rr = r + stroke / 2 + 5; const x = c + rr * Math.cos((a2 * Math.PI) / 180), y = c + rr * Math.sin((a2 * Math.PI) / 180); return `<rect x="${(x - 2.5).toFixed(1)}" y="${(y - 2.5).toFixed(1)}" width="5" height="5" class="dmark"/>`; };
  return `<svg class="dial" viewBox="0 0 ${size} ${size}" aria-hidden="true">${segs}${mark(start + 0.7 * sweep)}${mark(start + 0.45 * sweep)}</svg>`;
}
// Line chart with optional dots, area and a goal line. pts: [{x label, y}] (y may be null).
// o.second draws a dashed trend; the last point is always a Blaze square.
export function line(pts, o = {}) {
  const W = o.w || 358, H = o.h || 150, P = { l: 30, r: 8, t: 10, b: 22 };
  const ys = pts.map(p => p.y).filter(v => v != null).concat(o.goal != null ? [o.goal] : []).concat(o.extra || []);
  if (!ys.length) return `<div class="empty-chart">${o.empty || 'Nothing to chart yet'}</div>`;
  let lo = o.min != null ? o.min : Math.min(...ys), hi = o.max != null ? o.max : Math.max(...ys);
  if (hi === lo) { hi += 1; lo -= 1; }
  const padv = (hi - lo) * 0.12; if (o.min == null) lo -= padv; if (o.max == null) hi += padv;
  const X = i => P.l + (i * (W - P.l - P.r)) / Math.max(1, pts.length - 1), Y = v => P.t + (1 - (v - lo) / (hi - lo)) * (H - P.t - P.b);
  let d = '', first = null, last = null;
  pts.forEach((p, i) => { if (p.y == null) return; const s = `${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`; d += (d ? 'L' : 'M') + s; if (first == null) first = i; last = i; });
  const area = o.area && first != null ? `<path d="${d}L${X(last).toFixed(1)} ${H - P.b}L${X(first).toFixed(1)} ${H - P.b}Z" class="larea"/>` : '';
  const grid = [0, 0.5, 1].map(t => { const v = lo + t * (hi - lo); return `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" class="grid"/><text x="0" y="${(Y(v) + 3).toFixed(1)}" class="axis">${o.fmt ? o.fmt(v) : Math.round(v)}</text>`; }).join('');
  const step = Math.max(1, Math.ceil(pts.length / 5));
  const xl = pts.map((p, i) => (i % step === 0 || i === pts.length - 1) && p.x && !(i !== pts.length - 1 && pts.length - 1 - i < step * 0.8) ? `<text x="${X(i).toFixed(1)}" y="${H - 5}" class="axis" text-anchor="${i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'}">${String(p.x).toUpperCase()}</text>` : '').join('');
  const goal = o.goal != null ? `<line x1="${P.l}" x2="${W - P.r}" y1="${Y(o.goal).toFixed(1)}" y2="${Y(o.goal).toFixed(1)}" class="goal"/>` : '';
  const dots = o.dots ? pts.map((p, i) => (p.y == null || i === last ? '' : `<rect x="${(X(i) - 2).toFixed(1)}" y="${(Y(p.y) - 2).toFixed(1)}" width="4" height="4" class="ldot"/>`)).join('') : '';
  const end = last != null ? `<rect x="${(X(last) - 4).toFixed(1)}" y="${(Y(pts[last].y) - 4).toFixed(1)}" width="8" height="8" class="ldot last"/>` : '';
  const sec = o.second ? (() => { let d2 = ''; o.second.forEach((p, i) => { if (p.y == null) return; d2 += (d2 ? 'L' : 'M') + `${X(i).toFixed(1)} ${Y(p.y).toFixed(1)}`; }); return `<path d="${d2}" class="lline2"/>`; })() : '';
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">${grid}${goal}${area}${sec}<path d="${d}" class="lline"/>${dots}${end}${xl}</svg>`;
}
// Vertical bars. arr: [{x, y, hl?, cur?}]. o.hl / o.cur: the index to highlight in Blaze (best) or draw
// outlined (in progress). b.hl on a bar still works for older calls.
export function bars(arr, o = {}) {
  const W = o.w || 358, H = o.h || 140, P = { l: o.goal != null ? 28 : 2, r: 2, t: o.labels ? 16 : 8, b: 18 };
  const max = Math.max(o.max || 0, o.goal || 0, ...arr.map(b => b.y || 0), 1);
  const bw = (W - P.l - P.r) / Math.max(1, arr.length), base = H - P.b, ih = H - P.t - P.b;
  const gy = o.goal != null ? (P.t + (1 - o.goal / max) * ih).toFixed(1) : 0;
  const goal = o.goal != null ? `<line x1="${P.l}" x2="${W - P.r}" y1="${gy}" y2="${gy}" class="goal"/><text x="0" y="${(+gy + 3).toFixed(1)}" class="axis">${o.fmt ? o.fmt(o.goal) : Math.round(o.goal)}</text>` : '';
  const w = bw * 0.64;
  const g = arr.map((b, i) => {
    const hl = o.hl != null ? o.hl === i : !!b.hl, cur = o.cur != null ? o.cur === i : !!b.cur;
    const h = ((b.y || 0) / max) * ih, x = P.l + i * bw + (bw - w) / 2, y = base - h;
    return (h > 0 ? `<rect x="${x.toFixed(1)}" y="${(cur ? y + 0.6 : y).toFixed(1)}" width="${w.toFixed(1)}" height="${Math.max(cur ? 1 : 2, cur ? h - 0.6 : h).toFixed(1)}" class="bfill${hl ? ' hl' : ''}${cur ? ' cur' : ''}"/>` : `<rect x="${x.toFixed(1)}" y="${base - 1}" width="${w.toFixed(1)}" height="1" class="btrack"/>`) +
      (b.x ? `<text x="${(x + w / 2).toFixed(1)}" y="${H - 4}" class="axis${hl || cur ? ' strong' : ''}" text-anchor="middle">${String(b.x).toUpperCase()}</text>` : '') +
      (o.labels && b.y ? `<text x="${(x + w / 2).toFixed(1)}" y="${(y - 4).toFixed(1)}" class="vlab${hl ? ' hl' : ''}" text-anchor="middle">${o.fmt ? o.fmt(b.y) : Math.round(b.y)}</text>` : '');
  }).join('');
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img"><line x1="${P.l}" x2="${W - P.r}" y1="${base}" y2="${base}" class="grid"/>${g}${goal}</svg>`;
}
// Calendar heatmap: weeks as columns, Mon..Sun rows. cells: [{k, v (0..100|null), today}]. Ink density.
export function heat(cells) {
  const cols = Math.ceil(cells.length / 7);
  const lvl = v => (v == null ? 'n' : v >= 70 ? 'l4' : v >= 45 ? 'l3' : v >= 20 ? 'l2' : v > 0 ? 'l1' : 'l0');
  return `<div class="heat" style="--cols:${cols}">${cells.map(c => `<i class="hc ${lvl(c.v)}${c.today ? ' today' : ''}"${c.v == null ? '' : ` data-act="dayDetail" data-arg="${c.k}"`} title="${c.k}: ${c.v == null ? '–' : c.v}"></i>`).join('')}</div>`;
}
// Horizontal stacked macro bar (protein ink, carbs grey, fat light grey).
export function macroBar(p, c, f) {
  const kc = p * 4 + c * 4 + f * 9 || 1;
  return `<div class="mbar"><i class="mp" style="width:${(p * 400) / kc}%"></i><i class="mc" style="width:${(c * 400) / kc}%"></i><i class="mf" style="width:${(f * 900) / kc}%"></i></div>`;
}
// 7-day line: grey stroke, a square ink end dot, and an optional dashed average (o.base).
export function spark(vals, o = {}) {
  const W = o.w || 96, H = o.h || 30; const v = vals.filter(x => x != null); if (v.length < 2) return '';
  const all = o.base != null ? v.concat([o.base]) : v;
  const lo = Math.min(...all), hi = Math.max(...all); const Y = y => H - 4 - ((y - lo) / (hi - lo || 1)) * (H - 8);
  let d = '', lx = 0, ly = 0;
  vals.forEach((y, i) => { if (y == null) return; const x = 3 + (i * (W - 6)) / (vals.length - 1), yy = Y(y); d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + yy.toFixed(1); lx = x; ly = yy; });
  const base = o.base != null ? `<line x1="0" x2="${W}" y1="${Y(o.base).toFixed(1)}" y2="${Y(o.base).toFixed(1)}" class="base"/>` : '';
  return `<svg class="spark" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${base}<path d="${d}" class="lline"/><rect x="${(lx - 3).toFixed(1)}" y="${(ly - 3).toFixed(1)}" width="6" height="6" class="ldot"/></svg>`;
}

// Rings for trio cells and the day picker: square caps, ink on a grey track, no gradient.
// items: [{f: 0..1+, k}] (k is ignored now; kept for old calls).
export function arings(items, size = 150, stroke = 16, gap = 3) {
  const c = size / 2;
  let out = '';
  items.forEach((it, i) => {
    const r = c - stroke / 2 - i * (stroke + gap); if (r <= stroke / 2) return;
    const L = 2 * Math.PI * r, f = Math.max(0, Math.min(1, it.f || 0));
    out += `<circle cx="${c}" cy="${c}" r="${r}" class="rtrack" stroke-width="${stroke}"/>`;
    if (f > 0) out += `<circle cx="${c}" cy="${c}" r="${r}" class="rfill" stroke-width="${stroke}" stroke-dasharray="${Math.max(0.01, L * f - 0.01).toFixed(1)} ${L.toFixed(1)}" transform="rotate(-90 ${c} ${c})"/>`;
  });
  return `<svg class="rings" viewBox="0 0 ${size} ${size}" aria-hidden="true">${out}</svg>`;
}

// Gauge arc (Built style): one 270° arc with square ends and a tick every 25%, no nested rings.
// f: 0..1. The track, fill and ticks take their colours from CSS (.garc .atrack/.afill/.atick).
export function garc(f, size = 64, stroke = 7) {
  const c = size / 2, r = c - stroke / 2 - 3, sweep = 270, start = 135, v = Math.max(0, Math.min(1, f || 0));
  const pt = (a, rr = r) => [c + rr * Math.cos((a * Math.PI) / 180), c + rr * Math.sin((a * Math.PI) / 180)];
  const arc = (a0, a1) => { const [x0, y0] = pt(a0), [x1, y1] = pt(a1); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(t => { const a = start + t * sweep, [x0, y0] = pt(a, r + stroke / 2 + 0.5), [x1, y1] = pt(a, r + stroke / 2 + 3); return `<line x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}" class="atick"/>`; }).join('');
  return `<svg class="garc" viewBox="0 0 ${size} ${size}" aria-hidden="true"><path d="${arc(start, start + sweep)}" class="atrack" stroke-width="${stroke}"/>${v > 0.004 ? `<path d="${arc(start, start + Math.max(1, v * sweep))}" class="afill" stroke-width="${stroke}"/>` : ''}${ticks}</svg>`;
}
