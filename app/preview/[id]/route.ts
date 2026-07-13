import fs from 'fs';
import { getResumePaths } from '@/lib/db';
import { parseResume } from '@/lib/resume-parser';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const paths = getResumePaths(id);

  const raw        = fs.existsSync(paths.md)       ? fs.readFileSync(paths.md, 'utf8')       : '';
  const resumeCss  = fs.existsSync(paths.css)      ? fs.readFileSync(paths.css, 'utf8')      : '';
  const settingsCss = fs.existsSync(paths.settings) ? fs.readFileSync(paths.settings, 'utf8') : '';

  const { html } = parseResume(raw);

  return new Response(
    `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>${settingsCss}</style>
<style>${resumeCss}</style>
</head>
<body>${html}</body>
</html>`,
    { headers: { 'Content-Type': 'text/html; charset=utf-8' } },
  );
}
