import { readResume } from "@/lib/storage";
import { launchPdfBrowser } from "./browser";
import { computePdfCacheKey, getOrCreateCachedPdf } from "./cache";
import { buildResumePdfHtml } from "./html";

export interface GeneratedResumePdf {
  buffer: Buffer;
  cacheKey: string;
  cacheStatus: "HIT" | "MISS";
}

async function renderHtmlToPdfBuffer(html: string): Promise<Buffer> {
  const browser = await launchPdfBrowser();
  try {
    const page = await browser.newPage();
    try {
      await page.setContent(html, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      await page.emulateMediaType("print");
      const pdfBytes = await page.pdf({
        format: "A4",
        printBackground: true,
        preferCSSPageSize: true,
      });
      return Buffer.from(pdfBytes);
    } finally {
      await page.close().catch(() => undefined);
    }
  } finally {
    await browser.close().catch(() => undefined);
  }
}

export async function generateResumePdf(): Promise<GeneratedResumePdf> {
  const { resume, hash } = await readResume();
  const cacheKey = computePdfCacheKey(hash);

  const { buffer, cacheStatus } = await getOrCreateCachedPdf(cacheKey, async () => {
    const html = buildResumePdfHtml(resume);
    return renderHtmlToPdfBuffer(html);
  });

  return {
    buffer,
    cacheKey,
    cacheStatus,
  };
}
