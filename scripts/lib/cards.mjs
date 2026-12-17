import sharp from 'sharp';
import { card, esc, r2, rng, delay, shortHash } from './svg.mjs';
import { shades } from './theme.mjs';
import { pixelText } from './font5x7.mjs';
import { icon } from './icons.mjs';
import { fmtDate, fmtNum, monthName, streaks, percentSquares } from './data.mjs';

const FULL = 1280;
const HALF = 630;

// ---------- 1. Header ----------

// Converte a foto numa grade 40x40 de níveis 0..1 (null = fundo / quadrado vazio).
export async function avatarGrid(file, crop, mask, N = 40) {
  const img = sharp(file);
  const { width, height } = await img.metadata();
  const side = Math.round(Math.min(width, height) * crop.size);
  const left = Math.round(width * crop.left);
  const top = Math.round(height * crop.top);
  // Reduz em duas etapas para manter detalhes (óculos, olhos) na grade pequena.
  const mid = await sharp(file)
    .extract({ left, top, width: side, height: side })
    .resize(N * 4, N * 4)
    .grayscale()
    .png()
    .toBuffer();
  const data = await sharp(mid).resize(N, N).grayscale().normalise().raw().toBuffer();
  const inside = [];
  const vals = [];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const dx = ((x + 0.5) / N - mask.cx) / mask.rx;
      const dy = ((y + 0.5) / N - mask.cy) / mask.ry;
      const ok = dx * dx + dy * dy <= 1;
      inside.push(ok);
      if (ok) vals.push(data[y * N + x]);
    }
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.03)];
  const hi = vals[Math.floor(vals.length * 0.97)];
  return [...data].map((v, i) => (inside[i] ? Math.min(1, Math.max(0, (v - lo) / Math.max(1, hi - lo))) : null));
}

export async function header({ theme, cfg, grid }) {
  const T = 13;
  const sh = shades({ sq: theme.photo || theme.sq }, 7);
  const parts = [];
  const photo = cfg.header?.photo !== false;
  const nameH = cfg.header?.nameHeight ?? 240;
  const N = 40;
  const ax = 36, ay = 40, cell = 8.6, sz = 7.3;
  // Avatar: entra em diagonais (cada diagonal é um grupo).
  const diag = new Map();
  if (photo) grid.forEach((v, i) => {
    const x = i % N, y = Math.floor(i / N);
    let lvl = 0;
    if (v !== null) lvl = theme.name === 'light' ? Math.round((1 - v) * 6) : Math.round(v ** 1.9 * 6);
    const k = x + y;
    if (!diag.has(k)) diag.set(k, []);
    diag.get(k).push(
      `<rect x="${r2(ax + x * cell)}" y="${r2(ay + y * cell)}" width="${sz}" height="${sz}" rx="1.4" fill="${sh[lvl]}"/>`,
    );
  });
  for (const [k, rects] of diag) parts.push(`<g class="fade" ${delay(k * 0.022)}>${rects.join('')}</g>`);

  // Nome: grade de contribuição aleatória, depois as letras acendem.
  const pt = pixelText(cfg.headerName);
  const rows = pt.rows + 4;
  const gx0 = photo ? 418 : 36, gw = FULL - gx0 - 36;
  // Sem foto, a grade ocupa a largura toda e as letras ficam à esquerda.
  let cols = pt.cols + 4;
  const c = Math.min(gw / cols, nameH / rows);
  if (!photo) cols = Math.floor(gw / c);
  const s = c * 0.8;
  const gy0 = 44;
  const gx = gx0 + (gw - cols * c) / 2;
  const rand = rng(cfg.headerName + theme.name);
  const base = [], lit = [], clip = [];
  for (let x = 0; x < cols; x++)
    for (let y = 0; y < rows; y++) {
      const v = rand();
      const lvl = v < 0.62 ? 0 : v < 0.9 ? 1 : 2;
      const px = r2(gx + x * c), py = r2(gy0 + y * c);
      base.push(
        `<rect class="pop" ${delay(x * 0.018 + rand() * 0.15)} x="${px}" y="${py}" width="${r2(s)}" height="${r2(s)}" rx="2.5" fill="${(theme.bg || theme.sq)[lvl]}"/>`,
      );
      if (pt.on.has(`${x - 2},${y - 2}`)) {
        const r = `x="${px}" y="${py}" width="${r2(s)}" height="${r2(s)}" rx="2.5"`;
        lit.push(`<rect class="light" ${delay(1.2 + (x - 2) * 0.045)} ${r} fill="${theme.sq[4]}"/>`);
        clip.push(`<rect ${r}/>`);
      }
    }
  parts.push(base.join(''), lit.join(''));
  const defs = `<clipPath id="name">${clip.join('')}</clipPath>
<linearGradient id="band" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".5" stop-color="#fff" stop-opacity=".6"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>`;
  parts.push(
    `<g clip-path="url(#name)"><rect class="sweep" ${delay(3.4)} x="${gx - 260}" y="${gy0}" width="200" height="${rows * c}" fill="url(#band)"/></g>`,
  );
  const ty = gy0 + rows * c + 52;
  parts.push(
    `<text class="fade" ${delay(2.6)} x="${gx}" y="${r2(ty)}" font-size="22" font-weight="700" fill="${theme.text}">${esc(cfg.role)}</text>`,
  );
  parts.push(
    `<g class="fade" ${delay(2.9)}><rect x="${gx}" y="${r2(ty + 22)}" width="10" height="10" rx="2" fill="${theme.accent}"/><text x="${gx + 20}" y="${r2(ty + 32)}" font-size="16" fill="${theme.sub}">${esc(cfg.location)}  ·  @${esc(cfg.username)}</text></g>`,
  );
  return card({
    w: FULL, h: photo ? 420 : Math.round(ty + 32 + 40), theme, T, defs, body: parts.join('\n'),
    label: `${cfg.headerName}: ${cfg.role}, ${cfg.location}`,
  });
}

