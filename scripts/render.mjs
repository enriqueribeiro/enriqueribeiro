// Desenha todos os cards (claro e escuro) em assets/cards/ e escreve o README.md.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { THEMES } from './lib/theme.mjs';
import { sampleData } from './lib/data.mjs';
import * as C from './lib/cards.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cfg = JSON.parse(await readFile(join(root, 'scripts/config.json'), 'utf8'));
const out = join(root, 'assets/cards');
await mkdir(out, { recursive: true });

let data;
try {
  data = JSON.parse(await readFile(join(root, 'scripts/data/github.json'), 'utf8'));
  data.sample = false;
} catch {
  console.log('Sem scripts/data/github.json: usando dados de exemplo (os cards mostram o selo).');
  data = sampleData();
}

const grid = await C.avatarGrid(join(root, cfg.avatar.file), cfg.avatar.crop, cfg.avatar.mask);
const projects = cfg.projects.map((p) => (p.placeholder ? p : { ...p, name: p.name || p.repo }));
while (projects.length < 2) projects.push({ placeholder: true });
const publicCount = projects.filter((p) => !p.placeholder).length;

const files = [];
for (const theme of Object.values(THEMES)) {
  const t = theme.name;
  const put = async (name, svg) => {
    await writeFile(join(out, `${name}-${t}.svg`), svg);
    if (t === 'dark') files.push(name);
  };
  await put('header', await C.header({ theme, cfg, grid }));
  await put('about', await C.about({ theme, cfg }));
  await put('stack', await C.stack({ theme, cfg }));
  await put('stats', await C.stats({ theme, data }));
  await put('languages', await C.languages({ theme, data }));
  await put('streak', await C.streak({ theme, data }));
  await put('projects', await C.projectsTitle({ theme, count: publicCount }));
  for (const [i, p] of projects.entries()) await put(`project-${i + 1}`, await C.project({ theme, p, i, full: projects.length % 2 === 1 && i === projects.length - 1 }));
  for (const [i, l] of cfg.links.entries()) await put(`link-${i + 1}`, await C.link({ theme, l }));
  await put('footer', await C.footer({ theme }));
}

// README: escuro é o padrão; o <source> troca para o claro quando o visitante usa tema claro.
const pic = (name, alt, width) =>
  `<picture><source media="(prefers-color-scheme: light)" srcset="assets/cards/${name}-light.svg"><img src="assets/cards/${name}-dark.svg" width="${width}" alt="${alt.replace(/"/g, '&quot;')}"></picture>`;
const linkTo = (url, inner) => (url ? `<a href="${url}">${inner}</a>` : inner);

const projectCards = projects.map((p, i) =>
  linkTo(
    p.placeholder || (!p.url && !p.repo) ? '' : p.url || `https://github.com/${cfg.username}/${p.repo}`,
    pic(`project-${i + 1}`, p.placeholder ? `Projeto ${i + 1}: em breve` : `${p.name}: ${p.description || ''}`, projects.length % 2 === 1 && i === projects.length - 1 ? '100%' : '49%'),
  ),
);
const linkCards = cfg.links.map((l, i) =>
  linkTo(l.placeholder ? '' : l.url, pic(`link-${i + 1}`, `${l.label} ${l.handle}`, '23%')),
);

const projectRows = projectCards.reduce((rows, c, i) => (i % 2 ? rows[rows.length - 1].push(c) : rows.push([c]), rows), []).map((r) => r.join(' ')).join('\n');

const readme = `<!-- Gerado por scripts/render.mjs. Edite scripts/config.json, não este arquivo. -->
<div align="center">

${pic('header', `${cfg.headerName}: ${cfg.role}, ${cfg.location}`, '100%')}

${pic('about', 'Sobre mim, em formato git log', '100%')}

${pic('stack', 'Stack: ' + cfg.stack.map((s) => s.name).join(', '), '100%')}

${pic('stats', 'Stats do GitHub no último ano', '49%')} ${pic('languages', 'Linguagens mais usadas', '49%')}

${pic('streak', 'Contribuições no último ano e sequências', '100%')}

${pic('projects', 'Projetos', '100%')}

${projectRows}

${linkCards.join(' ')}

${pic('footer', 'git push origin main: Everything up-to-date', '100%')}

</div>
`;
await writeFile(join(root, 'README.md'), readme);
console.log(`OK: ${files.length * 2} cards em assets/cards/ (${data.sample ? 'dados de exemplo' : 'dados reais'}) e README.md.`);
