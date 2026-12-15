# Handoff — Site Pessoal (`/admin`, `/blog`, `/curriculo`, `/curriculo.pdf`)

**Data:** 2026-12-14  
**Repositório:** `/Users/caiodetz/Documents/Projetos/caiodetz/web`  
**PDF de referência do currículo:** `/Users/caiodetz/Downloads/Currículo_Caio_Detz.pdf`

---

## 1. Objetivo

Evoluir o site pessoal em Next.js mantendo consistência com a stack e a arquitetura existentes, entregando:
1. **Painel Administrativo (`/admin`)** protegido por autenticação segura para editar dinamicamente os conteúdos do site pessoal (perfil, textos, links, projetos, contatos, navegação, rodapé e SEO) com persistência adequada à stack.
2. **Blog (`/blog` e `/blog/[slug]`)** com listagem filtrável (busca e tags), data de publicação, resumo, leitura em Markdown/MDX com syntax highlighting e CRUD completo no `/admin` (criar, editar, publicar/rascunho, capa, SEO e excluir).
3. **Currículo Dinâmico (`/curriculo`) e Exportação em PDF (`/curriculo.pdf`)** fiel ao design A4 de `/Users/caiodetz/Downloads/Currículo_Caio_Detz.pdf` (estrutura, tipografia, espaçamentos, cores e layout), 100% editável pelo `/admin` (formulário estruturado e/ou `.md` com frontmatter) e com geração dinâmica de PDF (`Content-Type: application/pdf`) a partir do HTML atual, com cache e invalidação ao salvar.
4. **Requisitos Técnicos:** validação de inputs, tratamento de erros, seeds iniciais preenchidos com os dados do PDF de referência, testes automatizados e documentação de variáveis de ambiente (`.env.example` e `README.md`).

---

## 2. Em que pé as coisas estão

A implementação principal está **praticamente concluída e auditada**, mas ainda **não finalizada** porque faltam correções pontuais para zerar falhas de regressão, avisos de build/lint e bugs menores de UI.

### Status atual das verificações
| Check | Comando | Resultado | Detalhes |
| --- | --- | --- | --- |
| Lint | `npm run lint` | **PASS** (1 warning) | 0 erros; 1 warning de `__dirname` não usado em `eslint.config.mjs` |
| Typecheck | `npx tsc --noEmit` | **PASS** | 0 erros de TypeScript |
| Build | `npm run build` | **PASS** (1 warning) | Compila todas as rotas; 1 warning Turbopack NFT em `src/lib/pdf/html.ts` |
| Testes | `npm test` | **FAIL (99/101)** | 5/6 arquivos passam (`schemas`, `auth`, `pdf-cache`, `storage`, `e2e-server`); **2 falhas em `tests/regression.test.ts`** |

### Estado por módulo
- **Autenticação e proteção de rotas (`/admin`, `/api/admin/*`):** implementado e passando nos testes (`src/proxy.ts`, cookie HMAC-SHA256 `cd_admin_session`, rate limiting por IP, fail-closed `503`/redirect quando variáveis não configuradas).
- **Persistência, validação e seeds (`content/`, `src/lib/`):** implementado e passando nos testes (Zod v4, escrita atômica, proteção contra path traversal, fallback via GitHub Contents API + `/tmp/caiodetz-content`, e `content/resume.md` 100% fiel ao texto do PDF de referência).
- **Site dinâmico e `/admin`:** funcional, mas com 2 bugs menores de UI (`SiteEditor.tsx` e `AdminDashboard.tsx`) e revalidação de layout incompleta em `PUT /api/admin/site`.
- **Blog (`/blog`, `/blog/[slug]`):** funcional, mas com falha de segurança em MDX (`<script>` e URLs perigosas não bloqueados) e `src/app/sitemap.xml` estático desatualizado.
- **Currículo (`/curriculo`) e PDF (`/curriculo.pdf`):** funcional (1 página A4, Tinos embutida, cache SHA-256, `ETag`/`304`, `?download=1`), mas com falha de CSS `@media print` no wrapper externo de `/curriculo` e warning de NFT no build.
- **Documentação (`.env.example`, `README.md`):** preenchida e consistente com a implementação.

---

## 3. Arquivos envolvidos

### Autenticação & Proxy
- `src/proxy.ts`
- `src/lib/auth.ts`
- `src/lib/auth-token.ts`
- `src/app/admin/login/page.tsx`
- `src/app/api/admin/login/route.ts`
- `src/app/api/admin/logout/route.ts`

### Persistência, Schemas & Conteúdo (Seeds)
- `src/lib/schemas.ts`
- `src/lib/storage/{errors,fs-utils,github,index,paths,posts,resume,site}.ts`
- `content/site.json`
- `content/resume.md`
- `content/posts/automacao-industrial-ao-desenvolvimento-web.mdx`
- `content/posts/notas-de-arquitetura-raspberry-esp32.mdx`

