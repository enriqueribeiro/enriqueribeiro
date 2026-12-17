// Confere se cada SVG é válido (o librsvg do sharp precisa conseguir ler) e
// gera uma prévia estática (PNG) em preview/png/, mais preview/index.html
// com os cards em claro e escuro na largura do README do GitHub.
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/cards');
const png = join(root, 'preview/png');
await mkdir(png, { recursive: true });

let bad = 0;
const names = (await readdir(dir)).filter((f) => f.endsWith('.svg')).sort();
for (const f of names) {
  const svg = await readFile(join(dir, f));
  try {
    if (!svg.toString().startsWith('<svg xmlns="http://www.w3.org/2000/svg"')) throw new Error('cabeçalho inválido');
    await sharp(svg).png().toFile(join(png, f.replace('.svg', '.png')));
  } catch (e) {
    bad++;
    console.error(`INVÁLIDO ${f}: ${e.message}`);
  }
}

// Página de prévia: README renderizado duas vezes, forçando cada tema.
const readme = await readFile(join(root, 'README.md'), 'utf8');
const html = (theme) =>
  readme
    .replace(/<!--.*?-->/g, '')
    .replace(/<source[^>]*>/g, '')
    .replace(/assets\/cards\/([\w-]+)-dark\.svg/g, `../assets/cards/$1-${theme}.svg`)
    .replace(/<a /g, '<a target="_blank" ');
await writeFile(
  join(root, 'preview/index.html'),
  `<!doctype html><meta charset="utf-8"><title>Prévia do README</title>
<style>body{margin:0;display:flex;gap:24px;flex-wrap:wrap;justify-content:center;font-family:system-ui}
.col{width:830px;padding:24px;box-sizing:border-box}.dark{background:#0d1117}.light{background:#fff}
h2{font:600 14px system-ui;color:#888}img{vertical-align:top;margin:2px 0}</style>
<div class="col dark"><h2>escuro</h2>${html('dark')}</div>
<div class="col light"><h2>claro</h2>${html('light')}</div>`,
);
console.log(`${names.length - bad}/${names.length} SVGs válidos. Prévia: preview/index.html`);
process.exit(bad ? 1 : 0);
