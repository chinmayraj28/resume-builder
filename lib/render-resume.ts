import fs from 'fs';
import { getResumePaths } from './db';
import { parseResume } from './resume-parser';

const WIDTHS:  Record<string, string> = { letter: '8.5in', legal: '8.5in', a4: '210mm', a5: '148mm', a3: '297mm' };
const HEIGHTS: Record<string, string> = { letter: '11in',  legal: '14in',  a4: '297mm', a5: '210mm', a3: '420mm' };

// Convert a single CSS length (in/mm/cm/pt/px) to inches.
function toInch(len: string): number {
  const m = len.trim().match(/^([\d.]+)\s*(in|mm|cm|pt|px)?$/i);
  if (!m) return 0;
  const v = parseFloat(m[1]);
  switch ((m[2] || 'in').toLowerCase()) {
    case 'mm': return v / 25.4;
    case 'cm': return v / 2.54;
    case 'pt': return v / 72;
    case 'px': return v / 96;
    default:   return v;
  }
}

/**
 * Build the full standalone HTML document for a resume.
 * settings.css (@page) + resume.css (styling) are both applied.
 *
 * @param forPrint  render for the puppeteer PDF (uses @page margin + a
 *                  margin-collapse barrier). Otherwise render for the on-screen
 *                  preview (margins as body padding). Both produce the same
 *                  content width and top offset so preview == export.
 * @param fit       scale the whole resume down (CSS zoom) just enough to fit on
 *                  a single page. Computed client-side after fonts load, so it
 *                  works identically in the preview iframe and in puppeteer.
 */
export function renderResumeHTML(id: string, opts: { forPrint?: boolean; fit?: boolean } = {}): string {
  const paths = getResumePaths(id);
  const raw         = fs.existsSync(paths.md)       ? fs.readFileSync(paths.md, 'utf8')       : '';
  const resumeCss   = fs.existsSync(paths.css)      ? fs.readFileSync(paths.css, 'utf8')      : '';
  const settingsCss = fs.existsSync(paths.settings) ? fs.readFileSync(paths.settings, 'utf8') : '';
  return renderResumeDoc({ raw, resumeCss, settingsCss }, opts);
}

/** Render a resume document from raw file contents (used for templates too). */
export function renderResumeDoc(
  files: { raw: string; resumeCss: string; settingsCss: string },
  opts: { forPrint?: boolean; fit?: boolean } = {},
): string {
  const { raw, resumeCss, settingsCss } = files;

  const { html } = parseResume(raw);

  const sizeMatch   = settingsCss.match(/@page[^{]*\{[^}]*?\bsize\s*:\s*([^;}]+)[;}]/i);
  const marginMatch = settingsCss.match(/@page[^{]*\{[^}]*?\bmargin\s*:\s*([^;}]+)[;}]/i);
  const pageSize   = sizeMatch ? sizeMatch[1].trim().toLowerCase() : 'letter';
  const pageMargin = marginMatch ? marginMatch[1].trim() : '0.5in';
  const sizeKey    = pageSize.split(/\s+/)[0];
  const paperWidth  = WIDTHS[sizeKey]  ?? '8.5in';
  const paperHeight = HEIGHTS[sizeKey] ?? '11in';
  const marginVal   = pageMargin.split(/\s+/)[0];

  // Preview (screen): margins are body PADDING (screen has no pagination), which
  // also stops the first element's margin from collapsing out the top.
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

  // PDF: @page margin for top/bottom/sides (per-page, does NOT consume flow
  // height — a 1-page resume stays 1 page). A margin-collapse barrier keeps a
  // negative first-child margin (e.g. h1 margin-top) from escaping the top.
  const printCss = `
@page { size: ${pageSize}; margin: ${pageMargin}; }
html { background: #fff; }
body { background: #fff; margin: 0; padding: 0; }
body::before { content: ""; display: table; }`;

  const layoutCss = opts.forPrint ? printCss : screenCss;

  // Target height (px) that the body must fit into for a single page. Screen
  // includes the padding in the flow (whole padded body must fit the paper);
  // print excludes it (@page margin is outside the flow → content area only).
  const heightIn = toInch(paperHeight);
  const marginIn = toInch(marginVal);
  const targetPx = Math.round((opts.forPrint ? heightIn - 2 * marginIn : heightIn) * 96);

  const fitScript = opts.fit
    ? `<script>(function(){
  var TARGET = ${targetPx};
  var wrap = document.getElementById('__fitwrap');
  function fit(){
    if (!wrap) return;
    wrap.style.zoom = '';
    var h = wrap.scrollHeight;
    if (h > TARGET) wrap.style.zoom = String(Math.max(0.4, TARGET / h));
  }
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit); else fit();
  window.addEventListener('load', fit);
})();</script>`
    : '';

  const bodyInner = opts.fit ? `<div id="__fitwrap">${html}</div>${fitScript}` : html;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${settingsCss}</style>
<style>${resumeCss}</style>
<style>${layoutCss}</style>
</head>
<body>${bodyInner}</body>
</html>`;
}
