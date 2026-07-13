'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { gsap } from 'gsap';
import Link from 'next/link';

type Zoom = 0.5 | 0.75 | 1 | 1.25;
const ZOOMS: Zoom[] = [0.5, 0.75, 1, 1.25];
const ZOOM_LABELS: Record<Zoom, string> = { 0.5: '50%', 0.75: '75%', 1: '100%', 1.25: '125%' };

export default function EditorPanel() {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const editorRef  = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const frameRef   = useRef<HTMLIFrameElement>(null);
  const flashRef   = useRef<HTMLDivElement>(null);

  const [source,   setSource]   = useState('');
  const [original, setOriginal] = useState('');
  const [dirty,    setDirty]    = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [sourceOpen, setSourceOpen] = useState(true);
  const [zoom, setZoom] = useState<Zoom>(1);

  // Entrance animation
  useEffect(() => {
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
    tl.from(toolbarRef.current, { y: -24, opacity: 0, duration: 0.5 })
      .from(editorRef.current,  { x: -24, opacity: 0, duration: 0.55 }, '-=0.3')
      .from(previewRef.current, { x: 24,  opacity: 0, duration: 0.55 }, '-=0.45');
  }, []);

  // Load source
  useEffect(() => {
    fetch('/api/source').then(r => r.text()).then(t => {
      setSource(t);
      setOriginal(t);
    });
  }, []);

  // SSE live reload
  useEffect(() => {
    const es = new EventSource('/api/events');
    es.onmessage = async () => {
      // Flash
      if (flashRef.current) {
        gsap.fromTo(flashRef.current,
          { opacity: 0.25 },
          { opacity: 0, duration: 0.5, ease: 'power2.out' }
        );
      }
      // Reload iframe
      if (frameRef.current) {
        frameRef.current.src = `/preview?t=${Date.now()}`;
      }
      // Sync editor if clean
      if (!dirty) {
        const t = await fetch('/api/source').then(r => r.text());
        setSource(t);
        setOriginal(t);
      }
    };
    return () => es.close();
  }, [dirty]);

  const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const v = e.target.value;
    setSource(v);
    setDirty(v !== original);
    setSaveState('idle');
  };

  const save = useCallback(async () => {
    if (!dirty) return;
    setSaveState('saving');
    try {
      const r = await fetch('/api/update', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: source,
      });
      if ((await r.json()).ok) {
        setOriginal(source);
        setDirty(false);
        setSaveState('saved');
        setTimeout(() => setSaveState('idle'), 2000);
      } else {
        setSaveState('error');
      }
    } catch {
      setSaveState('error');
    }
  }, [dirty, source]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = navigator.platform.includes('Mac') ? e.metaKey : e.ctrlKey;
      if (mod && e.key === 's') { e.preventDefault(); save(); }
      if (mod && e.key === 'k') { e.preventDefault(); setSourceOpen(o => !o); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [save]);

  const saveLabel = {
    idle:   dirty ? 'Unsaved' : 'No changes',
    saving: 'Saving…',
    saved:  'Saved ✓',
    error:  'Error',
  }[saveState];

  const saveLabelColor = {
    idle:   dirty ? 'var(--amber)' : 'var(--muted)',
    saving: 'var(--muted)',
    saved:  'var(--green)',
    error:  'var(--red)',
  }[saveState];

  return (
    <div className="flex flex-col" style={{ height: '100svh', background: 'var(--ink)' }}>

      {/* ── Toolbar ── */}
      <div
        ref={toolbarRef}
        className="flex items-center gap-3 px-4 flex-shrink-0"
        style={{ height: 48, background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
      >
        <Link
          href="/"
          className="flex items-center gap-1.5 text-xs"
          style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          home
        </Link>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
          <polyline points="14 2 14 8 20 8" />
        </svg>
        <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>resume-builder</span>

        <div className="flex-1" />

        {/* Live dot */}
        <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', animation: 'livepulse 2.4s ease-in-out infinite' }} />
          Live
        </span>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        {/* Zoom group */}
        <div className="flex items-center gap-0.5 rounded-md px-1 py-1" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)' }}>
          {ZOOMS.map((z) => (
            <button
              key={z}
              onClick={() => setZoom(z)}
              className="px-2 py-0.5 rounded text-xs transition-colors"
              style={{
                fontFamily: 'var(--font-mono)',
                background: zoom === z ? 'var(--accent-glow)' : 'transparent',
                color: zoom === z ? 'var(--accent-2)' : 'var(--muted)',
                fontWeight: zoom === z ? 600 : 400,
                border: 'none',
                cursor: 'pointer',
              }}
            >
              {ZOOM_LABELS[z]}
            </button>
          ))}
          <button
            onClick={() => {
              const avail = (previewRef.current?.clientWidth ?? window.innerWidth) - 64;
              const pw = 8.5 * 96;
              const z = Math.min(1.25, Math.max(0.5, avail / pw)) as Zoom;
              setZoom(z);
            }}
            className="px-2 py-0.5 rounded text-xs"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)', border: 'none', cursor: 'pointer', background: 'transparent' }}
          >
            Fit
          </button>
        </div>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        {/* Source toggle */}
        <button
          onClick={() => setSourceOpen(o => !o)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md transition-colors"
          style={{
            fontFamily: 'var(--font-mono)',
            background: sourceOpen ? 'var(--accent-glow)' : 'var(--surface-2)',
            border: `1px solid ${sourceOpen ? 'rgba(79,118,246,0.25)' : 'var(--border-2)'}`,
            color: sourceOpen ? 'var(--accent-2)' : 'var(--muted)',
            cursor: 'pointer',
          }}
        >
          Source <span style={{ opacity: 0.5 }}>⌘K</span>
        </button>

        {/* Print */}
        <button
          onClick={() => frameRef.current?.contentWindow?.print()}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md"
          style={{
            fontFamily: 'var(--font-mono)',
            background: 'var(--surface-2)',
            border: '1px solid var(--border-2)',
            color: 'var(--muted)',
            cursor: 'pointer',
          }}
        >
          Print / PDF
        </button>
      </div>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* Source panel */}
        <div
          ref={editorRef}
          className="flex flex-col flex-shrink-0 overflow-hidden"
          style={{
            width: sourceOpen ? 360 : 0,
            minWidth: 0,
            background: 'var(--surface)',
            borderRight: sourceOpen ? '1px solid var(--border)' : 'none',
            transition: 'width 0.22s ease',
          }}
        >
          <div
            className="flex items-center justify-between px-3 flex-shrink-0"
            style={{ height: 36, borderBottom: '1px solid var(--border)', fontFamily: 'var(--font-mono)' }}
          >
            <span className="text-xs uppercase tracking-widest" style={{ color: 'var(--muted)' }}>resume.md</span>
            {dirty && (
              <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--amber)', display: 'inline-block' }} />
            )}
          </div>

          <textarea
            ref={textareaRef}
            value={source}
            onChange={handleChange}
            spellCheck={false}
            autoComplete="off"
            className="flex-1 resize-none outline-none p-4"
            style={{
              background: 'var(--surface)',
              color: '#c9d1d9',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              lineHeight: 1.7,
              border: 'none',
              tabSize: 2,
            }}
          />

          <div
            className="flex items-center gap-2 px-3 flex-shrink-0"
            style={{ height: 40, borderTop: '1px solid var(--border)', background: 'var(--ink)' }}
          >
            <button
              onClick={save}
              disabled={!dirty}
              className="text-xs px-3 py-1 rounded-md font-semibold transition-colors"
              style={{
                fontFamily: 'var(--font-mono)',
                background: dirty ? '#14532d' : 'var(--surface-2)',
                border: `1px solid ${dirty ? '#166534' : 'var(--border-2)'}`,
                color: dirty ? '#86efac' : 'var(--muted)',
                cursor: dirty ? 'pointer' : 'default',
              }}
            >
              Save
            </button>
            <span className="text-xs flex-1" style={{ color: saveLabelColor, fontFamily: 'var(--font-mono)' }}>
              {saveLabel}
            </span>
            <span className="text-xs opacity-40" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)' }}>⌘S</span>
          </div>
        </div>

        {/* Preview area */}
        <div
          ref={previewRef}
          className="flex-1 overflow-auto flex justify-center items-start relative"
          style={{ background: '#1e1e28', padding: '36px 28px' }}
        >
          {/* Reload flash */}
          <div
            ref={flashRef}
            className="absolute inset-0 pointer-events-none"
            style={{ background: 'rgba(79,118,246,0.1)', opacity: 0, zIndex: 10 }}
          />

          {/* Page container with zoom applied */}
          <div
            style={{
              transformOrigin: 'top center',
              transform: `scale(${zoom})`,
              flexShrink: 0,
              width: '8.5in',
              height: 'auto',
              boxShadow: '0 8px 48px rgba(0,0,0,0.55)',
            }}
          >
            <iframe
              ref={frameRef}
              src="/preview"
              title="Resume preview"
              scrolling="no"
              onLoad={(e) => {
                const iframe = e.currentTarget;
                try {
                  const h = Math.max(
                    iframe.contentDocument?.body.scrollHeight ?? 0,
                    iframe.contentDocument?.documentElement.scrollHeight ?? 0,
                    1056,
                  );
                  iframe.style.height = h + 'px';
                } catch { /* cross-origin guard */ }
              }}
              style={{
                display: 'block',
                border: 'none',
                background: 'white',
                width: '8.5in',
                minHeight: '11in',
              }}
            />
          </div>
        </div>

      </div>

      <style>{`
        @keyframes livepulse {
          0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(46,204,138,0.4); }
          50% { opacity: 0.6; box-shadow: 0 0 0 5px rgba(46,204,138,0); }
        }
      `}</style>
    </div>
  );
}
