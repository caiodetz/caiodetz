import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { NextRequest, NextResponse } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  type AdminSessionPayload,
  SESSION_TTL_SECONDS,
  constantTimeEqual,
  createSessionToken,
  isAuthConfigured,
  verifySessionToken,
} from "./auth-token";

export {
  ADMIN_SESSION_COOKIE,
  type AdminSessionPayload,
  SESSION_TTL_SECONDS,
  constantTimeEqual,
  createSessionToken,
  isAuthConfigured,
  verifySessionToken,
};

export class AdminAuthError extends Error {
  readonly status: 401 | 503;

  constructor(status: 401 | 503, message: string) {
    super(message);
    this.name = "AdminAuthError";
    this.status = status;
  }
}

export type CredentialVerificationResult =
  | { ok: true; username: string }
  | { ok: false; reason: "not_configured" | "invalid_credentials" };

export async function verifyAdminCredentials(
  username: unknown,
  password: unknown
): Promise<CredentialVerificationResult> {
  const expectedPassword = process.env.ADMIN_PASSWORD;
  const sessionSecret = process.env.ADMIN_SESSION_SECRET;
  if (
    !expectedPassword ||
    expectedPassword.length === 0 ||
    !sessionSecret ||
    sessionSecret.length === 0
  ) {
    return { ok: false, reason: "not_configured" };
  }

  const expectedUsername = process.env.ADMIN_USERNAME || "admin";
  const candidateUsername = typeof username === "string" ? username : "";
  const candidatePassword = typeof password === "string" ? password : "";

  if (candidateUsername.length === 0 || candidatePassword.length === 0) {
    return { ok: false, reason: "invalid_credentials" };
  }

  const [usernameMatches, passwordMatches] = await Promise.all([
    constantTimeEqual(candidateUsername, expectedUsername),
    constantTimeEqual(candidatePassword, expectedPassword),
  ]);

  if (!usernameMatches || !passwordMatches) {
    return { ok: false, reason: "invalid_credentials" };
  }

  return { ok: true, username: expectedUsername };
}

export function isHttps(req: Request | NextRequest): boolean {
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedProto) {
    const firstProto = forwardedProto.split(",")[0]?.trim().toLowerCase();
    if (firstProto === "https") return true;
    if (firstProto === "http") return false;
  }

  if ("nextUrl" in req && req.nextUrl?.protocol) {
    return req.nextUrl.protocol === "https:";
  }

  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return false;
  }
}

export function getSessionCookieOptions(secure: boolean) {
  return {
    name: ADMIN_SESSION_COOKIE,
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
    secure,
  };
}

export function setAdminSessionCookie(
  response: NextResponse,
  token: string,
  req: Request | NextRequest
): void {
  response.cookies.set({
    ...getSessionCookieOptions(isHttps(req)),
    value: token,
  });
}

export function clearAdminSessionCookie(
  response: NextResponse,
  req: Request | NextRequest
): void {
  response.cookies.set({
    ...getSessionCookieOptions(isHttps(req)),
    value: "",
    maxAge: 0,
  });
}

export async function getAdminSession(): Promise<AdminSessionPayload | null> {
  if (!isAuthConfigured()) {
    return null;
  }
  await headers();
  const cookieStore = await cookies();
  const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value;
  return verifySessionToken(token);
}

export async function requireAdminSession(): Promise<AdminSessionPayload> {
  if (!isAuthConfigured()) {
    throw new AdminAuthError(
      503,
      "Autenticação administrativa não configurada no servidor."
    );
  }
  const session = await getAdminSession();
  if (!session) {
    throw new AdminAuthError(401, "Não autenticado.");
  }
  return session;
}

export async function requireAdminPageSession(): Promise<AdminSessionPayload> {
  const session = await getAdminSession();
  if (!session) {
    redirect("/admin/login");
  }
  return session;
}

const RATE_LIMIT_MAX_ATTEMPTS = 10;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const RATE_LIMIT_MAX_ENTRIES = 1000;

declare global {
  var __caiodetzLoginRateLimiter: Map<string, number[]> | undefined;
}

function getRateLimiterStore(): Map<string, number[]> {
  if (!globalThis.__caiodetzLoginRateLimiter) {
    globalThis.__caiodetzLoginRateLimiter = new Map<string, number[]>();
  }
  return globalThis.__caiodetzLoginRateLimiter;
}

function pruneTimestamps(timestamps: number[], cutoff: number): number[] {
  return timestamps.filter((ts) => ts > cutoff);
}

function pruneStore(store: Map<string, number[]>, cutoff: number): void {
  for (const [ip, timestamps] of store.entries()) {
    const active = pruneTimestamps(timestamps, cutoff);
    if (active.length === 0) {
      store.delete(ip);
    } else {
      store.set(ip, active);
    }
  }
}

export function getClientIp(req: Request | NextRequest): string {
  const forwardedFor = req.headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "unknown";
}

export interface RateLimitStatus {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkLoginRateLimit(
  ip: string,
  nowMs = Date.now()
): RateLimitStatus {
  const store = getRateLimiterStore();
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = store.get(ip);
  if (!existing) {
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX_ATTEMPTS,
      retryAfterSeconds: 0,
    };
  }

  const active = pruneTimestamps(existing, cutoff);
  if (active.length === 0) {
    store.delete(ip);
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX_ATTEMPTS,
      retryAfterSeconds: 0,
    };
  }

  store.delete(ip);
  store.set(ip, active);

  if (active.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    const oldest = active[0];
    const retryAfterMs = Math.max(0, oldest + RATE_LIMIT_WINDOW_MS - nowMs);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil(retryAfterMs / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: RATE_LIMIT_MAX_ATTEMPTS - active.length,
    retryAfterSeconds: 0,
  };
}

export function recordLoginFailure(ip: string, nowMs = Date.now()): RateLimitStatus {
  const store = getRateLimiterStore();
  const cutoff = nowMs - RATE_LIMIT_WINDOW_MS;

  const existing = store.get(ip) ?? [];
  const active = pruneTimestamps(existing, cutoff);
  active.push(nowMs);

  if (store.has(ip)) {
    store.delete(ip);
  } else if (store.size >= RATE_LIMIT_MAX_ENTRIES) {
    pruneStore(store, cutoff);
    while (store.size >= RATE_LIMIT_MAX_ENTRIES) {
      const oldestKey = store.keys().next().value;
      if (oldestKey === undefined) break;
      store.delete(oldestKey);
    }
  }

  store.set(ip, active);
  return checkLoginRateLimit(ip, nowMs);
}

export function clearLoginFailures(ip: string): void {
  const store = getRateLimiterStore();
  store.delete(ip);
}

export function resetLoginRateLimiter(): void {
  const store = getRateLimiterStore();
  store.clear();
}
