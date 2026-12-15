import { z } from "zod";

const FORBIDDEN_SCHEME_RE = /^\s*(javascript|data|vbscript):/i;
const ROOT_RELATIVE_PATH_RE = /^\/(?!\/|\\)/;

function hasSafeRootRelativePath(value: string): boolean {
  if (!ROOT_RELATIVE_PATH_RE.test(value)) {
    return false;
  }
  return !/[\u0000-\u001F\u007F]/.test(value);
}

function isValidHttpUrl(value: string): boolean {
  if (FORBIDDEN_SCHEME_RE.test(value) || value.startsWith("//")) {
    return false;
  }
  try {
    const parsed = new URL(value);
    return (
      (parsed.protocol === "http:" || parsed.protocol === "https:") &&
      parsed.hostname.length > 0
    );
  } catch {
    return false;
  }
}

function isValidSafeUrl(value: string): boolean {
  if (FORBIDDEN_SCHEME_RE.test(value) || value.startsWith("//")) {
    return false;
  }
  if (hasSafeRootRelativePath(value)) {
    return true;
  }
  try {
    const parsed = new URL(value);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.hostname.length > 0;
    }
    if (parsed.protocol === "mailto:") {
      return value.slice("mailto:".length).trim().length > 0;
    }
    if (parsed.protocol === "tel:") {
      return value.slice("tel:".length).trim().length > 0;
    }
    return false;
  } catch {
    return false;
  }
}

function isValidSafeUrlOrPath(value: string): boolean {
  if (FORBIDDEN_SCHEME_RE.test(value) || value.startsWith("//")) {
    return false;
  }
  if (hasSafeRootRelativePath(value)) {
    return true;
  }
  return isValidHttpUrl(value);
}

function emptyStringToUndefined<T extends z.ZodTypeAny>(schema: T) {
  return z.preprocess(
    (val) => (typeof val === "string" && val.trim() === "" ? undefined : val),
    schema
  );
}

export const SafeUrlSchema = z
  .string()
  .trim()
  .min(1, "URL obrigatória.")
  .refine(isValidSafeUrl, {
    message:
      "URL inválida. Use https://, http://, mailto:, tel: ou caminho relativo iniciado por /.",
  });

export const SafeUrlOrPathSchema = z
  .string()
  .trim()
  .min(1, "URL ou caminho obrigatório.")
  .refine(isValidSafeUrlOrPath, {
    message:
      "URL ou caminho inválido. Use https://, http:// ou caminho relativo iniciado por /.",
  });

export const SafeHttpUrlOrEmptySchema = z
  .string()
  .trim()
  .refine((val) => val === "" || isValidHttpUrl(val), {
    message: "URL inválida. Informe uma URL http(s):// válida ou deixe em branco.",
  });

export const SiteLinkCardSchema = z.object({
  id: z.string().trim().min(1, "ID do card é obrigatório."),
  title: z.string().trim().min(1, "Título é obrigatório.").max(120),
  description: z.string().trim().min(1, "Descrição é obrigatória.").max(300),
  href: SafeUrlSchema,
  external: z.boolean().default(true),
  visible: z.boolean().default(true),
});

export const SiteProjectSchema = z.object({
  id: z.string().trim().min(1, "ID do projeto é obrigatório."),
  name: z.string().trim().min(1, "Nome do projeto é obrigatório.").max(120),
  description: z.string().trim().min(1, "Descrição do projeto é obrigatória.").max(400),
  href: emptyStringToUndefined(SafeUrlSchema.optional()),
  tags: z.array(z.string().trim().min(1).max(40)).default([]),
  visible: z.boolean().default(true),
});

export const SiteContentSchema = z.object({
  profile: z.object({
    name: z.string().trim().min(1, "Nome é obrigatório.").max(100),
    tagline: z.string().trim().min(1, "Tagline é obrigatória.").max(200),
    bio: z.string().max(1000).default(""),
    avatarUrl: SafeUrlOrPathSchema,
    location: z.string().max(120).default(""),
  }),
  navigation: z.object({
    showBlogLink: z.boolean().default(true),
    showResumeLink: z.boolean().default(true),
    blogLabel: z.string().trim().min(1).max(40).default("Blog"),
    resumeLabel: z.string().trim().min(1).max(40).default("Currículo"),
  }),
  cards: z.array(SiteLinkCardSchema),
  projects: z.array(SiteProjectSchema).default([]),
  footerText: z.string().trim().min(1, "Texto do rodapé é obrigatório.").max(200),
  seo: z.object({
    title: z.string().trim().min(1, "Título de SEO é obrigatório.").max(120),
    description: z.string().trim().min(1, "Descrição de SEO é obrigatória.").max(300),
    keywords: z.array(z.string().trim().min(1)).default([]),
    ogImage: emptyStringToUndefined(SafeUrlOrPathSchema.optional()),
  }),
});

export type SiteLinkCard = z.infer<typeof SiteLinkCardSchema>;
export type SiteProject = z.infer<typeof SiteProjectSchema>;
export type SiteContent = z.infer<typeof SiteContentSchema>;

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const SlugSchema = z
  .string()
  .trim()
  .min(1, "Slug é obrigatório.")
  .max(100, "Slug deve ter no máximo 100 caracteres.")
  .regex(
    SLUG_REGEX,
    "Slug deve conter apenas letras minúsculas, números e hifens simples."
  );

const ISO_DATE_OR_DATETIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/;

