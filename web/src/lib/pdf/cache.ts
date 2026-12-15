import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const PDF_TEMPLATE_VERSION = "v1";

const MAX_MEMORY_CACHE_ENTRIES = 5;
const TMP_PDF_CACHE_DIR = path.join(os.tmpdir(), "caiodetz-pdf-cache");
const GLOBAL_CACHE_KEY = "__caiodetzPdfCacheState";

interface PdfCacheGlobalState {
  memory: Map<string, Buffer>;
  inFlight: Map<string, Promise<Buffer>>;
  generation: number;
}

function getCacheState(): PdfCacheGlobalState {
  const globalObj = globalThis as Record<string, unknown>;
  const existing = globalObj[GLOBAL_CACHE_KEY] as PdfCacheGlobalState | undefined;
  if (existing) {
    return existing;
  }

  const created: PdfCacheGlobalState = {
    memory: new Map<string, Buffer>(),
    inFlight: new Map<string, Promise<Buffer>>(),
    generation: 0,
  };
  globalObj[GLOBAL_CACHE_KEY] = created;
  return created;
}

export function computePdfCacheKey(resumeHashOrMarkdown: string): string {
  return crypto
    .createHash("sha256")
    .update(`${resumeHashOrMarkdown}:${PDF_TEMPLATE_VERSION}`, "utf8")
    .digest("hex");
}

function storeInMemory(state: PdfCacheGlobalState, key: string, buffer: Buffer): void {
  if (state.memory.has(key)) {
    state.memory.delete(key);
  }
  while (state.memory.size >= MAX_MEMORY_CACHE_ENTRIES) {
    const oldestKey = state.memory.keys().next().value;
    if (oldestKey === undefined) {
      break;
    }
    state.memory.delete(oldestKey);
  }
  state.memory.set(key, buffer);
}

function getDiskCachePath(cacheKey: string): string {
  return path.join(TMP_PDF_CACHE_DIR, `${cacheKey}.pdf`);
}

function readDiskCache(cacheKey: string): Buffer | null {
  try {
    const filePath = getDiskCachePath(cacheKey);
    if (!fs.existsSync(filePath)) {
      return null;
    }
    const buf = fs.readFileSync(filePath);
    return buf.length > 0 ? buf : null;
  } catch {
    return null;
  }
}

function writeDiskCache(cacheKey: string, buffer: Buffer): void {
  try {
    fs.mkdirSync(TMP_PDF_CACHE_DIR, { recursive: true });
    const targetPath = getDiskCachePath(cacheKey);
    const tmpPath = `${targetPath}.tmp-${crypto.randomUUID()}`;
    fs.writeFileSync(tmpPath, buffer);
    fs.renameSync(tmpPath, targetPath);
  } catch {
    // Non-fatal: in-memory cache still preserves the generated PDF.
  }
}

export function invalidateResumePdfCache(): void {
  const state = getCacheState();
  state.generation += 1;
  state.memory.clear();
  state.inFlight.clear();

  try {
    if (fs.existsSync(TMP_PDF_CACHE_DIR)) {
      for (const entry of fs.readdirSync(TMP_PDF_CACHE_DIR)) {
        fs.rmSync(path.join(TMP_PDF_CACHE_DIR, entry), {
          recursive: true,
          force: true,
        });
      }
    }
  } catch {
    // Best-effort cleanup of tmp directory.
  }
}

export async function getOrCreateCachedPdf(
  cacheKey: string,
  renderFn: () => Promise<Buffer>
): Promise<{ buffer: Buffer; cacheStatus: "HIT" | "MISS" }> {
  const state = getCacheState();

  const memHit = state.memory.get(cacheKey);
  if (memHit) {
    storeInMemory(state, cacheKey, memHit);
    return { buffer: memHit, cacheStatus: "HIT" };
  }

  const diskHit = readDiskCache(cacheKey);
  if (diskHit) {
    storeInMemory(state, cacheKey, diskHit);
    return { buffer: diskHit, cacheStatus: "HIT" };
  }

  const existingInFlight = state.inFlight.get(cacheKey);
  if (existingInFlight) {
    const buffer = await existingInFlight;
    return { buffer, cacheStatus: "HIT" };
  }

  const generationAtStart = state.generation;
  const renderPromise = renderFn()
    .then((buffer) => {
      if (state.generation === generationAtStart) {
        storeInMemory(state, cacheKey, buffer);
        writeDiskCache(cacheKey, buffer);
      }
      return buffer;
    })
    .finally(() => {
      if (state.inFlight.get(cacheKey) === renderPromise) {
        state.inFlight.delete(cacheKey);
      }
    });

  state.inFlight.set(cacheKey, renderPromise);

  const buffer = await renderPromise;
  return { buffer, cacheStatus: "MISS" };
}