// ---------- 2. About ----------
export function about({ theme, cfg }) {
  const items = cfg.about;
  const step = 38, y0 = 86;
  const h = y0 + (items.length - 1) * step + 40;
  const gx = 50;
  const parts = [];
  parts.push(
    `<path class="draw" pathLength="1" ${delay(0.2)} d="M${gx} ${y0 - 5} V${y0 + (items.length - 1) * step - 5}" stroke="${theme.accent}" stroke-width="2.5" fill="none"/>`,
  );
  items.forEach((it, i) => {
    const y = y0 + i * step;
    const d = 0.3 + i * 0.4;
    const head = i === 0;
    const dot = head
      ? `<circle cx="${gx}" cy="${y - 5}" r="6.5" fill="${theme.card}" stroke="${theme.accent}" stroke-width="2.5"/>`
      : `<circle cx="${gx}" cy="${y - 5}" r="5.5" fill="${theme.accent}"/>`;
    const hash = shortHash(it.message);
    let x = 76;
    let line = `<text x="${x}" y="${y}" font-size="14" fill="${theme.sub}">${hash}</text>`;
    x += 8 * 8.4 + 4;
    if (head) {
      line += `<text x="${x}" y="${y}" font-size="14" font-weight="700" fill="${theme.accent}">(HEAD -&gt; main)</text>`;
      x += 15 * 8.4 + 4;
    }
    line += `<text x="${r2(x)}" y="${y}" font-size="14" fill="${theme.text}">${esc(it.message)}</text>`;
    line += `<text x="${FULL - 32}" y="${y}" font-size="13" text-anchor="end" fill="${theme.sub}">${esc(it.date || '')}</text>`;
    parts.push(`<g class="pop" ${delay(d)}>${dot}</g><g class="fade" ${delay(d + 0.05)}>${line}</g>`);
  });
  return card({
    w: FULL, h, theme, T: 12, title: 'sobre', command: 'git log --graph', body: parts.join('\n'),
    label: 'Sobre mim: ' + items.map((i) => i.message).join('; '),
  });
}

// ---------- 3. Stack ----------
export function stack({ theme, cfg }) {
  const items = cfg.stack.slice(0, 16);
  const per = 8, tile = 136, gap = 16;
  const rows = Math.ceil(items.length / per);
  const x0 = (FULL - (per * tile + (per - 1) * gap)) / 2;
  const h = 64 + rows * (tile + gap) + 10;
  const parts = items.map((it, i) => {
    const x = x0 + (i % per) * (tile + gap);
    const y = 60 + Math.floor(i / per) * (tile + gap);
    return `<g class="flip" ${delay(0.2 + i * 0.12)}><rect x="${x}" y="${y}" width="${tile}" height="${tile}" rx="12" fill="${theme.tile}" stroke="${theme.border}"/>${icon(
      it.icon, x + tile / 2 - 23, y + 26, 46, theme,
    )}<text x="${x + tile / 2}" y="${y + 108}" font-size="14" text-anchor="middle" fill="${theme.text}">${esc(it.name)}</text></g>`;
  });
  return card({
    w: FULL, h, theme, T: 11, title: 'stack', command: `ls ~/stack | wc -l  ${items.length}`, body: parts.join('\n'),
    label: 'Stack: ' + items.map((i) => i.name).join(', '),
  });
}

