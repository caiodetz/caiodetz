import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { requireAdminSession } from "@/lib/auth";
import { invalidateResumePdfCache } from "@/lib/pdf/cache";
import { formatZodIssues } from "@/lib/schemas";
import {
  readResume,
  writeResumeMarkdown,
  writeResumeStructured,
} from "@/lib/storage";
import {
  handleAdminError,
  parseJsonBody,
  validationErrorResponse,
} from "../_utils";

const ResumePutPayloadSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("structured"),
    data: z.unknown(),
  }),
  z.object({
    mode: z.literal("markdown"),
    markdown: z.string(),
  }),
]);

export async function GET() {
  try {
    await requireAdminSession();
    const doc = await readResume();
    return NextResponse.json(
      { resume: doc.resume, markdown: doc.markdown, hash: doc.hash },
      { status: 200 }
    );
  } catch (err) {
    return handleAdminError(err);
  }
}

export async function PUT(request: NextRequest) {
  try {
    await requireAdminSession();

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = ResumePutPayloadSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return validationErrorResponse(
        "Payload inválido. Informe mode: 'structured' com data ou mode: 'markdown' com markdown.",
        formatZodIssues(parsed.error)
      );
    }

    const doc =
      parsed.data.mode === "structured"
        ? await writeResumeStructured(parsed.data.data)
        : await writeResumeMarkdown(parsed.data.markdown);

    invalidateResumePdfCache();
    revalidatePath("/curriculo");

    return NextResponse.json(
      {
        ok: true,
        resume: doc.resume,
        markdown: doc.markdown,
        hash: doc.hash,
      },
      { status: 200 }
    );
  } catch (err) {
    return handleAdminError(err);
  }
}
