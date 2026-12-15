import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createTempContentDir,
  makeValidBlogPost,
  makeValidResumeData,
  makeValidSiteContent,
  removeTempContentDir,
} from "./helpers/test-env";
import { serializeResumeMarkdown } from "@/lib/storage";

const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "e2e-test-password-123";
const ADMIN_SESSION_SECRET = "e2e-test-session-secret-0123456789abcdef";

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Failed to allocate port")));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForServerReady(
  baseUrl: string,
  child: ChildProcess,
  logs: string[],
  timeoutMs = 30_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Next.js server exited prematurely with code ${child.exitCode}:\n${logs.join("")}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/`, { redirect: "manual" });
      if (res.status >= 200 && res.status < 500) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(
    `Timed out waiting for Next.js server at ${baseUrl}:\n${logs.join("")}`
  );
}

function extractSessionCookie(res: Response): string | null {
  const setCookie = res.headers.get("set-cookie");
  if (!setCookie) return null;
  const match = /cd_admin_session=([^;]+)/.exec(setCookie);
  return match ? `cd_admin_session=${match[1]}` : null;
}

describe("Live next start end-to-end integration tests", () => {
  let tempContentDir = "";
  let isolatedTmpDir = "";
  let baseUrl = "";
  let serverProc: ChildProcess | null = null;
  const serverLogs: string[] = [];
  let sessionCookie = "";

  beforeAll(async () => {
    const buildIdPath = path.join(process.cwd(), ".next/BUILD_ID");
    await fs.access(buildIdPath).catch(() => {
      throw new Error(
        "Missing .next/BUILD_ID. Run `npm run build` before running live e2e tests."
      );
    });

    tempContentDir = await createTempContentDir(true);
    isolatedTmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cd-e2e-tmp-"));
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    const nextBin = path.join(process.cwd(), "node_modules/next/dist/bin/next");
    serverProc = spawn(
      process.execPath,
      [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: "production",
          TMPDIR: isolatedTmpDir,
          CONTENT_DIR: tempContentDir,
          ADMIN_USERNAME,
          ADMIN_PASSWORD,
          ADMIN_SESSION_SECRET,
          NEXT_PUBLIC_SITE_URL: baseUrl,
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );

    serverProc.stdout?.on("data", (chunk: Buffer) => {
      serverLogs.push(chunk.toString("utf8"));
    });
    serverProc.stderr?.on("data", (chunk: Buffer) => {
      serverLogs.push(chunk.toString("utf8"));
    });

    await waitForServerReady(baseUrl, serverProc, serverLogs);
  }, 45_000);

  afterAll(async () => {
    if (serverProc && serverProc.exitCode === null) {
      serverProc.kill("SIGTERM");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          if (serverProc && serverProc.exitCode === null) {
            serverProc.kill("SIGKILL");
          }
          resolve();
        }, 5_000);
        serverProc?.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    if (tempContentDir) {
      await removeTempContentDir(tempContentDir);
    }
    if (isolatedTmpDir) {
      await fs.rm(isolatedTmpDir, { recursive: true, force: true });
    }
  }, 15_000);

  it("blocks unauthenticated requests to /admin and /api/admin/** without leaking data", async () => {
    const adminPage = await fetch(`${baseUrl}/admin`, { redirect: "manual" });
    expect(adminPage.status).toBe(307);
    expect(adminPage.headers.get("location")).toContain("/admin/login");

    for (const [method, endpoint] of [
      ["GET", "/api/admin/site"],
      ["PUT", "/api/admin/site"],
      ["GET", "/api/admin/posts"],
      ["POST", "/api/admin/posts"],
      ["GET", "/api/admin/resume"],
      ["PUT", "/api/admin/resume"],
    ] as const) {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        method,
        headers:
          method === "GET" ? undefined : { "Content-Type": "application/json" },
        body: method === "GET" ? undefined : "{}",
      });
      expect(res.status).toBe(401);
      const bodyText = await res.text();
      expect(bodyText).not.toContain("caiodetz654@gmail.com");
      expect(bodyText).not.toContain("SCADA");
    }
  });

  it("authenticates via POST /api/admin/login and rejects wrong credentials or malformed payloads", async () => {
    const badLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: ADMIN_USERNAME, password: "wrong" }),
    });
    expect(badLogin.status).toBe(401);
    expect(extractSessionCookie(badLogin)).toBeNull();

    const goodLogin = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: ADMIN_USERNAME,
        password: ADMIN_PASSWORD,
      }),
    });
    expect(goodLogin.status).toBe(200);
    await expect(goodLogin.json()).resolves.toEqual({ ok: true });
    const cookie = extractSessionCookie(goodLogin);
    expect(cookie).toBeTruthy();
    sessionCookie = cookie!;

    // Structured 400 validation checks on admin endpoints
    const badJsonSite = await fetch(`${baseUrl}/api/admin/site`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: "{not-json",
    });
    expect(badJsonSite.status).toBe(400);

    const badSitePayload = await fetch(`${baseUrl}/api/admin/site`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(
        makeValidSiteContent({
          cards: [
            {
              id: "xss",
              title: "Bad",
              description: "XSS",
              href: "javascript:alert(1)",
              external: true,
              visible: true,
            },
          ],
        })
      ),
    });
    expect(badSitePayload.status).toBe(400);
    const badSiteJson = (await badSitePayload.json()) as {
      error: string;
      issues?: Array<{ path: string; message: string }>;
    };
    expect(badSiteJson.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "cards.0.href" }),
      ])
    );

    const badMdxPost = await fetch(`${baseUrl}/api/admin/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(
        makeValidBlogPost({
          slug: "mdx-quebrado",
          content: "# Titulo\n\n<UnclosedComponent",
        })
      ),
    });
    expect(badMdxPost.status).toBe(400);
    const badMdxJson = (await badMdxPost.json()) as {
      error: string;
      issues?: Array<{ path: string; message: string }>;
    };
    expect(badMdxJson.issues?.[0]?.path).toBe("content");

    const badResumeYaml = await fetch(`${baseUrl}/api/admin/resume`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify({
        mode: "markdown",
        markdown: '---\nname: "unclosed\n---\n',
      }),
    });
    expect(badResumeYaml.status).toBe(400);
    const badResumeJson = (await badResumeYaml.json()) as {
      error: string;
      issues?: Array<{ path: string; message: string }>;
    };
    expect(badResumeJson.error).toBeTruthy();
    expect(badResumeJson.issues?.length).toBeGreaterThan(0);
  });

  it("persists PUT /api/admin/site to temp CONTENT_DIR and reflects immediately on GET /", async () => {
    const updatedSite = makeValidSiteContent({
      profile: {
        name: "Caio Detz",
        tagline: "Tagline Atualizada E2E",
        bio: "Bio dinâmica visível na home.",
        avatarUrl: "/perfil.png",
        location: "Sorriso, MT",
      },
      projects: [
        {
          id: "proj-e2e",
          name: "Projeto E2E Integrado",
          description: "Renderizado dinamicamente após PUT /api/admin/site.",
          href: "https://github.com/caiodetz/web",
          tags: ["Next.js", "TypeScript"],
          visible: true,
        },
      ],
      footerText: "© 2026 Caio Detz E2E.",
    });

    const putRes = await fetch(`${baseUrl}/api/admin/site`, {
      method: "PUT",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(updatedSite),
    });
    expect(putRes.status).toBe(200);

    const diskRaw = await fs.readFile(
      path.join(tempContentDir, "site.json"),
      "utf8"
    );
    expect(diskRaw).toContain("Tagline Atualizada E2E");

    const homeRes = await fetch(`${baseUrl}/`);
    expect(homeRes.status).toBe(200);
    const homeHtml = await homeRes.text();
    expect(homeHtml).toContain("Tagline Atualizada E2E");
    expect(homeHtml).toContain("Bio dinâmica visível na home.");
    expect(homeHtml).toContain("Projeto E2E Integrado");
    expect(homeHtml).toContain("© 2026 Caio Detz E2E.");
  });

  it("enforces draft isolation, search/tag filters, MDX highlighting, SEO tags, and full Blog CRUD", async () => {
    // 1. Seeded published post visible, seeded draft hidden
    const blogRes = await fetch(`${baseUrl}/blog`);
    expect(blogRes.status).toBe(200);
    const blogHtml = await blogRes.text();
    expect(blogHtml).toContain(
      "Da Automação Industrial ao Desenvolvimento Web com TypeScript"
    );
    expect(blogHtml).not.toContain(
      "Notas de Arquitetura: Monitoramento com ESP32 e Docker"
    );

    const draftRes = await fetch(
      `${baseUrl}/blog/notas-de-arquitetura-raspberry-esp32`
    );
    expect(draftRes.status).toBe(404);

    // 2. Search and tag filtering
    const qMatch = await fetch(`${baseUrl}/blog?q=SCADA`);
    expect(await qMatch.text()).toContain("automacao-industrial-ao-desenvolvimento-web");

    const qEmpty = await fetch(`${baseUrl}/blog?q=termo-inexistente-xyz`);
    expect(await qEmpty.text()).toContain(
      "Nenhum artigo publicado corresponde aos filtros selecionados."
    );

    const tagMatch = await fetch(`${baseUrl}/blog?tag=TypeScript`);
    expect(await tagMatch.text()).toContain(
      "Da Automação Industrial ao Desenvolvimento Web com TypeScript"
    );

    // 3. Published post renders MDX + rehype-pretty-code + SEO tags
    const postRes = await fetch(
      `${baseUrl}/blog/automacao-industrial-ao-desenvolvimento-web`
    );
    expect(postRes.status).toBe(200);
    const postHtml = await postRes.text();
    expect(postHtml).toContain("data-rehype-pretty-code-figure");
    expect(postHtml).toContain("<pre");
    expect(postHtml).toContain("<code");
    expect(postHtml).toContain("<title>Da Automação Industrial ao Desenvolvimento Web com TypeScript</title>");
    expect(postHtml).toContain('name="description"');
    expect(postHtml).toContain('property="og:title"');

    // 4. Create draft via API -> hidden on /blog and 404 on /blog/[slug]
    const createdPost = makeValidBlogPost({
      slug: "artigo-e2e-rascunho",
      title: "Artigo E2E em Rascunho",
      summary: "Resumo inicial E2E",
      status: "draft",
      tags: ["E2E", "Vitest"],
      content: "## Seção E2E\n\n```ts\nconst answer: number = 42;\n```\n",
    });

    const createRes = await fetch(`${baseUrl}/api/admin/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Cookie: sessionCookie,
      },
      body: JSON.stringify(createdPost),
    });
    expect(createRes.status).toBe(201);

    await fs.access(
      path.join(tempContentDir, "posts/artigo-e2e-rascunho.mdx")
    );
    expect(await (await fetch(`${baseUrl}/blog`)).text()).not.toContain(
      "Artigo E2E em Rascunho"
    );
    expect(
      (await fetch(`${baseUrl}/blog/artigo-e2e-rascunho`)).status
    ).toBe(404);

    // 5. Publish + rename slug via PUT
    const renamedPost = {
      ...createdPost,
      slug: "artigo-e2e-publicado",
      title: "Artigo E2E Publicado",
      status: "published" as const,
      seo: {
        title: "SEO Artigo E2E",
        description: "Descrição SEO do artigo E2E",
      },
    };
    const updateRes = await fetch(
      `${baseUrl}/api/admin/posts/artigo-e2e-rascunho`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify(renamedPost),
      }
    );
    expect(updateRes.status).toBe(200);

    await expect(
      fs.access(path.join(tempContentDir, "posts/artigo-e2e-rascunho.mdx"))
    ).rejects.toThrow();
    await fs.access(
      path.join(tempContentDir, "posts/artigo-e2e-publicado.mdx")
    );

    const publishedBlogHtml = await (await fetch(`${baseUrl}/blog`)).text();
    expect(publishedBlogHtml).toContain("Artigo E2E Publicado");

    const publishedPage = await fetch(`${baseUrl}/blog/artigo-e2e-publicado`);
    expect(publishedPage.status).toBe(200);
    const publishedPageHtml = await publishedPage.text();
    expect(publishedPageHtml).toContain("SEO Artigo E2E");
    expect(publishedPageHtml).toContain("data-rehype-pretty-code-figure");

    // 6. Delete post -> removed from disk & /blog
    const deleteRes = await fetch(
      `${baseUrl}/api/admin/posts/artigo-e2e-publicado`,
      {
        method: "DELETE",
        headers: { Cookie: sessionCookie },
      }
    );
    expect(deleteRes.status).toBe(200);
    expect(
      (await fetch(`${baseUrl}/blog/artigo-e2e-publicado`)).status
    ).toBe(404);
  });

  it(
    "supports dual-mode resume editing and PDF generation with X-PDF-Cache HIT/MISS & invalidation",
    async () => {
      // 1. Seeded /curriculo renders
      const initialHtmlRes = await fetch(`${baseUrl}/curriculo`);
      expect(initialHtmlRes.status).toBe(200);
      expect(await initialHtmlRes.text()).toContain("CAIO DETZ");

      // 2. First /curriculo.pdf -> MISS
      const pdfMissRes = await fetch(`${baseUrl}/curriculo.pdf`);
      expect(pdfMissRes.status).toBe(200);
      expect(pdfMissRes.headers.get("content-type")).toBe("application/pdf");
      expect(pdfMissRes.headers.get("content-disposition")).toBe(
        'inline; filename="Caio_Detz_Curriculo.pdf"'
      );
      expect(pdfMissRes.headers.get("x-pdf-cache")).toBe("MISS");
      const firstEtag = pdfMissRes.headers.get("etag");
      expect(firstEtag).toBeTruthy();

      const firstPdfBytes = Buffer.from(await pdfMissRes.arrayBuffer());
      expect(firstPdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");
      expect(firstPdfBytes.length).toBeGreaterThan(10_000);

      // 3. Second /curriculo.pdf -> HIT + ETag 304 + ?download=1
      const pdfHitRes = await fetch(`${baseUrl}/curriculo.pdf`);
      expect(pdfHitRes.status).toBe(200);
      expect(pdfHitRes.headers.get("x-pdf-cache")).toBe("HIT");
      expect(pdfHitRes.headers.get("etag")).toBe(firstEtag);

      const notModifiedRes = await fetch(`${baseUrl}/curriculo.pdf`, {
        headers: { "If-None-Match": firstEtag! },
      });
      expect(notModifiedRes.status).toBe(304);

      const downloadRes = await fetch(`${baseUrl}/curriculo.pdf?download=1`);
      expect(downloadRes.status).toBe(200);
      expect(downloadRes.headers.get("content-disposition")).toBe(
        'attachment; filename="Caio_Detz_Curriculo.pdf"'
      );

      // 4. Structured PUT /api/admin/resume -> updates /curriculo & invalidates PDF cache
      const structuredData = makeValidResumeData({
        name: "CAIO DETZ ESTRUTURADO",
        objective: "Objetivo atualizado via modo estruturado.",
      });
      const putStructured = await fetch(`${baseUrl}/api/admin/resume`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ mode: "structured", data: structuredData }),
      });
      expect(putStructured.status).toBe(200);

      const updatedPageHtml = await (await fetch(`${baseUrl}/curriculo`)).text();
      expect(updatedPageHtml).toContain("CAIO DETZ ESTRUTURADO");
      expect(updatedPageHtml).toContain(
        "Objetivo atualizado via modo estruturado."
      );

      const pdfAfterStructured = await fetch(`${baseUrl}/curriculo.pdf`);
      expect(pdfAfterStructured.status).toBe(200);
      expect(pdfAfterStructured.headers.get("x-pdf-cache")).toBe("MISS");
      const secondEtag = pdfAfterStructured.headers.get("etag");
      expect(secondEtag).not.toBe(firstEtag);
      const secondPdfBytes = Buffer.from(await pdfAfterStructured.arrayBuffer());
      expect(secondPdfBytes.subarray(0, 5).toString("ascii")).toBe("%PDF-");

      // Subsequent request hits cache
      const pdfHitAfterStructured = await fetch(`${baseUrl}/curriculo.pdf`);
      expect(pdfHitAfterStructured.headers.get("x-pdf-cache")).toBe("HIT");

      // 5. Markdown PUT /api/admin/resume -> updates /curriculo & invalidates PDF cache again
      const markdownPayload = serializeResumeMarkdown(
        makeValidResumeData({
          name: "CAIO DETZ MARKDOWN",
          objective: "Objetivo atualizado via editor Markdown.",
        })
      );
      const putMarkdown = await fetch(`${baseUrl}/api/admin/resume`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Cookie: sessionCookie,
        },
        body: JSON.stringify({ mode: "markdown", markdown: markdownPayload }),
      });
      expect(putMarkdown.status).toBe(200);

      const mdPageHtml = await (await fetch(`${baseUrl}/curriculo`)).text();
      expect(mdPageHtml).toContain("CAIO DETZ MARKDOWN");

      const pdfAfterMarkdown = await fetch(`${baseUrl}/curriculo.pdf`);
      expect(pdfAfterMarkdown.status).toBe(200);
      expect(pdfAfterMarkdown.headers.get("x-pdf-cache")).toBe("MISS");
      expect(pdfAfterMarkdown.headers.get("etag")).not.toBe(secondEtag);
    },
    60_000
  );

  it("clears session cookie on POST /api/admin/logout", async () => {
    const logoutRes = await fetch(`${baseUrl}/api/admin/logout`, {
      method: "POST",
      headers: { Cookie: sessionCookie },
    });
    expect(logoutRes.status).toBe(200);
    const setCookie = logoutRes.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("cd_admin_session=;");
    expect(setCookie).toContain("Max-Age=0");
  });
});