export function isValidIsoCalendarDate(value: string): boolean {
  const match = ISO_DATE_OR_DATETIME_RE.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  if (
    utcDate.getUTCFullYear() !== year ||
    utcDate.getUTCMonth() !== month - 1 ||
    utcDate.getUTCDate() !== day
  ) {
    return false;
  }
  if (match[4] !== undefined) {
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);
    if (hour > 23 || minute > 59 || second > 59) {
      return false;
    }
    if (Number.isNaN(Date.parse(value))) {
      return false;
    }
  }
  return true;
}

const IsoCalendarDateSchema = z.preprocess(
  (val) => {
    if (val instanceof Date && !Number.isNaN(val.getTime())) {
      return val.toISOString();
    }
    return typeof val === "string" ? val.trim() : val;
  },
  z
    .string()
    .min(1, "Data inválida.")
    .refine(isValidIsoCalendarDate, {
      message: "Data inválida. Use formato ISO YYYY-MM-DD ou ISO-8601 válido.",
    })
);

export const BlogPostFrontmatterSchema = z.object({
  title: z.string().trim().min(1, "Título é obrigatório.").max(160),
  slug: SlugSchema,
  summary: z.string().trim().min(1, "Resumo é obrigatório.").max(400),
  status: z.enum(["draft", "published"]),
  publishedAt: IsoCalendarDateSchema,
  updatedAt: emptyStringToUndefined(IsoCalendarDateSchema.optional()),
  tags: z
    .array(z.string())
    .default([])
    .transform((items) =>
      items.map((item) => item.trim()).filter((item) => item.length > 0)
    ),
  coverImage: emptyStringToUndefined(SafeUrlOrPathSchema.optional()),
  seo: z
    .object({
      title: emptyStringToUndefined(z.string().trim().max(160).optional()),
      description: emptyStringToUndefined(z.string().trim().max(320).optional()),
      ogImage: emptyStringToUndefined(SafeUrlOrPathSchema.optional()),
      canonicalUrl: emptyStringToUndefined(SafeUrlSchema.optional()),
      keywords: z
        .array(z.string())
        .transform((items) =>
          items.map((item) => item.trim()).filter((item) => item.length > 0)
        )
        .optional(),
    })
    .default({}),
});

export const BlogPostSchema = BlogPostFrontmatterSchema.extend({
  content: z
    .string()
    .refine((val) => val.trim().length > 0, {
      message: "O conteúdo do artigo não pode estar vazio.",
    }),
});

export type BlogPostFrontmatter = z.infer<typeof BlogPostFrontmatterSchema>;
export type BlogPost = z.infer<typeof BlogPostSchema>;
export type BlogPostSummary = BlogPostFrontmatter;

export const ResumeSchema = z.object({
  name: z.string().trim().min(1, "Nome é obrigatório.").max(120),
  objective: z.string().trim().min(1, "Objetivo é obrigatório.").max(1000),
  contact: z.object({
    phone: z.string().trim().min(1, "Telefone é obrigatório.").max(60),
    email: z.string().trim().email("E-mail inválido."),
    instagram: SafeHttpUrlOrEmptySchema.optional().default(""),
    website: SafeHttpUrlOrEmptySchema.optional().default(""),
    linkedin: SafeHttpUrlOrEmptySchema.optional().default(""),
    address: z.string().trim().min(1, "Endereço é obrigatório.").max(200),
  }),
  skills: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Nome da habilidade é obrigatório.").max(100),
        level: z.string().trim().min(1, "Nível da habilidade é obrigatório.").max(60),
      })
    )
    .min(1, "Informe ao menos uma habilidade."),
  languages: z
    .array(
      z.object({
        name: z.string().trim().min(1, "Nome do idioma é obrigatório.").max(80),
        level: z.string().trim().min(1, "Nível do idioma é obrigatório.").max(60),
      })
    )
    .min(1, "Informe ao menos um idioma."),
  experience: z.array(
    z.object({
      role: z.string().trim().min(1, "Cargo é obrigatório.").max(140),
      company: z.string().trim().min(1, "Empresa é obrigatória.").max(140),
      period: z.string().trim().max(80).optional().default(""),
      description: z.string().trim().min(1, "Descrição é obrigatória.").max(3000),
    })
  ),
  complementaryActivities: z
    .object({
      title: z.string().trim().min(1).max(120).default("ATIVIDADES COMPLEMENTARES"),
      description: z.string().trim().min(1, "Descrição é obrigatória.").max(3000),
    })
    .optional(),
  education: z.array(
    z.object({
      title: z.string().trim().min(1, "Título da formação é obrigatório.").max(160),
      institution: z.string().trim().min(1, "Instituição é obrigatória.").max(200),
      period: z.string().trim().max(80).optional().default(""),
    })
  ),
  qualifications: z
    .object({
      title: z
        .string()
        .trim()
        .min(1)
        .max(140)
        .default("QUALIFICAÇÕES E CURSOS COMPLEMENTARES"),
      description: z.string().trim().min(1, "Descrição é obrigatória.").max(3000),
    })
    .optional(),
});

export type ResumeData = z.infer<typeof ResumeSchema>;

export interface FormattedZodIssue {
  path: string;
  message: string;
}

export function formatZodIssues(err: z.ZodError): FormattedZodIssue[] {
  return err.issues.map((issue) => ({
    path: issue.path.length > 0 ? issue.path.map(String).join(".") : "(root)",
    message: issue.message,
  }));
}
