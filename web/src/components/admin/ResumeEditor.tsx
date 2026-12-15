"use client";

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Download,
  ExternalLink,
  FileCode2,
  ListChecks,
  Loader2,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from "lucide-react";
import type { ResumeData } from "@/lib/schemas";
import type { ResumeDocument } from "@/lib/storage";
import AdminAlert, { type ValidationIssue } from "./AdminAlert";

interface ResumeEditorProps {
  initialDocument: ResumeDocument;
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

const FRONTMATTER_SCHEMA_EXAMPLE = `---
name: "CAIO DETZ"
objective: "Objetivo profissional..."
contact:
  phone: "6699327198"
  email: "caiodetz654@gmail.com"
  instagram: "https://www.instagram.com/caiodetz/" # opcional
  website: "https://caiodetz.com.br"              # opcional
  linkedin: "https://www.linkedin.com/in/caiodetz/" # opcional
  address: "Rua São Pedro, nº 1210, Sorriso, 78891-014, MT"
skills:
  - name: "Boa comunicação"
    level: "Experiente"
languages:
  - name: "Inglês"
    level: "Conversacional"
experience:
  - role: "ANALISTA DE PROJETO"
    company: "JMC Automação Industrial."
    period: "01/2023 - 02/2025" # opcional
    description: "Descrição detalhada das atividades..."
complementaryActivities:        # bloco opcional
  title: "ATIVIDADES COMPLEMENTARES"
  description: "Descrição..."
education:
  - title: "GRADUAÇÃO - ANÁLISE E DESENVOLVIMENTO DE SISTEMAS"
    institution: "Uninter."
    period: "01/2023 - Atual"   # opcional
qualifications:                 # bloco opcional
  title: "QUALIFICAÇÕES E CURSOS COMPLEMENTARES"
  description: "Descrição..."
---`;

export default function ResumeEditor({ initialDocument }: ResumeEditorProps) {
  const [editorMode, setEditorMode] = useState<"structured" | "markdown">(
    "structured"
  );
  const [resume, setResume] = useState<ResumeData>(initialDocument.resume);
  const [markdown, setMarkdown] = useState<string>(initialDocument.markdown);
  const [savedMarkdown, setSavedMarkdown] = useState<string>(
    initialDocument.markdown
  );
  const [hash, setHash] = useState<string>(initialDocument.hash);
  const [showSchemaDocs, setShowSchemaDocs] = useState(false);

  const [saving, setSaving] = useState(false);
  const [alert, setAlert] = useState<{
    type: "success" | "error";
    message: string;
    issues?: ValidationIssue[];
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  async function saveStructured(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setAlert(null);

    try {
      const res = await fetch("/api/admin/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "structured", data: resume }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        resume?: ResumeData;
        markdown?: string;
        hash?: string;
        error?: string;
        issues?: ValidationIssue[];
      };

      if (!res.ok || !data.resume || typeof data.markdown !== "string") {
        setAlert({
          type: "error",
          message:
            data.error ?? "Não foi possível salvar os dados do currículo.",
          issues: data.issues,
        });
        return;
      }

      setResume(data.resume);
      setMarkdown(data.markdown);
      setSavedMarkdown(data.markdown);
      if (data.hash) setHash(data.hash);

      setAlert({
        type: "success",
        message:
          "Currículo atualizado via formulário estruturado! /curriculo e o cache de /curriculo.pdf foram atualizados.",
      });
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao salvar currículo.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function saveMarkdown(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    setAlert(null);

    try {
      const res = await fetch("/api/admin/resume", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "markdown", markdown }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        resume?: ResumeData;
        markdown?: string;
        hash?: string;
        error?: string;
        issues?: ValidationIssue[];
      };

      if (!res.ok || !data.resume || typeof data.markdown !== "string") {
        setAlert({
          type: "error",
          message:
            data.error ??
            "Frontmatter ou estrutura do arquivo .md inválida.",
          issues: data.issues,
        });
        return;
      }

      setResume(data.resume);
      setMarkdown(data.markdown);
      setSavedMarkdown(data.markdown);
      if (data.hash) setHash(data.hash);

      setAlert({
        type: "success",
        message:
          "Arquivo .md validado e salvo! O formulário estruturado foi sincronizado e o cache de /curriculo.pdf invalidado.",
      });
    } catch {
      setAlert({
        type: "error",
        message: "Erro de rede ao salvar arquivo Markdown.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleFileImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setAlert(null);

    try {
      const content = await file.text();
      setMarkdown(content);
      setAlert({
        type: "success",
        message: `Arquivo "${file.name}" carregado no editor. Revise e clique em "Validar e Salvar .md" para aplicar.`,
      });
    } catch {
      setAlert({
        type: "error",
        message: "Não foi possível ler o arquivo .md selecionado.",
      });
    } finally {
      e.target.value = "";
    }
  }

  function handleExportMarkdown() {
    const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "resume.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      {/* Barra superior do currículo */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setEditorMode("structured");
              setAlert(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              editorMode === "structured"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <ListChecks className="w-4 h-4" />
            Formulário Estruturado
          </button>

          <button
            type="button"
            onClick={() => {
              setEditorMode("markdown");
              setAlert(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
              editorMode === "markdown"
                ? "bg-slate-900 text-white"
                : "bg-slate-100 text-slate-700 hover:bg-slate-200"
            }`}
          >
            <FileCode2 className="w-4 h-4" />
            Editor / Importação .md
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="font-mono bg-slate-100 px-2 py-1 rounded">
            hash: {hash.slice(0, 12)}
          </span>
          <a
            href="/curriculo"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
          >
            Ver /curriculo
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href="/curriculo.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:text-blue-700"
          >
            Gerar /curriculo.pdf
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {alert && (
        <AdminAlert
          type={alert.type}
          message={alert.message}
          issues={alert.issues}
        />
      )}

      {editorMode === "structured" ? (
        <form onSubmit={saveStructured} className="space-y-6">
          {/* Dados Principais */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Identificação e Objetivo
            </h2>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Nome Completo
              </label>
              <input
                type="text"
                required
                value={resume.name}
                onChange={(e) =>
                  setResume((prev) => ({ ...prev, name: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Objetivo
              </label>
              <textarea
                rows={3}
                required
                value={resume.objective}
                onChange={(e) =>
                  setResume((prev) => ({ ...prev, objective: e.target.value }))
                }
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </section>

          {/* Informação de Contato */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Informação de Contato
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Telefone
                </label>
                <input
                  type="text"
                  required
                  value={resume.contact.phone}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, phone: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  E-mail
                </label>
                <input
                  type="email"
                  required
                  value={resume.contact.email}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, email: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Website (opcional)
                </label>
                <input
                  type="text"
                  value={resume.contact.website ?? ""}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, website: e.target.value },
                    }))
                  }
                  placeholder="https://caiodetz.com.br"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  LinkedIn (opcional)
                </label>
                <input
                  type="text"
                  value={resume.contact.linkedin ?? ""}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, linkedin: e.target.value },
                    }))
                  }
                  placeholder="https://www.linkedin.com/in/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Instagram (opcional)
                </label>
                <input
                  type="text"
                  value={resume.contact.instagram ?? ""}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, instagram: e.target.value },
                    }))
                  }
                  placeholder="https://www.instagram.com/..."
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Endereço
                </label>
                <input
                  type="text"
                  required
                  value={resume.contact.address}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      contact: { ...prev.contact, address: e.target.value },
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </section>

          {/* Habilidades & Idiomas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Habilidades */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Habilidades
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setResume((prev) => ({
                      ...prev,
                      skills: [
                        ...prev.skills,
                        { name: "", level: "Experiente" },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>

              <div className="space-y-2.5">
                {resume.skills.map((skill, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={skill.name}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          skills: prev.skills.map((item, i) =>
                            i === index
                              ? { ...item, name: e.target.value }
                              : item
                          ),
                        }))
                      }
                      placeholder="Habilidade"
                      className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={skill.level}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          skills: prev.skills.map((item, i) =>
                            i === index
                              ? { ...item, level: e.target.value }
                              : item
                          ),
                        }))
                      }
                      placeholder="Nível"
                      className="w-32 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            skills: moveItem(prev.skills, index, -1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Mover para cima"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === resume.skills.length - 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            skills: moveItem(prev.skills, index, 1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Mover para baixo"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={resume.skills.length <= 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            skills: prev.skills.filter((_, i) => i !== index),
                          }))
                        }
                        className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                        title="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Idiomas */}
            <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-semibold text-slate-900">
                  Idiomas
                </h2>
                <button
                  type="button"
                  onClick={() =>
                    setResume((prev) => ({
                      ...prev,
                      languages: [
                        ...prev.languages,
                        { name: "", level: "Conversacional" },
                      ],
                    }))
                  }
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Adicionar
                </button>
              </div>

              <div className="space-y-2.5">
                {resume.languages.map((lang, index) => (
                  <div
                    key={index}
                    className="flex flex-wrap sm:flex-nowrap items-center gap-2"
                  >
                    <input
                      type="text"
                      required
                      value={lang.name}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          languages: prev.languages.map((item, i) =>
                            i === index
                              ? { ...item, name: e.target.value }
                              : item
                          ),
                        }))
                      }
                      placeholder="Idioma"
                      className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <input
                      type="text"
                      required
                      value={lang.level}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          languages: prev.languages.map((item, i) =>
                            i === index
                              ? { ...item, level: e.target.value }
                              : item
                          ),
                        }))
                      }
                      placeholder="Nível"
                      className="w-36 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm"
                    />
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            languages: moveItem(prev.languages, index, -1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Mover para cima"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === resume.languages.length - 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            languages: moveItem(prev.languages, index, 1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                        title="Mover para baixo"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={resume.languages.length <= 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            languages: prev.languages.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="p-1.5 rounded border border-red-200 text-red-600 hover:bg-red-50 disabled:opacity-40"
                        title="Remover"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>

          {/* Experiência Profissional */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Experiência
              </h2>
              <button
                type="button"
                onClick={() =>
                  setResume((prev) => ({
                    ...prev,
                    experience: [
                      ...prev.experience,
                      { role: "", company: "", period: "", description: "" },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Experiência
              </button>
            </div>

            <div className="space-y-4">
              {resume.experience.map((exp, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Experiência #{index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            experience: moveItem(prev.experience, index, -1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === resume.experience.length - 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            experience: moveItem(prev.experience, index, 1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            experience: prev.experience.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Cargo
                      </label>
                      <input
                        type="text"
                        required
                        value={exp.role}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, role: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Empresa
                      </label>
                      <input
                        type="text"
                        required
                        value={exp.company}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, company: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Período (opcional)
                      </label>
                      <input
                        type="text"
                        value={exp.period ?? ""}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            experience: prev.experience.map((item, i) =>
                              i === index
                                ? { ...item, period: e.target.value }
                                : item
                            ),
                          }))
                        }
                        placeholder="03/2025 - Atual"
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 mb-1">
                      Descrição
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={exp.description}
                      onChange={(e) =>
                        setResume((prev) => ({
                          ...prev,
                          experience: prev.experience.map((item, i) =>
                            i === index
                              ? { ...item, description: e.target.value }
                              : item
                          ),
                        }))
                      }
                      className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Atividades Complementares (opcional) */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Atividades Complementares (opcional)
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(resume.complementaryActivities)}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      complementaryActivities: e.target.checked
                        ? {
                            title: "ATIVIDADES COMPLEMENTARES",
                            description: "",
                          }
                        : undefined,
                    }))
                  }
                  className="rounded border-slate-300"
                />
                Incluir seção
              </label>
            </div>

            {resume.complementaryActivities && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Título da Seção
                  </label>
                  <input
                    type="text"
                    required
                    value={resume.complementaryActivities.title}
                    onChange={(e) =>
                      setResume((prev) => ({
                        ...prev,
                        complementaryActivities: prev.complementaryActivities
                          ? {
                              ...prev.complementaryActivities,
                              title: e.target.value,
                            }
                          : undefined,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Descrição
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={resume.complementaryActivities.description}
                    onChange={(e) =>
                      setResume((prev) => ({
                        ...prev,
                        complementaryActivities: prev.complementaryActivities
                          ? {
                              ...prev.complementaryActivities,
                              description: e.target.value,
                            }
                          : undefined,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Educação */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Educação
              </h2>
              <button
                type="button"
                onClick={() =>
                  setResume((prev) => ({
                    ...prev,
                    education: [
                      ...prev.education,
                      { title: "", institution: "", period: "" },
                    ],
                  }))
                }
                className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <Plus className="w-3.5 h-3.5" />
                Adicionar Formação
              </button>
            </div>

            <div className="space-y-4">
              {resume.education.map((edu, index) => (
                <div
                  key={index}
                  className="rounded-lg border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Formação #{index + 1}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={index === 0}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            education: moveItem(prev.education, index, -1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={index === resume.education.length - 1}
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            education: moveItem(prev.education, index, 1),
                          }))
                        }
                        className="p-1.5 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setResume((prev) => ({
                            ...prev,
                            education: prev.education.filter(
                              (_, i) => i !== index
                            ),
                          }))
                        }
                        className="p-1.5 rounded border border-red-200 bg-white text-red-600 hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Título / Curso
                      </label>
                      <input
                        type="text"
                        required
                        value={edu.title}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, title: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Instituição
                      </label>
                      <input
                        type="text"
                        required
                        value={edu.institution}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, institution: e.target.value }
                                : item
                            ),
                          }))
                        }
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Período (opcional)
                      </label>
                      <input
                        type="text"
                        value={edu.period ?? ""}
                        onChange={(e) =>
                          setResume((prev) => ({
                            ...prev,
                            education: prev.education.map((item, i) =>
                              i === index
                                ? { ...item, period: e.target.value }
                                : item
                            ),
                          }))
                        }
                        placeholder="01/2023 - Atual"
                        className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Qualificações (opcional) */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Qualificações e Cursos Complementares (opcional)
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={Boolean(resume.qualifications)}
                  onChange={(e) =>
                    setResume((prev) => ({
                      ...prev,
                      qualifications: e.target.checked
                        ? {
                            title: "QUALIFICAÇÕES E CURSOS COMPLEMENTARES",
                            description: "",
                          }
                        : undefined,
                    }))
                  }
                  className="rounded border-slate-300"
                />
                Incluir seção
              </label>
            </div>

            {resume.qualifications && (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Título da Seção
                  </label>
                  <input
                    type="text"
                    required
                    value={resume.qualifications.title}
                    onChange={(e) =>
                      setResume((prev) => ({
                        ...prev,
                        qualifications: prev.qualifications
                          ? {
                              ...prev.qualifications,
                              title: e.target.value,
                            }
                          : undefined,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">
                    Descrição
                  </label>
                  <textarea
                    rows={4}
                    required
                    value={resume.qualifications.description}
                    onChange={(e) =>
                      setResume((prev) => ({
                        ...prev,
                        qualifications: prev.qualifications
                          ? {
                              ...prev.qualifications,
                              description: e.target.value,
                            }
                          : undefined,
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          <div className="flex justify-end">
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
                  Salvar Currículo (Estruturado)
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        <form onSubmit={saveMarkdown} className="space-y-4">
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Editor &amp; Importação Markdown (`.md`)
                </h2>
                <p className="text-xs text-slate-500">
                  Edite diretamente o frontmatter YAML ou importe um arquivo `.md` compatível com o schema.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.markdown,text/markdown"
                  onChange={handleFileImport}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Importar arquivo .md
                </button>

                <button
                  type="button"
                  onClick={handleExportMarkdown}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exportar .md
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMarkdown(savedMarkdown);
                    setAlert(null);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Restaurar salvo
                </button>
              </div>
            </div>

            {/* Schema docs */}
            <div className="rounded-lg border border-slate-200 bg-slate-50">
              <button
                type="button"
                onClick={() => setShowSchemaDocs((v) => !v)}
                className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg"
              >
                <span className="inline-flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5 text-slate-500" />
                  Referência do Schema Frontmatter YAML (`.md`)
                </span>
                {showSchemaDocs ? (
                  <ChevronDown className="w-4 h-4" />
                ) : (
                  <ChevronRight className="w-4 h-4" />
                )}
              </button>

              {showSchemaDocs && (
                <div className="px-4 pb-4 pt-2 border-t border-slate-200 space-y-2">
                  <p className="text-xs text-slate-600">
                    Campos obrigatórios no frontmatter: <code>name</code>,{" "}
                    <code>objective</code>, <code>contact</code> (<code>phone</code>,{" "}
                    <code>email</code>, <code>address</code>),{" "}
                    <code>skills</code> (mín. 1 item com <code>name</code> e{" "}
                    <code>level</code>), <code>languages</code> (mín. 1 item com{" "}
                    <code>name</code> e <code>level</code>),{" "}
                    <code>experience</code> (array) e <code>education</code>{" "}
                    (array). Campos opcionais:{" "}
                    <code>contact.instagram</code>, <code>contact.website</code>,{" "}
                    <code>contact.linkedin</code>, <code>complementaryActivities</code>,{" "}
                    <code>qualifications</code>.
                  </p>
                  <pre className="overflow-x-auto rounded-md bg-slate-900 p-3 text-[11px] text-slate-100 font-mono leading-relaxed">
                    {FRONTMATTER_SCHEMA_EXAMPLE}
                  </pre>
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="resume-markdown-editor"
                className="block text-sm font-medium text-slate-700 mb-1.5"
              >
                Conteúdo `content/resume.md`
              </label>
              <textarea
                id="resume-markdown-editor"
                rows={22}
                required
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-3 text-xs font-mono leading-relaxed text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Validando e salvando...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    Validar e Salvar .md
                  </>
                )}
              </button>
            </div>
          </section>
        </form>
      )}
    </div>
  );
}
