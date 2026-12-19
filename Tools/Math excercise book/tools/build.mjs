// Build-time tool (needs node, mathjax-full, katex, rsvg-convert). NOT needed on the user's machine:
// its output (data/library.json, data/icons/*.png, web/library-data.js) ships pre-built.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, TOOLBAR } from './library.mjs';

const require = createRequire(process.env.MB_NODE_MODULES + '/');
const { mathjax } = require('mathjax-full/js/mathjax.js');
const { TeX } = require('mathjax-full/js/input/tex.js');
const { SVG } = require('mathjax-full/js/output/svg.js');
const { liteAdaptor } = require('mathjax-full/js/adaptors/liteAdaptor.js');
const { RegisterHTMLHandler } = require('mathjax-full/js/handlers/html.js');
const { AllPackages } = require('mathjax-full/js/input/tex/AllPackages.js');
const katex = require('katex');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT_ICONS = path.join(ROOT, 'app/data/icons');
fs.rmSync(OUT_ICONS, { recursive: true, force: true });
fs.mkdirSync(OUT_ICONS, { recursive: true });

const INK = '#e8e4d8';      // chalk
const SLOT = '#f2c26b';     // amber: empty slots
const BASE_PX = 18;         // logical font size of key icons
const EX = BASE_PX / 2;     // 1ex in px
const MAX_H = 36, MAX_W = 300, SCALE_OUT = 2;

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const doc = mathjax.document('', {
  InputJax: new TeX({ packages: AllPackages.filter((p) => p !== 'bussproofs') }),
  OutputJax: new SVG({ fontCache: 'none' }),
});

const slotTex = (t) => t.replace(/#[@?]/g, String.raw`{\color{${SLOT}}\square}`);
const kwList = (s) => (s || '').split(/\s+/).filter(Boolean);
const errors = [];

function renderIcon(id, tex) {
  const node = doc.convert(slotTex(tex), { display: false, em: 16, ex: 8 });
  let html = adaptor.outerHTML(node);
  if (/data-mjx-error|merror/.test(html)) { errors.push(`MathJax error: ${id}: ${tex}`); }
  let svg = html.match(/<svg[\s\S]*<\/svg>/)[0];
  const w = parseFloat(svg.match(/ width="([\d.]+)ex"/)[1]) * EX;
  const h = parseFloat(svg.match(/ height="([\d.]+)ex"/)[1]) * EX;
  let k = Math.min(1, MAX_H / h, MAX_W / w);
  const lw = Math.max(2, Math.round(w * k)), lh = Math.max(2, Math.round(h * k));
  svg = svg.replace(/currentColor/g, INK)
    .replace(/ width="[\d.]+ex"/, ` width="${lw * SCALE_OUT}"`)
    .replace(/ height="[\d.]+ex"/, ` height="${lh * SCALE_OUT}"`)
    .replace(/style="[^"]*"/, '');
  const svgPath = path.join(OUT_ICONS, id + '.svg');
  fs.writeFileSync(svgPath, svg);
  execFileSync('rsvg-convert', ['-o', path.join(OUT_ICONS, id + '.png'), svgPath]);
  fs.unlinkSync(svgPath);
  return { w: lw, h: lh };
}

function checkKatex(id, tex) {
  try { katex.renderToString(tex.replace(/#[@?]/g, String.raw`{\square}`), { throwOnError: true, strict: false, displayMode: false }); }
  catch (e) { errors.push(`KaTeX: ${id}: ${tex} -> ${e.message}`); }
}

const lib = { version: 1, categories: [], toolbar: [] };
const ac = []; const seenAc = new Set();

for (const [cid, cname, groups] of CATEGORIES) {
  const cat = { id: cid, name: cname, groups: [] };
  let n = 0;
  for (const [gname, keys] of groups) {
    const g = { name: gname, keys: [] };
    for (const [name, tex, kw] of keys) {
      const id = `${cid}-${++n}`;
      checkKatex(id, tex);
      const { w, h } = renderIcon(id, tex);
      const k = { id, name, tex, kw: kwList(kw), w, h, big: /\\begin|\\iint|\\sum_|\\prod_/.test(tex) || tex.length > 60 };
      g.keys.push(k);
      if (k.kw.length && !seenAc.has(tex)) {
        seenAc.add(tex);
        ac.push({ id, name, tex, pv: slotTex(tex), kw: k.kw, big: k.big, cat: cname });
      }
    }
    cat.groups.push(g);
  }
  lib.categories.push(cat);
}
let t = 0;
for (const [gname, keys] of TOOLBAR) {
  const g = { name: gname, keys: [] };
  for (const [name, tex, kind, iconTex] of keys) {
    const id = `tb-${++t}`;
    const shown = iconTex || tex;
    checkKatex(id, shown);
    const { w, h } = renderIcon(id, shown);
    g.keys.push({ id, name, tex, kind, w, h });
  }
  lib.toolbar.push(g);
}

fs.writeFileSync(path.join(ROOT, 'app/data/library.json'), JSON.stringify(lib));
fs.writeFileSync(path.join(ROOT, 'app/web/library-data.js'), 'window.MB_AC=' + JSON.stringify(ac) + ';\n');
const total = lib.categories.reduce((a, c) => a + c.groups.reduce((b, g) => b + g.keys.length, 0), 0);
console.log(`categories=${lib.categories.length} keys=${total} toolbar=${t} autocomplete=${ac.length}`);
for (const c of lib.categories) console.log(' ', c.name.padEnd(20), c.groups.reduce((b, g) => b + g.keys.length, 0));
if (errors.length) { console.log('\nPROBLEMS:'); errors.forEach((e) => console.log(' ', e)); process.exitCode = 2; }
