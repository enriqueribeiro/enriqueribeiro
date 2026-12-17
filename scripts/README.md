# Cards animados do perfil

Cada seção do README é um SVG animado (CSS embutido) gerado por `render.mjs`.

## Rodar localmente (Node 22+)

```bash
npm ci
GITHUB_TOKEN=seu_token node scripts/fetch.mjs   # opcional: sem token usa dados de exemplo
node scripts/render.mjs                         # gera assets/cards/*.svg e README.md
node scripts/check.mjs                          # valida os SVGs e gera preview/index.html
```

## Atualização diária

`.github/workflows/profile-cards.yml` roda todo dia (e a cada push em `scripts/`), busca os números pela API do GitHub e commita os SVGs se algo mudou.

Configuração única no repositório:

1. **Settings → Actions → General → Workflow permissions**: marque **Read and write permissions**.
2. **Contribuições privadas** (opcional, recomendado): crie um token em github.com/settings/tokens
   - clássico com os escopos `repo` e `read:user`, ou
   - fine-grained com acesso de leitura a todos os seus repositórios (Contents e Metadata).

   Salve em **Settings → Secrets and variables → Actions** com o nome `PROFILE_TOKEN`.
   Sem ele, o workflow usa o `GITHUB_TOKEN`, que só enxerga repositórios públicos: commits, PRs e linguagens de repos privados ficam de fora (aparece só o total de contribuições privadas).
3. No perfil do GitHub, ative **Contribution settings → Private contributions**.

## Editar conteúdo

Tudo fica em `scripts/config.json`: texto do cabeçalho (com `header.photo` para mostrar a foto e `header.nameHeight` para a altura do nome), commits do "sobre", stack, projetos e links.
Para um projeto, adicione um item em `projects` (sem `repo`/`url` o card fica sem link) como `{"repo": "nome-do-repo", "description": "...", "language": "Python"}` (o link vai para github.com/enriqueribeiro/nome-do-repo; use `name` e `url` para outro título ou endereço).
