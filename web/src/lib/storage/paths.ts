import path from "node:path";
import { StorageValidationError } from "./errors";

export const OVERLAY_DIR = "/tmp/caiodetz-content";
export const TOMBSTONE_DIR = "/tmp/caiodetz-content/.deleted";

export function getContentDir(): string {
  return path.resolve(
    process.env.CONTENT_DIR?.trim() || path.join(process.cwd(), "content")
  );
}

export function normalizeRelPath(relpath: string): string {
  if (!relpath || typeof relpath !== "string") {
    throw new StorageValidationError("Caminho de conteúdo inválido.", [
      { path: "relpath", message: "Caminho não pode ser vazio." },
    ]);
  }
  if (relpath.includes("\0") || relpath.includes("\\")) {
    throw new StorageValidationError("Caminho de conteúdo inválido.", [
      { path: "relpath", message: "Caracteres inválidos no caminho." },
    ]);
  }
  if (relpath.startsWith("/")) {
    throw new StorageValidationError("Caminho de conteúdo inválido.", [
      { path: "relpath", message: "Caminho relativo não pode iniciar com /." },
    ]);
  }

  const segments = relpath.split("/");
  if (
    segments.some(
      (segment) => segment.length === 0 || segment === "." || segment === ".."
    )
  ) {
    throw new StorageValidationError("Tentativa de traversal detectada.", [
      { path: "relpath", message: "Caminho relativo inválido." },
    ]);
  }

  return segments.join("/");
}

export function resolveWithinDir(baseDir: string, relpath: string): string {
  const normalized = normalizeRelPath(relpath);
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(resolvedBase, normalized);

  if (
    resolvedTarget === resolvedBase ||
    !resolvedTarget.startsWith(resolvedBase + path.sep)
  ) {
    throw new StorageValidationError("Tentativa de path traversal bloqueada.", [
      { path: "relpath", message: "Caminho fora do diretório permitido." },
    ]);
  }

  return resolvedTarget;
}
