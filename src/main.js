import { sheet, clip, bestTurned, bestStraight, diagonalSquare, straightSheet } from './wrap.js';
import { draw } from './fold.js';
const $ = s => document.querySelector(s);
const BIG = 1e5;
export const poly = hs => hs.reduce((P, e) => clip(P, e), [[-BIG, -BIG], [BIG, -BIG], [BIG, BIG], [-BIG, BIG]]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function player(root) {
  const svg = root.querySelector('svg.fold'), range = root.querySelector('input[type=range]'), btn = root.querySelector('button.play');
  let get = null, raf = 0;
  const show = () => { if (get) svg.innerHTML = draw(...get(), range.value / 1000); };
  const stop = () => { cancelAnimationFrame(raf); raf = 0; btn.textContent = 'Fold it'; };
  btn.onclick = () => {
    if (raf) return stop();
    if (reduced) { range.value = +range.value >= 1000 ? 0 : 1000; return show(); }
    if (+range.value >= 1000) range.value = 0;
    const from = +range.value; let t0 = 0; btn.textContent = 'Pause';
    const tick = t => { t0 = t0 || t; range.value = Math.min(1000, from + (t - t0) / 6); show(); if (+range.value < 1000) raf = requestAnimationFrame(tick); else stop(); };
    raf = requestAnimationFrame(tick);
  };
  range.oninput = () => { stop(); show(); };
  return { set(g, f = 0) { stop(); get = g; range.value = f; show(); }, clear() { stop(); get = null; svg.innerHTML = ''; } };
}

// --- the 2 x 4 x 8 box ---
{
  const k = diagonalSquare(2, 4, 8), hs = poly(sheet(k, k, Math.PI / 4));
  player($('#example')).set(() => [{ p: 8, q: 4, h: 2 }, hs], 480);
}

// --- sheet checker ---
const form = $('#checker'), out = $('#verdict'), plan = $('#plan'), fold = player($('#tool'));
const num = n => String(Math.abs(n - Math.round(n)) < .001 ? Math.round(n) : n.toFixed(1));
const ceil1 = n => num(Math.ceil(n * 10 - 1e-4) / 10), floor1 = n => num(Math.floor(Math.max(0, n) * 10 + 1e-3) / 10);
function planSvg(W, H, box, deg) {
  const th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th), m = Math.max(W, H) * .04;
  const P = (x, y) => [x * c - y * s, x * s + y * c];
  const line = (a, b, d) => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" ${d}/>`;
  const u = Math.max(W, H) / 200, { p, q, h } = box;
  const pts = [[-p / 2, -q / 2], [p / 2, -q / 2], [p / 2, q / 2], [-p / 2, q / 2]].map(v => P(...v));
  let g = `<rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" fill="#f6efe2" stroke="#2e7d62" stroke-width="${u * 1.6}"/>`;
  const dash = `stroke="#8b93a1" stroke-width="${u * .8}" stroke-dasharray="${u * 3} ${u * 3}"`;
  for (const i of [-1, 1]) g += line(P(i * p / 2, -q / 2 - h), P(i * p / 2, q / 2 + h), dash) + line(P(-p / 2 - h, i * q / 2), P(p / 2 + h, i * q / 2), dash)
    + line(P(i * (p / 2 + h), -q / 2), P(i * (p / 2 + h), q / 2), dash) + line(P(-p / 2, i * (q / 2 + h)), P(p / 2, i * (q / 2 + h)), dash);
  g += `<polygon points="${pts.map(v => v.join()).join(' ')}" fill="#d3aa77" stroke="#7d5a33" stroke-width="${u * 1.4}"/>`;
  // distances along the sheet's edges to the corner nearest that edge
  const top = pts.reduce((a, b) => b[1] < a[1] - 1e-9 ? b : a), left = pts.reduce((a, b) => b[0] < a[0] - 1e-9 ? b : a);
  const dim = `stroke="#b42d22" stroke-width="${u}"`, font = `font-size="${u * 9}" fill="#b42d22" font-family="Inter, sans-serif" font-weight="600"`;
  const lab = (x, y, v, a) => `<text x="${x}" y="${y}" text-anchor="${a}" ${font} paint-order="stroke" stroke="#f6efe2" stroke-width="${u * 3}">${v}</text>`;
  g += line(top, [top[0], -H / 2], dim) + line(left, [-W / 2, left[1]], dim);
  g += lab(top[0] + u * 3, -H / 2 + u * 12, num(top[1] + H / 2), 'start');
  g += lab(-W / 2 + u * 3, left[1] - u * 3, num(left[0] + W / 2), 'start');
  plan.setAttribute('viewBox', `${-W / 2 - m} ${-H / 2 - m} ${W + 2 * m} ${H + 2 * m}`); plan.innerHTML = g;
  return { top: [top[0] + W / 2, top[1] + H / 2], left: [left[0] + W / 2, left[1] + H / 2] };
}
function update() {
  const v = ['l', 'w', 'h', 'W', 'H', 't'].map(n => form.elements[n].value.trim() === '' ? NaN : Number(form.elements[n].value.replace(',', '.')));
  const [l, w, h, W, H, t] = v;
  const fail = m => { out.innerHTML = `<p>${m}</p>`; plan.innerHTML = ''; fold.clear(); $('#tool').hidden = true; };
  if (v.slice(0, 5).some(x => !(x >= .1 && x <= 1000)) || !(t >= 0 && t <= 100)) return fail('Type all five sizes (0.1 to 1000) and the overlap (0 or more), in one unit.');
  if (Math.max(l, w, h) > 100 * Math.min(l, w, h)) return fail('The box’s longest side is more than 100 times its shortest: treat it as flat and just wrap it round.');
  const st = bestStraight(l, w, h, W, H), tu = bestTurned(l, w, h, W, H), E = 1e-4, okS = st.t >= t - E, okT = tu.t >= t - E;
  const [x, y] = straightSheet(l, w, h);
  let s = `<p><strong class="${okS ? 'good' : 'bad'}">Straight: ${okS ? 'yes' : 'no'}.</strong> `;
  s += okS ? `Run the sheet’s ${num(st.aroundIs)} round the box’s ${num(st.p)} × ${num(st.q)} ends and its ${num(st.alongIs)} along the box’s ${num(st.r)} side. ` +
    `Spare for overlap: ${floor1(st.t)}.</p>`
    : `A straight wrap needs at least ${ceil1(x + t)} × ${ceil1(y + t)} with your overlap, if the tube runs along the longest side; the other two ways round don’t fit this sheet either.</p>`;
  s += `<p><strong class="${okT ? 'good' : 'bad'}">Turned: ${okT ? 'yes' : 'no'}.</strong> `;
  $('#tool').hidden = !okT;
  if (okT) {
    const d = planSvg(W, H, tu.box, tu.deg);
    const ang = Math.min(tu.deg, 90 - tu.deg);
    s += `Put the box’s ${num(tu.box.p)} × ${num(tu.box.q)} face down in the middle, ` +
      (ang < .5 ? 'square to the sheet, and fold all four sides up and over like an envelope. ' : `turned as drawn. `) +
      `Spare for overlap: ${floor1(tu.t)}. The red lines say how far two corners of the box should be from the sheet’s edges.</p>`;
    const hs = poly(sheet(W, H, tu.deg * Math.PI / 180));
    fold.set(() => [tu.box, hs]);
  } else {
    plan.innerHTML = ''; fold.clear();
    s += (tu.t >= 0 ? `It would cover the box, but with only ${(Math.floor(tu.t * 100 + 1e-3) / 100).toFixed(2)} of overlap, less than you asked for.` : 'I found no angle at which the sheet covers the box.') + '</p>';
  }
  if (!okS && !okT) s += `<p>A square that works turned 45°: ${ceil1(diagonalSquare(l, w, h) + t)} on a side.</p>`;
  if (okS && okT) s += `<p>Both work. ${tu.t > st.t + .05 * t + E && W * H < 1.35 * (x + t) * (y + t) ? 'Turned leaves more to overlap.' : 'Straight is the simpler one.'}${
    W * H > 2 * (x + t) * (y + t) ? ` The sheet is far bigger than it needs to be: ${ceil1(x + t)} × ${ceil1(y + t)} cut from it is enough for a straight wrap.` : ''}</p>`;
  out.innerHTML = s;
}
let timer = 0;
form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 150); });
form.addEventListener('submit', e => { e.preventDefault(); update(); });
update();
