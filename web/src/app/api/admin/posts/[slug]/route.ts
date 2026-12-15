import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { BlogPostSchema, SlugSchema, formatZodIssues } from "@/lib/schemas";
import { deletePost, getPostBySlug, savePost } from "@/lib/storage";
import {
  handleAdminError,
  parseJsonBody,
  validateMdxContent,
  validationErrorResponse,
} from "../../_utils";

type RouteContext = {
  params: Promise<{ slug: string }>;
};

export async function GET(_request: NextRequest, { params }: RouteContext) {
  try {
    await requireAdminSession();
    const { slug } = await params;

    const validSlug = SlugSchema.safeParse(slug);
    if (!validSlug.success) {
      return validationErrorResponse(
        "Slug inválido.",
        formatZodIssues(validSlug.error)
      );
    }

    const post = await getPostBySlug(validSlug.data);
    if (!post) {
      return NextResponse.json(
        { error: "Artigo não encontrado." },
        { status: 404 }
      );
    }

    return NextResponse.json({ post }, { status: 200 });
  } catch (err) {
    return handleAdminError(err);
  }
}

export async function PUT(request: NextRequest, { params }: RouteContext) {
  try {
    await requireAdminSession();
    const { slug } = await params;

    const validPathSlug = SlugSchema.safeParse(slug);
    if (!validPathSlug.success) {
      return validationErrorResponse(
        "Slug da rota inválido.",
        formatZodIssues(validPathSlug.error)
      );
    }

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

    const post = await savePost(parsed.data, {
      mode: "upsert",
      previousSlug: validPathSlug.data,
    });

    revalidatePath("/blog");
    revalidatePath(`/blog/${validPathSlug.data}`);
    if (post.slug !== validPathSlug.data) {
      revalidatePath(`/blog/${post.slug}`);
    }

    return NextResponse.json({ ok: true, post }, { status: 200 });
  } catch (err) {
    return handleAdminError(err);
  }
}

export async function DELETE(_request: NextRequest, { params }: RouteContext) {
  try {
    await requireAdminSession();
    const { slug } = await params;

    const validSlug = SlugSchema.safeParse(slug);
    if (!validSlug.success) {
      return validationErrorResponse(
        "Slug inválido.",
        formatZodIssues(validSlug.error)
      );
    }

    await deletePost(validSlug.data);
    revalidatePath("/blog");
    revalidatePath(`/blog/${validSlug.data}`);

    return NextResponse.json({ ok: true }, { status: 200 });
  } catch (err) {
    return handleAdminError(err);
  }
}
