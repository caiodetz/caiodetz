"use client";

import { Printer } from "lucide-react";

export default function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:border-gray-400 hover:text-gray-900 transition-colors"
    >
      <Printer className="h-4 w-4" aria-hidden="true" />
      <span>Imprimir</span>
    </button>
  );
}
