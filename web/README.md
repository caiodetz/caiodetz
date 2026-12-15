# caiodetz.com.br — Site Pessoal, Blog, Currículo Dinâmico & Admin

Site pessoal construído com **Next.js 16 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **MDX + Shiki (`rehype-pretty-code`)**, persistência baseada em arquivos versionados (`content/`) e exportação dinâmica de currículo em PDF (`puppeteer-core` + `@sparticuz/chromium`).

## Funcionalidades e Rotas

- `/` — Página inicial dinâmica alimentada por `content/site.json` (perfil, links de navegação, cards e projetos).
- `/blog` e `/blog/[slug]` — Listagem com busca e filtro por tag, além de leitura de artigos Markdown/MDX com syntax highlighting e isolamento estrito de rascunhos (`status: draft`).
- `/curriculo` — Currículo dinâmico em formato A4 fiel ao layout de referência, com suporte a impressão (`@page` / `@media print`) e fonte local `@fontsource/tinos`.
- `/curriculo.pdf` — Geração dinâmica de PDF em formato A4 a partir do HTML/CSS de impressão de `/curriculo`, com cache por hash SHA-256 e invalidação automática ao editar o currículo no painel.
- `/admin` e `/admin/login` — Painel administrativo autenticado (cookie HMAC-SHA256 `HttpOnly`) com editores para **Site**, **Blog (CRUD)** e **Currículo** (formulário estruturado e editor/importação `.md`).

---

## Variáveis de Ambiente

Copie `.env.example` para `.env.local` e configure as variáveis abaixo:

| Variável | Obrigatória | Padrão | Descrição |
| --- | --- | --- | --- |
| `ADMIN_PASSWORD` | Sim (para `/admin`) | — | Senha do painel administrativo. Sem ela (ou sem `ADMIN_SESSION_SECRET`), `/admin` e `/api/admin/**` falham fechados (`503`/bloqueado). |
| `ADMIN_SESSION_SECRET` | Sim (para `/admin`) | — | Segredo HMAC-SHA256 para assinar o cookie de sessão `cd_admin_session` (recomendado >= 32 caracteres aleatórios, ex.: `openssl rand -hex 32`). |
| `ADMIN_USERNAME` | Não | `admin` | Nome de usuário aceito no login de `/admin/login`. |
| `CONTENT_DIR` | Não | `./content` | Diretório base onde residem `site.json`, `resume.md` e `posts/*.mdx`. |
| `CHROME_EXECUTABLE_PATH` | Não | Auto-detectado | Caminho absoluto para o executável local do Chrome/Chromium usado por `/curriculo.pdf` fora do runtime Linux/Vercel. |
| `GITHUB_TOKEN` | Não (Vercel writes) | — | Personal Access Token (permissão de escrita em `Contents`) para persistir alterações feitas no `/admin` quando o filesystem de produção for somente leitura. |
| `GITHUB_REPO` | Não (Vercel writes) | — | Repositório alvo no formato `owner/repo` usado em conjunto com `GITHUB_TOKEN`. |
| `GITHUB_BRANCH` | Não | `main` | Branch alvo dos commits via GitHub Contents API. |
| `NEXT_PUBLIC_SITE_URL` | Não | `https://caiodetz.com.br` | URL pública base utilizada em metadados canônicos e OpenGraph. |

---

## Configuração e Execução Local

1. **Instalar dependências**:
   ```bash
   npm install
   ```

2. **Configurar variáveis de ambiente**:
   ```bash
   cp .env.example .env.local
   ```
   Edite `.env.local` definindo ao menos `ADMIN_PASSWORD` e `ADMIN_SESSION_SECRET` (ex.: gerado com `openssl rand -hex 32`).

3. **Provisionar Chrome headless local (necessário para `/curriculo.pdf` localmente, caso não haja Chrome/Chromium instalado ou `CHROME_EXECUTABLE_PATH` definido)**:
   ```bash
   npx @puppeteer/browsers install chrome@stable --path .cache/puppeteer
   ```

4. **Iniciar servidor de desenvolvimento**:
   ```bash
   npm run dev
   ```
   Acesse [http://localhost:3000](http://localhost:3000) (e `/admin` para o painel administrativo).

---

## Comandos de Verificação

```bash
npm run lint
npx tsc --noEmit
npm run build
npm test
```

---

## Deploy em Produção Serverless (Vercel)

- **Leitura de conteúdo (`content/`)**: O `next.config.ts` inclui `./content/**/*` no tracing do servidor (`outputFileTracingIncludes`), garantindo que `content/site.json`, `content/resume.md` e `content/posts/*.mdx` estejam disponíveis em todas as funções serverless.
- **Edições via `/admin` em filesystem somente leitura**:
  - Em runtime serverless padrão (como Vercel), o diretório da aplicação é somente leitura (`EROFS`).
  - Ao configurar `GITHUB_TOKEN` + `GITHUB_REPO` (e opcionalmente `GITHUB_BRANCH`), as mutações feitas via `/admin` realizam commit direto no repositório pela GitHub Contents API e mantêm um overlay imediato em `/tmp/caiodetz-content` (com tombstones para exclusões) até o próximo redeploy.
  - Se `GITHUB_TOKEN` e `GITHUB_REPO` não estiverem configurados em um ambiente somente leitura, os endpoints de escrita retornam `503` com instrução explícita em vez de falhar com erro não tratado.
- **Geração de PDF (`/curriculo.pdf`) na Vercel**:
  - Em ambiente Linux/serverless, a rota utiliza `@sparticuz/chromium` empacotado via `serverExternalPackages` + `outputFileTracingIncludes` e incorpora localmente as fontes `.woff2` de `@fontsource/tinos` em base64 para garantir renderização idêntica sem dependências externas.
  - Respostas são cacheadas em memória (`globalThis`) e em `/tmp/caiodetz-pdf-cache` pela hash SHA-256 do conteúdo + versão do template, sendo automaticamente invalidadas quando o currículo é salvo em `PUT /api/admin/resume`.

---

## Schema Frontmatter do Currículo (`content/resume.md`)

O currículo é armazenado em `content/resume.md` com dados estruturados em YAML frontmatter (validados por `ResumeSchema` em `src/lib/schemas.ts`), permitindo edição tanto pelo formulário estruturado quanto por upload/edição `.md` no `/admin`.

```yaml
---
name: "CAIO DETZ"
objective: "Objetivo profissional..."
contact:
  phone: "6699327198"
  email: "caiodetz654@gmail.com"
  instagram: "https://www.instagram.com/caiodetz/" # opcional (http/https ou vazio)
  website: "https://caiodetz.com.br"              # opcional (http/https ou vazio)
  linkedin: "https://www.linkedin.com/in/caiodetz/" # opcional (http/https ou vazio)
  address: "Rua São Pedro, nº 1210, Sorriso, 78891-014, MT"
skills:
  - name: "Boa comunicação"
    level: "Experiente"
languages:
  - name: "Inglês"
    level: "Conversacional"
experience:
  - role: "ANALISTA DE PROJETO"
    company: "JMC Automação Industrial."
    period: "" # opcional
    description: "Descrição das atividades..."
complementaryActivities: # seção opcional
  title: "ATIVIDADES COMPLEMENTARES"
  description: "Descrição..."
education:
  - title: "GRADUAÇÃO - ANALISE E DESENVOLVIMENTO DE SISTEMAS"
    institution: "Uninter."
    period: "01/2023 - Atual" # opcional
qualifications: # seção opcional
  title: "QUALIFICAÇÕES E CURSOS COMPLEMENTARES"
  description: "Descrição..."
---
```
