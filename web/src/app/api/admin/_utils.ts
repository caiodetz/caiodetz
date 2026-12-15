import { NextResponse } from "next/server";
import { serialize } from "next-mdx-remote/serialize";
import remarkGfm from "remark-gfm";
import { AdminAuthError } from "@/lib/auth";
import type { FormattedZodIssue } from "@/lib/schemas";
import {
  StorageConflictError,
  StorageNotFoundError,
  StorageReadOnlyError,
  StorageSyncError,
  StorageValidationError,
} from "@/lib/storage";

export async function parseJsonBody(
  request: Request
): Promise<
  | { ok: true; data: unknown }
  | { ok: false; response: NextResponse }
> {
  try {
    const data: unknown = await request.json();
    return { ok: true, data };
  } catch {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Corpo da requisição JSON inválido." },
        { status: 400 }
      ),
    };
  }
}

export function validationErrorResponse(
  error: string,
  issues: FormattedZodIssue[] = []
): NextResponse {
  return NextResponse.json({ error, issues }, { status: 400 });
}

export async function validateMdxContent(
  content: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  try {
    await serialize(
      content,
      {
        mdxOptions: {
          remarkPlugins: [remarkGfm],
        },
        blockJS: true,
        blockDangerousJS: true,
      },
      true
    );
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Erro de sintaxe MDX.";
    return { ok: false, message };
  }
}

export function handleAdminError(err: unknown): NextResponse {
  if (err instanceof AdminAuthError) {
    return NextResponse.json(
      { error: err.message },
      { status: err.status }
    );
  }

  if (err instanceof StorageValidationError) {
    return NextResponse.json(
      { error: err.message, issues: err.issues },
      { status: 400 }
    );
  }

  if (err instanceof StorageConflictError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: 409 }
    );
  }

  if (err instanceof StorageNotFoundError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: 404 }
    );
  }

  if (err instanceof StorageReadOnlyError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: 503 }
    );
  }

  if (err instanceof StorageSyncError) {
    return NextResponse.json(
      { error: err.message, code: err.code },
      { status: 502 }
    );
  }

  console.error("[admin-api] Unexpected error:", err);
  return NextResponse.json(
    { error: "Erro interno ao processar a solicitação." },
    { status: 500 }
  );
}
