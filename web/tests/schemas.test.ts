import { describe, expect, it } from "vitest";
import {
  BlogPostFrontmatterSchema,
  BlogPostSchema,
  ResumeSchema,
  SafeHttpUrlOrEmptySchema,
  SafeUrlOrPathSchema,
  SafeUrlSchema,
  SiteContentSchema,
  SlugSchema,
  formatZodIssues,
  isValidIsoCalendarDate,
} from "@/lib/schemas";
import {
  makeValidBlogPost,
  makeValidResumeData,
  makeValidSiteContent,
} from "./helpers/test-env";

describe("URL validation schemas", () => {
  it.each([
    "https://caiodetz.com.br",
    "http://localhost:3000/admin",
    "mailto:caiodetz654@gmail.com",
    "tel:+5566999327198",
    "/blog",
    "/curriculo",
    "/posts/meu-artigo?preview=1",
  ])("SafeUrlSchema accepts safe URL or root-relative path: %s", (value) => {
    const result = SafeUrlSchema.safeParse(value);
    expect(result.success).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "  JAVASCRIPT:alert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "//evil.com/phish",
    "/\\evil.com",
    "/bad\npath",
    "ftp://files.example.com/file.txt",
    "mailto:",
    "tel:",
    "",
    "   ",
    "relative-without-slash",
  ])("SafeUrlSchema rejects unsafe or malformed URL: %j", (value) => {
    const result = SafeUrlSchema.safeParse(value);
    expect(result.success).toBe(false);
  });

  it("SafeUrlOrPathSchema allows http(s) and /path, and rejects mailto/tel/protocol-relative/xss", () => {
    expect(SafeUrlOrPathSchema.safeParse("https://caiodetz.com.br/a.png").success).toBe(true);
    expect(SafeUrlOrPathSchema.safeParse("http://localhost:3000/perfil.png").success).toBe(true);
    expect(SafeUrlOrPathSchema.safeParse("/perfil.png").success).toBe(true);

    expect(SafeUrlOrPathSchema.safeParse("mailto:a@b.com").success).toBe(false);
    expect(SafeUrlOrPathSchema.safeParse("tel:+551199999999").success).toBe(false);
    expect(SafeUrlOrPathSchema.safeParse("//evil.com/img.png").success).toBe(false);
    expect(SafeUrlOrPathSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(SafeUrlOrPathSchema.safeParse("data:image/png;base64,abc").success).toBe(false);
  });

  it("SafeHttpUrlOrEmptySchema allows empty string and http(s) URLs only", () => {
    expect(SafeHttpUrlOrEmptySchema.safeParse("").success).toBe(true);
    expect(SafeHttpUrlOrEmptySchema.safeParse("   ").data).toBe("");
    expect(SafeHttpUrlOrEmptySchema.safeParse("https://linkedin.com/in/caiodetz").success).toBe(true);
    expect(SafeHttpUrlOrEmptySchema.safeParse("/relative").success).toBe(false);
    expect(SafeHttpUrlOrEmptySchema.safeParse("javascript:alert(1)").success).toBe(false);
  });
});

describe("SlugSchema and BlogPostFrontmatterSchema", () => {
  it.each(["a", "hello-world", "nextjs-16-guia-2026", "v1"])(
    "SlugSchema accepts valid slug %s",
    (slug) => {
      expect(SlugSchema.safeParse(slug).success).toBe(true);
    }
  );

  it.each([
    "",
    "UpperCase",
    "hello_world",
    "hello--world",
    "-leading",
    "trailing-",
    "nested/path",
    "../etc/passwd",
    "a".repeat(101),
  ])("SlugSchema rejects invalid slug %j", (slug) => {
    expect(SlugSchema.safeParse(slug).success).toBe(false);
  });

  it.each([
    ["2026-03-10", true],
    ["2024-02-29", true],
    ["2026-03-10T14:30:00Z", true],
    ["2026-03-10T14:30:00.123-03:00", true],
    ["2025-02-30", false],
    ["2025-02-29", false],
    ["2025-04-31", false],
    ["2025-13-01", false],
    ["2025-00-10", false],
    ["2025-03-10T25:00:00Z", false],
    ["10/03/2026", false],
    ["invalid-date", false],
  ])("isValidIsoCalendarDate(%j) === %s", (value, expected) => {
    expect(isValidIsoCalendarDate(value)).toBe(expected);
  });

  it("rejects impossible calendar dates like 2025-02-30 in publishedAt and updatedAt", () => {
    const badPublished = BlogPostFrontmatterSchema.safeParse({
      title: "Post",
      slug: "post",
      summary: "Resumo",
      status: "published",
      publishedAt: "2025-02-30",
    });
    expect(badPublished.success).toBe(false);

    const badUpdated = BlogPostFrontmatterSchema.safeParse({
      title: "Post",
      slug: "post",
      summary: "Resumo",
      status: "published",
      publishedAt: "2025-02-28",
      updatedAt: "2025-02-30",
    });
    expect(badUpdated.success).toBe(false);
  });

  it("trims tags, drops empty tags, normalizes empty coverImage to undefined, and parses Date objects", () => {
    const parsed = BlogPostFrontmatterSchema.parse({
      title: "  Meu Post  ",
      slug: "meu-post",
      summary: "  Resumo curto  ",
      status: "draft",
      publishedAt: new Date("2026-03-10T00:00:00.000Z"),
      updatedAt: "   ",
      tags: ["  Next.js ", "", "   ", "TypeScript\t"],
      coverImage: "   ",
      seo: {
        title: " ",
        keywords: [" react ", ""],
      },
    });

    expect(parsed.title).toBe("Meu Post");
    expect(parsed.publishedAt).toBe("2026-03-10T00:00:00.000Z");
    expect(parsed.updatedAt).toBeUndefined();
    expect(parsed.tags).toEqual(["Next.js", "TypeScript"]);
    expect(parsed.coverImage).toBeUndefined();
    expect(parsed.seo.title).toBeUndefined();
    expect(parsed.seo.keywords).toEqual(["react"]);
  });

  it("BlogPostSchema rejects blank markdown body and unsafe coverImage/seo URLs", () => {
    const blankBody = BlogPostSchema.safeParse(
      makeValidBlogPost({ content: "   \n\t  " })
    );
    expect(blankBody.success).toBe(false);

    const unsafeCover = BlogPostSchema.safeParse(
      makeValidBlogPost({ coverImage: "javascript:alert(1)" })
    );
    expect(unsafeCover.success).toBe(false);

    const unsafeCanonical = BlogPostSchema.safeParse(
      makeValidBlogPost({
        seo: { canonicalUrl: "//evil.com/post" },
      })
    );
    expect(unsafeCanonical.success).toBe(false);
  });
});

describe("ResumeSchema, SiteContentSchema, and formatZodIssues", () => {
  it("validates complete SiteContentSchema and rejects invalid nested fields", () => {
    const valid = makeValidSiteContent({
      projects: [
        {
          id: "p1",
          name: "Projeto 1",
          description: "Descrição",
          href: "https://github.com/caiodetz/web",
          tags: ["Next.js"],
          visible: true,
        },
      ],
    });
    expect(SiteContentSchema.safeParse(valid).success).toBe(true);

    const invalid = makeValidSiteContent({
      cards: [
        {
          id: "xss",
          title: "XSS",
          description: "Bad link",
          href: "javascript:alert(1)",
          external: true,
          visible: true,
        },
      ],
    });
    const result = SiteContentSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issues = formatZodIssues(result.error);
      expect(issues).toEqual([
        expect.objectContaining({
          path: "cards.0.href",
          message: expect.any(String),
        }),
      ]);
    }
  });

  it("validates ResumeSchema and formats Zod v4 issues accurately", () => {
    const valid = makeValidResumeData();
    expect(ResumeSchema.safeParse(valid).success).toBe(true);

    const invalid = {
      ...valid,
      contact: {
        ...valid.contact,
        email: "not-an-email",
        website: "javascript:void(0)",
      },
      skills: [],
    };
    const result = ResumeSchema.safeParse(invalid);
    expect(result.success).toBe(false);
    if (!result.success) {
      const issues = formatZodIssues(result.error);
      expect(issues.map((i) => i.path)).toEqual(
        expect.arrayContaining(["contact.email", "contact.website", "skills"])
      );
      for (const issue of issues) {
        expect(issue.message.length).toBeGreaterThan(0);
      }
    }
  });

  it("formatZodIssues uses '(root)' for root-level validation errors", () => {
    const result = SiteContentSchema.safeParse("not-an-object");
    expect(result.success).toBe(false);
    if (!result.success) {
      const issues = formatZodIssues(result.error);
      expect(issues[0]?.path).toBe("(root)");
    }
  });
});
