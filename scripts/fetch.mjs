// Busca os números reais do GitHub pela API GraphQL e salva em scripts/data/github.json.
// Token: PROFILE_TOKEN (PAT, opcional, conta contribuições e repos privados) ou GITHUB_TOKEN.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(await readFile(join(root, 'scripts/config.json'), 'utf8'));

const token = process.env.PROFILE_TOKEN || process.env.GITHUB_TOKEN;
const tokenKind = process.env.PROFILE_TOKEN ? 'PROFILE_TOKEN' : 'GITHUB_TOKEN';
if (!token) {
  console.log('Sem PROFILE_TOKEN ou GITHUB_TOKEN: nada foi buscado. O render vai usar dados de exemplo.');
  process.exit(0);
}

async function gql(query, variables) {
  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: { Authorization: `bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': 'profile-cards' },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GraphQL: ${res.status} ${JSON.stringify(json.errors || json)}`);
  return json.data;
}

const USER = `query($login:String!){
  user(login:$login){
    login name avatarUrl(size:460)
    followers{totalCount}
    contributionsCollection{
      totalCommitContributions totalPullRequestContributions totalIssueContributions
      restrictedContributionsCount
      contributionCalendar{ totalContributions weeks{ contributionDays{ date contributionCount contributionLevel } } }
    }
  }
}`;

const REPOS = `query($login:String!,$after:String){
  user(login:$login){
    repositories(first:100, after:$after, ownerAffiliations:OWNER, isFork:false){
      pageInfo{hasNextPage endCursor}
      nodes{ name isPrivate stargazerCount
        languages(first:20, orderBy:{field:SIZE,direction:DESC}){ edges{ size node{ name color } } } }
    }
  }
}`;

const LEVEL = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };

const login = config.username;
const { user } = await gql(USER, { login });
const cc = user.contributionsCollection;

const repos = [];
let after = null;
do {
  const d = await gql(REPOS, { login, after });
  repos.push(...d.user.repositories.nodes);
  after = d.user.repositories.pageInfo.hasNextPage ? d.user.repositories.pageInfo.endCursor : null;
} while (after);

const exclude = new Set(config.languages?.exclude || []);
const langs = new Map();
for (const r of repos) {
  if (exclude.has(r.name)) continue;
  for (const e of r.languages.edges) {
    const cur = langs.get(e.node.name) || { name: e.node.name, color: e.node.color, size: 0 };
    cur.size += e.size;
    langs.set(e.node.name, cur);
  }
}

const data = {
  fetchedAt: new Date().toISOString(),
  tokenKind,
  login: user.login,
  name: user.name,
  followers: user.followers.totalCount,
  repos: repos.length,
  publicRepos: repos.filter((r) => !r.isPrivate).length,
  stars: repos.reduce((s, r) => s + r.stargazerCount, 0),
  commits: cc.totalCommitContributions,
  prs: cc.totalPullRequestContributions,
  issues: cc.totalIssueContributions,
  privateContributions: cc.restrictedContributionsCount,
  calendar: {
    total: cc.contributionCalendar.totalContributions,
    days: cc.contributionCalendar.weeks.flatMap((w) =>
      w.contributionDays.map((d) => ({ date: d.date, count: d.contributionCount, level: LEVEL[d.contributionLevel] ?? 0 })),
    ),
  },
  languages: [...langs.values()].sort((a, b) => b.size - a.size),
};

await mkdir(join(root, 'scripts/data'), { recursive: true });
await writeFile(join(root, 'scripts/data/github.json'), JSON.stringify(data, null, 2));

// Foto do header: baixa o avatar atual do perfil.
try {
  const res = await fetch(user.avatarUrl);
  if (res.ok) {
    const buf = Buffer.from(await res.arrayBuffer());
    const file = join(root, config.avatar.file);
    const old = await readFile(file).catch(() => null);
    if (!old || !old.equals(buf)) await writeFile(file, buf);
  }
} catch (e) {
  console.warn('Não consegui baixar o avatar:', e.message);
}

console.log(
  `OK (${tokenKind}): ${data.calendar.total} contribuições no ano, ${data.repos} repos, ${data.languages.length} linguagens.`,
);
