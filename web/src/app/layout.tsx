import type { Metadata } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { readSiteContent } from "@/lib/storage";
import "./globals.css";

const FALLBACK_TITLE = "Caio Detz";
const FALLBACK_DESCRIPTION = "Programador at Sorriso, Brasil 🇧🇷";
const FALLBACK_KEYWORDS = [
  "Caio Detz",
  "Programador",
  "Next.Js",
  "Desenvolvedor Web",
  "Desenvolvedor Mobile",
  "Sorriso",
  "Mato-grosso",
];
const FALLBACK_OG_IMAGE = "https://caiodetz.com.br/perfil.webp";

function resolveSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) return "https://caiodetz.com.br";
  try {
    return new URL(raw).toString().replace(/\/$/, "");
  } catch {
    return "https://caiodetz.com.br";
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const siteUrl = resolveSiteUrl();

  let title = FALLBACK_TITLE;
  let description = FALLBACK_DESCRIPTION;
  let keywords = FALLBACK_KEYWORDS;
  let ogImage = FALLBACK_OG_IMAGE;
  let authorName = FALLBACK_TITLE;

  try {
    const site = await readSiteContent();
    title = site.seo.title || site.profile.name || FALLBACK_TITLE;
    description = site.seo.description || site.profile.tagline || FALLBACK_DESCRIPTION;
    keywords = site.seo.keywords.length > 0 ? site.seo.keywords : FALLBACK_KEYWORDS;
    ogImage = site.seo.ogImage || FALLBACK_OG_IMAGE;
    authorName = site.profile.name || FALLBACK_TITLE;
  } catch {
    // Use static fallbacks when content/site.json is unavailable during early build stages
  }

  let metadataBase: URL | undefined;
  try {
    metadataBase = new URL(siteUrl);
  } catch {
    metadataBase = undefined;
  }

  return {
    metadataBase,
    title,
    description,
    creator: authorName,
    publisher: authorName,
    authors: {
      name: authorName,
      url: siteUrl,
    },
    keywords,
    openGraph: {
      url: siteUrl,
      type: "website",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      site: siteUrl,
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-br">
      <body>
        <SpeedInsights />
        {children}
      </body>
    </html>
  );
}
