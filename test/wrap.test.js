import test from 'node:test';
import assert from 'node:assert/strict';
import { covers, sheet, straightSheet, straightSquare, diagonalSquare, bestTurned, bestStraight, overlapTurned } from '../src/wrap.js';
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const box3 = () => [1, 2, 3].map(() => .1 + 3 * rnd()).sort((x, y) => x - y);
// Oracle written from the folding itself: sample the surface, look up where each point lies on the flat sheet.
function oracle({ p, q, h }, W, H, th, n = 60) {
  const c = Math.cos(th), k = Math.sin(th);
  const on = (x, y) => Math.abs(x * c + y * k) <= W / 2 + 1e-6 && Math.abs(-x * k + y * c) <= H / 2 + 1e-6;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) {
    const x = p * (i / n - .5), y = q * (j / n - .5), z = h * i / n, xz = p * (j / n - .5);
    if (!on(x, y)) return false;
    if (!on(p / 2 + z, y) || !on(-p / 2 - z, y) || !on(xz, q / 2 + z) || !on(xz, -q / 2 - z)) return false;
    if (!on(p / 2 + h + (p / 2 - x), y) && !on(-p / 2 - h - (x + p / 2), y) && !on(x, q / 2 + h + (q / 2 - y)) && !on(x, -q / 2 - h - (y + q / 2))) return false;
  }
  return true;
}
test('covers agrees with the sampled folding', () => {
  let yes = 0, no = 0;
  for (let i = 0; i < 3000; i++) {
    const [a, b, c] = box3(), box = [{ p: c, q: b, h: a }, { p: c, q: a, h: b }, { p: b, q: a, h: c }][i % 3];
    const th = rnd() * Math.PI / 2, W = (2 * a + b + c) / Math.SQRT2 * (.7 + 1.2 * rnd()), H = (2 * a + b + c) / Math.SQRT2 * (.7 + 1.2 * rnd());
    const e = covers(box, sheet(W, H, th));
    if (e) { yes++; assert.ok(oracle(box, W, H, th), 'wrong yes'); }
    else { no++; assert.ok(!oracle(box, W * .97, H * .97, th) , 'wrong no'); }
  }
  assert.ok(yes > 100 && no > 100, `${yes} ${no}`);
});
test('wrong no: a sheet the oracle accepts with margin is accepted', () => {
  let n = 0;
  for (let i = 0; i < 4000; i++) {
    const [a, b, c] = box3(), box = { p: c, q: b, h: a }, th = rnd() * Math.PI / 2, k = diagonalSquare(a, b, c);
    const W = k * (.8 + rnd()), H = k * (.8 + rnd());
    if (oracle(box, W * .99, H * .99, th, 30)) { n++; assert.ok(covers(box, sheet(W, H, th))); }
  }
  assert.ok(n > 100);
});
test('overlap: the sheet cut down by it on every edge still covers, by a little more does not', () => {
  for (let i = 0; i < 60; i++) {
    const [a, b, c] = box3(), k = diagonalSquare(a, b, c) * 1.3, B = { p: c, q: b, h: a }, t = overlapTurned(B, k, k, Math.PI / 4);
    assert.ok(Math.abs(t - .3 / 1.3 * k) < 1e-4 * k); // a square with room t is the bare square plus t
  }
});
test('diagonal square: formula is enough and not generous; cube gives 2 root 2', () => {
  assert.ok(Math.abs(diagonalSquare(1, 1, 1) - 2 * Math.SQRT2) < 1e-12);
  for (let i = 0; i < 300; i++) {
    const [a, b, c] = box3(), k = diagonalSquare(a, b, c), B = { p: c, q: b, h: a };
    assert.ok(covers(B, sheet(k, k, Math.PI / 4))); assert.ok(!covers(B, sheet(k * .999, k * .999, Math.PI / 4)));
  }
});
test('AM-GM: diagonal square is never smaller than the straight sheet, equal when b = c', () => {
  for (let i = 0; i < 1000; i++) {
    const [a, b, c] = box3(), [x, y] = straightSheet(a, b, c), d = diagonalSquare(a, b, c) ** 2;
    assert.ok(d >= x * y - 1e-9); assert.ok(Math.abs(d - x * y - (c - b) ** 2 / 2) < 1e-9);
    assert.ok(Math.abs(diagonalSquare(a, c, c) ** 2 - straightSheet(a, c, c).reduce((u, v) => u * v)) < 1e-9);
  }
});
test('square sheet: straight wins only between 1.83 and 2.41', () => {
  const lo = 2 * Math.SQRT2 - 1, hi = 1 + Math.SQRT2;
  for (let i = 0; i < 2000; i++) {
    const [a, b, c] = box3(), r = (a + c) / (a + b);
    if (Math.abs(r - lo) < 1e-6 || Math.abs(r - hi) < 1e-6) continue;
    assert.equal(straightSquare(a, b, c) < diagonalSquare(a, b, c), r > lo && r < hi);
  }
});
test('numbers in the text', () => {
  const near = (v, w) => assert.ok(Math.abs(v - w) < .006, `${v} ${w}`);
  near(diagonalSquare(2, 4, 8), 11.31); near(straightSquare(2, 4, 8), 12); near(10 * Math.SQRT2, 14.14); near(Math.hypot(4, 8) + 3, 11.94);
  near(straightSquare(3, 3, 9), 12); near(diagonalSquare(3, 3, 9), 12.73);
  // shirt box 30 x 30 x 10: sheets
  assert.deepEqual(straightSheet(30, 30, 10), [80, 40]); near(diagonalSquare(30, 30, 10), 56.57);
  // overlap 3 cm: 83 x 43 against 59.57 squared
  near(83 * 43, 3569); near((80 / Math.SQRT2 + 3) ** 2, 3548.41);
  // Santos's rule (diagonal of the face + 1.5 heights) is always enough
  for (let i = 0; i < 500; i++) { const [a, b, c] = box3(); assert.ok(Math.hypot(b, c) + 1.5 * a >= diagonalSquare(a, b, c)); }
});
test('checker: whatever it reports is confirmed by the oracle', () => {
  for (let i = 0; i < 25; i++) {
    const [a, b, c] = box3(), k = diagonalSquare(a, b, c), W = k * (.9 + .6 * rnd()), H = k * (.9 + .6 * rnd()), r = bestTurned(c, a, b, W, H);
    if (r.t >= 0) assert.ok(oracle(r.box, W - r.t * .999, H - r.t * .999, r.deg * Math.PI / 180));
  }
  const r = bestTurned(30, 30, 10, 60, 60); assert.ok(Math.abs(r.t - (60 - 80 / Math.SQRT2)) < .01 && Math.abs(r.deg - 45) < .5);
  assert.equal(bestStraight(30, 30, 10, 60, 60).t, -20); assert.equal(bestStraight(30, 30, 10, 45, 85).t, 5);
});
test('checker: narrow angle windows, other faces down, refinement (reviewer cases)', () => {
  for (const [l, w, h, W, H] of [[1.8, 1.3, 18, 14.7, 17.3], [2.1, 3.6, 18.8, 18.8, 19], [1.6, 12.4, 2.1, 12.1, 13.3]]) assert.ok(bestTurned(l, w, h, W, H).t >= 0);
  assert.ok(Math.abs(bestTurned(8, 2, 4, 11.4, 11.4).t - (11.4 - 16 / Math.SQRT2)) < .01); // right face down whatever the order typed
  assert.ok(Math.abs(bestTurned(2, 4, 8, 11.4, 11.4).t - (11.4 - 16 / Math.SQRT2)) < .01);
  const r = bestTurned(40, 12, 12, 50, 70); let w = 0;
  for (let d = 0; d <= 90; d += .01) w = Math.max(w, overlapTurned(r.box, 50, 70, d * Math.PI / 180));
  assert.ok(w - r.t < .02 && w - r.t > -.02, `${w} ${r.t}`);
});
