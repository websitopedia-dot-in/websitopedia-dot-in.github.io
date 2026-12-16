// Build: fills the page template with the English text (so the page reads
// well before JavaScript runs and for search engines), then bundles the JS.
// Run from the project folder:  node tools/build.mjs
// Needs: npm i three@0.187.0 gsap esbuild bootstrap@5.3.3  (in this folder or NODE_PATH)
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(path.join(process.env.NODE_PATH || root, 'x.js'));
const { T } = await import(pathToFileURL(path.join(root, 'src/i18n.js')));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let html = readFileSync(path.join(root, 'src/index.template.html'), 'utf8');
const missing = new Set();
html = html.replace(/(data-i18n="([^"]+)"[^>]*>)(<\/)/g, (m, open, key, close) => {
  if (!T[key]) missing.add(key);
  return open + esc(T[key]?.en ?? '') + close;
});
if (missing.size) { console.error('Missing text keys:', [...missing].join(', ')); process.exit(1); }
writeFileSync(path.join(root, 'index.html'), html);

const vendor = path.join(root, 'assets/vendor');
mkdirSync(vendor, { recursive: true });
const bs = path.dirname(require.resolve('bootstrap/package.json'));
copyFileSync(path.join(bs, 'dist/css/bootstrap.min.css'), path.join(vendor, 'bootstrap.min.css'));
copyFileSync(path.join(bs, 'dist/js/bootstrap.bundle.min.js'), path.join(vendor, 'bootstrap.bundle.min.js'));

const esbuild = require('esbuild');
const out = path.join(root, 'assets/js');
rmSync(out, { recursive: true, force: true });
await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')], bundle: true, splitting: true, format: 'esm',
  minify: true, target: 'es2020', outdir: out, chunkNames: '[name]-[hash]', legalComments: 'none',
  nodePaths: [path.join(process.env.NODE_PATH || path.join(root, 'node_modules'))],
  logLevel: 'info',
});
console.log('Built index.html and assets/js');
