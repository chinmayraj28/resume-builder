import fs from 'fs';
import path from 'path';
import OpenAI from 'openai';
import type {
  ChatCompletionMessageParam,
  ChatCompletionTool,
  ChatCompletionMessageToolCall,
} from 'openai/resources/chat/completions';
import { getResumePaths, touchResume } from './db';

export type FileKey = 'content' | 'css' | 'settings';

const FILE_LABEL: Record<FileKey, string> = {
  content: 'resume.md',
  css: 'resume.css',
  settings: 'settings.css',
};

function pathFor(id: string, file: FileKey): string {
  const p = getResumePaths(id);
  return file === 'content' ? p.md : file === 'css' ? p.css : p.settings;
}

function readFile(id: string, file: FileKey): string {
  const fp = pathFor(id, file);
  return fs.existsSync(fp) ? fs.readFileSync(fp, 'utf8') : '';
}

function writeFile(id: string, file: FileKey, content: string): void {
  const fp = pathFor(id, file);
  fs.mkdirSync(path.dirname(fp), { recursive: true });
  fs.writeFileSync(fp, content, 'utf8');
  touchResume(id);
}

// ── Chat history persistence ────────────────────────────────────────────────
export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  ts: number;
}

function historyPath(id: string): string {
  return path.join(getResumePaths(id).dir, 'chat.json');
}

export function loadHistory(id: string): ChatMessage[] {
  try {
    const fp = historyPath(id);
    if (!fs.existsSync(fp)) return [];
    return JSON.parse(fs.readFileSync(fp, 'utf8'));
  } catch {
    return [];
  }
}

export function saveHistory(id: string, messages: ChatMessage[]): void {
  fs.writeFileSync(historyPath(id), JSON.stringify(messages, null, 2), 'utf8');
}

export function clearHistory(id: string): void {
  const fp = historyPath(id);
  if (fs.existsSync(fp)) fs.rmSync(fp);
}

// ── Agent event stream (streamed to the UI as NDJSON) ────────────────────────
export type AgentEvent =
  | { type: 'delta'; text: string }                                   // streamed assistant text (thinking / answer)
  | { type: 'tool_start'; id: string; name: string; file?: FileKey; title: string; detail: string }
  | { type: 'tool_end'; id: string; ok: boolean; summary: string }
  | { type: 'status'; text: string }
  | { type: 'done' }
  | { type: 'error'; message: string };

const SYSTEM_PROMPT = `You are an expert resume editor and web designer operating inside a live resume builder.

A user's resume is made of three plain-text files you can read and edit with tools:
- content (resume.md): Markdown for the resume body. Supports template variables: a line "@NAME=Jane Doe" defines a variable, and "{NAME}" anywhere in the body is replaced by its value. Variable-definition lines are stripped from output.
- css (resume.css): all typography, colors, spacing, and layout. Standard CSS applied to the rendered HTML. You have FULL creative control: flexbox/grid, columns, custom fonts (@import), colors, borders, section styling, etc.
- settings (settings.css): @page rules — print/PDF page size and margins.

The rendered HTML = Markdown converted to HTML inside <body>, with settings.css then resume.css applied. Headings become <h1>/<h2>/etc, lists become <ul>/<li>. Style by targeting those selectors.

Your job: fulfill the request by editing the files so the change is REAL and visible in the live preview and exported PDF.

HOW TO RESPOND — this is important, the user watches your work live:
1. Start with ONE short sentence describing your plan (your "thinking"). Keep it brief and natural.
2. Then call tools to make the changes. Prefer edit_file for small targeted changes, write_file for large restructures. You may briefly narrate between tool calls.
3. When done, finish with a short friendly summary (1-2 sentences) of what changed.

Rules:
- Do NOT ask for confirmation before editing — just do it, then report.
- Keep the user's real information intact unless they ask to change it. Never invent fake employers, degrees, or dates unless explicitly asked for placeholder content.
- Purely visual request → edit css. Wording/sections → edit content. Page size/margins → edit settings. Often several.
- Be bold and thorough; make every change a human designer could make.`;

