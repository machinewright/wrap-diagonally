import { sheet, clip, bare, axes, overlapTurned, bestTurned, bestStraight, diagonalSquare, straightSheet } from './wrap.js';
import { draw } from './fold.js';
const $ = s => document.querySelector(s);
const BIG = 1e5;
export const poly = hs => hs.reduce((P, e) => clip(P, e), [[-BIG, -BIG], [BIG, -BIG], [BIG, BIG], [-BIG, BIG]]);
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function player(root) {
  const svg = root.querySelector('svg.fold'), range = root.querySelector('input[type=range]'), btn = root.querySelector('button.play');
  let get = null, raf = 0, rib = false;
  const show = () => { if (get) svg.innerHTML = draw(...get(), range.value / 1000, rib); };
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
  return { set(g, f) { if (f !== undefined) { stop(); range.value = f; } get = g; show(); }, ribbon(on) { rib = on; show(); }, clear() { stop(); get = null; svg.innerHTML = ''; } };
}

// --- the 2 x 4 x 8 box ---
{
  const k = diagonalSquare(2, 4, 8), hs = poly(sheet(k, k, Math.PI / 4));
  player($('#example')).set(() => [{ p: 8, q: 4, h: 2 }, hs], 480);
}

// --- the floor: a sheet, and a box you turn on it ---
const form = $('#checker'), out = $('#verdict'), plan = $('#plan'), now = $('#now'), fold = player($('#present'));
const num = n => String(Math.abs(n - Math.round(n)) < .001 ? Math.round(n) : n.toFixed(1));
const ceil1 = n => num(Math.ceil(n * 10 - 1e-4) / 10), floor1 = n => num(Math.floor(Math.max(0, n) * 10 + 1e-3) / 10);
const NS = 'http://www.w3.org/2000/svg';
let S = null;        // what was typed, and the wraps found for it
let box = null, deg = 0, moved = false, view = null;
const pts = P => P.map(v => v.map(x => +x.toFixed(4)).join()).join(' ');

// Everything that depends on the angle. The box is turned by deg on a sheet that lies still.
function lay() {
  if (!S) return;
  const { W, H, t } = S, { p, q, h } = box, th = deg * Math.PI / 180, hs = sheet(W, H, th), B = bare(box, hs), u = view.u;
  const edge = `stroke="#8d7a5c" stroke-width="${u * .7}" stroke-dasharray="${u * 3} ${u * 2.4}" fill="none"`;
  const R = (x, y, w, d, a) => `<rect x="${x}" y="${y}" width="${w}" height="${d}" ${a}/>`;
  const ribs = Math.min(p, q) * .5;
  let g = B.flat.map(P => `<polygon class="bare" points="${pts(P)}"/>`).join('')
    + R(-p / 2 - h, -q / 2, p + 2 * h, q, edge) + R(-p / 2, -q / 2 - h, p, q + 2 * h, edge)
    + R(-p / 2, -q / 2, p, q, `class="box" stroke-width="${u * 1.3}"`)
    + `<path d="M${-p / 2} 0H${p / 2}" stroke="#b08a58" stroke-width="${u * 5}" opacity=".35"/>`
    + B.lid.map(P => `<polygon class="bare lid" points="${pts(P)}"/>`).join('')
    + `<circle r="${u * 2}" fill="#7d5a33"/>`;
  plan.querySelector('.turn').innerHTML = g;
  plan.querySelector('.turn').setAttribute('transform', `rotate(${-deg})`);
  // the knob: on a stalk from the middle of the box, always inside the picture
  const r = Math.max(p, q) / 2 + view.u * 13, kx = r * Math.cos(th), ky = -r * Math.sin(th);
  const K = plan.querySelector('.knob'); K.setAttribute('transform', `translate(${kx} ${ky})`);
  const stalk = plan.querySelector('.stalk'); stalk.setAttribute('x1', p / 2 * Math.cos(th)); stalk.setAttribute('y1', -p / 2 * Math.sin(th)); stalk.setAttribute('x2', kx); stalk.setAttribute('y2', ky);
  const spare = B.share ? -1 : overlapTurned(box, W, H, th), ang = deg % 90, shown = num(Math.min(ang, 90 - ang));
  const pos = shown === '0' ? 'Square to the sheet' : `Turned ${shown}°`;
  const pc = Math.round(100 * B.share);
  const say = B.share ? `${pos}: ${pc < 1 ? 'under 1%' : pc + '%'} of the box stays bare.`
    : spare >= t - 1e-4 ? `${pos}: covered, with ${floor1(spare)} to overlap.` : `${pos}: covered, but with only ${(Math.floor(spare * 100 + 1e-3) / 100).toFixed(2)} to overlap.`;
  now.textContent = say; now.className = 'now ' + (B.share ? 'bad' : spare >= t - 1e-4 ? 'good' : 'maybe');
  K.setAttribute('aria-valuenow', num(deg)); K.setAttribute('aria-valuetext', say);
  // how to place it: distances along the sheet's edges to the nearest corner
  const c = Math.cos(th), s = Math.sin(th), corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * p / 2 * c + j * q / 2 * s, -i * p / 2 * s + j * q / 2 * c]);
  const top = corners.reduce((a, b) => b[1] < a[1] - 1e-9 ? b : a), left = corners.reduce((a, b) => b[0] < a[0] - 1e-9 ? b : a);
  const dim = `stroke="#a3231a" stroke-width="${u * .9}"`, font = `font-size="${u * 8.5}" class="dim"`;
  const L = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" ${dim}/>`;
  const T = (x, y, v) => `<text x="${x}" y="${y}" ${font} stroke-width="${u * 3}">${num(v)}</text>`;
  plan.querySelector('.dims').innerHTML = B.share ? '' : L(...top, top[0], -H / 2) + L(...left, -W / 2, left[1]) + T(top[0] + u * 3, -H / 2 + u * 11, top[1] + H / 2) + T(-W / 2 + u * 3, left[1] - u * 3, left[0] + W / 2);
  const shp = poly(hs);
  fold.set(() => [box, shp], undefined);
  fold.ribbon(!B.share);
}

