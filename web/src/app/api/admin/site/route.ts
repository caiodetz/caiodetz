import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { SiteContentSchema, formatZodIssues } from "@/lib/schemas";
import { readSiteContent, writeSiteContent } from "@/lib/storage";
import {
  handleAdminError,
  parseJsonBody,
  validationErrorResponse,
} from "../_utils";

export async function GET() {
  try {
    await requireAdminSession();
    const site = await readSiteContent();
    return NextResponse.json({ site }, { status: 200 });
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

    const parsed = SiteContentSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return validationErrorResponse(
        "Dados inválidos para configuração do site.",
        formatZodIssues(parsed.error)
      );
    }

    const site = await writeSiteContent(parsed.data);
    revalidatePath("/");

    return NextResponse.json({ ok: true, site }, { status: 200 });
  } catch (err) {
    return handleAdminError(err);
  }
}