const TOOLS: ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'read_file',
      description: 'Read the current contents of one of the resume files.',
      parameters: {
        type: 'object',
        properties: { file: { type: 'string', enum: ['content', 'css', 'settings'] } },
        required: ['file'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'edit_file',
      description:
        'Replace the first exact occurrence of `find` with `replace` in a file. `find` must be an exact substring including whitespace and newlines.',
      parameters: {
        type: 'object',
        properties: {
          file: { type: 'string', enum: ['content', 'css', 'settings'] },
          find: { type: 'string', description: 'Exact text to find.' },
          replace: { type: 'string', description: 'Text to replace it with.' },
        },
        required: ['file', 'find', 'replace'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'write_file',
      description: 'Overwrite the entire contents of a file. Use for large rewrites.',
      parameters: {
        type: 'object',
        properties: {
          file: { type: 'string', enum: ['content', 'css', 'settings'] },
          content: { type: 'string', description: 'The full new file contents.' },
        },
        required: ['file', 'content'],
      },
    },
  },
];

function clip(s: string, n = 48): string {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? one.slice(0, n) + '…' : one;
}

// Human-readable title + detail for a tool call, shown on the tool card.
function describeCall(name: string, args: Record<string, unknown>): { file?: FileKey; title: string; detail: string } {
  const file = args.file as FileKey | undefined;
  const label = file ? FILE_LABEL[file] : '';
  if (name === 'read_file') return { file, title: `Reading ${label}`, detail: '' };
  if (name === 'edit_file') {
    const find = String(args.find ?? '');
    const replace = String(args.replace ?? '');
    return { file, title: `Editing ${label}`, detail: `“${clip(find)}” → “${clip(replace)}”` };
  }
  if (name === 'write_file') {
    const content = String(args.content ?? '');
    return { file, title: `Rewriting ${label}`, detail: `${content.length} chars` };
  }
  return { file, title: name, detail: '' };
}

function runTool(id: string, name: string, args: Record<string, unknown>): { result: string; ok: boolean; summary: string } {
  const file = args.file as FileKey;
  if (name === 'read_file') {
    return { result: `Contents of ${FILE_LABEL[file]}:\n\n${readFile(id, file)}`, ok: true, summary: `Read ${FILE_LABEL[file]}` };
  }
  if (name === 'edit_file') {
    const find = String(args.find ?? '');
    const replace = String(args.replace ?? '');
    const current = readFile(id, file);
    if (!find || !current.includes(find)) {
      return {
        result: `ERROR: could not find the exact text to replace in ${FILE_LABEL[file]}. Re-read the file and use exact text, or use write_file.`,
        ok: false,
        summary: `Couldn't match text in ${FILE_LABEL[file]}`,
      };
    }
    writeFile(id, file, current.replace(find, replace));
    return { result: `OK: edited ${FILE_LABEL[file]}.`, ok: true, summary: `Edited ${FILE_LABEL[file]}` };
  }
  if (name === 'write_file') {
    const content = String(args.content ?? '');
    writeFile(id, file, content);
    return { result: `OK: wrote ${FILE_LABEL[file]} (${content.length} chars).`, ok: true, summary: `Rewrote ${FILE_LABEL[file]}` };
  }
  return { result: `ERROR: unknown tool ${name}`, ok: false, summary: `Unknown tool ${name}` };
}

// Accumulate streamed tool_call fragments (arrive by index across chunks).
interface PartialCall {
  id: string;
  name: string;
  args: string;
}

export async function* runAgent(id: string, userMessage: string): AsyncGenerator<AgentEvent> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    yield { type: 'error', message: 'OPENAI_API_KEY is not set. Add it to .env (not .env.example) and restart the server.' };
    return;
  }

  const client = new OpenAI({ apiKey });
  const model = process.env.OPENAI_MODEL || 'gpt-4.1';

  const priorTurns: ChatCompletionMessageParam[] = loadHistory(id).map((m) => ({ role: m.role, content: m.content }));

  const initialFiles =
    `Here are the current resume files.\n\n` +
    (['content', 'css', 'settings'] as FileKey[])
      .map((f) => `=== ${FILE_LABEL[f]} (${f}) ===\n${readFile(id, f) || '(empty)'}`)
      .join('\n\n');

  const messages: ChatCompletionMessageParam[] = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...priorTurns,
    { role: 'user', content: `${initialFiles}\n\n---\n\nUser request: ${userMessage}` },
  ];

  let finalText = '';
  const MAX_STEPS = 16;

  try {
    for (let step = 0; step < MAX_STEPS; step++) {
      const stream = await client.chat.completions.create({
        model,
        messages,
        tools: TOOLS,
        temperature: 0.4,
        stream: true,
      });

      let content = '';
      const calls: Record<number, PartialCall> = {};
      let finishReason: string | null = null;

      for await (const chunk of stream) {
        const choice = chunk.choices[0];
        if (!choice) continue;
        const delta = choice.delta;

        if (delta?.content) {
          content += delta.content;
          yield { type: 'delta', text: delta.content };
        }

        for (const tc of delta?.tool_calls ?? []) {
          const idx = tc.index;
          if (!calls[idx]) calls[idx] = { id: tc.id ?? '', name: '', args: '' };
          if (tc.id) calls[idx].id = tc.id;
          if (tc.function?.name) calls[idx].name += tc.function.name;
          if (tc.function?.arguments) calls[idx].args += tc.function.arguments;
        }

        if (choice.finish_reason) finishReason = choice.finish_reason;
      }

      const callList = Object.values(calls);

      // Record this assistant turn (content + tool calls) for the next round.
      const toolCallsForMsg: ChatCompletionMessageToolCall[] = callList.map((c) => ({
        id: c.id,
        type: 'function',
        function: { name: c.name, arguments: c.args },
      }));
      messages.push({
        role: 'assistant',
        content: content || null,
        ...(toolCallsForMsg.length ? { tool_calls: toolCallsForMsg } : {}),
      });

      if (finishReason !== 'tool_calls' || callList.length === 0) {
        finalText = content.trim() || 'Done.';
        break;
      }

      // Execute each tool call, streaming lifecycle events.
      for (const c of callList) {
        let args: Record<string, unknown> = {};
        try { args = JSON.parse(c.args || '{}'); } catch { /* malformed */ }
        const meta = describeCall(c.name, args);
        yield { type: 'tool_start', id: c.id, name: c.name, file: meta.file, title: meta.title, detail: meta.detail };
        const { result, ok, summary } = runTool(id, c.name, args);
        yield { type: 'tool_end', id: c.id, ok, summary };
        messages.push({ role: 'tool', tool_call_id: c.id, content: result });
      }

      if (step === MAX_STEPS - 1) {
        finalText = 'Made many edits but hit the step limit. Check the preview and tell me what else to change.';
      }
    }

    const updated = loadHistory(id);
    updated.push({ role: 'user', content: userMessage, ts: Date.now() });
    updated.push({ role: 'assistant', content: finalText || 'Done.', ts: Date.now() });
    saveHistory(id, updated);

    yield { type: 'done' };
  } catch (e) {
    yield { type: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}
