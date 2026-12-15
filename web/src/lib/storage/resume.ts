import crypto from "node:crypto";
import matter from "gray-matter";
import { ResumeSchema, formatZodIssues, type ResumeData } from "@/lib/schemas";
import { StorageNotFoundError, StorageValidationError } from "./errors";
import { readContentFile, writeContentFile } from "./fs-utils";

const RESUME_REL_PATH = "resume.md";

const DEFAULT_RESUME_BODY =
  "<!-- Os dados estruturados deste currículo residem no frontmatter YAML acima e alimentam /curriculo e /curriculo.pdf. -->\n";

export interface ResumeDocument {
  resume: ResumeData;
  markdown: string;
  hash: string;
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

export function computeResumeHash(rawMarkdown: string): string {
  return crypto.createHash("sha256").update(rawMarkdown, "utf8").digest("hex");
}

export function parseResumeMarkdown(rawMarkdown: string): ResumeData {
  if (typeof rawMarkdown !== "string" || rawMarkdown.trim().length === 0) {
    throw new StorageValidationError("Arquivo Markdown do currículo vazio.", [
      { path: "markdown", message: "Conteúdo Markdown não pode ser vazio." },
    ]);
  }

  if (!matter.test(rawMarkdown)) {
    throw new StorageValidationError(
      "Frontmatter YAML obrigatório não encontrado no currículo.",
      [
        {
          path: "frontmatter",
          message:
            "O arquivo .md deve conter um bloco frontmatter YAML delimitado por ---.",
        },
      ]
    );
  }

  let parsed: matter.GrayMatterFile<string>;
  try {
    parsed = matter(rawMarkdown);
  } catch (err) {
    throw new StorageValidationError(
      `Erro de sintaxe YAML no frontmatter: ${err instanceof Error ? err.message : "YAML inválido"}`,
      [{ path: "frontmatter", message: "Frontmatter YAML inválido." }]
    );
  }

  if (
    !parsed.data ||
    typeof parsed.data !== "object" ||
    Array.isArray(parsed.data) ||
    Object.keys(parsed.data).length === 0
  ) {
    throw new StorageValidationError(
      "Frontmatter YAML obrigatório não encontrado no currículo.",
      [
        {
          path: "frontmatter",
          message:
            "O arquivo .md deve conter um bloco frontmatter YAML delimitado por ---.",
        },
      ]
    );
  }

  const result = ResumeSchema.safeParse(parsed.data);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados do currículo inválidos.",
      formatZodIssues(result.error)
    );
  }

  return result.data;
}

export function serializeResumeMarkdown(
  data: ResumeData,
  existingBody?: string
): string {
  const result = ResumeSchema.safeParse(data);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados do currículo inválidos.",
      formatZodIssues(result.error)
    );
  }

  const cleanData = stripUndefinedDeep(result.data);
  const body =
    existingBody && existingBody.trim().length > 0
      ? `${existingBody.trim()}\n`
      : DEFAULT_RESUME_BODY;

  return matter.stringify(body, cleanData);
}

export async function readResume(): Promise<ResumeDocument> {
  const raw = await readContentFile(RESUME_REL_PATH);
  if (raw === null) {
    throw new StorageNotFoundError("Arquivo content/resume.md não encontrado.");
  }

  const resume = parseResumeMarkdown(raw);
  return {
    resume,
    markdown: raw,
    hash: computeResumeHash(raw),
  };
}

export async function writeResumeStructured(
  input: unknown
): Promise<ResumeDocument> {
  const result = ResumeSchema.safeParse(input);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados estruturados do currículo inválidos.",
      formatZodIssues(result.error)
    );
  }

  let existingBody: string | undefined;
  const currentRaw = await readContentFile(RESUME_REL_PATH);
  if (currentRaw !== null) {
    try {
      existingBody = matter(currentRaw).content;
    } catch {
      existingBody = undefined;
    }
  }

  const markdown = serializeResumeMarkdown(result.data, existingBody);
  await writeContentFile(
    RESUME_REL_PATH,
    markdown,
    "chore(resume): update structured resume"
  );

  return {
    resume: result.data,
    markdown,
    hash: computeResumeHash(markdown),
  };
}

export async function writeResumeMarkdown(
  rawMarkdown: string
): Promise<ResumeDocument> {
  const resume = parseResumeMarkdown(rawMarkdown);
  const parsed = matter(rawMarkdown);
  const normalizedMarkdown = serializeResumeMarkdown(resume, parsed.content);

  await writeContentFile(
    RESUME_REL_PATH,
    normalizedMarkdown,
    "chore(resume): update resume markdown"
  );

  return {
    resume,
    markdown: normalizedMarkdown,
    hash: computeResumeHash(normalizedMarkdown),
  };
}
