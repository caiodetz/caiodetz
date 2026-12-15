import "@fontsource/tinos/400.css";
import "@fontsource/tinos/700.css";
import type { ResumeData } from "@/lib/schemas";
import { renderResumeBodyHtml } from "@/components/resume-html";
import { RESUME_CSS } from "@/components/resume-styles";

export default function ResumeView({ resume }: { resume: ResumeData }) {
  const bodyHtml = renderResumeBodyHtml(resume);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: RESUME_CSS }} />
      <div
        className="resume-sheet"
        dangerouslySetInnerHTML={{ __html: bodyHtml }}
      />
    </>
  );
}
