import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  checkLoginRateLimit,
  clearLoginFailures,
  createSessionToken,
  getClientIp,
  recordLoginFailure,
  setAdminSessionCookie,
  verifyAdminCredentials,
} from "@/lib/auth";
import { formatZodIssues } from "@/lib/schemas";
import { parseJsonBody, validationErrorResponse } from "../_utils";

const LoginPayloadSchema = z.object({
  username: z.string().trim().min(1, "Usuário é obrigatório."),
  password: z.string().min(1, "Senha é obrigatória."),
});

export async function POST(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkLoginRateLimit(ip);
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        error:
          "Muitas tentativas de login malsucedidas. Aguarde antes de tentar novamente.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(rateLimit.retryAfterSeconds),
        },
      }
    );
  }

  const bodyResult = await parseJsonBody(request);
  if (!bodyResult.ok) {
    return bodyResult.response;
  }

  const parsed = LoginPayloadSchema.safeParse(bodyResult.data);
  if (!parsed.success) {
    return validationErrorResponse(
      "Informe usuário e senha válidos.",
      formatZodIssues(parsed.error)
    );
  }

  const verification = await verifyAdminCredentials(
    parsed.data.username,
    parsed.data.password
  );

  if (!verification.ok) {
    if (verification.reason === "not_configured") {
      return NextResponse.json(
        { error: "Autenticação administrativa não configurada no servidor." },
        { status: 503 }
      );
    }

    recordLoginFailure(ip);
    return NextResponse.json(
      { error: "Usuário ou senha inválidos." },
      { status: 401 }
    );
  }

  clearLoginFailures(ip);

  try {
    const token = await createSessionToken(verification.username);
    const response = NextResponse.json({ ok: true }, { status: 200 });
    setAdminSessionCookie(response, token, request);
    return response;
  } catch {
    return NextResponse.json(
      { error: "Autenticação administrativa não configurada no servidor." },
      { status: 503 }
    );
  }
}
