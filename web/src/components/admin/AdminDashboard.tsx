"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ExternalLink,
  FileCheck2,
  FileText,
  LayoutGrid,
  Loader2,
  LogOut,
  ShieldCheck,
} from "lucide-react";
import type { BlogPostSummary, SiteContent } from "@/lib/schemas";
import type { ResumeDocument } from "@/lib/storage";
import BlogManager from "./BlogManager";
import ResumeEditor from "./ResumeEditor";
import SiteEditor from "./SiteEditor";

type AdminTab = "site" | "blog" | "resume";

interface AdminDashboardProps {
  username: string;
  initialSite: SiteContent;
  initialPosts: BlogPostSummary[];
  initialResume: ResumeDocument;
}

const PREVIEW_LINKS = [
  { href: "/", label: "Site" },
  { href: "/blog", label: "Blog" },
  { href: "/curriculo", label: "Currículo" },
  { href: "/curriculo.pdf", label: "PDF" },
];

export default function AdminDashboard({
  username,
  initialSite,
  initialPosts,
  initialResume,
}: AdminDashboardProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<AdminTab>("site");
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch("/api/admin/logout", { method: "POST" });
    } finally {
      router.push("/admin/login");
      router.refresh();
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-slate-900 text-white flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-slate-900 leading-tight">
                Painel Administrativo
              </h1>
              <p className="text-xs text-slate-500">
                Conectado como{" "}
                <span className="font-mono font-medium text-slate-700">
                  {username}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav
              aria-label="Links de pré-visualização"
              className="flex flex-wrap items-center gap-1.5 mr-2"
            >
              {PREVIEW_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900 transition-colors"
                >
                  {item.label}
                  <ExternalLink className="w-3 h-3 text-slate-400" />
                </a>
              ))}
            </nav>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loggingOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60 transition-colors"
            >
              {loggingOut ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <LogOut className="w-3.5 h-3.5" />
              )}
              Sair
            </button>
          </div>
        </div>

        {/* Tabs */}
        <div className="mx-auto max-w-6xl px-4 sm:px-6 flex gap-1 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setActiveTab("site")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "site"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <LayoutGrid className="w-4 h-4" />
            Site
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("blog")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "blog"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FileText className="w-4 h-4" />
            Blog
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("resume")}
            className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
              activeTab === "resume"
                ? "border-slate-900 text-slate-900"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            Currículo
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6 py-8">
        {activeTab === "site" && <SiteEditor initialSite={initialSite} />}
        {activeTab === "blog" && <BlogManager initialPosts={initialPosts} />}
        {activeTab === "resume" && (
          <ResumeEditor initialDocument={initialResume} />
        )}
      </main>
    </div>
  );
}
