import { spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs/promises";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import puppeteer from "puppeteer-core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { resolveLocalChromiumPath } from "@/lib/pdf/browser";
import {
  createTempContentDir,
  makeValidBlogPost,
  removeTempContentDir,
} from "./helpers/test-env";

const ADMIN_USERNAME = "admin";
const ADMIN_PASSWORD = "regression-test-password-123";
const ADMIN_SESSION_SECRET = "regression-test-session-secret-0123456789abcdef";

async function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (!address || typeof address === "string") {
        server.close(() => reject(new Error("Failed to allocate port")));
        return;
      }
      const { port } = address;
      server.close((err) => {
        if (err) reject(err);
        else resolve(port);
      });
    });
  });
}

async function waitForServerReady(
  baseUrl: string,
  child: ChildProcess,
  logs: string[],
  timeoutMs = 30_000
): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `Next.js server exited prematurely with code ${child.exitCode}:\n${logs.join("")}`
      );
    }
    try {
      const res = await fetch(`${baseUrl}/`, { redirect: "manual" });
      if (res.status >= 200 && res.status < 500) {
        return;
      }
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error(
    `Timed out waiting for Next.js server at ${baseUrl}:\n${logs.join("")}`
  );
}

describe("Regression tests for Gate 2 discovered defects", () => {
  let tempContentDir = "";
  let isolatedTmpDir = "";
  let baseUrl = "";
  let serverProc: ChildProcess | null = null;
  const serverLogs: string[] = [];
  let sessionCookie = "";

  beforeAll(async () => {
    await fs.access(path.join(process.cwd(), ".next/BUILD_ID"));
    tempContentDir = await createTempContentDir(true);
    isolatedTmpDir = await fs.mkdtemp(path.join(os.tmpdir(), "cd-reg-tmp-"));
    const port = await getFreePort();
    baseUrl = `http://127.0.0.1:${port}`;

    const nextBin = path.join(process.cwd(), "node_modules/next/dist/bin/next");
    serverProc = spawn(
      process.execPath,
      [nextBin, "start", "-p", String(port), "-H", "127.0.0.1"],
      {
        cwd: process.cwd(),
        env: {
          ...process.env,
          NODE_ENV: "production",
          TMPDIR: isolatedTmpDir,
          CONTENT_DIR: tempContentDir,
          ADMIN_USERNAME,
          ADMIN_PASSWORD,
          ADMIN_SESSION_SECRET,
          NEXT_PUBLIC_SITE_URL: baseUrl,
        },
        stdio: ["ignore", "pipe", "pipe"],
      }
    );
    serverProc.stdout?.on("data", (chunk: Buffer) => {
      serverLogs.push(chunk.toString("utf8"));
    });
    serverProc.stderr?.on("data", (chunk: Buffer) => {
      serverLogs.push(chunk.toString("utf8"));
    });

    await waitForServerReady(baseUrl, serverProc, serverLogs);

    const loginRes = await fetch(`${baseUrl}/api/admin/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: ADMIN_USERNAME,
        password: ADMIN_PASSWORD,
      }),
    });
    const setCookie = loginRes.headers.get("set-cookie") ?? "";
    const match = /cd_admin_session=([^;]+)/.exec(setCookie);
    if (!loginRes.ok || !match) {
      throw new Error(`Admin login failed: ${loginRes.status}`);
    }
    sessionCookie = `cd_admin_session=${match[1]}`;
  }, 45_000);

  afterAll(async () => {
    if (serverProc && serverProc.exitCode === null) {
      serverProc.kill("SIGTERM");
      await new Promise<void>((resolve) => {
        const timer = setTimeout(() => {
          serverProc?.kill("SIGKILL");
          resolve();
        }, 3000);
        serverProc?.once("exit", () => {
          clearTimeout(timer);
          resolve();
        });
      });
    }
    if (tempContentDir) {
      await removeTempContentDir(tempContentDir);
    }
    if (isolatedTmpDir) {
      await fs.rm(isolatedTmpDir, { recursive: true, force: true });
    }
  });

  it("curriculo @media print resets outer gray wrapper background to white so no #f3f4f6 band prints below the sheet", async () => {
    const executablePath = resolveLocalChromiumPath();
    expect(executablePath).toBeTruthy();

    const browser = await puppeteer.launch({
      executablePath: executablePath!,
      headless: true,
      defaultViewport: { width: 1024, height: 1300, deviceScaleFactor: 1 },
      args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    });

    try {
      const page = await browser.newPage();
      await page.goto(`${baseUrl}/curriculo`, { waitUntil: "networkidle0" });
      await page.emulateMediaType("print");

      const wrapperBg = await page.evaluate(() => {
        const shell = document.querySelector(".resume-screen-shell");
        const outerWrapper = shell?.parentElement;
        if (!outerWrapper) return null;
        return getComputedStyle(outerWrapper).backgroundColor;
      });

      expect(wrapperBg).not.toBe("rgb(243, 244, 246)");
    } finally {
      await browser.close();
    }
  }, 30_000);

  it("rejects or strips raw <script> tags in MDX blog post content so /blog/[slug] never renders executable <script>", async () => {
    const payload = makeValidBlogPost({
      slug: "regression-mdx-script-xss",
      title: "MDX Script XSS Regression",
      status: "published",
      content: "Texto antes.\n\n<script>window.__xssProbe=1;</script>\n\nTexto depois.",
    });

    const createRes = await fetch(`${baseUrl}/api/admin/posts`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        cookie: sessionCookie,
      },
      body: JSON.stringify(payload),
    });

    if (createRes.status === 400) {
      expect(createRes.status).toBe(400);
      return;
    }

    expect(createRes.status).toBe(201);
    const pageRes = await fetch(`${baseUrl}/blog/regression-mdx-script-xss`);
    expect(pageRes.status).toBe(200);
    const html = await pageRes.text();
    expect(html).not.toContain("<script>window.__xssProbe=1;</script>");
  });
});
