import { marked } from 'marked';

export interface ParsedResume {
  vars: Record<string, string>;
  html: string;
}

export function parseResume(content: string): ParsedResume {
  const vars: Record<string, string> = {};
  const lines: string[] = [];

  for (const line of content.split('\n')) {
    const m = line.match(/^@(\w+)=(.*)$/);
    if (m) vars[m[1]] = m[2];
    else lines.push(line);
  }

  let md = lines.join('\n');
  for (const [k, v] of Object.entries(vars)) {
    md = md.split(`{${k}}`).join(v);
  }

  return { vars, html: marked.parse(md) as string };
}
