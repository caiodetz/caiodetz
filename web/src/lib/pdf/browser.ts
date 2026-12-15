import fs from "node:fs";
import path from "node:path";
import puppeteer, { type Browser } from "puppeteer-core";

const DEFAULT_VIEWPORT = {
  width: 794,
  height: 1123,
  deviceScaleFactor: 2,
};

const LOCAL_CHROME_ARGS = [
  "--no-sandbox",
  "--disable-setuid-sandbox",
  "--disable-dev-shm-usage",
  "--disable-gpu",
  "--font-render-hinting=none",
];

const STANDARD_OS_CHROME_PATHS = [
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
  "/usr/bin/google-chrome",
  "/usr/bin/google-chrome-stable",
  "/snap/bin/chromium",
];

const PUPPETEER_BINARY_NAMES = new Set([
  "Google Chrome for Testing",
  "Google Chrome",
  "Chromium",
  "chrome",
  "chromium",
  "chrome-headless-shell",
]);

function isExecutableFile(filePath: string): boolean {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return false;
    }
    fs.accessSync(filePath, fs.constants.X_OK);
    return true;
  } catch {
    return false;
  }
}

function findBinaryInDirectory(
  dirPath: string,
  depth = 0,
  maxDepth = 8
): string | null {
  if (depth > maxDepth) {
    return null;
  }

  let entries: fs.Dirent[];
  try {
    entries = fs.readdirSync(dirPath, { withFileTypes: true });
  } catch {
    return null;
  }

  for (const entry of entries) {
    const fullPath = path.join(dirPath, entry.name);
    if (
      entry.isFile() &&
      PUPPETEER_BINARY_NAMES.has(entry.name) &&
      isExecutableFile(fullPath)
    ) {
      return fullPath;
    }
  }

  for (const entry of entries) {
    if (!entry.isDirectory()) {
      continue;
    }
    const found = findBinaryInDirectory(
      path.join(dirPath, entry.name),
      depth + 1,
      maxDepth
    );
    if (found) {
      return found;
    }
  }

  return null;
}

export function resolveLocalChromiumPath(): string | null {
  const envExecutable = process.env.CHROME_EXECUTABLE_PATH?.trim();
  if (envExecutable && isExecutableFile(envExecutable)) {
    return envExecutable;
  }

  const puppeteerCacheDir = path.join(process.cwd(), ".cache/puppeteer");
  if (fs.existsSync(puppeteerCacheDir)) {
    const cachedBinary = findBinaryInDirectory(puppeteerCacheDir);
    if (cachedBinary) {
      return cachedBinary;
    }
  }

  for (const candidate of STANDARD_OS_CHROME_PATHS) {
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }

  return null;
}

export async function launchPdfBrowser(): Promise<Browser> {
  const localExecutable = resolveLocalChromiumPath();
  if (localExecutable) {
    return puppeteer.launch({
      executablePath: localExecutable,
      headless: true,
      defaultViewport: DEFAULT_VIEWPORT,
      args: LOCAL_CHROME_ARGS,
    });
  }

  if (process.platform === "linux") {
    const chromiumModule = await import("@sparticuz/chromium");
    const chromium = chromiumModule.default;
    const executablePath = await chromium.executablePath();
    return puppeteer.launch({
      executablePath,
      headless: true,
      defaultViewport: DEFAULT_VIEWPORT,
      args: [...chromium.args, "--font-render-hinting=none"],
    });
  }

  throw new Error(
    "Nenhum executável Chrome/Chromium encontrado para gerar o PDF. Configure CHROME_EXECUTABLE_PATH ou instale o Chrome em .cache/puppeteer."
  );
}
