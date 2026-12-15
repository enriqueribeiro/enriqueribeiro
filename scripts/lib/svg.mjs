import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import subsetFont from 'subset-font';

const require = createRequire(import.meta.url);
const fontDir = require.resolve('@fontsource/jetbrains-mono/package.json').replace(/package\.json$/, 'files/');
const FONTS = {
  400: readFile(fontDir + 'jetbrains-mono-latin-400-normal.woff2'),
  700: readFile(fontDir + 'jetbrains-mono-latin-700-normal.woff2'),
};

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const unesc = (s) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');

export const r2 = (n) => Math.round(n * 100) / 100;

export const shortHash = (text) => createHash('sha1').update(text).digest('hex').slice(0, 7);

// Gerador pseudoaleatório com semente, para o SVG não mudar a cada render.
export function rng(seed) {
  let s = 0;
  for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const delay = (s) => `style="animation-delay:${r2(s)}s"`;

// Animações compartilhadas. O estado de repouso (sem animação) é sempre o card pronto.
function baseCss(T) {
  const run = `${T}s infinite both`;
  return `
text{font-family:'JBM',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
.b{font-weight:700}
.pop{transform-box:fill-box;transform-origin:center;animation:pop ${run} cubic-bezier(.2,.9,.3,1.3)}
.fade{animation:fade ${run} ease-out}
.drop{transform-box:fill-box;animation:drop ${run} cubic-bezier(.3,1.4,.5,1)}
.flip{transform-box:fill-box;transform-origin:center;animation:flip ${run} ease-out}
.draw{stroke-dasharray:1;animation:draw ${run} linear}
.light{animation:light ${run} ease-out}
.sweep{animation:sweep ${run} ease-in-out}
.reveal{animation:reveal ${run} steps(24,end)}
@keyframes pop{0%{opacity:0;transform:scale(.1)}4%{opacity:1;transform:scale(1)}86%{opacity:1;transform:scale(1)}92%,100%{opacity:0;transform:scale(.1)}}
@keyframes fade{0%{opacity:0}5%,86%{opacity:1}92%,100%{opacity:0}}
@keyframes drop{0%{opacity:0;transform:translateY(-70px)}6%{opacity:1;transform:translateY(0)}86%{opacity:1;transform:translateY(0)}92%,100%{opacity:0;transform:translateY(0)}}
@keyframes flip{0%{opacity:0;transform:scaleX(0)}5%{opacity:1;transform:scaleX(1)}86%{opacity:1;transform:scaleX(1)}92%,100%{opacity:0;transform:scaleX(0)}}
@keyframes draw{0%{stroke-dashoffset:1;opacity:1}20%{stroke-dashoffset:0}86%{opacity:1;stroke-dashoffset:0}92%,100%{opacity:0;stroke-dashoffset:0}}
@keyframes light{0%{opacity:0}3%,86%{opacity:1}92%,100%{opacity:0}}
@keyframes sweep{0%{transform:translateX(0)}14%,100%{transform:translateX(1400px)}}
@keyframes reveal{0%{transform:translateX(-900px)}10%,100%{transform:translateX(0)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}`;
}

async function fontFaces(chars) {
  const text = [...new Set(chars)].join('') || ' ';
  const out = [];
  for (const w of [400, 700]) {
    const buf = await subsetFont(await FONTS[w], text, { targetFormat: 'woff2' });
    out.push(
      `@font-face{font-family:'JBM';font-weight:${w};src:url(data:font/woff2;base64,${buf.toString('base64')}) format('woff2')}`,
    );
  }
  return out.join('');
}

// Monta o SVG final: moldura do card, título, selo de "dados de exemplo",
// fonte embutida só com as letras usadas.
export async function card({ w, h, theme, title, command, body, css = '', defs = '', T = 12, sample = false, label }) {
  const parts = [];
  parts.push(
    `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="14" fill="${theme.card}" stroke="${theme.border}"/>`,
  );
  if (title) {
    parts.push(`<rect x="28" y="27" width="10" height="10" rx="2" fill="${theme.accent}"/>`);
    parts.push(`<text x="48" y="37" font-size="15" class="b" fill="${theme.text}">${esc(title)}</text>`);
    if (command)
      parts.push(
        `<text x="${48 + (title.length + 1.5) * 9}" y="37" font-size="13" fill="${theme.sub}">${esc(command)}</text>`,
      );
  }
  if (sample) {
    const t = 'dados de exemplo';
    const pw = t.length * 7.2 + 20;
    parts.push(
      `<g><rect x="${w - pw - 20}" y="20" width="${pw}" height="22" rx="11" fill="none" stroke="${theme.sub}" stroke-dasharray="3 3"/>` +
        `<text x="${w - pw / 2 - 20}" y="35" font-size="12" text-anchor="middle" fill="${theme.sub}">${t}</text></g>`,
    );
  }
  parts.push(body);
  const inner = parts.join('\n');
  const chars = [];
  for (const m of inner.matchAll(/>([^<>]*)<\/(?:text|tspan)>/g)) chars.push(...unesc(m[1]));
  const faces = await fontFaces(chars);
  const aria = label ? ` role="img" aria-label="${esc(label)}"` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"${aria}>
${label ? `<title>${esc(label)}</title>` : ''}
<defs><style>${faces}${baseCss(T)}${css}</style>${defs}</defs>
${inner}
</svg>
`;
}
