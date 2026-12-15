import Link from "next/link";
import type { SiteContent } from "@/lib/schemas";
import { readSiteContent } from "@/lib/storage";

export interface SiteHeaderProps {
  siteName?: string;
  navigation?: SiteContent["navigation"];
  currentPath?: "/" | "/blog" | "/curriculo";
}

const DEFAULT_NAV: SiteContent["navigation"] = {
  showBlogLink: true,
  showResumeLink: true,
  blogLabel: "Blog",
  resumeLabel: "Currículo",
};

export default async function SiteHeader({
  siteName,
  navigation,
  currentPath,
}: SiteHeaderProps) {
  let resolvedName = siteName;
  let resolvedNav = navigation;

  if (!resolvedName || !resolvedNav) {
    try {
      const site = await readSiteContent();
      resolvedName = resolvedName ?? site.profile.name;
      resolvedNav = resolvedNav ?? site.navigation;
    } catch {
      resolvedName = resolvedName ?? "Caio Detz";
      resolvedNav = resolvedNav ?? DEFAULT_NAV;
    }
  }

  return (
    <header className="print-hidden print:hidden border-b border-gray-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="text-base font-semibold tracking-tight text-[#24292e] hover:text-blue-600 transition-colors"
        >
          {resolvedName}
        </Link>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-5 text-sm font-medium text-gray-600"
        >
          <Link
            href="/"
            className={
              currentPath === "/"
                ? "text-[#24292e] font-semibold"
                : "hover:text-[#24292e] transition-colors"
            }
          >
            Início
          </Link>

          {resolvedNav.showBlogLink && (
            <Link
              href="/blog"
              className={
                currentPath === "/blog"
                  ? "text-[#24292e] font-semibold"
                  : "hover:text-[#24292e] transition-colors"
              }
            >
              {resolvedNav.blogLabel}
            </Link>
          )}

          {resolvedNav.showResumeLink && (
            <Link
              href="/curriculo"
              className={
                currentPath === "/curriculo"
                  ? "text-[#24292e] font-semibold"
                  : "hover:text-[#24292e] transition-colors"
              }
            >
              {resolvedNav.resumeLabel}
            </Link>
          )}
        </nav>
      </div>
    </header>
  );
}
