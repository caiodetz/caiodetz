import type { ResumeData } from "@/lib/schemas";

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sanitizeHttpHref(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function sanitizeTelHref(raw: string): string | null {
  const cleaned = raw.replace(/[^\d+]/g, "");
  return cleaned.length > 0 ? `tel:${cleaned}` : null;
}

const ICONS = {
  phone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.832 16.568a1 1 0 0 0 1.213-.303l.355-.465A2 2 0 0 1 17 15h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2A18 18 0 0 1 2 4a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v3a2 2 0 0 1-.8 1.6l-.468.351a1 1 0 0 0-.292 1.233 14 14 0 0 0 6.392 6.384"/></svg>`,
  mail: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/></svg>`,
  instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>`,
  globe: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/><path d="M2 12h20"/></svg>`,
  linkedin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="4"/><path d="M8 11v5"/><path d="M8 8v.01"/><path d="M12 16v-5"/><path d="M16 16v-3a2 2 0 1 0-4 0"/></svg>`,
  mapPin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0"/><circle cx="12" cy="10" r="3"/></svg>`,
} as const;

function renderContactRow(
  icon: string,
  text: string,
  href: string | null,
  external = false
): string {
  const escapedText = escapeHtml(text);
  const valueMarkup = href
    ? `<a class="resume-contact-value" href="${escapeHtml(href)}"${
        external ? ' target="_blank" rel="noopener noreferrer"' : ""
      }>${escapedText}</a>`
    : `<span class="resume-contact-value">${escapedText}</span>`;

  return `<div class="resume-contact-item"><span class="resume-contact-icon">${icon}</span>${valueMarkup}</div>`;
}

export function renderResumeBodyHtml(resume: ResumeData): string {
  const phoneHref = sanitizeTelHref(resume.contact.phone);
  const emailTrimmed = resume.contact.email.trim();
  const emailHref = emailTrimmed ? `mailto:${emailTrimmed}` : null;
  const instagramHref = sanitizeHttpHref(resume.contact.instagram);
  const websiteHref = sanitizeHttpHref(resume.contact.website);
  const linkedinHref = sanitizeHttpHref(resume.contact.linkedin);

  const contactRows: string[] = [
    renderContactRow(ICONS.phone, resume.contact.phone, phoneHref),
    renderContactRow(ICONS.mail, resume.contact.email, emailHref),
  ];

  if (resume.contact.instagram && resume.contact.instagram.trim().length > 0) {
    contactRows.push(
      renderContactRow(
        ICONS.instagram,
        resume.contact.instagram.trim(),
        instagramHref,
        true
      )
    );
  }

  if (resume.contact.website && resume.contact.website.trim().length > 0) {
    contactRows.push(
      renderContactRow(
        ICONS.globe,
        resume.contact.website.trim(),
        websiteHref,
        true
      )
    );
  }

  if (resume.contact.linkedin && resume.contact.linkedin.trim().length > 0) {
    contactRows.push(
      renderContactRow(
        ICONS.linkedin,
        resume.contact.linkedin.trim(),
        linkedinHref,
        true
      )
    );
  }

  contactRows.push(
    renderContactRow(ICONS.mapPin, resume.contact.address, null)
  );

  const skillsHtml = resume.skills
    .map(
      (skill) =>
        `<li class="resume-bullet-item">${escapeHtml(skill.name)} | ${escapeHtml(skill.level)}</li>`
    )
    .join("");

  const languagesHtml = resume.languages
    .map(
      (lang) =>
        `<li class="resume-bullet-item">${escapeHtml(lang.name)} | ${escapeHtml(lang.level)}</li>`
    )
    .join("");

  const experienceItemsHtml = resume.experience
    .map((exp) => {
      const periodHtml =
        exp.period && exp.period.trim().length > 0
          ? `<span class="resume-org-period"> | ${escapeHtml(exp.period.trim())}</span>`
          : "";

      return `<article class="resume-item">
        <h3 class="resume-subheading">${escapeHtml(exp.role)}</h3>
        <p class="resume-org"><span class="resume-org-name">${escapeHtml(exp.company)}</span>${periodHtml}</p>
        <p class="resume-body">${escapeHtml(exp.description)}</p>
      </article>`;
    })
    .join("");

  const complementaryHtml =
    resume.complementaryActivities &&
    resume.complementaryActivities.description.trim().length > 0
      ? `<article class="resume-item resume-extra">
          <h3 class="resume-subheading">${escapeHtml(
            resume.complementaryActivities.title || "ATIVIDADES COMPLEMENTARES"
          )}</h3>
          <p class="resume-body">${escapeHtml(
            resume.complementaryActivities.description
          )}</p>
        </article>`
      : "";

  const educationItemsHtml = resume.education
    .map((edu) => {
      const periodHtml =
        edu.period && edu.period.trim().length > 0
          ? `<span class="resume-org-period"> | ${escapeHtml(edu.period.trim())}</span>`
          : "";

      return `<article class="resume-item resume-edu-item">
        <h3 class="resume-subheading">${escapeHtml(edu.title)}</h3>
        <p class="resume-org"><span class="resume-org-name">${escapeHtml(edu.institution)}</span>${periodHtml}</p>
      </article>`;
    })
    .join("");

  const qualificationsHtml =
    resume.qualifications &&
    resume.qualifications.description.trim().length > 0
      ? `<article class="resume-item resume-extra">
          <h3 class="resume-subheading">${escapeHtml(
            resume.qualifications.title ||
              "QUALIFICAÇÕES E CURSOS COMPLEMENTARES"
          )}</h3>
          <p class="resume-body">${escapeHtml(
            resume.qualifications.description
          )}</p>
        </article>`
      : "";

  return `<div class="resume-document">
  <header class="resume-header">
    <h1 class="resume-name">${escapeHtml(resume.name)}</h1>
  </header>

  <div class="resume-grid">
    <aside class="resume-sidebar">
      <section class="resume-section">
        <h2 class="resume-section-title">INFORMAÇÃO DE CONTATO</h2>
        <div class="resume-contact-list">${contactRows.join("")}</div>
      </section>

      <hr class="resume-hdivider" />

      <section class="resume-section">
        <h2 class="resume-section-title">HABILIDADES</h2>
        <ul class="resume-bullet-list">${skillsHtml}</ul>
      </section>

      <hr class="resume-hdivider" />

      <section class="resume-section">
        <h2 class="resume-section-title">IDIOMAS</h2>
        <ul class="resume-bullet-list">${languagesHtml}</ul>
      </section>
    </aside>

    <div class="resume-main">
      <section class="resume-section">
        <h2 class="resume-section-title">OBJETIVO</h2>
        <p class="resume-body">${escapeHtml(resume.objective)}</p>
      </section>

      <hr class="resume-hdivider" />

      <section class="resume-section-breakable">
        <h2 class="resume-section-title">EXPERIÊNCIA</h2>
        ${experienceItemsHtml}
        ${complementaryHtml}
      </section>

      <hr class="resume-hdivider" />

      <section class="resume-section-breakable">
        <h2 class="resume-section-title">EDUCAÇÃO</h2>
        ${educationItemsHtml}
        ${qualificationsHtml}
      </section>
    </div>
  </div>
</div>`;
}
