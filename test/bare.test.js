import test from 'node:test';
import assert from 'node:assert/strict';
import { covers, sheet, bare, diagonalSquare } from '../src/wrap.js';
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
test('bare: empty exactly when the sheet covers; its share agrees with sampling the surface', () => {
  let yes = 0, no = 0;
  for (let i = 0; i < 400; i++) {
    const box = { p: .3 + 3 * rnd(), q: .3 + 3 * rnd(), h: .1 + 2 * rnd() }, { p, q, h } = box, th = rnd() * Math.PI;
    const k = diagonalSquare(p, q, h), W = k * (.4 + rnd()), H = k * (.4 + rnd()), hs = sheet(W, H, th), B = bare(box, hs), c = Math.cos(th), n = Math.sin(th);
    assert.equal(B.share === 0, covers(box, hs), `${JSON.stringify(box)} ${W} ${H} ${th}`);
    B.share ? no++ : yes++;
    const on = (x, y) => Math.abs(x * c + y * n) <= W / 2 && Math.abs(-x * n + y * c) <= H / 2, N = 60;
    let miss = 0;
    for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const u = (a + .5) / N - .5, v = (b + .5) / N - .5, x = u * p, y = v * q, d = (a + .5) / N * h, w = 1 / (N * N);
      if (!on(x, y)) miss += p * q * w;
      if (!on(p / 2 + h + p / 2 - x, y) && !on(-p / 2 - h - p / 2 - x, y) && !on(x, q / 2 + h + q / 2 - y) && !on(x, -q / 2 - h - q / 2 - y)) miss += p * q * w;
      for (const z of [p / 2 + d, -p / 2 - d]) if (!on(z, y)) miss += h * q * w;
      for (const z of [q / 2 + d, -q / 2 - d]) if (!on(v * p, z)) miss += h * p * w;
    }
    assert.ok(Math.abs(miss / (2 * p * q + 2 * h * (p + q)) - B.share) < .012, `${miss / (2 * p * q + 2 * h * (p + q))} ${B.share}`);
  }
  assert.ok(yes > 30 && no > 100, `${yes} ${no}`);
});
