import type { Metadata } from "next";
import Link from "next/link";
import { Calendar, Search, Tag, X } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import { listPosts } from "@/lib/storage";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Blog — Caio Detz",
  description:
    "Artigos técnicos sobre desenvolvimento web, TypeScript, Next.js, automação e sistemas.",
};

function getSingleParam(
  value: string | string[] | undefined
): string {
  if (Array.isArray(value)) {
    return (value[0] ?? "").trim();
  }
  return (value ?? "").trim();
}

function formatPublishedDate(iso: string): string {
  const dateOnlyMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  const date = dateOnlyMatch
    ? new Date(
        Date.UTC(
          Number(dateOnlyMatch[1]),
          Number(dateOnlyMatch[2]) - 1,
          Number(dateOnlyMatch[3])
        )
      )
    : new Date(iso);

  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function buildBlogHref(params: { q?: string; tag?: string }): string {
  const sp = new URLSearchParams();
  if (params.q && params.q.trim().length > 0) {
    sp.set("q", params.q.trim());
  }
  if (params.tag && params.tag.trim().length > 0) {
    sp.set("tag", params.tag.trim());
  }
  const qs = sp.toString();
  return qs ? `/blog?${qs}` : "/blog";
}

export default async function BlogPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; tag?: string | string[] }>;
}) {
  const resolvedParams = await searchParams;
  const query = getSingleParam(resolvedParams.q);
  const selectedTag = getSingleParam(resolvedParams.tag);

  const publishedPosts = await listPosts({ includeDrafts: false });

  const tagMap = new Map<string, string>();
  for (const post of publishedPosts) {
    for (const tag of post.tags) {
      const key = tag.toLocaleLowerCase("pt-BR");
      if (!tagMap.has(key)) {
        tagMap.set(key, tag);
      }
    }
  }
  const allTags = Array.from(tagMap.values()).sort((a, b) =>
    a.localeCompare(b, "pt-BR")
  );

  const normalizedQuery = query.toLocaleLowerCase("pt-BR");
  const normalizedTag = selectedTag.toLocaleLowerCase("pt-BR");

  const filteredPosts = publishedPosts.filter((post) => {
    const matchesTag =
      !normalizedTag ||
      post.tags.some((t) => t.toLocaleLowerCase("pt-BR") === normalizedTag);

    if (!matchesTag) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    return (
      post.title.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
      post.summary.toLocaleLowerCase("pt-BR").includes(normalizedQuery) ||
      post.tags.some((t) =>
        t.toLocaleLowerCase("pt-BR").includes(normalizedQuery)
      )
    );
  });

  const hasActiveFilter = query.length > 0 || selectedTag.length > 0;

  return (
    <div className="min-h-screen bg-white text-[#24292e] flex flex-col">
      <SiteHeader currentPath="/blog" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
        <header className="mb-8 space-y-2 border-b border-gray-200 pb-6">
          <h1 className="text-3xl font-bold tracking-tight text-gray-900">
            Blog
          </h1>
          <p className="text-base text-gray-600">
            Notas técnicas, arquitetura de software, automação e projetos.
          </p>
        </header>

        <section aria-label="Filtros do blog" className="mb-8 space-y-4">
          <form
            method="GET"
            action="/blog"
            className="flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            {selectedTag && (
              <input type="hidden" name="tag" value={selectedTag} />
            )}
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
                aria-hidden="true"
              />
              <input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Buscar por título, resumo ou tag..."
                aria-label="Buscar artigos"
                className="w-full rounded-lg border border-gray-200 bg-white py-2 pl-9 pr-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="rounded-lg bg-[#24292e] px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 transition-colors"
              >
                Buscar
              </button>
              {hasActiveFilter && (
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:border-gray-300 hover:text-gray-900 transition-colors"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Limpar</span>
                </Link>
              )}
            </div>
          </form>

          {allTags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium uppercase tracking-wider text-gray-500">
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                Tags:
              </span>
              <Link
                href={buildBlogHref({ q: query })}
                className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                  !selectedTag
                    ? "bg-[#24292e] text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}
              >
                Todas
              </Link>
              {allTags.map((tag) => {
                const isSelected =
                  tag.toLocaleLowerCase("pt-BR") === normalizedTag;
                const href = buildBlogHref({
                  q: query,
                  tag: isSelected ? undefined : tag,
                });

                return (
                  <Link
                    key={tag}
                    href={href}
                    className={`rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                      isSelected
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}
                  >
                    {tag}
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {filteredPosts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-gray-200 p-10 text-center space-y-3">
            <p className="text-base font-medium text-gray-800">
              {hasActiveFilter
                ? "Nenhum artigo publicado corresponde aos filtros selecionados."
                : "Nenhum artigo publicado ainda."}
            </p>
            {hasActiveFilter && (
              <div>
                <Link
                  href="/blog"
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Ver todos os artigos
                </Link>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {filteredPosts.map((post) => (
              <article
                key={post.slug}
                className="group rounded-xl border border-gray-200 bg-white p-5 sm:p-6 hover:border-blue-400 transition-colors"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  {post.coverImage && (
                    <Link
                      href={`/blog/${post.slug}`}
                      className="block shrink-0 overflow-hidden rounded-lg border border-gray-100 sm:w-44"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={post.coverImage}
                        alt={post.title}
                        className="h-36 w-full object-cover sm:h-28"
                      />
                    </Link>
                  )}

                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                      <time
                        dateTime={post.publishedAt}
                        className="inline-flex items-center gap-1.5"
                      >
                        <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{formatPublishedDate(post.publishedAt)}</span>
                      </time>
                    </div>

                    <h2 className="text-xl font-bold tracking-tight text-gray-900 group-hover:text-blue-600 transition-colors">
                      <Link href={`/blog/${post.slug}`}>{post.title}</Link>
                    </h2>

                    <p className="text-sm leading-relaxed text-gray-600">
                      {post.summary}
                    </p>

                    {post.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {post.tags.map((tag) => (
                          <Link
                            key={tag}
                            href={buildBlogHref({ q: query, tag })}
                            className="rounded-md bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700 hover:bg-gray-200 transition-colors"
                          >
                            {tag}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
