"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ChevronDown,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  Save,
  Search,
  Trash2,
} from "lucide-react";
import type { BlogPost, BlogPostSummary } from "@/lib/schemas";
import AdminAlert, { type ValidationIssue } from "./AdminAlert";

interface BlogManagerProps {
  initialPosts: BlogPostSummary[];
}

interface PostFormState {
  title: string;
  slug: string;
  summary: string;
  status: "draft" | "published";
  publishedAt: string;
  updatedAt: string;
  tagsText: string;
  coverImage: string;
  content: string;
  seoTitle: string;
  seoDescription: string;
  seoOgImage: string;
  seoCanonicalUrl: string;
  seoKeywordsText: string;
}

function getTodayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

function slugifyTitle(title: string): string {
  return title
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 100);
}

function emptyFormState(): PostFormState {
  return {
    title: "",
    slug: "",
    summary: "",
    status: "draft",
    publishedAt: getTodayIsoDate(),
    updatedAt: "",
    tagsText: "",
    coverImage: "",
    content: "",
    seoTitle: "",
    seoDescription: "",
    seoOgImage: "",
    seoCanonicalUrl: "",
    seoKeywordsText: "",
  };
}

function postToFormState(post: BlogPost): PostFormState {
  return {
    title: post.title,
    slug: post.slug,
    summary: post.summary,
    status: post.status,
    publishedAt: post.publishedAt.slice(0, 10),
    updatedAt: post.updatedAt ? post.updatedAt.slice(0, 10) : "",
    tagsText: post.tags.join(", "),
    coverImage: post.coverImage ?? "",
    content: post.content,
    seoTitle: post.seo?.title ?? "",
    seoDescription: post.seo?.description ?? "",
    seoOgImage: post.seo?.ogImage ?? "",
    seoCanonicalUrl: post.seo?.canonicalUrl ?? "",
    seoKeywordsText: post.seo?.keywords?.join(", ") ?? "",
  };
}

function toSummary(post: BlogPost): BlogPostSummary {
  return {
    title: post.title,
    slug: post.slug,
    summary: post.summary,
    status: post.status,
    publishedAt: post.publishedAt,
    updatedAt: post.updatedAt,
    tags: post.tags,
    coverImage: post.coverImage,
    seo: post.seo,
  };
}

