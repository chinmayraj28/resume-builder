import fs from 'fs';
import { parseResume } from '@/lib/resume-parser';
import { RESUME_PATH, CSS_PATH, SETTINGS_CSS_PATH } from '@/lib/watcher';

export async function GET() {
  const raw       = fs.existsSync(RESUME_PATH) ? fs.readFileSync(RESUME_PATH, 'utf8') : '';
  const resumeCss = fs.existsSync(CSS_PATH)    ? fs.readFileSync(CSS_PATH, 'utf8')    : '';
  const settingsCss = fs.existsSync(SETTINGS_CSS_PATH) ? fs.readFileSync(SETTINGS_CSS_PATH, 'utf8') : '';

  const { html } = parseResume(raw);

  const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${settingsCss}</style>
<style>${resumeCss}</style>
</head>
<body>${html}</body>
</html>`;

  return new Response(page, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}
