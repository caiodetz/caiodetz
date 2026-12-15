import fs from "node:fs/promises";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OVERLAY_DIR,
  StorageConflictError,
  StorageNotFoundError,
  StorageReadOnlyError,
  StorageValidationError,
  TOMBSTONE_DIR,
  deletePost,
  getPostBySlug,
  listContentDirFiles,
  listPosts,
  normalizeRelPath,
  parseResumeMarkdown,
  readContentFile,
  readResume,
  readSiteContent,
  resolveWithinDir,
  savePost,
  serializeResumeMarkdown,
  writeContentFile,
  writeResumeMarkdown,
  writeResumeStructured,
  writeSiteContent,
} from "@/lib/storage";
import {
  captureEnv,
  createTempContentDir,
  makeValidBlogPost,
  makeValidResumeData,
  makeValidSiteContent,
  removeTempContentDir,
  restoreEnv,
  type EnvSnapshot,
} from "./helpers/test-env";

describe("Storage layer, seeds, path safety, CRUD, and EROFS/overlay behavior", () => {
  let envSnapshot: EnvSnapshot;
  let tempContentDir: string | null = null;

  beforeEach(async () => {
    envSnapshot = captureEnv();
    delete process.env.GITHUB_TOKEN;
    delete process.env.GITHUB_REPO;
    delete process.env.GITHUB_BRANCH;
    delete process.env.GITHUB_CONTENT_PATH;
    await fs.rm(OVERLAY_DIR, { recursive: true, force: true });
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    if (tempContentDir) {
      await removeTempContentDir(tempContentDir);
      tempContentDir = null;
    }
    await fs.rm(OVERLAY_DIR, { recursive: true, force: true });
    restoreEnv(envSnapshot);
  });

  describe("Repository seed verification (read-only against content/)", () => {
    it("verifies content/resume.md contains 100% of reference PDF data", async () => {
      process.env.CONTENT_DIR = path.join(process.cwd(), "content");
      const doc = await readResume();

      expect(doc.resume.name).toBe("CAIO DETZ");
      expect(doc.resume.objective).toBe(
        "Conquistar uma oportunidade como Front End Developer para desenvolver minhas habilidades e crescer junto com a empresa."
      );
      expect(doc.resume.contact).toEqual({
        phone: "6699327198",
        email: "caiodetz654@gmail.com",
        instagram: "https://www.instagram.com/caiodetz/",
        website: "https://caiodetz.com.br",
        linkedin: "https://www.linkedin.com/in/caiodetz/",
        address: "Rua São Pedro, nº 1210, Sorriso, 78891-014, MT",
      });
      expect(doc.resume.skills).toEqual([
        { name: "Boa comunicação", level: "Experiente" },
        { name: "Responsabilidade", level: "Experiente" },
        { name: "Organização", level: "Experiente" },
        { name: "Pontualidade", level: "Experiente" },
        { name: "Facilidade de aprendizado", level: "Experiente" },
      ]);
      expect(doc.resume.languages).toEqual([
        { name: "Inglês", level: "Conversacional" },
      ]);
      expect(doc.resume.experience).toHaveLength(2);
      expect(doc.resume.experience[0]).toMatchObject({
        role: "ANALISTA DE PROJETO",
        company: "JMC Automação Industrial.",
        period: "",
      });
      expect(doc.resume.experience[0].description).toContain("SCADA/IHM");
      expect(doc.resume.experience[0].description).toContain(
        "armazéns de grãos e algodoeiras"
      );
      expect(doc.resume.experience[1]).toMatchObject({
        role: "TECNICO EM ELETRONICA",
        company: "Rarus Tecnologia e Serviços.",
        period: "03/2025 - Atual",
      });
      expect(doc.resume.experience[1].description).toContain(
        "balanças e medidores de umidade"
      );
      expect(doc.resume.experience[1].description).toContain(
        "certificados de calibração"
      );
      expect(doc.resume.complementaryActivities?.title).toBe(
        "ATIVIDADES COMPLEMENTARES"
      );
      expect(doc.resume.complementaryActivities?.description).toContain("ESP32");
      expect(doc.resume.complementaryActivities?.description).toContain(
        "Minecraft e Hytale"
      );
      expect(doc.resume.education).toEqual([
        {
          title: "ENSINO MÉDIO - COMPLETO",
          institution:
            "Escola Estadual Militar Tiradentes Cabo Antônio Dilceu da Silva Amaral.",
          period: "01/2017 - 12/2022",
        },
        {
          title: "GRADUAÇÃO - ANALISE E DESENVOLVIMENTO DE SISTEMAS",
          institution: "Uninter.",
          period: "01/2023 - Atual",
        },
      ]);
      expect(doc.resume.qualifications?.title).toBe(
        "QUALIFICAÇÕES E CURSOS COMPLEMENTARES"
      );
      expect(doc.resume.qualifications?.description).toContain("autodidata");
      expect(doc.resume.qualifications?.description).toContain("open-source");
    });

    it("verifies content/site.json matches SPEC 5.1", async () => {
      process.env.CONTENT_DIR = path.join(process.cwd(), "content");
      const site = await readSiteContent();

      expect(site.profile).toEqual({
        name: "Caio Detz",
        tagline: "Programador at Sorriso, Brasil 🇧🇷",
        bio: "",
        avatarUrl: "/perfil.png",
        location: "Sorriso, MT — Brasil",
      });
      expect(site.navigation).toEqual({
        showBlogLink: true,
        showResumeLink: true,
        blogLabel: "Blog",
        resumeLabel: "Currículo",
      });
      expect(site.cards.map((c) => c.id)).toEqual([
        "whatsapp",
        "github",
        "instagram",
        "linkedin",
      ]);
      expect(site.projects).toEqual([]);
      expect(site.footerText).toBe(
        "© 2024 Caio Detz. Todos os direitos reservados."
      );
      expect(site.seo.keywords).toContain("Caio Detz");
      expect(site.seo.ogImage).toBe("https://caiodetz.com.br/perfil.webp");
    });

    it("verifies content/posts/ has at least 1 published and 1 draft post", async () => {
      process.env.CONTENT_DIR = path.join(process.cwd(), "content");
      const publishedOnly = await listPosts({ includeDrafts: false });
      const allPosts = await listPosts({ includeDrafts: true });

      expect(publishedOnly.length).toBeGreaterThanOrEqual(1);
      expect(publishedOnly.every((p) => p.status === "published")).toBe(true);
      expect(allPosts.length).toBeGreaterThanOrEqual(2);
      expect(allPosts.some((p) => p.status === "draft")).toBe(true);
    });
  });

  describe("Path traversal rejection", () => {
    it.each([
      "../etc/passwd",
      "posts/../../secret.mdx",
      "..\\windows\\system32",
      "/etc/passwd",
      "./resume.md",
      "posts//slug.mdx",
      "posts/bad\0slug.mdx",
      "",
    ])("rejects unsafe relative path %j with StorageValidationError", (bad) => {
      expect(() => normalizeRelPath(bad)).toThrow(StorageValidationError);
      expect(() => resolveWithinDir("/tmp/base", bad)).toThrow(
        StorageValidationError
      );
    });
  });

  describe("Isolated CRUD in temp CONTENT_DIR", () => {
    beforeEach(async () => {
      tempContentDir = await createTempContentDir(true);
      process.env.CONTENT_DIR = tempContentDir;
    });

    it("lists published vs draft posts accurately and sorts descending by publishedAt", async () => {
      await savePost(
        makeValidBlogPost({
          slug: "novo-publicado",
          title: "Novo Publicado",
          status: "published",
          publishedAt: "2026-04-01",
        }),
        { mode: "create" }
      );
      await savePost(
        makeValidBlogPost({
          slug: "novo-rascunho",
          title: "Novo Rascunho",
          status: "draft",
          publishedAt: "2026-04-05",
        }),
        { mode: "create" }
      );

      const publicList = await listPosts({ includeDrafts: false });
      expect(publicList.some((p) => p.slug === "novo-rascunho")).toBe(false);
      expect(publicList[0]?.slug).toBe("novo-publicado");

      const adminList = await listPosts({ includeDrafts: true });
      expect(adminList.some((p) => p.slug === "novo-rascunho")).toBe(true);
      expect(adminList[0]?.slug).toBe("novo-rascunho");
    });

    it("handles savePost create, conflict (409), upsert, rename, and deletePost", async () => {
      const post = makeValidBlogPost({
        slug: "primeiro-post",
        title: "Primeiro Post",
      });
      await savePost(post, { mode: "create" });

      // Duplicate create -> 409 conflict
      await expect(savePost(post, { mode: "create" })).rejects.toBeInstanceOf(
        StorageConflictError
      );

      // Upsert updates existing
      await savePost(
        { ...post, title: "Primeiro Post Atualizado" },
        { mode: "upsert" }
      );
      const updated = await getPostBySlug("primeiro-post");
      expect(updated?.title).toBe("Primeiro Post Atualizado");

      // Rename to existing slug -> 409 conflict
      await savePost(makeValidBlogPost({ slug: "outro-post" }), {
        mode: "create",
      });
      await expect(
        savePost(
          makeValidBlogPost({ slug: "outro-post" }),
          { previousSlug: "primeiro-post" }
        )
      ).rejects.toBeInstanceOf(StorageConflictError);

      // Rename to fresh slug -> creates new file and removes old file
      await savePost(
        makeValidBlogPost({
          slug: "post-renomeado",
          title: "Post Renomeado",
        }),
        { previousSlug: "primeiro-post" }
      );
      expect(await getPostBySlug("primeiro-post")).toBeNull();
      expect((await getPostBySlug("post-renomeado"))?.title).toBe(
        "Post Renomeado"
      );

      // Delete removes post and second delete throws 404
      await deletePost("post-renomeado");
      expect(await getPostBySlug("post-renomeado")).toBeNull();
      await expect(deletePost("post-renomeado")).rejects.toBeInstanceOf(
        StorageNotFoundError
      );
    });

    it("writes and reads site.json cleanly", async () => {
      const updated = makeValidSiteContent({ footerText: "© 2026 Caio." });
      await writeSiteContent(updated);
      const readBack = await readSiteContent();
      expect(readBack.footerText).toBe("© 2026 Caio.");
    });

    it("parseResumeMarkdown rejects malformed YAML, missing frontmatter, and invalid fields", async () => {
      expect(() => parseResumeMarkdown("")).toThrow(StorageValidationError);
      expect(() => parseResumeMarkdown("# Sem frontmatter")).toThrow(
        StorageValidationError
      );
      expect(() =>
        parseResumeMarkdown("---\nname: \"unclosed quote\n---\n")
      ).toThrow(StorageValidationError);
      expect(() =>
        parseResumeMarkdown("---\nname: Caio\n---\n")
      ).toThrow(StorageValidationError);

      // Round-trip structured -> markdown -> structured
      const resume = makeValidResumeData({ name: "CAIO DETZ EDITADO" });
      const written = await writeResumeStructured(resume);
      expect(written.resume.name).toBe("CAIO DETZ EDITADO");

      const rawMd = serializeResumeMarkdown(resume);
      const writtenMd = await writeResumeMarkdown(rawMd);
      expect(writtenMd.hash).toBe(written.hash);
    });
  });

  describe("Read-only EROFS fallback & GitHub + /tmp overlay tombstones", () => {
    beforeEach(async () => {
      tempContentDir = await createTempContentDir(true);
      process.env.CONTENT_DIR = tempContentDir;
    });

    function mockReadOnlyContentDirWrites(contentDir: string) {
      const resolvedDir = path.resolve(contentDir);
      const origWriteFile = fs.writeFile.bind(fs);
      const origUnlink = fs.unlink.bind(fs);

      vi.spyOn(fs, "writeFile").mockImplementation(async (filePath, ...rest) => {
        if (typeof filePath === "string" && filePath.startsWith(resolvedDir + path.sep)) {
          const err = new Error("EROFS: read-only file system") as NodeJS.ErrnoException;
          err.code = "EROFS";
          throw err;
        }
        return origWriteFile(filePath, ...rest);
      });

      vi.spyOn(fs, "unlink").mockImplementation(async (filePath) => {
        if (typeof filePath === "string" && filePath.startsWith(resolvedDir + path.sep)) {
          const err = new Error("EROFS: read-only file system") as NodeJS.ErrnoException;
          err.code = "EROFS";
          throw err;
        }
        return origUnlink(filePath);
      });
    }

    it("throws StorageReadOnlyError (503) on EROFS when GitHub sync is not configured", async () => {
      mockReadOnlyContentDirWrites(tempContentDir!);

      let caught: unknown;
      try {
        await writeSiteContent(makeValidSiteContent());
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(StorageReadOnlyError);
      expect((caught as StorageReadOnlyError).status).toBe(503);
      expect((caught as StorageReadOnlyError).code).toBe(
        "READ_ONLY_FILESYSTEM"
      );

      await expect(
        deletePost("automacao-industrial-ao-desenvolvimento-web")
      ).rejects.toBeInstanceOf(StorageReadOnlyError);
    });

    it("uses GitHub Contents API + /tmp overlay + .deleted tombstones on EROFS when configured", async () => {
      process.env.GITHUB_TOKEN = "ghp_test_token";
      process.env.GITHUB_REPO = "caiodetz/web";
      process.env.GITHUB_BRANCH = "main";

      mockReadOnlyContentDirWrites(tempContentDir!);

      const fetchCalls: Array<{ url: string; method: string }> = [];
      vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
        const url = typeof input === "string" ? input : input.toString();
        const method = init?.method ?? "GET";
        fetchCalls.push({ url, method });

        if (method === "GET") {
          return new Response(JSON.stringify({ sha: "abc123sha" }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }
        return new Response(JSON.stringify({ content: { sha: "newsha" } }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      });

      // 1. Write new post -> writes to overlay & commits via GitHub API
      await savePost(
        makeValidBlogPost({
          slug: "overlay-post",
          title: "Overlay Post",
          status: "published",
        }),
        { mode: "create" }
      );

      expect(
        fetchCalls.some(
          (c) =>
            c.method === "PUT" &&
            c.url.includes("/contents/web/content/posts/overlay-post.mdx")
        )
      ).toBe(true);
      expect(await readContentFile("posts/overlay-post.mdx")).toContain(
        "Overlay Post"
      );
      expect(await listContentDirFiles("posts", ".mdx")).toContain(
        "overlay-post.mdx"
      );

      // 2. Delete seeded post that exists in read-only CONTENT_DIR -> creates .deleted tombstone
      await deletePost("automacao-industrial-ao-desenvolvimento-web");

      expect(
        fetchCalls.some(
          (c) =>
            c.method === "DELETE" &&
            c.url.includes(
              "/contents/web/content/posts/automacao-industrial-ao-desenvolvimento-web.mdx"
            )
        )
      ).toBe(true);
      expect(
        await readContentFile(
          "posts/automacao-industrial-ao-desenvolvimento-web.mdx"
        )
      ).toBeNull();
      const postFiles = await listContentDirFiles("posts", ".mdx");
      expect(postFiles).not.toContain(
        "automacao-industrial-ao-desenvolvimento-web.mdx"
      );
      const tombstoneExists = await fs
        .access(
          path.join(
            TOMBSTONE_DIR,
            "posts/automacao-industrial-ao-desenvolvimento-web.mdx"
          )
        )
        .then(() => true)
        .catch(() => false);
      expect(tombstoneExists).toBe(true);

      // 3. Re-creating the deleted slug clears the tombstone and restores visibility
      await writeContentFile(
        "posts/automacao-industrial-ao-desenvolvimento-web.mdx",
        "restored",
        "restore"
      );
      expect(
        await readContentFile(
          "posts/automacao-industrial-ao-desenvolvimento-web.mdx"
        )
      ).toBe("restored");
      expect(await listContentDirFiles("posts", ".mdx")).toContain(
        "automacao-industrial-ao-desenvolvimento-web.mdx"
      );
    });
  });
});
