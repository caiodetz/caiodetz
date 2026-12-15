"use client";

import { useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import type { SiteContent, SiteLinkCard, SiteProject } from "@/lib/schemas";
import AdminAlert, { type ValidationIssue } from "./AdminAlert";

interface SiteEditorProps {
  initialSite: SiteContent;
  onSiteSaved?: (site: SiteContent) => void;
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const target = index + direction;
  if (target < 0 || target >= list.length) {
    return list;
  }
  const next = [...list];
  const [item] = next.splice(index, 1);
  next.splice(target, 0, item);
  return next;
}

export default function SiteEditor({
  initialSite,
  onSiteSaved,
}: SiteEditorProps) {
  const [site, setSite] = useState<SiteContent>(initialSite);
  const [keywordsText, setKeywordsText] = useState(
    initialSite.seo.keywords.join(", ")
  );
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    message: string;
    issues?: ValidationIssue[];
  } | null>(null);

  function updateCard(index: number, patch: Partial<SiteLinkCard>) {
    setSite((prev) => ({
      ...prev,
      cards: prev.cards.map((card, i) =>
        i === index ? { ...card, ...patch } : card
      ),
    }));
  }

  function addCard() {
    const nextId = `card-${Date.now().toString(36)}`;
    setSite((prev) => ({
      ...prev,
      cards: [
        ...prev.cards,
        {
          id: nextId,
          title: "",
          description: "",
          href: "https://",
          external: true,
          visible: true,
        },
      ],
    }));
  }

  function removeCard(index: number) {
    setSite((prev) => ({
      ...prev,
      cards: prev.cards.filter((_, i) => i !== index),
    }));
  }

  function updateProject(index: number, patch: Partial<SiteProject>) {
    setSite((prev) => ({
      ...prev,
      projects: prev.projects.map((proj, i) =>
        i === index ? { ...proj, ...patch } : proj
      ),
    }));
  }

  function addProject() {
    const nextId = `project-${Date.now().toString(36)}`;
    setSite((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        {
          id: nextId,
          name: "",
          description: "",
          href: "",
          tags: [],
          visible: true,
        },
      ],
    }));
  }

  function removeProject(index: number) {
    setSite((prev) => ({
      ...prev,
      projects: prev.projects.filter((_, i) => i !== index),
    }));
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setStatusMessage(null);

    const payload: SiteContent = {
      ...site,
      seo: {
        ...site.seo,
        keywords: keywordsText
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean),
        ogImage: site.seo.ogImage?.trim() ? site.seo.ogImage.trim() : undefined,
      },
      projects: site.projects.map((proj) => ({
        ...proj,
        href: proj.href?.trim() ? proj.href.trim() : undefined,
      })),
    };

    try {
      const res = await fetch("/api/admin/site", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        site?: SiteContent;
        error?: string;
        issues?: ValidationIssue[];
      };

      if (!res.ok || !data.site) {
        setStatusMessage({
          type: "error",
          message: data.error ?? "Falha ao salvar configurações do site.",
          issues: data.issues,
        });
        return;
      }

      setSite(data.site);
      setKeywordsText(data.site.seo.keywords.join(", "));
      onSiteSaved?.(data.site);
      setStatusMessage({
        type: "success",
        message: "Configurações do site salvas e página inicial atualizada.",
      });
    } catch {
      setStatusMessage({
        type: "error",
        message: "Erro de rede ao salvar configurações do site.",
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {statusMessage && (
        <AdminAlert
          type={statusMessage.type}
          message={statusMessage.message}
          issues={statusMessage.issues}
        />
      )}

      {/* Perfil */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Perfil</h2>
          <p className="text-xs text-slate-500">
            Informações exibidas no cabeçalho da página inicial.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Nome
            </label>
            <input
              type="text"
              required
              value={site.profile.name}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, name: e.target.value },
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Tagline
            </label>
            <input
              type="text"
              required
              value={site.profile.tagline}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, tagline: e.target.value },
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Avatar URL ou caminho
            </label>
            <input
              type="text"
              required
              value={site.profile.avatarUrl}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, avatarUrl: e.target.value },
                }))
              }
              placeholder="/perfil.png"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Localização
            </label>
            <input
              type="text"
              value={site.profile.location}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  profile: { ...prev.profile, location: e.target.value },
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Bio (opcional)
          </label>
          <textarea
            rows={3}
            value={site.profile.bio}
            onChange={(e) =>
              setSite((prev) => ({
                ...prev,
                profile: { ...prev.profile, bio: e.target.value },
              }))
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
        </div>
      </section>

      {/* Navegação */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Navegação</h2>
          <p className="text-xs text-slate-500">
            Exibição e rótulos dos links internos para Blog e Currículo.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={site.navigation.showBlogLink}
                onChange={(e) =>
                  setSite((prev) => ({
                    ...prev,
                    navigation: {
                      ...prev.navigation,
                      showBlogLink: e.target.checked,
                    },
                  }))
                }
                className="rounded border-slate-300"
              />
              Exibir link do Blog (`/blog`)
            </label>
            <input
              type="text"
              required
              value={site.navigation.blogLabel}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  navigation: {
                    ...prev.navigation,
                    blogLabel: e.target.value,
                  },
                }))
              }
              placeholder="Blog"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div className="rounded-lg border border-slate-200 p-4 space-y-3">
            <label className="flex items-center gap-2 text-sm font-medium text-slate-800">
              <input
                type="checkbox"
                checked={site.navigation.showResumeLink}
                onChange={(e) =>
                  setSite((prev) => ({
                    ...prev,
                    navigation: {
                      ...prev.navigation,
                      showResumeLink: e.target.checked,
                    },
                  }))
                }
                className="rounded border-slate-300"
              />
              Exibir link do Currículo (`/curriculo`)
            </label>
            <input
              type="text"
              required
              value={site.navigation.resumeLabel}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  navigation: {
                    ...prev.navigation,
                    resumeLabel: e.target.value,
                  },
                }))
              }
              placeholder="Currículo"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>
      </section>

      {/* Cards de Links */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Cards de Links
            </h2>
            <p className="text-xs text-slate-500">
              Grade principal de cards exibida na página inicial.
            </p>
          </div>
          <button
            type="button"
            onClick={addCard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Card
          </button>
        </div>

        <div className="space-y-4">
          {site.cards.map((card, index) => (
            <div
              key={`${card.id}-${index}`}
              className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Card #{index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() =>
                      setSite((prev) => ({
                        ...prev,
                        cards: moveItem(prev.cards, index, -1),
                      }))
                    }
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para cima"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === site.cards.length - 1}
                    onClick={() =>
                      setSite((prev) => ({
                        ...prev,
                        cards: moveItem(prev.cards, index, 1),
                      }))
                    }
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para baixo"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCard(index)}
                    className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                    title="Remover card"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ID
                  </label>
                  <input
                    type="text"
                    required
                    value={card.id}
                    onChange={(e) => updateCard(index, { id: e.target.value })}
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Título
                  </label>
                  <input
                    type="text"
                    required
                    value={card.title}
                    onChange={(e) =>
                      updateCard(index, { title: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Destino (URL ou `/rota`)
                  </label>
                  <input
                    type="text"
                    required
                    value={card.href}
                    onChange={(e) =>
                      updateCard(index, { href: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Descrição
                </label>
                <input
                  type="text"
                  required
                  value={card.description}
                  onChange={(e) =>
                    updateCard(index, { description: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={card.visible}
                    onChange={(e) =>
                      updateCard(index, { visible: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Visível na página inicial
                </label>
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={card.external}
                    onChange={(e) =>
                      updateCard(index, { external: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Abrir em nova aba (link externo)
                </label>
              </div>
            </div>
          ))}

          {site.cards.length === 0 && (
            <p className="text-sm text-slate-500">
              Nenhum card cadastrado. Clique em &ldquo;Adicionar Card&rdquo; para criar.
            </p>
          )}
        </div>
      </section>

      {/* Projetos */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Projetos em Destaque
            </h2>
            <p className="text-xs text-slate-500">
              Seção opcional exibida na página inicial quando há projetos visíveis.
            </p>
          </div>
          <button
            type="button"
            onClick={addProject}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="w-3.5 h-3.5" />
            Adicionar Projeto
          </button>
        </div>

        <div className="space-y-4">
          {site.projects.map((project, index) => (
            <div
              key={`${project.id}-${index}`}
              className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Projeto #{index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() =>
                      setSite((prev) => ({
                        ...prev,
                        projects: moveItem(prev.projects, index, -1),
                      }))
                    }
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para cima"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={index === site.projects.length - 1}
                    onClick={() =>
                      setSite((prev) => ({
                        ...prev,
                        projects: moveItem(prev.projects, index, 1),
                      }))
                    }
                    className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    title="Mover para baixo"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeProject(index)}
                    className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                    title="Remover projeto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    ID
                  </label>
                  <input
                    type="text"
                    required
                    value={project.id}
                    onChange={(e) =>
                      updateProject(index, { id: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Nome do Projeto
                  </label>
                  <input
                    type="text"
                    required
                    value={project.name}
                    onChange={(e) =>
                      updateProject(index, { name: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Link (opcional)
                  </label>
                  <input
                    type="text"
                    value={project.href ?? ""}
                    onChange={(e) =>
                      updateProject(index, { href: e.target.value })
                    }
                    placeholder="https://github.com/..."
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Descrição
                  </label>
                  <input
                    type="text"
                    required
                    value={project.description}
                    onChange={(e) =>
                      updateProject(index, { description: e.target.value })
                    }
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Tags (separadas por vírgula)
                  </label>
                  <input
                    type="text"
                    value={project.tags.join(", ")}
                    onChange={(e) =>
                      updateProject(index, {
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean),
                      })
                    }
                    placeholder="Next.js, TypeScript, ESP32"
                    className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={project.visible}
                  onChange={(e) =>
                    updateProject(index, { visible: e.target.checked })
                  }
                  className="rounded border-slate-300"
                />
                Visível na página inicial
              </label>
            </div>
          ))}

          {site.projects.length === 0 && (
            <p className="text-sm text-slate-500">
              Nenhum projeto adicionado ainda.
            </p>
          )}
        </div>
      </section>

      {/* Rodapé & SEO */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            Rodapé &amp; Metadados SEO
          </h2>
          <p className="text-xs text-slate-500">
            Texto do rodapé e configurações de SEO da página inicial.
          </p>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Texto do Rodapé
          </label>
          <input
            type="text"
            required
            value={site.footerText}
            onChange={(e) =>
              setSite((prev) => ({ ...prev, footerText: e.target.value }))
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Título SEO
            </label>
            <input
              type="text"
              required
              value={site.seo.title}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  seo: { ...prev.seo, title: e.target.value },
                }))
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Imagem OpenGraph (opcional)
            </label>
            <input
              type="text"
              value={site.seo.ogImage ?? ""}
              onChange={(e) =>
                setSite((prev) => ({
                  ...prev,
                  seo: { ...prev.seo, ogImage: e.target.value },
                }))
              }
              placeholder="https://caiodetz.com.br/perfil.webp"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Descrição SEO
          </label>
          <textarea
            rows={2}
            required
            value={site.seo.description}
            onChange={(e) =>
              setSite((prev) => ({
                ...prev,
                seo: { ...prev.seo, description: e.target.value },
              }))
            }
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">
            Palavras-chave SEO (separadas por vírgula)
          </label>
          <input
            type="text"
            value={keywordsText}
            onChange={(e) => setKeywordsText(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60 transition-colors"
        >
          {saving ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Save className="w-4 h-4" />
              Salvar alterações do Site
            </>
          )}
        </button>
      </div>
    </form>
  );
}
