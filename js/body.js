// Muscle maps drawn from real anatomy polygons (js/anatomy.js). Primary muscles light up fully, secondary ones softly.
// Each map also carries an outline layer (class "ol") and a hatch pattern for cooling muscles. Both are invisible
// unless a style sheet draws them (css/art.css), so the mono Lock In style is unchanged.
import { ANATOMY } from './anatomy.js';

const poly = pts => `<polygon points="${pts}"/>`;
// Behind the muscles: the same shapes with a thick stroke, which reads as one crisp silhouette outline.
const outline = side => `<g class="ol" fill="none" stroke="none">${ANATOMY[side].map(([, parts]) => parts.map(poly).join('')).join('')}</g>`;
const DEFS = '<defs><pattern id="bmhatch" width="3.2" height="3.2" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect class="hb" width="3.2" height="3.2" fill="none"/><rect class="hl" width="1.1" height="3.2" fill="none"/></pattern></defs>';
function figure(side, cls) {
  return outline(side) + ANATOMY[side].map(([ids, parts]) => `<g class="m ${ids.length ? cls(ids) : 'n'}">${parts.map(poly).join('')}</g>`).join('');
}
const both = (g, labels) => `${DEFS}<g>${g('front')}</g><g transform="translate(130 0)">${g('back')}</g>${labels === false ? '' : '<text x="50" y="221" class="bl" text-anchor="middle">Front</text><text x="180" y="221" class="bl" text-anchor="middle">Back</text>'}`;
const BACKISH = ['lats', 'upper', 'lower', 'traps', 'rdelt', 'triceps', 'glutes', 'hams'];
export function bodyMap(primary = [], secondary = [], opts = {}) {
  const cls = ids => (ids.some(i => primary.includes(i)) ? 'hi' : ids.some(i => secondary.includes(i)) ? 'lo' : '');
  if (opts.only) {
    const side = opts.only === 'auto' ? (BACKISH.includes(primary[0]) ? 'back' : 'front') : opts.only;
    const legs = ['quads', 'hams', 'glutes', 'calves', 'adductors'].includes(primary[0]);
    const vb = opts.crop ? (legs ? '5 88 90 90' : '5 12 90 90') : '0 0 100 200';
    return `<svg class="body" viewBox="${vb}" role="img" aria-label="Muscles worked">${figure(side, cls)}</svg>`;
  }
  return `<svg class="body" viewBox="0 0 230 224" role="img" aria-label="Muscles worked">${both(s => figure(s, cls), opts.labels)}</svg>`;
}
// Heat version: values 0..1 per muscle, for weekly volume.
export function heatMap(vals) {
  const lvl = ids => { const v = Math.max(0, ...ids.map(i => vals[i] || 0)); return v >= 0.75 ? 'h3' : v >= 0.4 ? 'h2' : v > 0 ? 'h1' : ''; };
  return `<svg class="body" viewBox="0 0 230 224" role="img" aria-label="Weekly muscle volume">${both(s => figure(s, lvl))}</svg>`;
}

// The Build: each muscle tinted by its level (0..1 in vals). Tap a muscle to see it (data-act="muscle").
// Optional: opts.b (the build from build.js) marks muscles trained today ("td") and cooling off ("cl");
// or pass opts.today / opts.cool as lists of muscle ids.
const step = v => (v >= 0.75 ? 'l4' : v >= 0.5 ? 'l3' : v >= 0.25 ? 'l2' : v > 0 ? 'l1' : 'l0');
export function buildMap(vals, opts = {}) {
  const list = opts.b && opts.b.list || [];
  const today = opts.today || list.filter(x => x.sets > 0 && x.days === 0).map(x => x.id);
  const cool = opts.cool || list.filter(x => x.sets > 0 && (x.state === 'cooling' || x.state === 'cold')).map(x => x.id);
  const g = (side) => outline(side) + ANATOMY[side].map(([ids, parts]) => {
    if (!ids.length) return `<g class="m n">${parts.map(poly).join('')}</g>`;
    const v = Math.max(0, ...ids.map(i => vals[i] || 0)), id = ids.find(i => (vals[i] || 0) === v) || ids[0];
    const st = ids.some(i => today.includes(i)) ? ' td' : v > 0 && ids.every(i => !(vals[i] > 0) || cool.includes(i)) ? ' cl' : '';
    return `<g class="m bm ${step(v)}${st}" data-act="muscle" data-arg="${id}" style="--lv:${Math.round(v * 100)}%">${parts.map(poly).join('')}</g>`;
  }).join('');
  return `<svg class="body build" viewBox="0 0 230 ${opts.labels === false ? 204 : 224}" role="img" aria-label="Your muscles by level">${both(g, opts.labels)}</svg>`;
}
