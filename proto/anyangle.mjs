// Is there any tilt, with a square sheet (box centred), that beats both the 45 degree formula and the straight wrap?
import { covers, sheet, diagonalSquare, straightSquare, straightSheet } from '../src/wrap.js';
let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
let beat = 0, n = 2000, worst = 9, w, fs = 0, rect = 0, rmin = 9;
for (let i = 0; i < n; i++) {
  const v = [Math.exp(3 * rnd()), Math.exp(3 * rnd()), Math.exp(3 * rnd())].sort((x, y) => x - y), [a, b, c] = v;
  const d = diagonalSquare(...v), st = straightSquare(...v), m = Math.min(d, st);
  for (const B of [{ p: c, q: b, h: a }, { p: c, q: a, h: b }, { p: b, q: a, h: c }]) for (let g = 0; g <= 90; g++) {
    if (covers(B, sheet(m * .999, m * .999, g * Math.PI / 180))) { beat++; let lo=0,hi=m; for(let k=0;k<25;k++){const x=(lo+hi)/2;covers(B,sheet(x,x,g*Math.PI/180))?hi=x:lo=x;} if(hi/m<worst){worst=hi/m;w=[v,g,B,hi,d,st];} }
    if (i < 300 && g % 3 == 0) { const [x,y]=straightSheet(...v); for (let r=.2;r<5;r*=1.06) { const A=x*y*.999; if (covers(B, sheet(Math.sqrt(A*r),Math.sqrt(A/r),g*Math.PI/180))) rect++; } }
  }
}
console.log({ beat, worst, w, rect });