// ---------- 4. Stats ----------
export function stats({ theme, data }) {
  const items = [
    ['commits', data.commits],
    ['PRs', data.prs],
    ['issues', data.issues],
    // Contribuições em repos privados (o GITHUB_TOKEN só enxerga o total).
    ...(data.privateContributions > 0 ? [['privadas', data.privateContributions]] : []),
    ['stars', data.stars],
    ['repos', data.repos],
  ];
  const max = Math.max(10, ...items.map((i) => i[1]));
  const maxBlocks = 11, bw = items.length > 5 ? 56 : 62, bh = 14, bg = 4, baseY = 332;
  const colW = (HALF - 60) / items.length;
  const parts = [];
  items.forEach(([name, n], i) => {
    const cx = 30 + colW * i + colW / 2;
    const blocks = n > 0 ? Math.max(1, Math.round((maxBlocks * Math.log10(n + 1)) / Math.log10(max + 1))) : 0;
    const sh = shades(theme, maxBlocks + 3).slice(3);
    for (let j = 0; j < blocks; j++) {
      const y = baseY - (j + 1) * (bh + bg);
      parts.push(
        `<rect class="drop" ${delay(0.3 + i * 0.3 + j * 0.07)} x="${r2(cx - bw / 2)}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${sh[j]}"/>`,
      );
    }
    const top = baseY - blocks * (bh + bg) - 12;
    parts.push(
      `<text class="fade" ${delay(0.5 + i * 0.3 + blocks * 0.07)} x="${r2(cx)}" y="${top}" font-size="19" font-weight="700" text-anchor="middle" fill="${theme.text}">${fmtNum(n)}</text>`,
    );
    parts.push(`<rect x="${r2(cx - bw / 2 - 6)}" y="${baseY}" width="${bw + 12}" height="2" fill="${theme.border}"/>`);
    parts.push(
      `<text x="${r2(cx)}" y="${baseY + 26}" font-size="13" text-anchor="middle" fill="${theme.sub}">${name}</text>`,
    );
  });
  if (data.privateContributions > 0)
    parts.push(
      `<text x="28" y="64" font-size="12" fill="${theme.sub}">commits, PRs e issues só de repos públicos; privadas = repos privados</text>`,
    );
  return card({
    w: HALF, h: 380, theme, T: 12, title: 'stats', command: 'último ano', body: parts.join('\n'), sample: data.sample,
    label: 'Stats do último ano: ' + items.map(([k, v]) => `${v} ${k}`).join(', '),
  });
}

// ---------- 5. Languages ----------
export function languages({ theme, data }) {
  const items = percentSquares(data.languages || []);
  const colors = theme.lang || [theme.sq[4], theme.sq[3], theme.sq[2], theme.sq[1], theme.sub];
  const cell = 24, gap = 4, gx = 32, gy = 76;
  const owner = [];
  items.forEach((l, k) => {
    for (let i = 0; i < l.n; i++) owner.push(k);
  });
  const parts = [];
  for (let i = 0; i < 100; i++) {
    const x = gx + (i % 10) * (cell + gap);
    const y = gy + Math.floor(i / 10) * (cell + gap);
    parts.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${theme.sq[0]}"/>`);
    if (owner[i] !== undefined)
      parts.push(
        `<rect class="pop" ${delay(0.3 + i * 0.03)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="4" fill="${colors[owner[i]]}"/>`,
      );
  }
  const lx = gx + 10 * (cell + gap) + 28;
  if (items.length) {
    items.forEach((l, k) => {
      const y = 104 + k * 50;
      parts.push(
        `<g class="fade" ${delay(0.4 + k * 0.25)}><rect x="${lx}" y="${y - 13}" width="14" height="14" rx="3" fill="${colors[k]}"/>` +
          `<text x="${lx + 24}" y="${y}" font-size="15" font-weight="700" fill="${theme.text}">${esc(l.name)}</text>` +
          `<text x="${lx + 24}" y="${y + 20}" font-size="13" fill="${theme.sub}">${l.n}%</text></g>`,
      );
    });
  } else {
    ['Sem código em repositórios', 'públicos ainda.', '', 'Configure PROFILE_TOKEN', 'para incluir os privados.'].forEach(
      (t, k) => t && parts.push(`<text x="${lx}" y="${110 + k * 22}" font-size="13" fill="${theme.sub}">${t}</text>`),
    );
  }
  return card({
    w: HALF, h: 380, theme, T: 12, title: 'linguagens', command: '1 quadrado = 1%', body: parts.join('\n'),
    sample: data.sample,
    label: 'Linguagens: ' + (items.map((l) => `${l.name} ${l.n}%`).join(', ') || 'sem dados públicos'),
  });
}

