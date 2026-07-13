import fs from 'fs';
import { getResumePaths } from './db';
import { parseResume } from './resume-parser';

const WIDTHS: Record<string, string> = { letter: '8.5in', legal: '8.5in', a4: '210mm', a5: '148mm', a3: '297mm' };

/**
 * Build the full standalone HTML document for a resume.
 * settings.css (@page) + resume.css (styling) are both applied.
 * On screen we mirror the @page width + margin so the preview matches the PDF.
 */
export function renderResumeHTML(id: string): string {
  const paths = getResumePaths(id);

  const raw         = fs.existsSync(paths.md)       ? fs.readFileSync(paths.md, 'utf8')       : '';
  const resumeCss   = fs.existsSync(paths.css)      ? fs.readFileSync(paths.css, 'utf8')      : '';
  const settingsCss = fs.existsSync(paths.settings) ? fs.readFileSync(paths.settings, 'utf8') : '';

  const { html } = parseResume(raw);

  const sizeMatch   = settingsCss.match(/@page[^{]*\{[^}]*?\bsize\s*:\s*([^;}]+)[;}]/i);
  const marginMatch = settingsCss.match(/@page[^{]*\{[^}]*?\bmargin\s*:\s*([^;}]+)[;}]/i);
  const pageSize   = sizeMatch ? sizeMatch[1].trim().toLowerCase() : 'letter';
  const pageMargin = marginMatch ? marginMatch[1].trim() : '0.5in';
  const paperWidth = WIDTHS[pageSize.split(/\s+/)[0]] ?? '8.5in';

  const screenCss = `
@media screen {
  html { background: #fff; }
  body {
    background: #fff;
    width: ${paperWidth};
    margin: 0 auto;
    padding: ${pageMargin};
    box-sizing: border-box;
  }
}`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${settingsCss}</style>
<style>${resumeCss}</style>
<style>${screenCss}</style>
</head>
<body>${html}</body>
</html>`;
}
