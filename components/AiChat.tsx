'use client';

import { useEffect, useRef, useState } from 'react';

interface Props {
  resumeId: string;
  onNeedsKey?: () => void;
  onNeedsUpgrade?: () => void;
}

type ToolStatus = 'running' | 'ok' | 'err';
type Block =
  | { kind: 'text'; content: string }
  | { kind: 'tool'; id: string; title: string; detail: string; file?: string; status: ToolStatus; summary?: string };

interface Msg {
  role: 'user' | 'assistant';
  blocks: Block[];
}

const SUGGESTIONS = [
  'Make it a clean two-column layout',
  'Use a modern blue accent color',
  'Tighten the spacing to fit one page',
  'Rewrite my bullets to be more impactful',
  'Switch to a serif font for a classic look',
];

const FILE_COLOR: Record<string, string> = {
  content: '#7b9bff',
  css: '#2ecc8a',
  settings: '#f5a623',
};

export default function AiChat({ resumeId, onNeedsKey, onNeedsUpgrade }: Props) {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [streaming, setStreaming] = useState<Msg | null>(null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [thinking, setThinking] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    fetch(`/api/resumes/${resumeId}/chat`)
      .then((r) => r.json())
      .then((h: { role: 'user' | 'assistant'; content: string }[]) => {
        if (Array.isArray(h))
          setMessages(h.map((m) => ({ role: m.role, blocks: [{ kind: 'text', content: m.content }] })));
      })
      .catch(() => {});
  }, [resumeId]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, streaming, thinking]);

  const autosize = () => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  };

  const send = async (text: string) => {
    const message = text.trim();
    if (!message || busy) return;

    setMessages((m) => [...m, { role: 'user', blocks: [{ kind: 'text', content: message }] }]);
    setInput('');
    if (taRef.current) taRef.current.style.height = 'auto';
    setBusy(true);
    setThinking(true);

    // Live-built assistant message. Mutated in place; we clone into state on each event.
    const live: Msg = { role: 'assistant', blocks: [] };
    const push = () => setStreaming({ role: 'assistant', blocks: live.blocks.map((b) => ({ ...b })) });

    const appendText = (t: string) => {
      const last = live.blocks[live.blocks.length - 1];
      if (last && last.kind === 'text') last.content += t;
      else live.blocks.push({ kind: 'text', content: t });
    };

    try {
      const res = await fetch(`/api/resumes/${resumeId}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message }),
      });

      // Paid feature on the free plan → prompt upgrade.
      if (res.status === 402) {
        const data = await res.json().catch(() => ({}));
        appendText(`⭐ ${data.error ?? 'This is a Pro feature. Upgrade to unlock AI editing.'}`);
        push();
        onNeedsUpgrade?.();
        setMessages((m) => [...m, live]);
        setStreaming(null);
        setThinking(false);
        setBusy(false);
        return;
      }

      // No API key configured yet → prompt the user to open Settings.
      if (res.status === 428) {
        const data = await res.json().catch(() => ({}));
        appendText(`⚠️ ${data.error ?? 'No AI provider configured. Add your API key in Settings.'}`);
        push();
        onNeedsKey?.();
        setMessages((m) => [...m, live]);
        setStreaming(null);
        setThinking(false);
        setBusy(false);
        return;
      }

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `Request failed (${res.status})`);
      }
      if (!res.body) throw new Error('No response stream');

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = '';

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });
        const lines = buf.split('\n');
        buf = lines.pop() ?? '';
        for (const line of lines) {
          if (!line.trim()) continue;
          let ev: Record<string, unknown>;
          try { ev = JSON.parse(line); } catch { continue; }

          if (ev.type === 'delta') {
            setThinking(false);
            appendText(String(ev.text));
            push();
          } else if (ev.type === 'tool_start') {
            setThinking(false);
            live.blocks.push({
              kind: 'tool',
              id: String(ev.id),
              title: String(ev.title),
              detail: String(ev.detail ?? ''),
              file: ev.file as string | undefined,
              status: 'running',
            });
            push();
          } else if (ev.type === 'tool_end') {
            const blk = live.blocks.find((b) => b.kind === 'tool' && b.id === ev.id) as Extract<Block, { kind: 'tool' }> | undefined;
            if (blk) {
              blk.status = ev.ok ? 'ok' : 'err';
              blk.summary = String(ev.summary ?? '');
            }
            push();
          } else if (ev.type === 'error') {
            appendText(`\n\n⚠️ ${String(ev.message)}`);
            push();
          }
        }
      }
    } catch (e) {
      appendText(`\n\n⚠️ ${e instanceof Error ? e.message : String(e)}`);
      push();
    }

    if (live.blocks.length === 0) live.blocks.push({ kind: 'text', content: 'Done.' });
    setMessages((m) => [...m, live]);
    setStreaming(null);
    setThinking(false);
    setBusy(false);
  };

  const clearChat = async () => {
    await fetch(`/api/resumes/${resumeId}/chat`, { method: 'DELETE' }).catch(() => {});
    setMessages([]);
  };

  const empty = messages.length === 0 && !streaming;

  return (
    <div className="flex flex-col h-full" style={{ background: 'var(--surface)' }}>
      {/* Header */}
      <div className="flex items-center gap-2 px-3 flex-shrink-0" style={{ height: 40, borderBottom: '1px solid var(--border)' }}>
        <span className="flex items-center gap-1.5 text-xs font-semibold" style={{ color: 'var(--text)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--accent-2)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4L12 17l-6.3 4.4L8 14 2 9.4h7.6z" />
          </svg>
          AI Assistant
        </span>
        <div className="flex-1" />
        {messages.length > 0 && (
          <button onClick={clearChat} disabled={busy} className="text-xs px-2 py-1 rounded"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)', background: 'transparent', border: '1px solid var(--border-2)', cursor: busy ? 'default' : 'pointer' }}>
            Clear
          </button>
        )}
      </div>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3 py-4" style={{ scrollbarWidth: 'thin' }}>
        {empty && (
          <div className="flex flex-col gap-3 mt-6">
            <p className="text-sm" style={{ color: 'var(--text-2)', lineHeight: 1.6 }}>
              Describe any change and I&apos;ll edit your resume — content, layout, colors, fonts, everything. You&apos;ll see me think and work in real time.
            </p>
            <div className="flex flex-col gap-1.5 mt-1">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => send(s)} className="text-left text-xs px-3 py-2 rounded-lg transition-colors"
                  style={{ color: 'var(--text-2)', background: 'var(--surface-2)', border: '1px solid var(--border-2)', cursor: 'pointer' }}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-col gap-4">
          {messages.map((m, i) => <MessageView key={i} msg={m} />)}
          {streaming && <MessageView msg={streaming} live />}
          {thinking && <ThinkingRow />}
        </div>
      </div>

      {/* Input */}
      <div className="flex-shrink-0 p-3" style={{ borderTop: '1px solid var(--border)' }}>
        <div className="flex items-end gap-2 rounded-xl px-3 py-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)' }}>
          <textarea
            ref={taRef}
            value={input}
            onChange={(e) => { setInput(e.target.value); autosize(); }}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input); } }}
            rows={1}
            placeholder="Ask AI to change your resume…"
            disabled={busy}
            className="flex-1 resize-none outline-none bg-transparent text-sm"
            style={{ color: 'var(--text)', border: 'none', maxHeight: 160, lineHeight: 1.5 }}
          />
          <button
            onClick={() => send(input)}
            disabled={busy || !input.trim()}
            className="flex-shrink-0 rounded-lg flex items-center justify-center"
            style={{ width: 30, height: 30, background: input.trim() && !busy ? 'var(--accent)' : 'var(--surface-3)', border: 'none', cursor: input.trim() && !busy ? 'pointer' : 'default', transition: 'background 0.15s' }}
            aria-label="Send"
          >
            {busy ? (
              <span className="ai-spinner" />
            ) : (
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke={input.trim() ? '#fff' : 'var(--muted)'} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="12" y1="19" x2="12" y2="5" /><polyline points="5 12 12 5 19 12" />
              </svg>
            )}
          </button>
        </div>
        <p className="text-xs mt-1.5 text-center" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          Enter to send · Shift+Enter for newline
        </p>
      </div>

      <style>{`
        .ai-spinner { width: 12px; height: 12px; border-radius: 50%; border: 2px solid rgba(255,255,255,0.25); border-top-color: #fff; display: inline-block; animation: aispin 0.7s linear infinite; }
        @keyframes aispin { to { transform: rotate(360deg); } }
        .ai-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--accent-2); display: inline-block; animation: aipulse 1.2s ease-in-out infinite; }
        .ai-dot:nth-child(2){ animation-delay: 0.15s; } .ai-dot:nth-child(3){ animation-delay: 0.3s; }
        @keyframes aipulse { 0%,100%{ opacity:0.25; transform: translateY(0);} 50%{ opacity:1; transform: translateY(-2px);} }
      `}</style>
    </div>
  );
}

function ThinkingRow() {
  return (
    <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
      <span className="ai-dot" /><span className="ai-dot" /><span className="ai-dot" />
      <span style={{ marginLeft: 4 }}>thinking…</span>
    </div>
  );
}

function MessageView({ msg, live }: { msg: Msg; live?: boolean }) {
  if (msg.role === 'user') {
    const text = msg.blocks.map((b) => (b.kind === 'text' ? b.content : '')).join('');
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] text-sm px-3 py-2 rounded-2xl rounded-br-sm" style={{ background: 'var(--accent)', color: '#fff', lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>
          {text}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      {msg.blocks.map((b, i) =>
        b.kind === 'tool' ? (
          <ToolCard key={b.id + i} block={b} />
        ) : (
          <div key={i} className="text-sm" style={{ color: 'var(--text)', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
            {renderInline(b.content)}
            {live && i === msg.blocks.length - 1 && <span className="ai-caret">▍</span>}
          </div>
        ),
      )}
      <style>{`.ai-caret{ color: var(--accent-2); animation: aiblink 1s step-end infinite; } @keyframes aiblink{ 50%{opacity:0;} }`}</style>
    </div>
  );
}

function ToolCard({ block }: { block: Extract<Block, { kind: 'tool' }> }) {
  const color = block.file ? FILE_COLOR[block.file] ?? 'var(--accent-2)' : 'var(--accent-2)';
  return (
    <div className="rounded-lg px-2.5 py-2" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)' }}>
      <div className="flex items-center gap-2">
        {block.status === 'running' ? (
          <span className="ai-spinner" style={{ borderTopColor: color, borderColor: 'var(--border-2)' }} />
        ) : block.status === 'ok' ? (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--green)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
        ) : (
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="var(--red)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
        )}
        <span className="text-xs font-semibold" style={{ color: 'var(--text)', fontFamily: 'var(--font-mono)' }}>{block.title}</span>
        {block.file && (
          <span className="text-xs px-1.5 py-0.5 rounded" style={{ fontFamily: 'var(--font-mono)', color, background: 'color-mix(in srgb, ' + color + ' 14%, transparent)', border: `1px solid color-mix(in srgb, ${color} 30%, transparent)` }}>
            {block.file}
          </span>
        )}
      </div>
      {block.detail && (
        <div className="text-xs mt-1 pl-5 truncate" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }} title={block.detail}>
          {block.detail}
        </div>
      )}
    </div>
  );
}

// Minimal inline markdown: **bold** and `code`.
function renderInline(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((p, i) => {
    if (p.startsWith('**') && p.endsWith('**')) return <strong key={i} style={{ color: 'var(--text)' }}>{p.slice(2, -2)}</strong>;
    if (p.startsWith('`') && p.endsWith('`')) return <code key={i} style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '1px 4px', borderRadius: 4, fontSize: '0.9em' }}>{p.slice(1, -1)}</code>;
    return <span key={i}>{p}</span>;
  });
}