### Site Público & Painel Admin
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`
- `src/components/SiteHeader.tsx`, `src/components/Card/index.tsx`
- `src/app/admin/page.tsx`
- `src/components/admin/{AdminAlert,AdminDashboard,AdminLoginForm,BlogManager,ResumeEditor,SiteEditor}.tsx`
- `src/app/api/admin/{_utils,site/route,posts/route,posts/[slug]/route,resume/route}.ts`

### Blog
- `src/app/blog/page.tsx`
- `src/app/blog/[slug]/page.tsx`
- `src/app/sitemap.xml` (a ser substituído por `src/app/sitemap.ts`)

### Currículo & Geração de PDF
- `src/app/curriculo/page.tsx`, `src/app/curriculo/PrintButton.tsx`
- `src/app/curriculo.pdf/route.ts`
- `src/components/{ResumeView.tsx,resume-html.ts,resume-styles.ts}`
- `src/lib/pdf/{browser,cache,generator,html,index}.ts`

### Configuração, Testes & Documentação
- `package.json`, `package-lock.json`, `next.config.ts`, `tailwind.config.ts`, `eslint.config.mjs`, `.eslintrc.json`, `vitest.config.ts`, `.gitignore`
- `.env.example`, `README.md`
- `tests/{auth,e2e-server,pdf-cache,regression,schemas,storage}.test.ts`, `tests/helpers/test-env.ts`

---

## 4. O que mudou (em relação ao `HEAD` `4a18420`)

### Arquivos modificados (`M`)
- `package.json`: adicionadas dependências (`@fontsource/tinos`, `@sparticuz/chromium`, `gray-matter`, `lucide-react`, `next-mdx-remote`, `puppeteer-core`, `rehype-pretty-code`, `remark-gfm`, `shiki`, `zod`, `@tailwindcss/typography`, `vitest`) e atualizado Next.js (`16.2.6`) / React (`19.2.6`).
- `next.config.ts`, `tailwind.config.ts`, `.gitignore`: ajustes para tipografia/MDX, server external packages/Chromium e caches locais.
- `src/app/layout.tsx`, `src/app/page.tsx`, `src/app/globals.css`, `src/components/Card/index.tsx`: migrados de conteúdo estático para leitura dinâmica de `content/site.json`, header compartilhado e estilos `.prose` / print.
- `README.md`: documentada a nova arquitetura, env vars, seeds, Chromium local e deploy.

### Arquivos criados (`??`)
- `.env.example`, `package-lock.json`, `vitest.config.ts`
- `src/proxy.ts`
- `content/` (`site.json`, `resume.md`, `posts/*.mdx`)
- `src/app/admin/`, `src/app/api/admin/`, `src/app/blog/`, `src/app/curriculo/`, `src/app/curriculo.pdf/`
- `src/components/SiteHeader.tsx`, `src/components/ResumeView.tsx`, `src/components/resume-html.ts`, `src/components/resume-styles.ts`, `src/components/admin/*`
- `src/lib/` (`auth*.ts`, `schemas.ts`, `storage/*`, `pdf/*`)
- `tests/` (suíte completa com 6 arquivos de teste + helper)

### Arquivos removidos (`D`)
- `yarn.lock` (substituído por `package-lock.json` / `npm`).

---

## 5. O que deu errado e por quê

1. **Interrupção da execução anterior do `/teamwork` (cota 429):**
   - A primeira execução foi interrompida por `RESOURCE_EXHAUSTED` (HTTP 429) após escrever quase toda a implementação e os testes de regressão, antes de concluir as correções finais. A segunda execução fez a auditoria completa e foi interrompida a seu pedido antes de editar arquivos.

2. **Falha de teste #1 — Faixa cinza `#f3f4f6` na impressão de `/curriculo` (`tests/regression.test.ts:171`):**
   - **Causa:** `src/app/curriculo/page.tsx:30` envolve `.resume-screen-shell` em `<div className="min-h-screen bg-[#f3f4f6] text-[#24292e]">`. O `@media print` em `src/components/resume-styles.ts` reseta `.resume-screen-shell`, mas não reseta esse wrapper pai, que continua com `background-color: rgb(243, 244, 246)` e `min-height: 100vh`.

3. **Falha de teste #2 — Tag `<script>` bruta passa na validação e renderiza em `/blog/[slug]` (`tests/regression.test.ts:203`):**
   - **Causa:** `validateMdxContent` (`src/app/api/admin/_utils.ts`) e `MDXRemote` (`src/app/blog/[slug]/page.tsx`) dependem apenas de `blockJS: true` e `blockDangerousJS: true`. No MDX, `<script>window.__xssProbe=1;</script>` é parseado como `mdxJsxFlowElement` (`name: "script"`), não como expressão JS — passando pela validação e sendo renderizado no HTML final (o mesmo risco vale para `<iframe>`, atributos `on*`, spreads JSX e URLs `javascript:` / `data:text/html,...`).

4. **Warning de build (Turbopack NFT) em `src/lib/pdf/html.ts`:**
   - **Causa:** `path.join(process.cwd(), ..., fileName)` usa `fileName` dinâmico, fazendo o Turbopack traçar arquivos inesperados do projeto no NFT.

5. **Warning de lint em `eslint.config.mjs` + arquivo legado `.eslintrc.json`:**
   - **Causa:** `__dirname` foi declarado em `eslint.config.mjs:8` e nunca usado; `.eslintrc.json` sobrou da configuração antiga do ESLint.

6. **Problemas secundários encontrados na auditoria:**
   - **Perda de foco no `SiteEditor.tsx` (linhas 394 e 558):** usa `key={`${card.id}-${index}`}` e `key={`${project.id}-${index}`}`, fazendo o React remontar o `<input>` a cada tecla digitada no campo `id`.
   - **Perda de estado ao trocar abas no `AdminDashboard.tsx`:** desmonta as abas inativas, descartando edições/estado atualizado e voltando às props SSR iniciais.
   - **Revalidação parcial no `PUT /api/admin/site`:** chama apenas `revalidatePath("/")`, sem revalidar o layout compartilhado (`SiteHeader` e metadados em `/blog` e `/curriculo`).
   - **Sitemap estático obsoleto:** `src/app/sitemap.xml` é de 2024 e só lista `/`, sem incluir `/blog`, `/curriculo` e os posts publicados.
   - **Cache do PDF não considera mudanças no CSS:** `computePdfCacheKey` (`src/lib/pdf/cache.ts`) não inclui hash de `RESUME_CSS`.

---

## 6. Próximo passo

Executar as 4 etapas pontuais abaixo (nesta ordem) e validar tudo ao final:

1. **M1 — Segurança MDX no Blog + Sitemap Dinâmico**
   - Criar `src/lib/mdx-security.ts` com plugin rehype próprio (sem dependências transitivas) para rejeitar (`rehypeRejectUnsafeMdx` em `src/app/api/admin/_utils.ts` -> HTTP `400`) e sanitizar (`rehypeSanitizeMdx` em `src/app/blog/[slug]/page.tsx`, antes de `rehypePrettyCode`) tags perigosas (`script`, `iframe`, `object`, `embed`, `applet`, `base`, `meta`, `form`, `style`, `link`), atributos `on*`/`srcDoc`/spreads JSX e URLs fora da allowlist (`https:`, `http:`, `mailto:`, `tel:`, `/...`, `#...`, relativos), preservando blocos de código `<pre><code>`.
   - Remover `src/app/sitemap.xml` e criar `src/app/sitemap.ts` (`force-dynamic`) listando `/`, `/blog`, `/curriculo` e apenas posts publicados.

2. **M2 — CSS de impressão `/curriculo`, Cache/Build PDF, Revalidação e Lint**
   - Adicionar `.resume-page-wrapper` (`print:min-h-0 print:bg-white`) em `src/app/curriculo/page.tsx` e regra `@media print` em `src/components/resume-styles.ts`.
   - Incluir hash de `RESUME_CSS` em `computePdfCacheKey` (`src/lib/pdf/cache.ts`).
   - Trocar caminhos dinâmicos de fonte por literais estáticos em `src/lib/pdf/html.ts` (zerar warning NFT).
   - Adicionar `revalidatePath("/", "layout")` em `src/app/api/admin/site/route.ts`.
   - Limpar variáveis não usadas em `eslint.config.mjs` e remover `.eslintrc.json`.

3. **M3 — Estabilidade da UI do Admin**
   - Trocar `key={`${card.id}-${index}`}` / `key={`${project.id}-${index}`}` por `key={index}` em `src/components/admin/SiteEditor.tsx`.
   - Manter as 3 abas montadas com `block`/`hidden` em `src/components/admin/AdminDashboard.tsx`.

4. **M4 — Testes e Validação Final**
   - Adicionar `tests/mdx-security.test.ts` e cobrir os novos casos em `tests/regression.test.ts`.
   - Rodar a bateria completa (build antes dos testes, pois `e2e-server` e `regression` usam `.next/BUILD_ID`):
     ```bash
     npm run lint
     npx tsc --noEmit
     npm run build
     npm test
     ```
   - Fazer inspeção visual final de `/curriculo` (tela + `@media print` sem faixa cinza) e `/curriculo.pdf` comparando lado a lado com `/Users/caiodetz/Downloads/Currículo_Caio_Detz.pdf` (usando o Chromium local em `.cache/puppeteer/chrome/...` e `qlmanage`/`PDFKit` no macOS).
