import { clip } from './wrap.js';
// Polygons of the sheet, folded by f in 0..1: sides and corners up, corner flaps tucked flat, lid flaps over.
const step = (f, a, b) => { const x = Math.min(1, Math.max(0, (f - a) / (b - a))); return x * x * (3 - 2 * x); };
export function folded({ p, q, h }, sheetPoly, f) {
  const up = step(f, 0, .4) * Math.PI / 2, tuck = step(f, .4, .62), lid = [step(f, .62, .8), step(f, .8, 1)];
  const C = Math.cos(up), S = Math.sin(up), out = [];
  const add = (P, map, kind, order) => { if (P.length > 2) out.push({ pts: P.map(map), kind, order }); };
  const rect = (x0, x1, y0, y1) => [[1, 0, x1], [-1, 0, -x0], [0, 1, y1], [0, -1, -y0]].reduce((P, e) => clip(P, e), sheetPoly);
  add(rect(-p / 2, p / 2, -q / 2, q / 2), ([x, y]) => [x, y, 0], 'base', 0);
  // sides and lid flaps. dir: [sign along x, sign along y]
  for (const [sx, sy, half, w, len] of [[1, 0, p / 2, q, p], [-1, 0, p / 2, q, p], [0, 1, q / 2, p, q], [0, -1, q / 2, p, q]]) {
    const sg = sx + sy, ax = sx ? 0 : 1;
    const strip = (d0, d1) => { const lo = sg > 0 ? half + d0 : -half - d1, hi = sg > 0 ? half + d1 : -half - d0;
      return ax ? rect(-w / 2, w / 2, lo, hi) : rect(lo, hi, -w / 2, w / 2); };
    const place = (lateral, r, z) => ax ? [lateral, sg * r, z] : [sg * r, lateral, z];
    const L = lid[ax] * Math.PI / 2 * (ax ? .995 : .99);
    add(strip(0, h), P => { const d = sg * P[ax] - half, t = P[1 - ax]; return place(t, half + d * C, d * S); }, 'side', [sx, sy]);
    add(strip(h, h + len), P => { const e = sg * P[ax] - half - h, t = P[1 - ax];
      return place(t, half + h * C + e * Math.cos(up + L), h * S + e * Math.sin(up + L)); }, 'lid', [sx, sy]);
  }
  // corners: a square h x h beyond each corner, creased along its diagonal, then tucked against the longer side
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    const k = S * S, al = Math.SQRT1_2 / (1 + k), be = Math.sqrt(k / (1 + k));
    const nl = Math.hypot(S, S, C) || 1; // outward normal of e1,e2, with its common factor cos(up) removed
    let u = [al * C + be * S / nl, al * C + be * S / nl, 2 * al * S - be * C / nl];
    const e1 = [C, 0, S], e2 = [0, C, S];
    const turn = v => { const a = tuck * 132 * Math.PI / 180, r = Math.hypot(v[0], v[1]), t = Math.atan2(v[1], v[0]) + a; return [r * Math.cos(t), r * Math.sin(t), v[2]]; };
    if (tuck > 0) u = turn(u);
    const quad = rect(...(sx > 0 ? [p / 2, p / 2 + h] : [-p / 2 - h, -p / 2]), ...(sy > 0 ? [q / 2, q / 2 + h] : [-q / 2 - h, -q / 2]))
      .map(([x, y]) => [sx * x - p / 2, sy * y - q / 2]);
    // once tucked against the y side, the half that belongs to the x side is the outer one
    const halves = [[[1, -1, 0], e2], [[-1, 1, 0], e1]];
    for (const [half, e] of sy > 0 || (sx < 0 && tuck < .34) ? halves.reverse() : halves) {
      const P = clip(quad, half);
      // point = m*e + n*u*sqrt2, where n is the smaller coordinate and m the difference
      add(P, ([x, y]) => { const n = Math.min(x, y) * Math.SQRT2, m = Math.abs(x - y); const v = [0, 1, 2].map(i => m * e[i] + n * u[i]);
        return [sx * (p / 2 + v[0]), sy * (q / 2 + v[1]), v[2]]; }, 'corner', [sx, sy]);
    }
  }
  return { polys: out, up, lid };
}
// Draw order for a camera at +x, -y, above. Returns SVG markup.
// `ribbon`: tie it up (drawn only when fully folded).
export function draw({ p, q, h }, sheetPoly, f, ribbon = false, vw = 640, vh = 380) {
  const { polys, lid } = folded({ p, q, h }, sheetPoly, f);
  const az = -58 * Math.PI / 180, el = 34 * Math.PI / 180;
  const proj = ([x, y, z]) => { const a = x * Math.cos(az + Math.PI / 2) + y * Math.sin(az + Math.PI / 2), d = x * Math.cos(az) + y * Math.sin(az);
    return [a, d * Math.sin(el) - z * Math.cos(el)]; };
  const R = Math.max(...sheetPoly.map(P => Math.hypot(...P)));
  const k = Math.min(vw / (2.06 * R), vh / (1.4 * R + h)), cy = vh / 2 + h * k * .3;
  const pt = P => { const [a, b] = proj(P); return `${(vw / 2 + a * k).toFixed(1)},${(cy + b * k).toFixed(1)}`; };
  const near = ([sx, sy]) => sx > 0 || sy < 0;
  const key = o => {
    if (o.kind === 'base') return 0;
    if (o.kind === 'lid') { const i = o.order[1] ? 1 : 0; if (lid[i] > .5) return 40 + i; return near(o.order) ? 31 : 12; }
    if (o.kind === 'side') return near(o.order) ? 30 : 10;
    const [sx, sy] = o.order; // corners hug the y sides once tucked
    return sy < 0 ? 32 : sx > 0 ? 9 : 8;
  };
  const B = (x, y, z) => [x * p / 2, y * q / 2, z * h], faces = [
    [[[1, -1, 0], [1, 1, 0], [1, 1, 1], [1, -1, 1]], '#b98d5c'], [[[-1, -1, 0], [1, -1, 0], [1, -1, 1], [-1, -1, 1]], '#a87d4e'], [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], '#d3aa77']]
    .map(([P, c]) => `<polygon points="${P.map(v => pt(B(...v))).join(' ')}" fill="${c}" stroke="#7d5a33" stroke-width="1"/>`).join('');
  // printed side or plain side towards the camera? (the printed side is underneath when flat)
  const cam = [Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)];
  const shade = o => {
    const P = o.pts, n = [0, 0, 0];
    for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length];
      n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
    const plain = (n[0] * cam[0] + n[1] * cam[1] + n[2] * cam[2]) > 0;
    const l = Math.hypot(...n) || 1, up = Math.abs(n[2]) / l, t = .82 + .18 * up + (o.order[0] > 0 && o.kind === 'side' ? -.05 : 0);
    const c = plain ? [246, 239, 226] : [46, 125, 98];
    return `rgb(${c.map(v => Math.round(v * t)).join(',')})`;
  };
  const items = polys.map(o => [key(o), `<polygon points="${o.pts.map(pt).join(' ')}" fill="${shade(o)}" stroke="#164a39" stroke-opacity=".55" stroke-width=".9" stroke-linejoin="round"/>`]);
  items.push([20, faces]);
  return items.sort((a, b) => a[0] - b[0]).map(i => i[1]).join('') + (ribbon && f >= 1 ? tied() : '');
  function tied() {
    const w = Math.min(p, q) * .07, at = (x, y, z) => pt([x, y, z]);
    const band = (c, ...P) => `<polygon points="${P.map(v => at(...v)).join(' ')}" fill="${c}"/>`;
    const H = h * 1.005, X = p / 2, Y = q / 2;
    let g = band('#d8342c', [-w, -Y, H], [w, -Y, H], [w, Y, H], [-w, Y, H]) + band('#d8342c', [-X, -w, H], [-X, w, H], [X, w, H], [X, -w, H])
      + band('#a8201b', [-w, -Y, 0], [w, -Y, 0], [w, -Y, H], [-w, -Y, H]) + band('#b9261f', [X, -w, 0], [X, w, 0], [X, w, H], [X, -w, H]);
    const [cx, cyy] = at(0, 0, H).split(',').map(Number), r = Math.min(p, q) * k * .2;
    for (const [sx, t] of [[-1, -24], [1, 24]]) g += `<path transform="translate(${cx} ${cyy}) rotate(${t}) scale(${sx} 1)" d="M0 0C${r * .3} ${-r * 1.1} ${r * 1.5} ${-r} ${r * 1.35} ${-r * .15}S${r * .3} ${r * .25} 0 0Z" fill="#d8342c" stroke="#8c1813" stroke-width="1.5"/>`;
    return g + `<circle cx="${cx}" cy="${cyy}" r="${r * .22}" fill="#b9261f" stroke="#8c1813" stroke-width="1.5"/>`;
  }
}