// ---------- 6. Streak ----------
export function streak({ theme, data }) {
  const days = data.calendar.days;
  const { longest, current } = streaks(days);
  const cell = 13.4, step = 16.6, gx = 32, gy = 112;
  const first = new Date(days[0].date + 'T00:00:00Z');
  const offset = first.getUTCDay();
  const parts = [];
  const longestSet = new Set();
  if (longest.len) {
    for (let d = new Date(longest.start + 'T00:00:00Z'); d <= new Date(longest.end + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + 1))
      longestSet.add(d.toISOString().slice(0, 10));
  }
  const lit = [];
  let lastMonth = -1;
  days.forEach((d, i) => {
    const idx = i + offset;
    const col = Math.floor(idx / 7), row = idx % 7;
    const x = r2(gx + col * step), y = r2(gy + row * step);
    const m = Number(d.date.slice(5, 7)) - 1;
    if (row === 0 && m !== lastMonth && col < 52) {
      parts.push(`<text x="${x}" y="${gy - 10}" font-size="11" fill="${theme.sub}">${monthName(m)}</text>`);
      lastMonth = m;
    }
    parts.push(
      `<rect class="pop" ${delay(col * 0.03)} x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${theme.sq[d.level]}"/>`,
    );
    if (longestSet.has(d.date)) lit.push({ x, y });
  });
  const st = lit.length ? Math.min(0.12, 3.6 / lit.length) : 0;
  lit.forEach((p, k) =>
    parts.push(
      `<rect class="light" ${delay(1.9 + k * st)} x="${p.x - 1}" y="${p.y - 1}" width="${cell + 2}" height="${cell + 2}" rx="3.5" fill="${theme.hot || theme.sq[4]}" stroke="${theme.text}" stroke-width="1.2"/>`,
    ),
  );
  const px = 960;
  const range = (s) => (s.len ? `${fmtDate(s.start)} → ${fmtDate(s.end, true)}` : 'sem sequência ainda');
  const block = (y, big, color, label, sub, d) =>
    `<g class="fade" ${delay(d)}><text x="${px}" y="${y}" font-size="20" font-weight="700" fill="${color}">${big}</text>` +
    `<text x="${px}" y="${y + 20}" font-size="13" fill="${theme.sub}">${label}</text>` +
    `<text x="${px}" y="${y + 38}" font-size="13" fill="${theme.sub}">${sub}</text></g>`;
  parts.push(
    `<g class="fade" ${delay(0.4)}><text x="${px}" y="92" font-size="32" font-weight="700" fill="${theme.text}">${fmtNum(data.calendar.total)}</text>` +
      `<text x="${px}" y="114" font-size="13" fill="${theme.sub}">contribuições no último ano</text></g>`,
    block(160, `${current.len} dias`, theme.text, 'sequência atual', range(current), 0.8),
    block(234, `${longest.len} dias`, theme.accent, 'maior sequência', range(longest), 1.2),
  );
  return card({
    w: FULL, h: 300, theme, T: 14, title: 'streak', command: 'git log --since="1 year ago"', body: parts.join('\n'),
    sample: data.sample,
    label: `${data.calendar.total} contribuições no último ano; sequência atual ${current.len} dias; maior sequência ${longest.len} dias`,
  });
}

// ---------- 7. Projects ----------
export function projectsTitle({ theme, count }) {
  return card({
    w: FULL, h: 64, theme, T: 10, title: 'projetos', command: `ls ~/projetos  ${count}`, body: '',
    label: 'Projetos',
  });
}

function wrap(text, max) {
  const words = String(text).split(/\s+/);
  const lines = [''];
  for (const w of words) {
    const cur = lines[lines.length - 1];
    if ((cur + ' ' + w).trim().length > max && cur) lines.push(w);
    else lines[lines.length - 1] = (cur + ' ' + w).trim();
  }
  return lines;
}

