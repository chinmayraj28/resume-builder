import { streamText, stepCountIs, tool } from 'ai';
import { z } from 'zod';
import { buildModel, type ModelConfig } from './ai/providers';
import { getDataStore } from './store';
import type { FileKey } from './store/types';

export type { FileKey } from './store/types';

const FILE_LABEL: Record<FileKey, string> = {
  content: 'resume.md',
  css: 'resume.css',
  settings: 'settings.css',
};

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

// Short UI-card summary for a completed tool call (no file access — pure from args).
function summarize(name: string, args: Record<string, unknown>, ok: boolean): string {
  const label = FILE_LABEL[args.file as FileKey] ?? 'file';
  if (name === 'read_file') return `Read ${label}`;
  if (name === 'edit_file') return ok ? `Edited ${label}` : `Couldn't match text in ${label}`;
  if (name === 'write_file') return `Rewrote ${label}`;
  return name;
}

// Tool execution result: `model` is fed back to the LLM; `ok`/`summary` drive the UI card.
interface ToolOutcome {
  ok: boolean;
  summary: string;
  model: string;
}

async function runTool(id: string, name: string, args: Record<string, unknown>): Promise<ToolOutcome> {
  const store = getDataStore();
  const file = args.file as FileKey;
  if (name === 'read_file') {
    return { ok: true, summary: `Read ${FILE_LABEL[file]}`, model: `Contents of ${FILE_LABEL[file]}:\n\n${await store.getContent(id, file)}` };
  }
  if (name === 'edit_file') {
    const find = String(args.find ?? '');
    const replace = String(args.replace ?? '');
    const current = await store.getContent(id, file);
    if (!find || !current.includes(find)) {
      return {
        ok: false,
        summary: `Couldn't match text in ${FILE_LABEL[file]}`,
        model: `ERROR: could not find the exact text to replace in ${FILE_LABEL[file]}. Re-read the file and use exact text, or use write_file.`,
      };
    }
    await store.setContent(id, file, current.replace(find, replace));
    return { ok: true, summary: `Edited ${FILE_LABEL[file]}`, model: `OK: edited ${FILE_LABEL[file]}.` };
  }
  if (name === 'write_file') {
    const content = String(args.content ?? '');
    await store.setContent(id, file, content);
    return { ok: true, summary: `Rewrote ${FILE_LABEL[file]}`, model: `OK: wrote ${FILE_LABEL[file]} (${content.length} chars).` };
  }
  return { ok: false, summary: `Unknown tool ${name}`, model: `ERROR: unknown tool ${name}` };
}

const fileEnum = z.enum(['content', 'css', 'settings']);

function buildTools(id: string) {
  // execute returns the string fed to the model; the UI card (ok/summary) is derived
  // from the tool-call/tool-result parts of fullStream so we keep the SDK's typed loop.
  return {
    read_file: tool({
      description: 'Read the current contents of one of the resume files.',
      inputSchema: z.object({ file: fileEnum }),
      execute: async ({ file }) => (await runTool(id, 'read_file', { file })).model,
    }),
    edit_file: tool({
      description:
        'Replace the first exact occurrence of `find` with `replace` in a file. `find` must be an exact substring including whitespace and newlines.',
      inputSchema: z.object({
        file: fileEnum,
        find: z.string().describe('Exact text to find.'),
        replace: z.string().describe('Text to replace it with.'),
      }),
      execute: async ({ file, find, replace }) => (await runTool(id, 'edit_file', { file, find, replace })).model,
    }),
    write_file: tool({
      description: 'Overwrite the entire contents of a file. Use for large rewrites.',
      inputSchema: z.object({
        file: fileEnum,
        content: z.string().describe('The full new file contents.'),
      }),
      execute: async ({ file, content }) => (await runTool(id, 'write_file', { file, content })).model,
    }),
  };
}

const MAX_STEPS = 16;

export async function* runAgent(id: string, userMessage: string, cfg: ModelConfig): AsyncGenerator<AgentEvent> {
  const store = getDataStore();
  const priorTurns = (await store.loadHistory(id)).map((m) => ({ role: m.role, content: m.content }) as const);

  const bundle = await store.getBundle(id);
  const initialFiles =
    `Here are the current resume files.\n\n` +
    (['content', 'css', 'settings'] as FileKey[])
      .map((f) => `=== ${FILE_LABEL[f]} (${f}) ===\n${bundle[f] || '(empty)'}`)
      .join('\n\n');

  let finalText = '';

  try {
    const result = streamText({
      model: buildModel(cfg),
      system: SYSTEM_PROMPT,
      messages: [
        ...priorTurns,
        { role: 'user', content: `${initialFiles}\n\n---\n\nUser request: ${userMessage}` },
      ],
      tools: buildTools(id),
      stopWhen: stepCountIs(MAX_STEPS),
      temperature: 0.4,
    });

    // Re-derive UI card ok/summary from tool args when the result part fires.
    for await (const part of result.fullStream) {
      switch (part.type) {
        case 'start-step':
          finalText = ''; // keep only the final step's prose as the saved reply
          break;
        case 'text-delta':
          finalText += part.text;
          yield { type: 'delta', text: part.text };
          break;
        case 'tool-call': {
          const meta = describeCall(part.toolName, part.input as Record<string, unknown>);
          yield { type: 'tool_start', id: part.toolCallId, name: part.toolName, file: meta.file, title: meta.title, detail: meta.detail };
          break;
        }
        case 'tool-result': {
          // execute() already ran inside the SDK loop — do NOT re-run it (would double-write).
          // Derive the UI card from the returned output string only.
          const out = String((part.output as string) ?? '');
          const ok = !out.startsWith('ERROR');
          yield { type: 'tool_end', id: part.toolCallId, ok, summary: summarize(part.toolName, part.input as Record<string, unknown>, ok) };
          break;
        }
        case 'tool-error':
          yield { type: 'tool_end', id: part.toolCallId, ok: false, summary: `Tool ${part.toolName} failed` };
          break;
        case 'error':
          yield { type: 'error', message: part.error instanceof Error ? part.error.message : String(part.error) };
          return;
      }
    }

    finalText = finalText.trim() || 'Done.';

    const updated = await store.loadHistory(id);
    updated.push({ role: 'user', content: userMessage, ts: Date.now() });
    updated.push({ role: 'assistant', content: finalText, ts: Date.now() });
    await store.saveHistory(id, updated);

    yield { type: 'done' };
  } catch (e) {
    yield { type: 'error', message: e instanceof Error ? e.message : String(e) };
  }
}
