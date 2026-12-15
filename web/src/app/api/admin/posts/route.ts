import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { BlogPostSchema, formatZodIssues } from "@/lib/schemas";
import { listPosts, savePost } from "@/lib/storage";
import {
  handleAdminError,
  parseJsonBody,
  validateMdxContent,
  validationErrorResponse,
} from "../_utils";

export async function GET() {
  try {
    await requireAdminSession();
    const posts = await listPosts({ includeDrafts: true });
    return NextResponse.json({ posts }, { status: 200 });
  } catch (err) {
    return handleAdminError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireAdminSession();

    const bodyResult = await parseJsonBody(request);
    if (!bodyResult.ok) {
      return bodyResult.response;
    }

    const parsed = BlogPostSchema.safeParse(bodyResult.data);
    if (!parsed.success) {
      return validationErrorResponse(
        "Dados inválidos para o artigo.",
        formatZodIssues(parsed.error)
      );
    }

    const mdxCheck = await validateMdxContent(parsed.data.content);
    if (!mdxCheck.ok) {
      return validationErrorResponse("MDX inválido.", [
        { path: "content", message: mdxCheck.message },
      ]);
    }

    const post = await savePost(parsed.data, { mode: "create" });
    revalidatePath("/blog");
    revalidatePath(`/blog/${post.slug}`);

    return NextResponse.json({ ok: true, post }, { status: 201 });
  } catch (err) {
    return handleAdminError(err);
  }
}
