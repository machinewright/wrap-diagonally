// Bundle the page into one HTML file, to look at from disk. Usage: node proto/preview.mjs <path to esbuild main.js> <out.html>
import fs from 'node:fs';
const [esPath, out] = process.argv.slice(2), es = await import(esPath), R = new URL('..', import.meta.url).pathname;
const b = async (f, o) => (await es.build({ entryPoints: [R + f], bundle: true, write: false, logLevel: 'error', ...o })).outputFiles[0].text;
const a = await b('src/main.js', { format: 'iife' }), css = await b('style.css', { loader: { '.woff2': 'dataurl' } });
fs.writeFileSync(out, fs.readFileSync(R + 'index.html', 'utf8').replace('<link rel="stylesheet" href="style.css">', () => `<style>${css}</style>`)
  .replace(/<script type="module".*<\/script>\n/, '').replace('</body>', () => `<script>${a.replace(/<\/script/g, '<\\/script')}</script></body>`));
