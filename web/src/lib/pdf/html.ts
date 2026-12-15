import fs from "node:fs";
import path from "node:path";
import type { ResumeData } from "@/lib/schemas";
import { renderResumeBodyHtml } from "@/components/resume-html";
import { RESUME_CSS } from "@/components/resume-styles";

interface TinosFontCache {
  regular400: string;
  bold700: string;
}

let fontCache: TinosFontCache | null = null;

function readFontBase64(fileName: string): string {
  const candidates = [
    path.join(process.cwd(), "node_modules/@fontsource/tinos/files", fileName),
    path.resolve("node_modules/@fontsource/tinos/files", fileName),
  ];

  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return fs.readFileSync(candidate).toString("base64");
    }
  }

  throw new Error(
    `Arquivo de fonte obrigatório não encontrado: @fontsource/tinos/files/${fileName}`
  );
}

function getTinosFontsBase64(): TinosFontCache {
  if (fontCache) {
    return fontCache;
  }

  fontCache = {
    regular400: readFontBase64("tinos-latin-400-normal.woff2"),
    bold700: readFontBase64("tinos-latin-700-normal.woff2"),
  };

  return fontCache;
}

function escapeHtmlText(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildResumePdfHtml(resume: ResumeData): string {
  const fonts = getTinosFontsBase64();
  const bodyHtml = renderResumeBodyHtml(resume);
  const title = escapeHtmlText(`${resume.name} — Currículo`);

  return `<!DOCTYPE html>
<html lang="pt-br">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title}</title>
  <style>
    @font-face {
      font-family: 'Tinos';
      font-style: normal;
      font-weight: 400;
      font-display: block;
      src: url("data:font/woff2;base64,${fonts.regular400}") format("woff2");
    }

    @font-face {
      font-family: 'Tinos';
      font-style: normal;
      font-weight: 700;
      font-display: block;
      src: url("data:font/woff2;base64,${fonts.bold700}") format("woff2");
    }

    ${RESUME_CSS}

    @page {
      size: A4 portrait;
      margin: 10mm 15mm;
    }

    html,
    body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }

    .resume-sheet {
      width: 100%;
      min-height: auto;
      margin: 0;
      padding: 0;
      box-shadow: none;
      background: #ffffff;
    }

    @media print {
      html,
      body {
        margin: 0;
        padding: 0;
        background: #ffffff;
      }

      .resume-sheet {
        width: 100%;
        min-height: auto;
        margin: 0;
        padding: 0;
        box-shadow: none;
        background: #ffffff;
      }
    }
  </style>
</head>
<body>
  ${bodyHtml}
</body>
</html>`;
}
