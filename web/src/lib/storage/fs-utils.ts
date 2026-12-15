import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { StorageNotFoundError, StorageReadOnlyError } from "./errors";
import {
  commitGitHubContent,
  deleteGitHubContent,
  isGitHubSyncConfigured,
} from "./github";
import {
  OVERLAY_DIR,
  TOMBSTONE_DIR,
  getContentDir,
  normalizeRelPath,
  resolveWithinDir,
} from "./paths";

const READ_ONLY_ERRNO = new Set(["EROFS", "EACCES", "EPERM"]);

function getErrnoCode(err: unknown): string | undefined {
  if (err && typeof err === "object" && "code" in err) {
    const code = (err as { code?: unknown }).code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export async function atomicWriteFile(
  targetPath: string,
  content: string
): Promise<void> {
  const dir = path.dirname(targetPath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = path.join(dir, `.tmp-${crypto.randomUUID()}`);
  try {
    await fs.writeFile(tmpPath, content, "utf8");
    await fs.rename(tmpPath, targetPath);
  } catch (err) {
    await fs.rm(tmpPath, { force: true }).catch(() => undefined);
    throw err;
  }
}

export async function readContentFile(relpath: string): Promise<string | null> {
  const normalized = normalizeRelPath(relpath);
  const overlayEnabled = isGitHubSyncConfigured();

  if (overlayEnabled) {
    const tombstonePath = resolveWithinDir(TOMBSTONE_DIR, normalized);
    if (await fileExists(tombstonePath)) {
      return null;
    }

    const overlayPath = resolveWithinDir(OVERLAY_DIR, normalized);
    try {
      return await fs.readFile(overlayPath, "utf8");
    } catch (err) {
      if (getErrnoCode(err) !== "ENOENT") {
        throw err;
      }
    }
  }

  const localPath = resolveWithinDir(getContentDir(), normalized);
  try {
    return await fs.readFile(localPath, "utf8");
  } catch (err) {
    if (getErrnoCode(err) === "ENOENT") {
      return null;
    }
    throw err;
  }
}

export async function writeContentFile(
  relpath: string,
  content: string,
  commitMessage: string
): Promise<void> {
  const normalized = normalizeRelPath(relpath);
  const localPath = resolveWithinDir(getContentDir(), normalized);

  try {
    await atomicWriteFile(localPath, content);
    if (isGitHubSyncConfigured()) {
      const overlayPath = resolveWithinDir(OVERLAY_DIR, normalized);
      const tombstonePath = resolveWithinDir(TOMBSTONE_DIR, normalized);
      await fs.rm(overlayPath, { force: true }).catch(() => undefined);
      await fs.rm(tombstonePath, { force: true }).catch(() => undefined);
    }
    return;
  } catch (err) {
    const code = getErrnoCode(err);
    if (!code || !READ_ONLY_ERRNO.has(code)) {
      throw err;
    }
  }

  if (!isGitHubSyncConfigured()) {
    throw new StorageReadOnlyError();
  }

  await commitGitHubContent(normalized, content, commitMessage);
  const overlayPath = resolveWithinDir(OVERLAY_DIR, normalized);
  const tombstonePath = resolveWithinDir(TOMBSTONE_DIR, normalized);
  await atomicWriteFile(overlayPath, content);
  await fs.rm(tombstonePath, { force: true }).catch(() => undefined);
}

export async function deleteContentFile(
  relpath: string,
  commitMessage: string
): Promise<void> {
  const normalized = normalizeRelPath(relpath);
  const existing = await readContentFile(normalized);
  if (existing === null) {
    throw new StorageNotFoundError(`Arquivo '${normalized}' não encontrado.`);
  }

  const localPath = resolveWithinDir(getContentDir(), normalized);

  try {
    await fs.unlink(localPath);
    if (isGitHubSyncConfigured()) {
      const overlayPath = resolveWithinDir(OVERLAY_DIR, normalized);
      const tombstonePath = resolveWithinDir(TOMBSTONE_DIR, normalized);
      await fs.rm(overlayPath, { force: true }).catch(() => undefined);
      await fs.rm(tombstonePath, { force: true }).catch(() => undefined);
    }
    return;
  } catch (err) {
    const code = getErrnoCode(err);
    const isReadOnly = Boolean(code && READ_ONLY_ERRNO.has(code));
    const isOverlayOnly = code === "ENOENT" && isGitHubSyncConfigured();
    if (!isReadOnly && !isOverlayOnly) {
      throw err;
    }
  }

  if (!isGitHubSyncConfigured()) {
    throw new StorageReadOnlyError();
  }

  await deleteGitHubContent(normalized, commitMessage);
  const overlayPath = resolveWithinDir(OVERLAY_DIR, normalized);
  const tombstonePath = resolveWithinDir(TOMBSTONE_DIR, normalized);
  await fs.rm(overlayPath, { force: true }).catch(() => undefined);
  await atomicWriteFile(tombstonePath, new Date().toISOString());
}

async function listDirEntriesSafe(dirPath: string): Promise<string[]> {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    return entries.filter((entry) => entry.isFile()).map((entry) => entry.name);
  } catch (err) {
    if (getErrnoCode(err) === "ENOENT") {
      return [];
    }
    throw err;
  }
}

export async function listContentDirFiles(
  dirRelPath: string,
  extension?: string
): Promise<string[]> {
  const normalizedDir = normalizeRelPath(dirRelPath);
  const localDir = resolveWithinDir(getContentDir(), normalizedDir);
  const fileSet = new Set<string>(await listDirEntriesSafe(localDir));

  if (isGitHubSyncConfigured()) {
    const overlayDir = resolveWithinDir(OVERLAY_DIR, normalizedDir);
    const tombstoneDir = resolveWithinDir(TOMBSTONE_DIR, normalizedDir);

    const [overlayFiles, tombstoneFiles] = await Promise.all([
      listDirEntriesSafe(overlayDir),
      listDirEntriesSafe(tombstoneDir),
    ]);

    for (const file of overlayFiles) {
      fileSet.add(file);
    }
    for (const tomb of tombstoneFiles) {
      fileSet.delete(tomb);
    }
  }

  return Array.from(fileSet)
    .filter((name) => !name.startsWith(".tmp-"))
    .filter((name) => (extension ? name.endsWith(extension) : true))
    .sort();
}
