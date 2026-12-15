"use client";

import { AlertCircle, CheckCircle2 } from "lucide-react";

export interface ValidationIssue {
  path: string;
  message: string;
}

interface AdminAlertProps {
  type: "success" | "error";
  message: string;
  issues?: ValidationIssue[];
}

export default function AdminAlert({
  type,
  message,
  issues,
}: AdminAlertProps) {
  if (type === "success") {
    return (
      <div
        role="status"
        className="flex items-start gap-2.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
      >
        <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-600" />
        <span>{message}</span>
      </div>
    );
  }

  return (
    <div
      role="alert"
      className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
    >
      <div className="flex items-start gap-2.5">
        <AlertCircle className="w-4 h-4 mt-0.5 shrink-0 text-red-600" />
        <div className="space-y-1.5">
          <p className="font-medium">{message}</p>
          {issues && issues.length > 0 && (
            <ul className="list-disc pl-4 space-y-0.5 text-xs text-red-800">
              {issues.map((issue, idx) => (
                <li key={`${issue.path}-${idx}`}>
                  <span className="font-mono font-semibold">{issue.path}</span>:{" "}
                  {issue.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
