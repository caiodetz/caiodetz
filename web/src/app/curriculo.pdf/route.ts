import { NextRequest, NextResponse } from "next/server";
import { StorageNotFoundError } from "@/lib/storage";
import { generateResumePdf } from "@/lib/pdf";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

const PDF_FILENAME = "Caio_Detz_Curriculo.pdf";

function matchesIfNoneMatch(headerValue: string | null, etag: string): boolean {
  if (!headerValue) {
    return false;
  }
  return headerValue
    .split(",")
    .map((part) => part.trim())
    .some((part) => part === "*" || part === etag || part === `W/${etag}`);
}

export async function GET(request: NextRequest) {
  try {
    const { buffer, cacheKey, cacheStatus } = await generateResumePdf();
    const etag = `"${cacheKey}"`;
    const isDownload = request.nextUrl.searchParams.get("download") === "1";
    const disposition = isDownload
      ? `attachment; filename="${PDF_FILENAME}"`
      : `inline; filename="${PDF_FILENAME}"`;

    if (matchesIfNoneMatch(request.headers.get("if-none-match"), etag)) {
      return new NextResponse(null, {
        status: 304,
        headers: {
          ETag: etag,
          "X-PDF-Cache": cacheStatus,
          "Cache-Control": "public, max-age=0, must-revalidate",
        },
      });
    }

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": disposition,
        ETag: etag,
        "X-PDF-Cache": cacheStatus,
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  } catch (err) {
    if (err instanceof StorageNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }

    console.error("[GET /curriculo.pdf] Erro ao gerar PDF:", err);
    return NextResponse.json(
      { error: "Não foi possível gerar o PDF do currículo." },
      { status: 500 }
    );
  }
}
