// Builds hitung-kilat-standalone.html: one file, works by double-click (file://).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');
const b64 = (p) => fs.readFileSync(path.join(ROOT, p)).toString('base64');
let css = read('src/style.css');
css = css.replace("url('../assets/fonts/anton-latin.woff2')", () => `url(data:font/woff2;base64,${b64('assets/fonts/anton-latin.woff2')})`);
css = css.replace("url('../assets/fonts/plus-jakarta-sans-latin.woff2')", () => `url(data:font/woff2;base64,${b64('assets/fonts/plus-jakarta-sans-latin.woff2')})`);
const js = ['src/core.js', 'src/stage3d.js', 'src/rounds.js', 'src/game.js']
  .map((f) => read(f).replace(/^import .*?;\s*$/gm, '').replace(/^export /gm, ''))
  .join('\n');
const three = read('vendor/three.min.js');
let html = read('index.html');
html = html.replace(/<link rel="preload"[^>]*>\s*/g, '');
html = html.replace(/<link rel="stylesheet" href="src\/style\.css">/, () => `<style>\n${css}\n</style>`);
html = html.replace(/<script src="vendor\/three\.min\.js"><\/script>/, () => `<script>\n${three}\n</script>`);
html = html.replace(/<script type="module" src="src\/game\.js"><\/script>/, () => `<script>\n${js}\n</script>`);
fs.writeFileSync(path.join(ROOT, 'hitung-kilat-standalone.html'), html);
console.log('built hitung-kilat-standalone.html', (Buffer.byteLength(html) / 1024).toFixed(1), 'KB');
