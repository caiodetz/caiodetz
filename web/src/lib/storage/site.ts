import {
  SiteContentSchema,
  formatZodIssues,
  type SiteContent,
} from "@/lib/schemas";
import { StorageNotFoundError, StorageValidationError } from "./errors";
import { readContentFile, writeContentFile } from "./fs-utils";

const SITE_REL_PATH = "site.json";

export async function readSiteContent(): Promise<SiteContent> {
  const raw = await readContentFile(SITE_REL_PATH);
  if (raw === null) {
    throw new StorageNotFoundError("Arquivo content/site.json não encontrado.");
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(raw);
  } catch (err) {
    throw new StorageValidationError(
      `JSON inválido em content/site.json: ${err instanceof Error ? err.message : "erro de sintaxe"}`
    );
  }

  const result = SiteContentSchema.safeParse(parsedJson);
  if (!result.success) {
    throw new StorageValidationError(
      "Conteúdo do site inválido.",
      formatZodIssues(result.error)
    );
  }

  return result.data;
}

export async function writeSiteContent(input: unknown): Promise<SiteContent> {
  const result = SiteContentSchema.safeParse(input);
  if (!result.success) {
    throw new StorageValidationError(
      "Dados inválidos para configuração do site.",
      formatZodIssues(result.error)
    );
  }

  const serialized = `${JSON.stringify(result.data, null, 2)}\n`;
  await writeContentFile(
    SITE_REL_PATH,
    serialized,
    "chore(content): update site configuration"
  );
  return result.data;
}
