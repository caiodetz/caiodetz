import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { BlogPost, ResumeData, SiteContent } from "@/lib/schemas";

export interface EnvSnapshot {
  CONTENT_DIR?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  ADMIN_SESSION_SECRET?: string;
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GITHUB_BRANCH?: string;
  GITHUB_CONTENT_PATH?: string;
}

const TRACKED_ENV_KEYS: Array<keyof EnvSnapshot> = [
  "CONTENT_DIR",
  "ADMIN_USERNAME",
  "ADMIN_PASSWORD",
  "ADMIN_SESSION_SECRET",
  "GITHUB_TOKEN",
  "GITHUB_REPO",
  "GITHUB_BRANCH",
  "GITHUB_CONTENT_PATH",
];

export function captureEnv(): EnvSnapshot {
  const snapshot: EnvSnapshot = {};
  for (const key of TRACKED_ENV_KEYS) {
    snapshot[key] = process.env[key];
  }
  return snapshot;
}

export function restoreEnv(snapshot: EnvSnapshot): void {
  for (const key of TRACKED_ENV_KEYS) {
    const val = snapshot[key];
    if (val === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = val;
    }
  }
}

export async function createTempContentDir(
  seedFromRepo = false
): Promise<string> {
  const tmpRoot = await fs.mkdtemp(path.join(os.tmpdir(), "caiodetz-test-"));
  const contentDir = path.join(tmpRoot, "content");
  if (seedFromRepo) {
    const repoContentDir = path.join(process.cwd(), "content");
    await fs.cp(repoContentDir, contentDir, { recursive: true });
  } else {
    await fs.mkdir(contentDir, { recursive: true });
  }
  return contentDir;
}

export async function removeTempContentDir(contentDir: string): Promise<void> {
  const tmpRoot = path.dirname(contentDir);
  if (tmpRoot.startsWith(os.tmpdir())) {
    await fs.rm(tmpRoot, { recursive: true, force: true });
  }
}

export function makeValidSiteContent(
  overrides: Partial<SiteContent> = {}
): SiteContent {
  return {
    profile: {
      name: "Caio Detz",
      tagline: "Programador at Sorriso, Brasil",
      bio: "",
      avatarUrl: "/perfil.png",
      location: "Sorriso, MT",
    },
    navigation: {
      showBlogLink: true,
      showResumeLink: true,
      blogLabel: "Blog",
      resumeLabel: "Currículo",
    },
    cards: [
      {
        id: "github",
        title: "GitHub",
        description: "Projetos e POCs.",
        href: "https://github.com/caiodetz",
        external: true,
        visible: true,
      },
    ],
    projects: [],
    footerText: "© 2026 Caio Detz.",
    seo: {
      title: "Caio Detz",
      description: "Site pessoal",
      keywords: ["Caio Detz"],
    },
    ...overrides,
  };
}

export function makeValidBlogPost(
  overrides: Partial<BlogPost> = {}
): BlogPost {
  return {
    title: "Post de Teste",
    slug: "post-de-teste",
    summary: "Resumo do post de teste.",
    status: "published",
    publishedAt: "2026-03-10",
    tags: ["Next.js", "TypeScript"],
    seo: {},
    content: "# Olá mundo\n\nConteúdo de exemplo em Markdown.",
    ...overrides,
  };
}

export function makeValidResumeData(
  overrides: Partial<ResumeData> = {}
): ResumeData {
  return {
    name: "CAIO DETZ",
    objective: "Atuar como Front End Developer.",
    contact: {
      phone: "6699327198",
      email: "caiodetz654@gmail.com",
      instagram: "https://www.instagram.com/caiodetz/",
      website: "https://caiodetz.com.br",
      linkedin: "https://www.linkedin.com/in/caiodetz/",
      address: "Rua São Pedro, nº 1210, Sorriso, 78891-014, MT",
    },
    skills: [{ name: "Boa comunicação", level: "Experiente" }],
    languages: [{ name: "Inglês", level: "Conversacional" }],
    experience: [
      {
        role: "ANALISTA DE PROJETO",
        company: "JMC Automação Industrial.",
        period: "",
        description: "Desenvolvimento SCADA/IHM.",
      },
    ],
    complementaryActivities: {
      title: "ATIVIDADES COMPLEMENTARES",
      description: "Projetos independentes.",
    },
    education: [
      {
        title: "GRADUAÇÃO - ADS",
        institution: "Uninter.",
        period: "01/2023 - Atual",
      },
    ],
    qualifications: {
      title: "QUALIFICAÇÕES E CURSOS COMPLEMENTARES",
      description: "Estudo contínuo.",
    },
    ...overrides,
  };
}
