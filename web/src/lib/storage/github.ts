import { StorageSyncError, StorageValidationError } from "./errors";
import { normalizeRelPath } from "./paths";

export interface GitHubConfig {
  token: string;
  owner: string;
  repo: string;
  branch: string;
  contentPath: string;
}

export function isGitHubSyncConfigured(): boolean {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repo = process.env.GITHUB_REPO?.trim();
  return Boolean(token && repo);
}

function getGitHubConfig(): GitHubConfig {
  const token = process.env.GITHUB_TOKEN?.trim();
  const repoFull = process.env.GITHUB_REPO?.trim();
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  const rawContentPath =
    process.env.GITHUB_CONTENT_PATH?.trim().replace(/^\/+|\/+$/g, "") ||
    "web/content";
  const contentPath = normalizeRelPath(rawContentPath);

  if (!token || !repoFull) {
    throw new StorageSyncError(
      "GITHUB_TOKEN e GITHUB_REPO são obrigatórios para sincronização via GitHub."
    );
  }

  const parts = repoFull.split("/");
  if (parts.length !== 2 || !parts[0] || !parts[1] || /\s/.test(repoFull)) {
    throw new StorageValidationError(
      "GITHUB_REPO deve estar no formato 'owner/repo'.",
      [{ path: "GITHUB_REPO", message: "Formato esperado: owner/repo" }]
    );
  }

  return {
    token,
    owner: parts[0],
    repo: parts[1],
    branch,
    contentPath,
  };
}

function buildContentsUrl(config: GitHubConfig, relpath: string): string {
  const normalized = normalizeRelPath(relpath);
  const repoPath = `${config.contentPath}/${normalized}`
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  return `https://api.github.com/repos/${encodeURIComponent(config.owner)}/${encodeURIComponent(config.repo)}/contents/${repoPath}`;
}

function buildHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "caiodetz-web-cms",
    "Content-Type": "application/json",
  };
}

async function fetchExistingSha(
  config: GitHubConfig,
  relpath: string
): Promise<string | undefined> {
  const url = `${buildContentsUrl(config, relpath)}?ref=${encodeURIComponent(config.branch)}`;
  const response = await fetch(url, {
    method: "GET",
    headers: buildHeaders(config.token),
    cache: "no-store",
  });

  if (response.status === 404) {
    return undefined;
  }

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new StorageSyncError(
      `Falha ao consultar GitHub Contents API (${response.status}): ${body || response.statusText}`
    );
  }

  const data = (await response.json()) as { sha?: string };
  return typeof data.sha === "string" ? data.sha : undefined;
}

export async function commitGitHubContent(
  relpath: string,
  content: string,
  commitMessage: string
): Promise<void> {
  const config = getGitHubConfig();
  const sha = await fetchExistingSha(config, relpath);
  const url = buildContentsUrl(config, relpath);

  const response = await fetch(url, {
    method: "PUT",
    headers: buildHeaders(config.token),
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(content, "utf8").toString("base64"),
      branch: config.branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new StorageSyncError(
      `Falha ao gravar no GitHub (${response.status}): ${body || response.statusText}`
    );
  }
}

export async function deleteGitHubContent(
  relpath: string,
  commitMessage: string
): Promise<void> {
  const config = getGitHubConfig();
  const sha = await fetchExistingSha(config, relpath);
  if (!sha) {
    return;
  }

  const url = buildContentsUrl(config, relpath);
  const response = await fetch(url, {
    method: "DELETE",
    headers: buildHeaders(config.token),
    body: JSON.stringify({
      message: commitMessage,
      sha,
      branch: config.branch,
    }),
  });

  if (!response.ok && response.status !== 404) {
    const body = await response.text().catch(() => "");
    throw new StorageSyncError(
      `Falha ao excluir no GitHub (${response.status}): ${body || response.statusText}`
    );
  }
}
