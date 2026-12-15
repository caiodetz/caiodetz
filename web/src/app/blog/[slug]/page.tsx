import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { MDXRemote } from "next-mdx-remote/rsc";
import rehypePrettyCode from "rehype-pretty-code";
import remarkGfm from "remark-gfm";
import { ArrowLeft, Calendar, RefreshCw } from "lucide-react";
import SiteHeader from "@/components/SiteHeader";
import { getPostBySlug } from "@/lib/storage";

export const dynamic = "force-dynamic";

type BlogPostPageProps = {
  params: Promise<{ slug: string }>;
};

function formatDate(iso: string): string {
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

export async function generateMetadata({
  params,
}: BlogPostPageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post || post.status !== "published") {
    return {
      title: "Artigo não encontrado — Caio Detz",
      robots: { index: false, follow: false },
    };
  }

  const title = post.seo?.title || post.title;
  const description = post.seo?.description || post.summary;
  const ogImage = post.seo?.ogImage || post.coverImage;
  const keywords =
    post.seo?.keywords && post.seo.keywords.length > 0
      ? post.seo.keywords
      : post.tags;
  const canonical = post.seo?.canonicalUrl || `/blog/${post.slug}`;

  return {
    title,
    description,
    keywords,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "article",
      title,
      description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      tags: post.tags,
      images: ogImage ? [ogImage] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: ogImage ? [ogImage] : undefined,
    },
  };
}

export default async function BlogPostPage({ params }: BlogPostPageProps) {
  const { slug } = await params;
  const post = await getPostBySlug(slug);

  if (!post || post.status !== "published") {
    notFound();
  }

  return (
    <div className="min-h-screen bg-white text-[#24292e] flex flex-col">
      <SiteHeader currentPath="/blog" />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8">
          <Link
            href="/blog"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-[#24292e] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar para o blog</span>
          </Link>
        </div>

        <article>
          <header className="mb-8 space-y-4 border-b border-gray-200 pb-6">
            <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
              <time
                dateTime={post.publishedAt}
                className="inline-flex items-center gap-1.5"
              >
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Publicado em {formatDate(post.publishedAt)}</span>
              </time>

              {post.updatedAt && (
                <time
                  dateTime={post.updatedAt}
                  className="inline-flex items-center gap-1.5"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Atualizado em {formatDate(post.updatedAt)}</span>
                </time>
              )}
            </div>

            <h1 className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl">
              {post.title}
            </h1>

            <p className="text-lg leading-relaxed text-gray-600">
              {post.summary}
            </p>

            {post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {post.tags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/blog?tag=${encodeURIComponent(tag)}`}
                    className="rounded-md bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-200 transition-colors"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            )}

            {post.coverImage && (
              <div className="overflow-hidden rounded-xl border border-gray-200 pt-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={post.coverImage}
                  alt={post.title}
                  className="max-h-96 w-full object-cover"
                />
              </div>
            )}
          </header>

          <div className="prose prose-gray max-w-none prose-headings:scroll-mt-20 prose-headings:font-bold prose-a:text-blue-600 prose-a:no-underline hover:prose-a:underline prose-img:rounded-lg">
            <MDXRemote
              source={post.content}
              options={{
                mdxOptions: {
                  remarkPlugins: [remarkGfm],
                  rehypePlugins: [
                    [
                      rehypePrettyCode,
                      {
                        theme: "github-dark",
                        keepBackground: true,
                      },
                    ],
                  ],
                },
                blockJS: true,
              }}
            />
          </div>
        </article>
      </main>
    </div>
  );
}
