export const RESUME_CSS = `
@page {
  size: A4 portrait;
  margin: 10mm 15mm;
}

.resume-screen-shell {
  min-height: 100vh;
  background-color: #f3f4f6;
  padding: 24px 16px 48px;
}

.resume-sheet {
  width: 210mm;
  max-width: 100%;
  min-height: 297mm;
  margin: 0 auto;
  background-color: #ffffff;
  padding: 10mm 15mm;
  box-shadow: 0 10px 30px rgba(15, 23, 42, 0.08), 0 1px 4px rgba(15, 23, 42, 0.06);
  box-sizing: border-box;
}

.resume-document,
.resume-document * {
  box-sizing: border-box;
}

.resume-document {
  font-family: "Tinos", "Liberation Serif", "Times New Roman", Times, serif;
  color: #3D4042;
  font-size: 10.8px;
  line-height: 14.4px;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

.resume-header {
  padding-top: 6px;
  padding-bottom: 18px;
  border-bottom: 1px solid rgba(64, 64, 64, 0.2);
}

.resume-name {
  margin: 0;
  font-family: "Tinos", "Liberation Serif", "Times New Roman", Times, serif;
  font-size: 43px;
  font-weight: 400;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  line-height: 1.1;
  color: #3D4042;
}

.resume-grid {
  display: grid;
  grid-template-columns: 154px minmax(0, 1fr);
  margin-top: 24px;
  align-items: stretch;
}

.resume-sidebar {
  width: 154px;
  min-width: 0;
}

.resume-main {
  min-width: 0;
  margin-left: 31px;
  padding-left: 35px;
  border-left: 1px solid rgba(64, 64, 64, 0.2);
}

.resume-section {
  break-inside: avoid;
  page-break-inside: avoid;
}

.resume-section-breakable {
  break-inside: auto;
  page-break-inside: auto;
}

.resume-section-title {
  margin: 0 0 14px 0;
  font-family: "Tinos", "Liberation Serif", "Times New Roman", Times, serif;
  font-size: 14.4px;
  font-weight: 400;
  text-transform: uppercase;
  letter-spacing: 0.12em;
  line-height: 1.35;
  color: #3D4042;
  break-after: avoid;
  page-break-after: avoid;
}

.resume-hdivider {
  height: 1px;
  background-color: rgba(64, 64, 64, 0.2);
  margin: 20px 0;
  border: 0;
}

.resume-contact-list {
  display: flex;
  flex-direction: column;
  gap: 11px;
}

.resume-contact-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 10.8px;
  line-height: 14.4px;
  color: #3D4042;
}

.resume-contact-icon {
  width: 14px;
  height: 14px;
  flex: 0 0 14px;
  margin-top: 0.5px;
  color: rgba(61, 64, 66, 0.55);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}

.resume-contact-icon svg {
  width: 14px;
  height: 14px;
  display: block;
}

.resume-contact-value {
  min-width: 0;
  flex: 1;
  overflow-wrap: anywhere;
  word-break: break-word;
  color: #3D4042;
  text-decoration: none;
}

a.resume-contact-value:hover {
  text-decoration: underline;
}

.resume-bullet-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.resume-bullet-item {
  position: relative;
  padding-left: 14px;
  font-size: 10.8px;
  line-height: 14.4px;
  color: #3D4042;
  overflow-wrap: anywhere;
}

.resume-bullet-item::before {
  content: "";
  position: absolute;
  left: 0;
  top: 5.5px;
  width: 3px;
  height: 3px;
  background-color: #3D4042;
}

.resume-body {
  margin: 0;
  font-size: 10.8px;
  line-height: 14.4px;
  color: #3D4042;
  white-space: pre-line;
}

.resume-item {
  margin-bottom: 16px;
  break-inside: avoid;
  page-break-inside: avoid;
}

.resume-item:last-child {
  margin-bottom: 0;
}

.resume-subheading {
  margin: 0 0 3px 0;
  font-size: 10.8px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  line-height: 14.4px;
  color: #3D4042;
}

.resume-extra .resume-subheading {
  margin-bottom: 7px;
}

.resume-org {
  margin: 0 0 7px 0;
  font-size: 10.8px;
  line-height: 14.4px;
  color: #3D4042;
}

.resume-edu-item .resume-org {
  margin-bottom: 0;
}

.resume-org-name {
  font-weight: 700;
}

.resume-org-period {
  font-weight: 400;
}

@media screen and (max-width: 820px) {
  .resume-sheet {
    width: 100%;
    min-height: auto;
    padding: 24px 20px;
  }
}

@media screen and (max-width: 620px) {
  .resume-name {
    font-size: 32px;
  }

  .resume-grid {
    grid-template-columns: 1fr;
    gap: 20px;
  }

  .resume-sidebar {
    width: 100%;
  }

  .resume-main {
    margin-left: 0;
    padding-left: 0;
    padding-top: 20px;
    border-left: 0;
    border-top: 1px solid rgba(64, 64, 64, 0.2);
  }
}

@media print {
  html,
  body {
    margin: 0 !important;
    padding: 0 !important;
    background: #ffffff !important;
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }

  .resume-screen-chrome,
  .print-hidden {
    display: none !important;
  }

  .resume-page-wrapper,
  .resume-screen-shell {
    min-height: auto !important;
    background: #ffffff !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  .resume-sheet {
    width: 100% !important;
    max-width: none !important;
    min-height: auto !important;
    margin: 0 !important;
    padding: 0 !important;
    box-shadow: none !important;
    background: #ffffff !important;
  }

  .resume-document {
    print-color-adjust: exact;
    -webkit-print-color-adjust: exact;
  }

  a.resume-contact-value {
    text-decoration: none !important;
  }
}
`;
