import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, BookOpen, FileText, MapPin } from "lucide-react";
import Card from "@/components/Card";
import SiteHeader from "@/components/SiteHeader";
import { readSiteContent } from "@/lib/storage";

export const dynamic = "force-dynamic";

function isExternalHref(href: string): boolean {
  return /^(https?:|mailto:|tel:)/i.test(href);
}

export default async function Home() {
  const site = await readSiteContent();
  const visibleCards = site.cards.filter((card) => card.visible);
  const visibleProjects = site.projects.filter((project) => project.visible);

  return (
    <div className="min-h-screen bg-white text-gray-900 flex flex-col">
      <SiteHeader
        siteName={site.profile.name}
        navigation={site.navigation}
        currentPath="/"
      />

      <div className="flex-1 flex flex-col justify-between pt-12 sm:pt-16">
        <div className="container mx-auto px-6 py-4 text-center space-y-4">
          <div className="w-48 h-48 mx-auto overflow-hidden rounded-full relative border border-gray-100 shadow-sm">
            <Image
              src={site.profile.avatarUrl}
              alt={site.profile.name}
              fill
              sizes="192px"
              className="object-cover"
              priority
            />
          </div>

          <h1 className="text-4xl font-semibold tracking-tight">
            {site.profile.name}
          </h1>
          <p className="text-xl text-gray-800">{site.profile.tagline}</p>

          {site.profile.location.trim().length > 0 && (
            <p className="inline-flex items-center justify-center gap-1.5 text-sm text-gray-500">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{site.profile.location}</span>
            </p>
          )}

          {site.profile.bio.trim().length > 0 && (
            <p className="mx-auto max-w-xl text-base leading-relaxed text-gray-600">
              {site.profile.bio}
            </p>
          )}

          {(site.navigation.showBlogLink || site.navigation.showResumeLink) && (
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              {site.navigation.showBlogLink && (
                <Link
                  href="/blog"
                  className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm font-medium text-gray-700 hover:border-blue-400 hover:text-blue-500 transition-colors"
                >
                  <BookOpen className="h-4 w-4" aria-hidden="true" />
                  <span>{site.navigation.blogLabel}</span>
                </Link>
              )}
              {site.navigation.showResumeLink && (
                <Link
                  href="/curriculo"
                  className="inline-flex items-center gap-2 rounded-full border border-gray-200 bg-white px-4 py-1.5 text-sm font-medium text-gray-700 hover:border-blue-400 hover:text-blue-500 transition-colors"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>{site.navigation.resumeLabel}</span>
                </Link>
              )}
            </div>
          )}
        </div>

        <main className="container mx-auto max-w-[750px] px-4 py-8 space-y-10">
          {visibleCards.length > 0 && (
            <section
              aria-label="Links principais"
              className="grid grid-cols-1 sm:grid-cols-2 gap-6"
            >
              {visibleCards.map((card) => (
                <Card
                  key={card.id}
                  title={card.title}
                  href={card.href}
                  external={card.external}
                >
                  {card.description}
                </Card>
              ))}
            </section>
          )}

          {visibleProjects.length > 0 && (
            <section aria-labelledby="projetos-heading" className="space-y-4">
              <h2
                id="projetos-heading"
                className="text-lg font-semibold text-gray-900"
              >
                Projetos
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {visibleProjects.map((project) => {
                  const external = project.href
                    ? isExternalHref(project.href)
                    : false;

                  return (
                    <article
                      key={project.id}
                      className="rounded-lg border border-gray-200 bg-white p-5 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="font-semibold text-gray-900">
                            {project.href ? (
                              <Link
                                href={project.href}
                                target={external ? "_blank" : undefined}
                                rel={
                                  external ? "noopener noreferrer" : undefined
                                }
                                className="inline-flex items-center gap-1 hover:text-blue-500 transition-colors"
                              >
                                <span>{project.name}</span>
                                <ArrowUpRight
                                  className="h-4 w-4 shrink-0"
                                  aria-hidden="true"
                                />
                              </Link>
                            ) : (
                              project.name
                            )}
                          </h3>
                        </div>
                        <p className="text-sm leading-relaxed text-gray-600">
                          {project.description}
                        </p>
                      </div>

                      {project.tags.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {project.tags.map((tag) => (
                            <span
                              key={tag}
                              className="rounded-md bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-700"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            </section>
          )}
        </main>

        <footer className="container mx-auto mt-auto px-4 py-6 text-center">
          <p className="text-sm text-gray-600">{site.footerText}</p>
        </footer>
      </div>
    </div>
  );
}
