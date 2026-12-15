import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { captureEnv, restoreEnv, type EnvSnapshot } from "./helpers/test-env";

const { mockCookieGet, mockHeaders, mockRedirect } = vi.hoisted(() => ({
  mockCookieGet: vi.fn<(name: string) => { value: string } | undefined>(),
  mockHeaders: vi.fn(async () => new Headers()),
  mockRedirect: vi.fn((url: string): never => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: mockCookieGet,
  })),
  headers: mockHeaders,
}));

vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));

import {
  ADMIN_SESSION_COOKIE,
  AdminAuthError,
  SESSION_TTL_SECONDS,
  checkLoginRateLimit,
  clearLoginFailures,
  constantTimeEqual,
  createSessionToken,
  getClientIp,
  isAuthConfigured,
  isHttps,
  recordLoginFailure,
  requireAdminPageSession,
  requireAdminSession,
  resetLoginRateLimiter,
  verifyAdminCredentials,
  verifySessionToken,
} from "@/lib/auth";
import { proxy } from "@/proxy";

describe("Authentication, tokens, rate limiter, and proxy()", () => {
  let envSnapshot: EnvSnapshot;

  beforeEach(() => {
    envSnapshot = captureEnv();
    process.env.ADMIN_USERNAME = "admin";
    process.env.ADMIN_PASSWORD = "super-secret-password-123";
    process.env.ADMIN_SESSION_SECRET =
      "0123456789abcdef0123456789abcdef0123456789abcdef";
    resetLoginRateLimiter();
    mockCookieGet.mockReset();
    mockHeaders.mockClear();
    mockRedirect.mockClear();
  });

  afterEach(() => {
    restoreEnv(envSnapshot);
    resetLoginRateLimiter();
  });

  describe("Fail-closed configuration checks", () => {
    it.each([
      { ADMIN_PASSWORD: undefined, ADMIN_SESSION_SECRET: "secret-abc-1234567890" },
      { ADMIN_PASSWORD: "", ADMIN_SESSION_SECRET: "secret-abc-1234567890" },
      { ADMIN_PASSWORD: "pass", ADMIN_SESSION_SECRET: undefined },
      { ADMIN_PASSWORD: "pass", ADMIN_SESSION_SECRET: "" },
    ])(
      "fails closed when required auth env vars are missing or empty: %j",
      async (envCase) => {
        if (envCase.ADMIN_PASSWORD === undefined) {
          delete process.env.ADMIN_PASSWORD;
        } else {
          process.env.ADMIN_PASSWORD = envCase.ADMIN_PASSWORD;
        }
        if (envCase.ADMIN_SESSION_SECRET === undefined) {
          delete process.env.ADMIN_SESSION_SECRET;
        } else {
          process.env.ADMIN_SESSION_SECRET = envCase.ADMIN_SESSION_SECRET;
        }

        expect(isAuthConfigured()).toBe(false);
        await expect(verifyAdminCredentials("admin", "pass")).resolves.toEqual({
          ok: false,
          reason: "not_configured",
        });

        let caught: unknown;
        try {
          await requireAdminSession();
        } catch (err) {
          caught = err;
        }
        expect(caught).toBeInstanceOf(AdminAuthError);
        expect((caught as AdminAuthError).status).toBe(503);
      }
    );
  });

  describe("Constant-time credential verification", () => {
    it("accepts valid default and custom ADMIN_USERNAME credentials", async () => {
      await expect(
        verifyAdminCredentials("admin", "super-secret-password-123")
      ).resolves.toEqual({ ok: true, username: "admin" });

      process.env.ADMIN_USERNAME = "caio";
      await expect(
        verifyAdminCredentials("caio", "super-secret-password-123")
      ).resolves.toEqual({ ok: true, username: "caio" });
      await expect(
        verifyAdminCredentials("admin", "super-secret-password-123")
      ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
    });

    it("rejects wrong password, wrong username, empty username, empty password, and non-strings", async () => {
      await expect(
        verifyAdminCredentials("admin", "wrong-password")
      ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
      await expect(
        verifyAdminCredentials("other", "super-secret-password-123")
      ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
      await expect(
        verifyAdminCredentials("", "super-secret-password-123")
      ).resolves.toEqual({ ok: false, reason: "invalid_credentials" });
      await expect(verifyAdminCredentials("admin", "")).resolves.toEqual({
        ok: false,
        reason: "invalid_credentials",
      });
      await expect(verifyAdminCredentials(null, undefined)).resolves.toEqual({
        ok: false,
        reason: "invalid_credentials",
      });
    });

    it("constantTimeEqual compares arbitrary-length strings accurately", async () => {
      await expect(constantTimeEqual("abc", "abc")).resolves.toBe(true);
      await expect(constantTimeEqual("abc", "abd")).resolves.toBe(false);
      await expect(constantTimeEqual("short", "much-longer-string")).resolves.toBe(
        false
      );
    });
  });

  describe("HMAC-SHA256 session tokens", () => {
    it("creates and verifies a valid token with expected payload claims", async () => {
      const now = 1_700_000_000;
      const token = await createSessionToken("admin", now);
      const payload = await verifySessionToken(token, now + 60);

      expect(payload).toEqual({
        sub: "admin",
        iat: now,
        exp: now + SESSION_TTL_SECONDS,
      });
    });

    it("rejects tampered payload, tampered signature, and malformed tokens", async () => {
      const now = 1_700_000_000;
      const token = await createSessionToken("admin", now);
      const [payloadB64, signatureB64] = token.split(".");

      const forgedPayload = Buffer.from(
        JSON.stringify({ sub: "other", iat: now, exp: now + 99999 })
      ).toString("base64url");
      await expect(
        verifySessionToken(`${forgedPayload}.${signatureB64}`, now)
      ).resolves.toBeNull();

      const flippedSig =
        signatureB64.slice(0, -1) + (signatureB64.endsWith("A") ? "B" : "A");
      await expect(
        verifySessionToken(`${payloadB64}.${flippedSig}`, now)
      ).resolves.toBeNull();

      await expect(verifySessionToken("not-a-jwt", now)).resolves.toBeNull();
      await expect(verifySessionToken("a.b.c", now)).resolves.toBeNull();
      await expect(verifySessionToken("", now)).resolves.toBeNull();
      await expect(verifySessionToken(undefined, now)).resolves.toBeNull();
    });

    it("rejects expired tokens and tokens signed under a different secret", async () => {
      const now = 1_700_000_000;
      const token = await createSessionToken("admin", now);

      await expect(
        verifySessionToken(token, now + SESSION_TTL_SECONDS)
      ).resolves.toBeNull();
      await expect(
        verifySessionToken(token, now + SESSION_TTL_SECONDS + 10)
      ).resolves.toBeNull();

      process.env.ADMIN_SESSION_SECRET = "completely-different-session-secret";
      await expect(verifySessionToken(token, now + 10)).resolves.toBeNull();
    });

    it("requireAdminSession and requireAdminPageSession enforce session cookies", async () => {
      mockCookieGet.mockReturnValue(undefined);
      await expect(requireAdminSession()).rejects.toMatchObject({
        status: 401,
      });
      await expect(requireAdminPageSession()).rejects.toThrow(
        "NEXT_REDIRECT:/admin/login"
      );

      const token = await createSessionToken("admin");
      mockCookieGet.mockReturnValue({ value: token });
      const session = await requireAdminSession();
      expect(session.sub).toBe("admin");
      await expect(requireAdminPageSession()).resolves.toMatchObject({
        sub: "admin",
      });
    });
  });

  describe("Per-IP login rate limiter", () => {
    it("blocks on the 10th failure and resets on clearLoginFailures", () => {
      const ip = "203.0.113.10";
      const t0 = 1_700_000_000_000;

      expect(checkLoginRateLimit(ip, t0)).toEqual({
        allowed: true,
        remaining: 10,
        retryAfterSeconds: 0,
      });

      for (let i = 1; i <= 9; i += 1) {
        const status = recordLoginFailure(ip, t0 + i * 1000);
        expect(status.allowed).toBe(true);
        expect(status.remaining).toBe(10 - i);
      }

      const tenth = recordLoginFailure(ip, t0 + 10_000);
      expect(tenth.allowed).toBe(false);
      expect(tenth.remaining).toBe(0);
      expect(tenth.retryAfterSeconds).toBeGreaterThan(0);

      expect(checkLoginRateLimit(ip, t0 + 15_000).allowed).toBe(false);

      // Sliding window expires after 15 minutes
      const afterWindow = t0 + 15 * 60 * 1000 + 10_001;
      expect(checkLoginRateLimit(ip, afterWindow)).toEqual({
        allowed: true,
        remaining: 10,
        retryAfterSeconds: 0,
      });

      // Re-trigger block then clear
      for (let i = 0; i < 10; i += 1) {
        recordLoginFailure(ip, afterWindow + i);
      }
      expect(checkLoginRateLimit(ip, afterWindow + 20).allowed).toBe(false);
      clearLoginFailures(ip);
      expect(checkLoginRateLimit(ip, afterWindow + 20).allowed).toBe(true);
    });

    it("evicts oldest entries to keep map bounded at 1000 IPs", () => {
      const now = 1_700_000_000_000;
      for (let i = 0; i < 1005; i += 1) {
        recordLoginFailure(`198.51.100.${i}`, now + i);
      }
      const store = globalThis.__caiodetzLoginRateLimiter;
      expect(store).toBeDefined();
      expect(store!.size).toBeLessThanOrEqual(1000);
      // Oldest IP was evicted while latest remains tracked
      expect(store!.has("198.51.100.0")).toBe(false);
      expect(store!.has("198.51.100.1004")).toBe(true);
    });

    it("extracts client IP and HTTPS protocol from headers cleanly", () => {
      const req = new NextRequest("http://localhost:3000/api/admin/login", {
        headers: {
          "x-forwarded-for": "198.51.100.42, 10.0.0.1",
          "x-forwarded-proto": "https",
        },
      });
      expect(getClientIp(req)).toBe("198.51.100.42");
      expect(isHttps(req)).toBe(true);

      const localReq = new NextRequest("http://localhost:3000/api/admin/login");
      expect(getClientIp(localReq)).toBe("unknown");
      expect(isHttps(localReq)).toBe(false);
    });
  });

  describe("proxy() route protection", () => {
    it("allows exempt auth routes without session", async () => {
      for (const path of ["/admin/login", "/api/admin/login", "/api/admin/logout"]) {
        const res = await proxy(new NextRequest(`http://localhost:3000${path}`));
        expect(res.status).toBe(200);
        expect(res.headers.get("location")).toBeNull();
      }
    });

    it("redirects unauthenticated /admin pages to /admin/login and rejects /api/admin with 401", async () => {
      const pageRes = await proxy(new NextRequest("http://localhost:3000/admin"));
      expect(pageRes.status).toBe(307);
      expect(pageRes.headers.get("location")).toBe(
        "http://localhost:3000/admin/login"
      );

      const apiRes = await proxy(
        new NextRequest("http://localhost:3000/api/admin/site")
      );
      expect(apiRes.status).toBe(401);
      await expect(apiRes.json()).resolves.toEqual({
        error: "Não autenticado.",
      });
    });

    it("fails closed with 503 on API and ?error=not_configured redirect on /admin when unconfigured", async () => {
      delete process.env.ADMIN_PASSWORD;

      const pageRes = await proxy(new NextRequest("http://localhost:3000/admin"));
      expect(pageRes.status).toBe(307);
      expect(pageRes.headers.get("location")).toBe(
        "http://localhost:3000/admin/login?error=not_configured"
      );

      const apiRes = await proxy(
        new NextRequest("http://localhost:3000/api/admin/site")
      );
      expect(apiRes.status).toBe(503);
    });

    it("allows /admin and /api/admin/site with a valid session cookie and blocks tampered ones", async () => {
      const token = await createSessionToken("admin");

      const validPage = await proxy(
        new NextRequest("http://localhost:3000/admin", {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        })
      );
      expect(validPage.status).toBe(200);
      expect(validPage.headers.get("location")).toBeNull();

      const validApi = await proxy(
        new NextRequest("http://localhost:3000/api/admin/site", {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}` },
        })
      );
      expect(validApi.status).toBe(200);

      const tamperedApi = await proxy(
        new NextRequest("http://localhost:3000/api/admin/site", {
          headers: { cookie: `${ADMIN_SESSION_COOKIE}=${token}tampered` },
        })
      );
      expect(tamperedApi.status).toBe(401);
    });
  });
});
