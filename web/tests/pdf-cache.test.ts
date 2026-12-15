import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  PDF_TEMPLATE_VERSION,
  computePdfCacheKey,
  getOrCreateCachedPdf,
  invalidateResumePdfCache,
} from "@/lib/pdf/cache";
import { buildResumePdfHtml } from "@/lib/pdf/html";
import { resolveLocalChromiumPath } from "@/lib/pdf/browser";
import { makeValidResumeData } from "./helpers/test-env";

const TMP_PDF_CACHE_DIR = path.join(os.tmpdir(), "caiodetz-pdf-cache");

describe("PDF cache, HTML builder, and browser resolution", () => {
  beforeEach(() => {
    invalidateResumePdfCache();
  });

  afterEach(() => {
    invalidateResumePdfCache();
    vi.restoreAllMocks();
  });

  it("computePdfCacheKey incorporates template version deterministically", () => {
    const keyA = computePdfCacheKey("hash-1");
    const keyB = computePdfCacheKey("hash-1");
    const keyC = computePdfCacheKey("hash-2");

    expect(keyA).toBe(keyB);
    expect(keyA).not.toBe(keyC);
    expect(keyA).toHaveLength(64);
    expect(PDF_TEMPLATE_VERSION).toBeTruthy();
  });

  it("caches generated PDFs across memory & disk and clears both on invalidateResumePdfCache()", async () => {
    const renderFn = vi.fn(async () => Buffer.from("%PDF-1.4-mock-bytes"));
    const key = computePdfCacheKey("resume-hash-a");

    const first = await getOrCreateCachedPdf(key, renderFn);
    expect(first.cacheStatus).toBe("MISS");
    expect(first.buffer.toString()).toBe("%PDF-1.4-mock-bytes");
    expect(renderFn).toHaveBeenCalledTimes(1);
    expect(fs.existsSync(path.join(TMP_PDF_CACHE_DIR, `${key}.pdf`))).toBe(true);

    const second = await getOrCreateCachedPdf(key, renderFn);
    expect(second.cacheStatus).toBe("HIT");
    expect(renderFn).toHaveBeenCalledTimes(1);

    invalidateResumePdfCache();
    expect(fs.existsSync(path.join(TMP_PDF_CACHE_DIR, `${key}.pdf`))).toBe(false);

    const third = await getOrCreateCachedPdf(key, renderFn);
    expect(third.cacheStatus).toBe("MISS");
    expect(renderFn).toHaveBeenCalledTimes(2);
  });

  it("coalesces concurrent in-flight renders for the same cache key", async () => {
    let resolveRender!: (buf: Buffer) => void;
    const renderFn = vi.fn(
      () =>
        new Promise<Buffer>((resolve) => {
          resolveRender = resolve;
        })
    );
    const key = computePdfCacheKey("concurrent-key");

    const p1 = getOrCreateCachedPdf(key, renderFn);
    const p2 = getOrCreateCachedPdf(key, renderFn);

    resolveRender(Buffer.from("%PDF-1.4-single-flight"));
    const [r1, r2] = await Promise.all([p1, p2]);

    expect(renderFn).toHaveBeenCalledTimes(1);
    expect(r1.cacheStatus).toBe("MISS");
    expect(r2.cacheStatus).toBe("HIT");
    expect(r1.buffer.equals(r2.buffer)).toBe(true);
  });

  it("buildResumePdfHtml embeds Tinos base64 fonts, @page A4 CSS, and escaped resume content", () => {
    const resume = makeValidResumeData({
      name: "CAIO <DETZ>",
      objective: "Front End & Systems",
    });
    const html = buildResumePdfHtml(resume);

    expect(html).toContain("<!DOCTYPE html>");
    expect(html).toContain("font-family: 'Tinos'");
    expect(html).toContain("data:font/woff2;base64,");
    expect(html).toContain("@page");
    expect(html).toContain("size: A4 portrait;");
    expect(html).toContain("margin: 10mm 15mm;");
    expect(html).toContain("CAIO &lt;DETZ&gt;");
    expect(html).toContain("Front End &amp; Systems");
  });

  it("resolveLocalChromiumPath finds a local Chromium/Chrome binary in this environment", () => {
    const binaryPath = resolveLocalChromiumPath();
    expect(binaryPath).toBeTruthy();
    expect(fs.existsSync(binaryPath!)).toBe(true);
  });
});