export function project({ theme, p, i, full = false }) {
  const h = 190;
  const W = full ? FULL : HALF;
  const parts = [];
  const sq = [4, 3, 2, 1].map((l, k) =>
    `<rect class="pop" ${delay(0.2 + k * 0.1)} x="${W - 36 - k * 16}" y="26" width="12" height="12" rx="2.5" fill="${theme.sq[l]}"/>`,
  );
  parts.push(sq.join(''));
  if (p.placeholder) {
    parts.push(
      `<rect x="14" y="14" width="${W - 28}" height="${h - 28}" rx="10" fill="none" stroke="${theme.sub}" stroke-dasharray="6 6" opacity=".6"/>`,
      `<text class="fade" ${delay(0.3)} x="32" y="62" font-size="20" font-weight="700" fill="${theme.sub}">projeto ${i + 1}: em breve</text>`,
      `<text class="fade" ${delay(0.5)} x="32" y="98" font-size="14" fill="${theme.sub}">Nenhum repositório público para mostrar aqui ainda.</text>`,
      `<text class="fade" ${delay(0.6)} x="32" y="120" font-size="14" fill="${theme.sub}">Quando publicar um, edite scripts/config.json.</text>`,
    );
    return card({ w: W, h, theme, T: 10, body: parts.join('\n'), label: `Projeto ${i + 1}: em breve` });
  }
  parts.push(`<text class="fade" ${delay(0.2)} x="28" y="50" font-size="20" font-weight="700" fill="${theme.text}">${esc(p.name)}</text>`);
  wrap(p.description || '', full ? 110 : 60).slice(0, 2).forEach((l, k) =>
    parts.push(`<text class="fade" ${delay(0.4 + k * 0.1)} x="28" y="${86 + k * 22}" font-size="14" fill="${theme.sub}">${esc(l)}</text>`),
  );
  let x = 28;
  if (p.language) {
    parts.push(
      `<g class="fade" ${delay(0.7)}><circle cx="${x + 6}" cy="153" r="6" fill="${theme.accent}"/><text x="${x + 18}" y="158" font-size="13" fill="${theme.text}">${esc(p.language)}</text></g>`,
    );
    x += 18 + p.language.length * 7.8 + 18;
  }
  (p.tags || []).slice(0, 3).forEach((t, k) => {
    const w = t.length * 7.8 + 20;
    parts.push(
      `<g class="pop" ${delay(0.8 + k * 0.1)}><rect x="${r2(x)}" y="139" width="${r2(w)}" height="24" rx="12" fill="${theme.tile}" stroke="${theme.border}"/><text x="${r2(x + w / 2)}" y="156" font-size="13" text-anchor="middle" fill="${theme.text}">${esc(t)}</text></g>`,
    );
    x += w + 8;
  });
  return card({ w: W, h, theme, T: 10, body: parts.join('\n'), label: `${p.name}: ${p.description || ''}` });
}

// ---------- 8. Links ----------
export function link({ theme, l }) {
  const w = 290, h = 80;
  const parts = [];
  if (l.placeholder)
    parts.push(`<rect x="6" y="6" width="${w - 12}" height="${h - 12}" rx="10" fill="none" stroke="${theme.sub}" stroke-dasharray="5 5" opacity=".6"/>`);
  parts.push(`<g class="pop" ${delay(0.2)}>${icon(l.icon, 22, 26, 28, theme, theme.card)}</g>`);
  parts.push(
    `<g class="fade" ${delay(0.4)}><text x="66" y="37" font-size="15" font-weight="700" fill="${theme.text}">${esc(l.label)}</text>` +
      `<text x="66" y="58" font-size="13" fill="${theme.sub}">${esc(l.handle)}</text></g>`,
  );
  return card({ w, h, theme, T: 10, body: parts.join('\n'), label: `${l.label} ${l.handle}` });
}

// ---------- 9. Footer ----------
export function footer({ theme }) {
  const parts = [];
  const cmd = 'git push origin main';
  parts.push(
    `<text x="32" y="58" font-size="17" fill="${theme.accent}" font-weight="700">$</text><text x="52" y="58" font-size="17" fill="${theme.text}">${cmd}</text>`,
    // cobre o comando e anda para a direita: efeito de digitação
    `<rect class="reveal" ${delay(0)} x="${52 + cmd.length * 10.2 + 4}" y="36" width="900" height="30" fill="${theme.card}"/>`,
  );
  const n = 48, c = 18, g = 4.5;
  for (let i = 0; i < n; i++)
    parts.push(
      `<rect class="pop" ${delay(1.3 + i * 0.04)} x="${r2(32 + i * (c + g))}" y="86" width="${c}" height="${c}" rx="3.5" fill="${i < n - 6 ? theme.sq[3] : theme.hot || theme.sq[4]}"/>`,
    );
  parts.push(
    `<text class="fade" ${delay(3.2)} x="${r2(32 + n * (c + g) + 12)}" y="101" font-size="15" font-weight="700" fill="${theme.text}">100%</text>`,
    `<text class="fade" ${delay(3.5)} x="32" y="150" font-size="17" fill="${theme.sub}">Everything up-to-date</text>`,
  );
  return card({ w: FULL, h: 186, theme, T: 10, body: parts.join('\n'), label: 'git push origin main: Everything up-to-date' });
}
