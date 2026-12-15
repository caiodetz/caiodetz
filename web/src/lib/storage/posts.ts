import matter from "gray-matter";
import {
  BlogPostFrontmatterSchema,
  BlogPostSchema,
  SlugSchema,
  formatZodIssues,
  type BlogPost,
  type BlogPostSummary,
} from "@/lib/schemas";
import {
  StorageConflictError,
  StorageNotFoundError,
  StorageValidationError,
} from "./errors";
import {
  deleteContentFile,
  listContentDirFiles,
  readContentFile,
  writeContentFile,
} from "./fs-utils";

const POSTS_DIR = "posts";

function postRelPath(slug: string): string {
  return `${POSTS_DIR}/${slug}.mdx`;
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      if (val !== undefined) {
        out[key] = stripUndefinedDeep(val);
      }
    }
    return out as T;
  }
  return value;
}

export function assertValidSlug(slug: string): string {
  const result = SlugSchema.safeParse(slug);
  if (!result.success) {
    throw new StorageValidationError(
      "Slug inválido.",
      formatZodIssues(result.error)
    );
  }
  return result.data;
}

export function parsePostMdx(rawMdx: string, expectedSlug?: string): BlogPost {
  if (!matter.test(rawMdx)) {
    throw new StorageValidationError(
      "Frontmatter YAML obrigatório não encontrado no post.",
      [{ path: "frontmatter", message: "Frontmatter ausente ou inválido." }]
    );
  }

  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(rawMdx);
  } catch (err) {
    throw new StorageValidationError(
      `Frontmatter YAML inválido no post: ${err instanceof Error ? err.message : "erro de sintaxe"}`,
      [{ path: "frontmatter", message: "YAML inválido." }]
    );
  }

  if (
    !parsed.data ||
    typeof parsed.data !== "object" ||
    Array.isArray(parsed.data) ||
    Object.keys(parsed.data).length === 0
  ) {
    throw new StorageValidationError(
      "Frontmatter YAML obrigatório não encontrado no post.",
      [{ path: "frontmatter", message: "Frontmatter ausente ou inválido." }]
    );
  }

  const candidate = {
    ...(parsed.data as Record<string, unknown>),
    ...(expectedSlug && !(parsed.data as Record<string, unknown>).slug
      ? { slug: expectedSlug }
      : {}),
    content: parsed.content.trim(),
  };

  const result = BlogPostSchema.safeParse(candidate);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados do artigo inválidos.",
      formatZodIssues(result.error)
    );
  }

  return result.data;
}

export function serializePostMdx(post: BlogPost): string {
  const validated = BlogPostSchema.safeParse(post);
  if (!validated.success) {
    throw new StorageValidationError(
      "Dados do artigo inválidos.",
      formatZodIssues(validated.error)
    );
  }

  const { content, ...frontmatter } = validated.data;
  const cleanFrontmatter = stripUndefinedDeep(frontmatter);
  return matter.stringify(`${content.trim()}\n`, cleanFrontmatter);
}

export async function getPostBySlug(slug: string): Promise<BlogPost | null> {
  const slugResult = SlugSchema.safeParse(slug);
  if (!slugResult.success) {
    return null;
  }

  const raw = await readContentFile(postRelPath(slugResult.data));
  if (raw === null) {
    return null;
  }

  return parsePostMdx(raw, slugResult.data);
}

export async function listPosts(options?: {
  includeDrafts?: boolean;
}): Promise<BlogPostSummary[]> {
  const includeDrafts = options?.includeDrafts ?? false;
  const filenames = await listContentDirFiles(POSTS_DIR, ".mdx");

  const summaries: BlogPostSummary[] = [];

  for (const filename of filenames) {
    const slug = filename.slice(0, -".mdx".length);
    if (!SlugSchema.safeParse(slug).success) {
      continue;
    }

    const raw = await readContentFile(postRelPath(slug));
    if (raw === null) {
      continue;
    }

    let parsed: matter.GrayMatterFile<string>;
    try {
      parsed = matter(raw);
    } catch {
      continue;
    }

    const fmResult = BlogPostFrontmatterSchema.safeParse({
      ...(parsed.data && typeof parsed.data === "object" ? parsed.data : {}),
      ...(parsed.data &&
      typeof parsed.data === "object" &&
      !("slug" in parsed.data)
        ? { slug }
        : {}),
    });

    if (!fmResult.success) {
      continue;
    }

    const summary = fmResult.data;
    if (!includeDrafts && summary.status !== "published") {
      continue;
    }

    summaries.push(summary);
  }

  summaries.sort((a, b) => {
    const timeDiff = Date.parse(b.publishedAt) - Date.parse(a.publishedAt);
    if (!Number.isNaN(timeDiff) && timeDiff !== 0) {
      return timeDiff;
    }
    return a.slug.localeCompare(b.slug);
  });

  return summaries;
}

export async function savePost(
  input: unknown,
  options?: { mode?: "create" | "upsert"; previousSlug?: string }
): Promise<BlogPost> {
  const result = BlogPostSchema.safeParse(input);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados do artigo inválidos.",
      formatZodIssues(result.error)
    );
  }

  const post = result.data;
  const targetRelPath = postRelPath(post.slug);

  if (options?.previousSlug) {
    const validOldSlug = assertValidSlug(options.previousSlug);
    const oldRelPath = postRelPath(validOldSlug);
    const oldContent = await readContentFile(oldRelPath);
    if (oldContent === null) {
      throw new StorageNotFoundError(
        `Artigo '${validOldSlug}' não encontrado.`
      );
    }

    if (validOldSlug !== post.slug) {
      const targetExists = await readContentFile(targetRelPath);
      if (targetExists !== null) {
        throw new StorageConflictError(
          `Já existe um artigo com o slug '${post.slug}'.`
        );
      }

      const serialized = serializePostMdx(post);
      await writeContentFile(
        targetRelPath,
        serialized,
        `feat(blog): rename post ${validOldSlug} to ${post.slug}`
      );
      await deleteContentFile(
        oldRelPath,
        `feat(blog): remove old slug ${validOldSlug}`
      );
      return post;
    }
  } else if (options?.mode === "create") {
    const existing = await readContentFile(targetRelPath);
    if (existing !== null) {
      throw new StorageConflictError(
        `Já existe um artigo com o slug '${post.slug}'.`
      );
    }
  }

  const serialized = serializePostMdx(post);
  await writeContentFile(
    targetRelPath,
    serialized,
    `feat(blog): save post ${post.slug}`
  );
  return post;
}

export async function deletePost(slug: string): Promise<void> {
  const validSlug = assertValidSlug(slug);
  await deleteContentFile(
    postRelPath(validSlug),
    `feat(blog): delete post ${validSlug}`
  );
}