export default function BlogManager({ initialPosts }: BlogManagerProps) {
  const [posts, setPosts] = useState<BlogPostSummary[]>(initialPosts);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<
    "all" | "published" | "draft"
  >("all");

  const [editingOriginalSlug, setEditingOriginalSlug] = useState<string | null>(
    null
  );
  const [slugTouched, setSlugTouched] = useState(false);
  const [form, setForm] = useState<PostFormState>(emptyFormState);
  const [showSeo, setShowSeo] = useState(false);

  const [loadingPostSlug, setLoadingPostSlug] = useState<string | null>(null);
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);
  const [confirmDeleteSlug, setConfirmDeleteSlug] = useState<string | null>(
    null
  );
  const [deletingSlug, setDeletingSlug] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [alert, setAlert] = useState<{
    type: "success" | "error";
    message: string;
    issues?: ValidationIssue[];
  } | null>(null);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      if (statusFilter !== "all" && post.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.slug.toLowerCase().includes(q) ||
        post.summary.toLowerCase().includes(q) ||
        post.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [posts, searchQuery, statusFilter]);

  function startNewPost() {
    setEditingOriginalSlug(null);
    setSlugTouched(false);
    setForm(emptyFormState());
    setAlert(null);
    setConfirmDeleteSlug(null);
  }

  async function refreshPostList() {
    const res = await fetch("/api/admin/posts");
    if (res.ok) {
      const data = (await res.json()) as { posts: BlogPostSummary[] };
      setPosts(data.posts);
    }
  }

  async function handleSelectEdit(slug: string) {
    setLoadingPostSlug(slug);
    setAlert(null);
    setConfirmDeleteSlug(null);
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(slug)}`);
      const data = (await res.json().catch(() => ({}))) as {
        post?: BlogPost;
        error?: string;
      };

      if (!res.ok || !data.post) {
        setAlert({
          type: "error",
          message: data.error ?? `Falha ao carregar o artigo '${slug}'.`,
        });
        return;
      }

      setEditingOriginalSlug(data.post.slug);
      setSlugTouched(true);
      setForm(postToFormState(data.post));
      if (
        data.post.seo?.title ||
        data.post.seo?.description ||
        data.post.seo?.ogImage ||
        data.post.seo?.canonicalUrl ||
        (data.post.seo?.keywords && data.post.seo.keywords.length > 0)
      ) {
        setShowSeo(true);
      }
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao carregar artigo.",
      });
    } finally {
      setLoadingPostSlug(null);
    }
  }

  async function handleQuickToggleStatus(summary: BlogPostSummary) {
    setTogglingSlug(summary.slug);
    setAlert(null);
    try {
      const getRes = await fetch(
        `/api/admin/posts/${encodeURIComponent(summary.slug)}`
      );
      const getData = (await getRes.json().catch(() => ({}))) as {
        post?: BlogPost;
        error?: string;
      };
      if (!getRes.ok || !getData.post) {
        setAlert({
          type: "error",
          message: getData.error ?? "Não foi possível ler o artigo.",
        });
        return;
      }

      const nextStatus =
        getData.post.status === "published" ? "draft" : "published";
      const putRes = await fetch(
        `/api/admin/posts/${encodeURIComponent(summary.slug)}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...getData.post,
            status: nextStatus,
          }),
        }
      );

      const putData = (await putRes.json().catch(() => ({}))) as {
        post?: BlogPost;
        error?: string;
        issues?: ValidationIssue[];
      };

      if (!putRes.ok || !putData.post) {
        setAlert({
          type: "error",
          message: putData.error ?? "Erro ao atualizar status do artigo.",
          issues: putData.issues,
        });
        return;
      }

      const updatedPost = putData.post;
      setPosts((prev) =>
        prev.map((item) =>
          item.slug === summary.slug ? toSummary(updatedPost) : item
        )
      );
      if (editingOriginalSlug === summary.slug) {
        setForm(postToFormState(updatedPost));
      }
      setAlert({
        type: "success",
        message:
          nextStatus === "published"
            ? `Artigo "${updatedPost.title}" publicado.`
            : `Artigo "${updatedPost.title}" movido para rascunho.`,
      });
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao alterar status.",
      });
    } finally {
      setTogglingSlug(null);
    }
  }

  async function handleDelete(slug: string) {
    setDeletingSlug(slug);
    setAlert(null);
    try {
      const res = await fetch(`/api/admin/posts/${encodeURIComponent(slug)}`, {
        method: "DELETE",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        error?: string;
      };

      if (!res.ok) {
        setAlert({
          type: "error",
          message: data.error ?? "Erro ao excluir artigo.",
        });
        return;
      }

      setPosts((prev) => prev.filter((item) => item.slug !== slug));
      if (editingOriginalSlug === slug) {
        startNewPost();
      }
      setConfirmDeleteSlug(null);
      setAlert({
        type: "success",
        message: `Artigo '${slug}' excluído com sucesso.`,
      });
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao excluir artigo.",
      });
    } finally {
      setDeletingSlug(null);
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setAlert(null);

    const seoKeywords = form.seoKeywordsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      title: form.title,
      slug: form.slug,
      summary: form.summary,
      status: form.status,
      publishedAt: form.publishedAt,
      updatedAt: form.updatedAt.trim() || undefined,
      tags: form.tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
      coverImage: form.coverImage.trim() || undefined,
      content: form.content,
      seo: {
        title: form.seoTitle.trim() || undefined,
        description: form.seoDescription.trim() || undefined,
        ogImage: form.seoOgImage.trim() || undefined,
        canonicalUrl: form.seoCanonicalUrl.trim() || undefined,
        keywords: seoKeywords.length > 0 ? seoKeywords : undefined,
      },
    };

    const isEditing = editingOriginalSlug !== null;
    const url = isEditing
      ? `/api/admin/posts/${encodeURIComponent(editingOriginalSlug)}`
      : "/api/admin/posts";

    try {
      const res = await fetch(url, {
        method: isEditing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        post?: BlogPost;
        error?: string;
        issues?: ValidationIssue[];
      };

      if (!res.ok || !data.post) {
        setAlert({
          type: "error",
          message: data.error ?? "Não foi possível salvar o artigo.",
          issues: data.issues,
        });
        return;
      }

      const savedPost = data.post;
      await refreshPostList();
      setEditingOriginalSlug(savedPost.slug);
      setSlugTouched(true);
      setForm(postToFormState(savedPost));
      setAlert({
        type: "success",
        message: isEditing
          ? `Artigo "${savedPost.title}" atualizado com sucesso.`
          : `Artigo "${savedPost.title}" criado com sucesso.`,
      });
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao salvar artigo.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      {alert && (
        <AdminAlert
          type={alert.type}
          message={alert.message}
          issues={alert.issues}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Lista de Posts */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Artigos ({posts.length})
              </h2>
              <p className="text-xs text-slate-500">
                Rascunhos ficam ocultos nas rotas públicas.
              </p>
            </div>
            <button
              type="button"
              onClick={startNewPost}
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
            >
              <Plus className="w-3.5 h-3.5" />
              Novo Artigo
            </button>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por título, slug ou tag..."
                className="w-full rounded-lg border border-slate-300 pl-9 pr-3 py-1.5 text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>
            <div className="relative">
              <select
                aria-label="Filtrar por status"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(
                    e.target.value as "all" | "published" | "draft"
                  )
                }
                className="w-full sm:w-auto appearance-none cursor-pointer rounded-lg border border-slate-300 bg-white pl-3 pr-9 py-1.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="all">Todos</option>
                <option value="published">Publicados</option>
                <option value="draft">Rascunhos</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                aria-hidden="true"
              />
            </div>
          </div>

          <div className="space-y-3 max-h-[680px] overflow-y-auto pr-1">
            {filteredPosts.map((post) => {
              const isSelected = editingOriginalSlug === post.slug;
              const isPublished = post.status === "published";
              return (
                <div
                  key={post.slug}
                  className={`rounded-lg border p-3.5 space-y-2.5 transition-colors ${
                    isSelected
                      ? "border-blue-400 bg-blue-50/40"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 truncate">
                        {post.title}
                      </h3>
                      <p className="text-xs font-mono text-slate-500 truncate">
                        /{post.slug} · {post.publishedAt.slice(0, 10)}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                        isPublished
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {isPublished ? "Publicado" : "Rascunho"}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 line-clamp-2">
                    {post.summary}
                  </p>

                  {post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {post.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600"
                        >
                          #{tag}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <button
                      type="button"
                      disabled={loadingPostSlug === post.slug}
                      onClick={() => handleSelectEdit(post.slug)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {loadingPostSlug === post.slug ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Pencil className="w-3 h-3" />
                      )}
                      Editar
                    </button>

                    <button
                      type="button"
                      disabled={togglingSlug === post.slug}
                      onClick={() => handleQuickToggleStatus(post)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      {togglingSlug === post.slug ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : isPublished ? (
                        <EyeOff className="w-3 h-3" />
                      ) : (
                        <Eye className="w-3 h-3" />
                      )}
                      {isPublished ? "Despublicar" : "Publicar"}
                    </button>

                    {isPublished && (
                      <a
                        href={`/blog/${post.slug}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Ver
                      </a>
                    )}

                    {confirmDeleteSlug === post.slug ? (
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingSlug === post.slug}
                          onClick={() => handleDelete(post.slug)}
                          className="rounded bg-red-600 px-2 py-1 text-xs font-medium text-white hover:bg-red-700"
                        >
                          {deletingSlug === post.slug
                            ? "Excluindo..."
                            : "Confirmar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteSlug(null)}
                          className="rounded border border-slate-200 px-2 py-1 text-xs text-slate-600 hover:bg-slate-50"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteSlug(post.slug)}
                        className="ml-auto inline-flex items-center gap-1 rounded border border-red-200 bg-white px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        title="Excluir artigo"
                      >
                        <Trash2 className="w-3 h-3" />
                        Excluir
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredPosts.length === 0 && (
              <p className="text-sm text-slate-500 py-6 text-center">
                Nenhum artigo encontrado para o filtro atual.
              </p>
            )}
          </div>
        </section>

        {/* Formulário Criar/Editar */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {editingOriginalSlug
                    ? `Editando: ${editingOriginalSlug}`
                    : "Criar Novo Artigo"}
                </h2>
                <p className="text-xs text-slate-500">
                  Suporta Markdown/MDX com GitHub Flavored Markdown e blocos de código.
                </p>
              </div>
              {editingOriginalSlug && form.status === "published" && (
                <a
                  href={`/blog/${form.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Abrir publicação
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Título
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((prev) => ({
                      ...prev,
                      title: nextTitle,
                      slug:
                        !editingOriginalSlug && !slugTouched
                          ? slugifyTitle(nextTitle)
                          : prev.slug,
                    }));
                  }}
                  placeholder="Ex.: Da automação industrial ao Next.js"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Slug
                </label>
                <input
                  type="text"
                  required
                  value={form.slug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setForm((prev) => ({ ...prev, slug: e.target.value }));
                  }}
                  placeholder="meu-artigo-tecnico"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono"
                />
                <p className="mt-1 text-[11px] text-slate-500 font-mono">
                  URL: /blog/{form.slug || "slug-do-artigo"}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Status
                </label>
                <div className="relative">
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        status: e.target.value as "draft" | "published",
                      }))
                    }
                    className="w-full appearance-none cursor-pointer rounded-lg border border-slate-300 bg-white pl-3 pr-9 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="draft">Rascunho (Draft)</option>
                    <option value="published">Publicado (Published)</option>
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
                    aria-hidden="true"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Data de Publicação
                </label>
                <input
                  type="date"
                  required
                  value={form.publishedAt}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      publishedAt: e.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Atualizado em (opcional)
                </label>
                <input
                  type="date"
                  value={form.updatedAt}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, updatedAt: e.target.value }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Tags (separadas por vírgula)
                </label>
                <input
                  type="text"
                  value={form.tagsText}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, tagsText: e.target.value }))
                  }
                  placeholder="nextjs, typescript, linux"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Imagem de Capa (opcional)
                </label>
                <input
                  type="text"
                  value={form.coverImage}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      coverImage: e.target.value,
                    }))
                  }
                  placeholder="/perfil.png ou https://..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Resumo
              </label>
              <textarea
                rows={2}
                required
                value={form.summary}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, summary: e.target.value }))
                }
                placeholder="Breve descrição exibida na listagem do blog e metadados."
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Conteúdo (Markdown / MDX)
              </label>
              <textarea
                rows={14}
                required
                value={form.content}
                onChange={(e) =>
                  setForm((prev) => ({ ...prev, content: e.target.value }))
                }
                placeholder={"## Introdução\n\nEscreva seu artigo em Markdown/MDX...\n\n```ts\nconsole.log('Olá mundo');\n```"}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono leading-relaxed"
              />
            </div>

            {/* SEO colapsável */}
            <div className="rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => setShowSeo((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                <span>Metadados SEO (opcional)</span>
                {showSeo ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>

              {showSeo && (
                <div className="p-4 pt-2 border-t border-slate-200 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        SEO Title
                      </label>
                      <input
                        type="text"
                        value={form.seoTitle}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            seoTitle: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        SEO OG Image
                      </label>
                      <input
                        type="text"
                        value={form.seoOgImage}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            seoOgImage: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      SEO Description
                    </label>
                    <textarea
                      rows={2}
                      value={form.seoDescription}
                      onChange={(e) =>
                        setForm((prev) => ({
                          ...prev,
                          seoDescription: e.target.value,
                        }))
                      }
                      className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Canonical URL
                      </label>
                      <input
                        type="text"
                        value={form.seoCanonicalUrl}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            seoCanonicalUrl: e.target.value,
                          }))
                        }
                        placeholder="https://caiodetz.com.br/blog/..."
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Keywords SEO (separadas por vírgula)
                      </label>
                      <input
                        type="text"
                        value={form.seoKeywordsText}
                        onChange={(e) =>
                          setForm((prev) => ({
                            ...prev,
                            seoKeywordsText: e.target.value,
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
              {editingOriginalSlug && (
                <button
                  type="button"
                  onClick={startNewPost}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancelar edição
                </button>
              )}
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {editingOriginalSlug
                      ? "Atualizar Artigo"
                      : "Criar Artigo"}
                  </>
                )}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
