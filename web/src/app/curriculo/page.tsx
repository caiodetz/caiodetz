import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Download, ExternalLink } from "lucide-react";
import ResumeView from "@/components/ResumeView";
import SiteHeader from "@/components/SiteHeader";
import { readResume } from "@/lib/storage";
import PrintButton from "./PrintButton";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const { resume } = await readResume();
    return {
      title: `Currículo — ${resume.name}`,
      description: resume.objective,
    };
  } catch {
    return {
      title: "Currículo — Caio Detz",
      description: "Currículo profissional de Caio Detz.",
    };
  }
}

export default async function CurriculoPage() {
  const { resume } = await readResume();

  return (
    <div className="resume-page-wrapper min-h-screen bg-[#f3f4f6] text-[#24292e] print:min-h-0 print:bg-white">
      <SiteHeader currentPath="/curriculo" />

      <main className="resume-screen-shell">
        <div className="resume-screen-chrome print-hidden print:hidden mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Voltar para o início</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <PrintButton />

            <a
              href="/curriculo.pdf"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-400 hover:text-gray-900 transition-colors"
            >
              <ExternalLink className="h-4 w-4" aria-hidden="true" />
              <span>Abrir PDF</span>
            </a>

            <a
              href="/curriculo.pdf?download=1"
              download="Caio_Detz_Curriculo.pdf"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#24292e] px-3.5 py-1.5 text-sm font-medium text-white hover:bg-gray-800 transition-colors"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Baixar PDF</span>
            </a>
          </div>
        </div>

        <ResumeView resume={resume} />
      </main>
    </div>
  );
}
