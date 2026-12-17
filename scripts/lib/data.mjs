import { rng } from './svg.mjs';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function fmtDate(iso, withYear = false) {
  const [y, m, d] = iso.split('-').map(Number);
  return `${MONTHS[m - 1]} ${d}${withYear ? ', ' + y : ''}`;
}

export const monthName = (m) => MONTHS[m];

export function fmtNum(n) {
  return new Intl.NumberFormat('en-US').format(n);
}

// Dados de exemplo, usados só quando não há scripts/data/github.json.
// Os cards que usam isto mostram o selo "dados de exemplo".
export function sampleData() {
  const r = rng('sample');
  const days = [];
  const end = new Date();
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 364);
  start.setUTCDate(start.getUTCDate() - start.getUTCDay()); // começa num domingo
  for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const weekend = d.getUTCDay() === 0 || d.getUTCDay() === 6;
    const v = r();
    const count = v < (weekend ? 0.6 : 0.2) ? 0 : Math.floor(r() * (weekend ? 4 : 12)) + 1;
    days.push({ date: d.toISOString().slice(0, 10), count, level: count === 0 ? 0 : Math.min(4, Math.ceil(count / 3)) });
  }
  return {
    sample: true,
    calendar: { total: days.reduce((s, d) => s + d.count, 0), days },
    commits: 640,
    prs: 48,
    issues: 12,
    stars: 3,
    repos: 6,
    followers: 2,
    privateContributions: 812,
    tokenKind: 'sample',
    languages: [
      { name: 'Python', size: 46 },
      { name: 'TypeScript', size: 28 },
      { name: 'Java', size: 14 },
      { name: 'JavaScript', size: 8 },
      { name: 'Dockerfile', size: 4 },
    ],
  };
}

export function streaks(days) {
  let longest = { len: 0, start: null, end: null };
  let run = 0;
  let runStart = null;
  days.forEach((d) => {
    if (d.count > 0) {
      if (run === 0) runStart = d.date;
      run++;
      if (run > longest.len) longest = { len: run, start: runStart, end: d.date };
    } else run = 0;
  });
  // Sequência atual: conta de trás para frente; hoje sem contribuição ainda não quebra a sequência.
  let i = days.length - 1;
  if (i >= 0 && days[i].count === 0) i--;
  let curLen = 0;
  const curEnd = i >= 0 ? days[i].date : null;
  while (i >= 0 && days[i].count > 0) {
    curLen++;
    i--;
  }
  const current = curLen ? { len: curLen, start: days[i + 1].date, end: curEnd } : { len: 0, start: null, end: null };
  return { longest, current };
}

// Distribui 100 quadrados entre as linguagens (maiores restos).
export function percentSquares(langs, max = 4) {
  const total = langs.reduce((s, l) => s + l.size, 0);
  if (!total) return [];
  let items = langs.slice(0, max).map((l) => ({ name: l.name, size: l.size }));
  const rest = langs.slice(max).reduce((s, l) => s + l.size, 0);
  if (rest > 0) items.push({ name: 'outras', size: rest });
  items = items.map((l) => ({ ...l, exact: (l.size / total) * 100 }));
  items.forEach((l) => (l.n = Math.floor(l.exact)));
  let left = 100 - items.reduce((s, l) => s + l.n, 0);
  [...items].sort((a, b) => (b.exact % 1) - (a.exact % 1)).forEach((l) => left-- > 0 && l.n++);
  return items.filter((l) => l.n > 0 || l.exact > 0);
}
