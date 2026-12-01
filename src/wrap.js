// Lengths in any one unit. A box is {p,q,h}: the face p x q lies on the paper, h is its height.
export const R2 = Math.SQRT2;

// --- closed forms (a <= b <= c) ---
export const sorted = (...v) => v.sort((x, y) => x - y);
export function straightSheet(l, w, h) { const [a, b, c] = sorted(l, w, h); return [2 * (a + b), a + c]; }
export function straightSquare(l, w, h) { return Math.max(...straightSheet(l, w, h)); }
export function diagonalSquare(l, w, h) { const [a, b, c] = sorted(l, w, h); return (2 * a + b + c) / R2; }

// --- polygons ---
export function clip(P, [a, b, c]) {
  const R = [];
  for (let i = 0; i < P.length; i++) {
    const p = P[i], q = P[(i + 1) % P.length], d = a * p[0] + b * p[1] - c, e = a * q[0] + b * q[1] - c;
    if (d <= 0) R.push(p);
    if ((d < 0 && e > 0) || (d > 0 && e < 0)) { const t = d / (d - e); R.push([p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]); }
  }
  return R;
}
export function area(P) {
  let s = 0;
  for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; s += p[0] * q[1] - p[1] * q[0]; }
  return Math.abs(s) / 2;
}
// half-planes [a,b,c] (ax+by<=c) of a W x H sheet centred under the box and turned by th, each edge moved in by m
export function sheet(W, H, th, m = 0) {
  const c = Math.cos(th), s = Math.sin(th);
  return [[c, s, W / 2 - m], [-c, -s, W / 2 - m], [-s, c, H / 2 - m], [s, -c, H / 2 - m]];
}

// Does the sheet (as half-planes) cover the box when the four sides fold up and four flaps fold over the top?
export function covers({ p, q, h }, hs) {
  const eps = 1e-7 * (p + q + h), inside = (x, y) => hs.every(([a, b, c]) => a * x + b * y <= c + eps);
  // the paper is convex, so a panel is covered when its corners are
  for (const i of [-1, 1]) for (const j of [-1, 1]) if (!inside(i * p / 2, j * (q / 2 + h)) || !inside(i * (p / 2 + h), j * q / 2)) return false;
  let left = [[[-p / 2, -q / 2], [p / 2, -q / 2], [p / 2, q / 2], [-p / 2, q / 2]]];
  const grown = hs.map(([a, b, c]) => [a, b, c + eps]), small = eps * (p + q);
  for (const [ax, k] of [[0, p + h], [0, -p - h], [1, q + h], [1, -q - h]]) { // top point (x,y) sits at (k-x, y) or (x, k-y) on the paper
    const t = grown.map(([a, b, c]) => ax ? [a, -b, c - b * k] : [-a, b, c - a * k]);
    const next = [];
    for (let P of left) for (const [a, b, c] of t) {
      const out = clip(P, [-a, -b, -c]);
      if (out.length > 2 && area(out) > small) next.push(out);
      P = clip(P, [a, b, c]);
      if (P.length < 3) break;
    }
    left = next;
    if (!left.length) return true;
  }
  return false;
}

// Largest overlap (every edge moved in by half of it) with which the turned sheet still covers; -1 if none.
export function overlapTurned(box, W, H, th) {
  const f = t => covers(box, sheet(W, H, th, t / 2));
  if (!f(0)) return -1;
  let lo = 0, hi = Math.min(W, H);
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; f(m) ? lo = m : hi = m; }
  return lo;
}
export const axes = (l, w, h) => [[l, w, h], [l, h, w], [w, h, l]].map(([x, y, z]) => ({ p: Math.max(x, y), q: Math.min(x, y), h: z }));

// Best turned placement found: each face down, every angle in 1 degree steps then refined; box in the middle.
export function bestTurned(l, w, h, W, H) {
  let best = { t: -1 };
  const tryIt = (box, d) => { const t = overlapTurned(box, W, H, d * Math.PI / 180); if (t > best.t + 1e-6) best = { t, deg: d, box }; };
  for (const box of axes(l, w, h)) for (let d = 0; d <= 90; d++) {
    if (best.t >= 0 && !covers(box, sheet(W, H, d * Math.PI / 180, best.t / 2))) continue;
    tryIt(box, d);
  }
  if (best.t < 0) for (const box of axes(l, w, h)) for (let k = 0; k <= 1800; k++) tryIt(box, k / 20); // a window narrower than 1 degree
  if (best.t >= 0) { const { deg, box } = best; for (let k = -20; k <= 20; k++) { const d = deg + k / 20; if (d >= 0 && d <= 90) tryIt(box, d); } }
  return best;
}
// Best straight wrap: a tube round the box, the two ends folded in. Overlap at the seam and where the end folds meet.
export function bestStraight(l, w, h, W, H) {
  let best = { t: -Infinity };
  for (const [p, q, r] of [[l, w, h], [l, h, w], [w, h, l]]) for (const [A, L] of [[W, H], [H, W]]) {
    const around = 2 * (p + q), along = r + Math.min(p, q), t = Math.min(A - around, L - along);
    if (t > best.t) best = { t, p, q, r, around, along, aroundIs: A, alongIs: L, swap: A !== W };
  }
  return best;
}

const rectPoly = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// What of convex P lies outside the convex region hs, as convex pieces.
function outside(P, hs) {
  const out = [];
  for (const [a, b, c] of hs) {
    const o = clip(P, [-a, -b, -c]);
    if (o.length > 2) out.push(o);
    P = clip(P, [a, b, c]);
    if (P.length < 3) break;
  }
  return out;
}
// What stays bare with this fold: pieces of the base and the four sides (where they lie on the flat paper) and of the top
// (in the same coordinates as the base under it), and their share of the box's whole surface.
export function bare({ p, q, h }, hs) {
  const eps = 1e-7 * (p + q + h), g = hs.map(([a, b, c]) => [a, b, c + eps]), small = eps * (p + q);
  const keep = ps => ps.filter(P => area(P) > small), sum = ps => ps.reduce((t, P) => t + area(P), 0);
  const base = rectPoly(-p / 2, p / 2, -q / 2, q / 2);
  const panels = [base, rectPoly(p / 2, p / 2 + h, -q / 2, q / 2), rectPoly(-p / 2 - h, -p / 2, -q / 2, q / 2),
    rectPoly(-p / 2, p / 2, q / 2, q / 2 + h), rectPoly(-p / 2, p / 2, -q / 2 - h, -q / 2)];
  const flat = keep(panels.flatMap(P => outside(P, g)));
  let lid = [base];
  for (const [ax, k] of [[0, p + h], [0, -p - h], [1, q + h], [1, -q - h]])
    lid = keep(lid.flatMap(P => outside(P, g.map(([a, b, c]) => ax ? [a, -b, c - b * k] : [-a, b, c - a * k]))));
  return { flat, lid, share: (sum(flat) + sum(lid)) / (2 * p * q + 2 * h * (p + q)) };
}