// The parts that don't turn: planks, sheet, handles.
function setScene() {
  const { W, H } = S, m = Math.max(W, H, ...[box].map(({ p, q, h }) => Math.hypot(p, q) + 1.2 * h)) / 2 * 1.16;
  view = { m, u: m / 100 };
  const u = view.u;
  plan.setAttribute('viewBox', `${-m} ${-m} ${2 * m} ${2 * m}`);
  plan.innerHTML = `<rect x="${-W / 2 + u * 1.5}" y="${-H / 2 + u * 2.5}" width="${W}" height="${H}" fill="#000" opacity=".28"/>
    <rect x="${-W / 2}" y="${-H / 2}" width="${W}" height="${H}" fill="#f6efe2"/>`
    + [0, 1, 2, 3].map(i => { const sx = i & 1 ? 1 : -1, sy = i & 2 ? 1 : -1, k = Math.min(W, H) * .05; // the corners curl up and show the print
      return `<path class="curl" d="M${sx * W / 2} ${sy * H / 2}m${-sx * k} 0l0 ${-sy * k}l${sx * k} 0z"/>`; }).join('')
    + `<g class="dims"></g><g class="turn"></g><line class="stalk" stroke="#e9c07a" stroke-width="${u * 1.6}"/>
    <g class="knob" id="knob" tabindex="0" role="slider" aria-label="Turn the box, degrees" aria-valuemin="0" aria-valuemax="180"><circle r="${u * 12}" fill="transparent"/><circle class="dot" r="${u * 7}" stroke-width="${u * 1.2}"/><path d="M${-u * 3} ${u}a${u * 3.2} ${u * 3.2} 0 1 1 ${u * 1.8} ${u * 2.2}" fill="none" stroke="#4a2c17" stroke-width="${u * 1.2}"/><path d="M${-u * 5} ${-u * .4}l${u * 2} ${u * 2.4}l${u * 1.9} ${-u * 2.2}z" fill="#4a2c17"/></g>`;
  wireTurn();
}
const norm = d => ((d % 180) + 180) % 180;
function wireTurn() {
  const at = e => { const M = plan.getScreenCTM().inverse(), P = new DOMPoint(e.clientX, e.clientY).matrixTransform(M); return -Math.atan2(P.y, P.x) * 180 / Math.PI; };
  for (const el of [plan.querySelector('.turn'), plan.querySelector('.knob')]) {
    let from = null;
    el.addEventListener('pointerdown', e => { from = { a: at(e), d: deg }; stopTurn(); el.setPointerCapture(e.pointerId); e.preventDefault(); plan.querySelector('.knob').focus({ preventScroll: true }); plan.classList.add('held'); });
    el.addEventListener('pointermove', e => { if (!from) return; moved = true; let d = norm(from.d + at(e) - from.a); for (const s of [0, 45, 90, 135, 180]) if (Math.abs(d - s) < 1) d = s; deg = norm(Math.round(d * 2) / 2); lay(); });
    const end = () => { from = null; plan.classList.remove('held'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  plan.querySelector('.knob').addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 15, PageDown: -15 }[e.key];
    if (d === undefined && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault(); stopTurn(); moved = true; deg = e.key === 'Home' ? 0 : e.key === 'End' ? 45 : norm(deg + d); lay();
  });
}
let raf = 0;
const stopTurn = () => { cancelAnimationFrame(raf); raf = 0; };
function turnTo(to) {
  stopTurn();
  if (reduced) { deg = norm(to); return lay(); }
  const from = deg; let t0 = 0;
  const tick = t => { t0 = t0 || t; const x = Math.min(1, (t - t0) / 700), e = x * x * (3 - 2 * x); deg = norm(from + (to - from) * e); lay(); raf = x < 1 ? requestAnimationFrame(tick) : 0; };
  raf = requestAnimationFrame(tick);
}
$('#best').onclick = () => {
  if (!S || S.tu.t < 0) return;
  moved = true; setBox(S.faces.findIndex(b => b.p === S.tu.box.p && b.q === S.tu.box.q && b.h === S.tu.box.h)); turnTo(S.tu.deg);
};
$('#face').onclick = () => { stopTurn(); moved = true; setBox((S.faces.indexOf(box) + 1) % S.faces.length); };
function setBox(i) { box = S.faces[Math.max(0, i)]; setScene(); lay(); }

function update() {
  const v = ['l', 'w', 'h', 'W', 'H', 't'].map(n => form.elements[n].value.trim() === '' ? NaN : Number(form.elements[n].value.replace(',', '.')));
  const [l, w, h, W, H, t] = v;
  const fail = m => { out.innerHTML = `<p>${m}</p>`; S = null; stopTurn(); fold.clear(); for (const x of ['#tool', '#present']) $(x).hidden = true; };
  if (v.slice(0, 5).some(x => !(x >= .1 && x <= 1000)) || !(t >= 0 && t <= 100)) return fail('Type all five sizes (0.1 to 1000) and the overlap (0 or more), in one unit.');
  if (Math.max(l, w, h) > 100 * Math.min(l, w, h)) return fail('The box’s longest side is more than 100 times its shortest: treat it as flat and just wrap it round.');
  const st = bestStraight(l, w, h, W, H), tu = bestTurned(l, w, h, W, H), E = 1e-4, okS = st.t >= t - E, okT = tu.t >= t - E;
  const [x, y] = straightSheet(l, w, h);
  let s = `<p><strong class="${okS ? 'good' : 'bad'}">Straight: ${okS ? 'yes' : 'no'}.</strong> `;
  s += okS ? `Run the sheet’s ${num(st.aroundIs)} round the box’s ${num(st.p)} × ${num(st.q)} ends and its ${num(st.alongIs)} along the box’s ${num(st.r)} side. ` +
    `Spare for overlap: ${floor1(st.t)}.</p>`
    : `A straight wrap, a tube with the ends folded in, needs at least ${ceil1(x + t)} × ${ceil1(y + t)} with your overlap; the other two ways round don’t fit this sheet either.</p>`;
  s += `<p><strong class="${okT ? 'good' : 'bad'}">Turned: ${okT ? 'yes' : 'no'}.</strong> `;
  if (okT) {
    const ang = Math.min(tu.deg, 90 - tu.deg);
    s += `The box’s ${num(tu.box.p)} × ${num(tu.box.q)} face down in the middle, ` + (ang < .5 ? 'square to the sheet, all four sides folded up and over like an envelope. ' : `turned ${num(ang)}°. `) + `Spare for overlap: ${floor1(tu.t)}.</p>`;
  } else s += (tu.t >= 0 ? `It would cover the box, but with only ${(Math.floor(tu.t * 100 + 1e-3) / 100).toFixed(2)} of overlap, less than you asked for.` : 'I found no angle at which the sheet covers the box.') + '</p>';
  if (!okS && !okT) s += `<p>A square that works turned 45°: ${ceil1(diagonalSquare(l, w, h) + t)} on a side.</p>`;
  if (okS && okT) s += `<p>Both work. ${tu.t > st.t + .05 * t + E && W * H < 1.35 * (x + t) * (y + t) ? 'Turned leaves more to overlap.' : 'Straight is the simpler one.'}${
    W * H > 2 * (x + t) * (y + t) ? ` The sheet is far bigger than it needs to be: ${ceil1(x + t)} × ${ceil1(y + t)} cut from it is enough for a straight wrap.` : ''}</p>`;
  out.innerHTML = s;
  for (const q of ['#tool', '#present']) $(q).hidden = false;
  $('#best').disabled = tu.t < 0;
  stopTurn();
  const faces = axes(l, w, h).filter((b, i, A) => A.findIndex(c => c.p === b.p && c.q === b.q && c.h === b.h) === i);
  S = { W, H, t, tu, faces };
  $('#face').hidden = faces.length < 2;
  if (!moved) deg = 20;
  box = faces.reduce((a, b) => b.p * b.q > a.p * a.q ? b : a); // start on the largest face
  setScene(); lay();
}
let timer = 0;
form.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(update, 150); });
form.addEventListener('submit', e => { e.preventDefault(); update(); });
update();
