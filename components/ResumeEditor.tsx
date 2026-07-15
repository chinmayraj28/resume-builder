'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { gsap } from 'gsap';
import Link from 'next/link';
import AiChat from './AiChat';
import KeySettings from './KeySettings';

type Tab = 'content' | 'css' | 'settings';
type Zoom = 0.5 | 0.75 | 1 | 1.25;
const ZOOMS: Zoom[] = [0.5, 0.75, 1, 1.25];
const ZOOM_LABELS: Record<Zoom, string> = { 0.5: '50%', 0.75: '75%', 1: '100%', 1.25: '125%' };

const TAB_API: Record<Tab, string> = {
  content:  'source',
  css:      'css',
  settings: 'settings',
};

const TAB_LABEL: Record<Tab, string> = {
  content:  'Content',
  css:      'Style',
  settings: 'Settings',
};

interface Props {
  resumeId: string;
  resumeName: string;
}

export default function ResumeEditor({ resumeId, resumeName }: Props) {
  const toolbarRef = useRef<HTMLDivElement>(null);
  const editorRef  = useRef<HTMLDivElement>(null);
  const previewRef = useRef<HTMLDivElement>(null);
  const frameRef   = useRef<HTMLIFrameElement>(null);
  const flashRef   = useRef<HTMLDivElement>(null);

  const [tab, setTab] = useState<Tab>('content');
  const [contents, setContents] = useState<Record<Tab, string>>({ content: '', css: '', settings: '' });
  const [originals, setOriginals] = useState<Record<Tab, string>>({ content: '', css: '', settings: '' });
  const [dirty, setDirty] = useState<Record<Tab, boolean>>({ content: false, css: false, settings: false });
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [sourceOpen, setSourceOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(true);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [billing, setBilling] = useState<{ mode: string; pro: boolean }>({ mode: 'solo', pro: true });
  const [billingBusy, setBillingBusy] = useState(false);
  const [zoom, setZoom] = useState<Zoom>(1);
  const [exporting, setExporting] = useState(false);
  const [fitPage, setFitPage] = useState(false);
  const [previewNonce, setPreviewNonce] = useState(0);

  const previewSrc = `/preview/${resumeId}?fit=${fitPage ? 1 : 0}&t=${previewNonce}`;

  // Billing state (SaaS only; solo reports pro:true and no controls render).
  useEffect(() => {
    fetch('/api/billing/status')
      .then((r) => r.json())
      .then((d) => setBilling({ mode: d.mode ?? 'solo', pro: !!d.pro }))
      .catch(() => {});
  }, []);

  const startCheckout = useCallback(async () => {
    if (billingBusy) return;
    setBillingBusy(true);
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } finally {
      setBillingBusy(false);
    }
  }, [billingBusy]);

  const openPortal = useCallback(async () => {
    if (billingBusy) return;
    setBillingBusy(true);
    try {
      const res = await fetch('/api/billing/portal', { method: 'POST' });
      const data = await res.json();
      if (data.url) window.location.href = data.url;
    } finally {
      setBillingBusy(false);
    }
  }, [billingBusy]);

  const exportPdf = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const res = await fetch(`/api/resumes/${resumeId}/pdf?fit=${fitPage ? 1 : 0}`);
      if (!res.ok) throw new Error(await res.text());
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${resumeName || 'resume'}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      alert(`Export failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setExporting(false);
    }
  }, [exporting, resumeId, resumeName, fitPage]);

  // Entrance animation — transform-only so panels can never be left invisible
  useEffect(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
      tl.fromTo(toolbarRef.current, { y: -24 }, { y: 0, duration: 0.5 })
        .fromTo(editorRef.current,  { x: -24 }, { x: 0, duration: 0.55 }, '-=0.3')
        .fromTo(previewRef.current, { x: 24 },  { x: 0, duration: 0.55 }, '-=0.45');
    });
    return () => ctx.revert();
  }, []);

  // Load all three files upfront
  useEffect(() => {
    const load = async () => {
      const [md, css, settings] = await Promise.all([
        fetch(`/api/resumes/${resumeId}/source`).then(r => r.text()),
        fetch(`/api/resumes/${resumeId}/css`).then(r => r.text()),
        fetch(`/api/resumes/${resumeId}/settings`).then(r => r.text()),
      ]);
      setContents({ content: md, css, settings });
      setOriginals({ content: md, css, settings });
    };
    load();
  }, [resumeId]);

  // SSE live reload
  useEffect(() => {
    const es = new EventSource(`/api/resumes/${resumeId}/events`);
    es.onmessage = async () => {
      if (flashRef.current) {
        gsap.fromTo(flashRef.current, { opacity: 0.2 }, { opacity: 0, duration: 0.5, ease: 'power2.out' });
      }
      setPreviewNonce(Date.now());

      // Sync clean tabs from server
      const tabs: Tab[] = ['content', 'css', 'settings'];
      for (const t of tabs) {
        if (!dirty[t]) {
          const text = await fetch(`/api/resumes/${resumeId}/${TAB_API[t]}`).then(r => r.text());
          setContents(prev => ({ ...prev, [t]: text }));
          setOriginals(prev => ({ ...prev, [t]: text }));
        }
      }
    };
    return () => es.close();
  }, [resumeId, dirty]);

  const handleChange = (value: string) => {
    setContents(prev => ({ ...prev, [tab]: value }));
    setDirty(prev => ({ ...prev, [tab]: value !== originals[tab] }));
    setSaveState('idle');
  };

  const save = useCallback(async () => {
    if (!dirty[tab]) return;
    setSaveState('saving');
    try {
      const r = await fetch(`/api/resumes/${resumeId}/${TAB_API[tab]}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: contents[tab],
      });
      if ((await r.json()).ok) {
        setOriginals(prev => ({ ...prev, [tab]: contents[tab] }));
        setDirty(prev => ({ ...prev, [tab]: false }));
        setSaveState('saved');
        setTimeout(() => setSaveState('idle'), 1800);
      } else setSaveState('error');
    } catch { setSaveState('error'); }
  }, [dirty, tab, resumeId, contents]);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      const mod = navigator.platform.includes('Mac') ? e.metaKey : e.ctrlKey;
      if (mod && e.key === 's') { e.preventDefault(); save(); }
      if (mod && e.key === 'k') { e.preventDefault(); setSourceOpen(o => !o); }
      if (mod && e.key === 'i') { e.preventDefault(); setAiOpen(o => !o); }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [save]);

  const anyDirty = Object.values(dirty).some(Boolean);

  const saveLabelColor = {
    idle:   dirty[tab] ? 'var(--amber)' : 'var(--muted)',
    saving: 'var(--muted)',
    saved:  'var(--green)',
    error:  'var(--red)',
  }[saveState];

  const saveLabel = {
    idle:   dirty[tab] ? 'Unsaved' : 'No changes',
    saving: 'Saving…',
    saved:  'Saved ✓',
    error:  'Error',
  }[saveState];

  return (
    <div className="flex flex-col" style={{ height: '100svh', background: 'var(--ink)' }}>

      {/* ── Toolbar ── */}
      <div
        ref={toolbarRef}
        className="flex items-center gap-3 px-4 flex-shrink-0"
        style={{ height: 48, background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
      >
        <Link href="/editor" className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          Resumes
        </Link>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        <span className="text-sm font-semibold truncate max-w-xs" style={{ color: 'var(--text)' }}>
          {resumeName}
        </span>
        {anyDirty && (
          <span style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--amber)', display: 'inline-block', flexShrink: 0 }} />
        )}

        <div className="flex-1" />

        {/* Live dot */}
        <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--muted)' }}>
          <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block', animation: 'livepulse 2.4s ease-in-out infinite' }} />
          Live
        </span>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        {/* Zoom */}
        <div className="flex items-center gap-0.5 rounded-md px-1 py-1" style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)' }}>
          {ZOOMS.map(z => (
            <button key={z} onClick={() => setZoom(z)} className="px-2 py-0.5 rounded text-xs transition-colors"
              style={{ fontFamily: 'var(--font-mono)', background: zoom === z ? 'var(--accent-glow)' : 'transparent', color: zoom === z ? 'var(--accent-2)' : 'var(--muted)', fontWeight: zoom === z ? 600 : 400, border: 'none', cursor: 'pointer' }}>
              {ZOOM_LABELS[z]}
            </button>
          ))}
          <button
            onClick={() => {
              const avail = (previewRef.current?.clientWidth ?? window.innerWidth) - 64;
              setZoom(Math.min(1.25, Math.max(0.5, avail / (8.5 * 96))) as Zoom);
            }}
            className="px-2 py-0.5 rounded text-xs"
            style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)', border: 'none', cursor: 'pointer', background: 'transparent' }}>
            Fit
          </button>
        </div>

        <button
          onClick={() => setFitPage(f => !f)}
          title="Scale the resume to fit exactly one page (preview + export)"
          className="text-xs px-3 py-1.5 rounded-md transition-colors"
          style={{
            fontFamily: 'var(--font-mono)',
            background: fitPage ? 'var(--accent-glow)' : 'var(--surface-2)',
            border: `1px solid ${fitPage ? 'rgba(79,118,246,0.25)' : 'var(--border-2)'}`,
            color: fitPage ? 'var(--accent-2)' : 'var(--muted)',
            cursor: 'pointer',
          }}
        >
          Fit 1 page {fitPage ? 'ON' : 'OFF'}
        </button>

        <div style={{ width: 1, height: 18, background: 'var(--border-2)' }} />

        <button
          onClick={() => setAiOpen(o => !o)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md"
          style={{
            fontFamily: 'var(--font-mono)',
            background: aiOpen ? 'var(--accent-glow)' : 'var(--surface-2)',
            border: `1px solid ${aiOpen ? 'rgba(79,118,246,0.25)' : 'var(--border-2)'}`,
            color: aiOpen ? 'var(--accent-2)' : 'var(--muted)',
            cursor: 'pointer',
          }}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 2l2.4 7.4H22l-6 4.6 2.3 7.4L12 17l-6.3 4.4L8 14 2 9.4h7.6z" />
          </svg>
          AI <span style={{ opacity: 0.5 }}>⌘I</span>
        </button>

        <button
          onClick={() => setSourceOpen(o => !o)}
          className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-md"
          style={{
            fontFamily: 'var(--font-mono)',
            background: sourceOpen ? 'var(--accent-glow)' : 'var(--surface-2)',
            border: `1px solid ${sourceOpen ? 'rgba(79,118,246,0.25)' : 'var(--border-2)'}`,
            color: sourceOpen ? 'var(--accent-2)' : 'var(--muted)',
            cursor: 'pointer',
          }}
        >
          Code <span style={{ opacity: 0.5 }}>⌘K</span>
        </button>

        {billing.mode === 'saas' && (
          billing.pro ? (
            <button
              onClick={openPortal}
              disabled={billingBusy}
              title="Manage subscription"
              className="text-xs px-3 py-1.5 rounded-md"
              style={{ fontFamily: 'var(--font-mono)', background: 'var(--accent-glow)', border: '1px solid rgba(79,118,246,0.25)', color: 'var(--accent-2)', cursor: 'pointer' }}
            >
              Pro ✓
            </button>
          ) : (
            <button
              onClick={startCheckout}
              disabled={billingBusy}
              title="Unlock unlimited resumes + AI editing"
              className="text-xs px-3 py-1.5 rounded-md"
              style={{ fontFamily: 'var(--font-mono)', background: 'var(--amber)', border: '1px solid var(--amber)', color: '#1a1400', fontWeight: 600, cursor: 'pointer' }}
            >
              {billingBusy ? '…' : 'Upgrade'}
            </button>
          )
        )}

        <button
          onClick={() => setSettingsOpen(true)}
          title="AI provider & API key settings"
          className="flex items-center justify-center rounded-md"
          style={{ width: 32, height: 30, background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--muted)', cursor: 'pointer' }}
          aria-label="Settings"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
        </button>

        <button
          onClick={exportPdf}
          disabled={exporting}
          className="text-xs px-3 py-1.5 rounded-md"
          style={{ fontFamily: 'var(--font-mono)', background: exporting ? 'var(--surface-3)' : 'var(--accent)', border: '1px solid var(--accent)', color: exporting ? 'var(--muted)' : '#fff', cursor: exporting ? 'default' : 'pointer' }}
        >
          {exporting ? 'Exporting…' : 'Export PDF'}
        </button>
      </div>

      {/* ── Body ── */}
      <div className="flex flex-1 overflow-hidden">

        {/* AI chat panel */}
        <div
          className="flex flex-col flex-shrink-0 overflow-hidden"
          style={{
            width: aiOpen ? 380 : 0,
            minWidth: 0,
            background: 'var(--surface)',
            borderRight: aiOpen ? '1px solid var(--border)' : 'none',
            transition: 'width 0.22s ease',
          }}
        >
          {aiOpen && <AiChat resumeId={resumeId} onNeedsKey={() => setSettingsOpen(true)} onNeedsUpgrade={startCheckout} />}
        </div>

        {/* Editor panel */}
        <div
          ref={editorRef}
          className="flex flex-col flex-shrink-0 overflow-hidden"
          style={{
            width: sourceOpen ? 370 : 0,
            minWidth: 0,
            background: 'var(--surface)',
            borderRight: sourceOpen ? '1px solid var(--border)' : 'none',
            transition: 'width 0.22s ease',
          }}
        >
          {/* Tab bar */}
          <div className="flex flex-shrink-0" style={{ borderBottom: '1px solid var(--border)', background: 'var(--surface)' }}>
            {(['content', 'css', 'settings'] as Tab[]).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className="relative px-4 py-2.5 text-xs transition-colors"
                style={{
                  fontFamily: 'var(--font-mono)',
                  background: 'transparent',
                  border: 'none',
                  cursor: 'pointer',
                  color: tab === t ? 'var(--text)' : 'var(--muted)',
                  fontWeight: tab === t ? 600 : 400,
                  borderBottom: tab === t ? '2px solid var(--accent)' : '2px solid transparent',
                  marginBottom: -1,
                }}
              >
                {TAB_LABEL[t]}
                {dirty[t] && (
                  <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--amber)', display: 'inline-block', marginLeft: 4, verticalAlign: 'middle' }} />
                )}
              </button>
            ))}
          </div>

          {/* Tab hint */}
          <div className="px-3 py-1.5 flex-shrink-0" style={{ background: 'var(--ink)', borderBottom: '1px solid var(--border)' }}>
            <span className="text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              {tab === 'content' && 'resume.md — markdown + @VAR template'}
              {tab === 'css' && 'resume.css — typography, layout, spacing'}
              {tab === 'settings' && 'settings.css — @page print settings'}
            </span>
          </div>

          <textarea
            key={tab}
            value={contents[tab]}
            onChange={e => handleChange(e.target.value)}
            spellCheck={false}
            autoComplete="off"
            className="flex-1 resize-none outline-none p-4"
            style={{
              background: 'var(--surface)',
              color: tab === 'content' ? '#c9d1d9' : '#a8c7fa',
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
              disabled={!dirty[tab]}
              className="text-xs px-3 py-1 rounded-md font-semibold transition-colors"
              style={{
                fontFamily: 'var(--font-mono)',
                background: dirty[tab] ? '#14532d' : 'var(--surface-2)',
                border: `1px solid ${dirty[tab] ? '#166534' : 'var(--border-2)'}`,
                color: dirty[tab] ? '#86efac' : 'var(--muted)',
                cursor: dirty[tab] ? 'pointer' : 'default',
              }}
            >
              Save
            </button>
            <span className="text-xs flex-1" style={{ color: saveLabelColor, fontFamily: 'var(--font-mono)' }}>{saveLabel}</span>
            <span className="text-xs opacity-40" style={{ fontFamily: 'var(--font-mono)', color: 'var(--muted)' }}>⌘S</span>
          </div>
        </div>

        {/* Preview */}
        <div
          ref={previewRef}
          className="flex-1 overflow-auto flex justify-center items-start relative"
          style={{ background: '#1e1e28', padding: '36px 28px' }}
        >
          <div ref={flashRef} className="absolute inset-0 pointer-events-none" style={{ background: 'rgba(79,118,246,0.1)', opacity: 0, zIndex: 10 }} />

          <div style={{ transformOrigin: 'top center', transform: `scale(${zoom})`, flexShrink: 0, width: '8.5in', boxShadow: '0 8px 48px rgba(0,0,0,0.55)' }}>
            <iframe
              ref={frameRef}
              src={previewSrc}
              title="Resume preview"
              scrolling="no"
              onLoad={e => {
                try {
                  const h = Math.max(e.currentTarget.contentDocument?.body.scrollHeight ?? 0, 1056);
                  e.currentTarget.style.height = h + 'px';
                } catch { /* cross-origin guard */ }
              }}
              style={{ display: 'block', border: 'none', background: 'white', width: '8.5in', minHeight: '11in' }}
            />
          </div>
        </div>
      </div>

      <KeySettings open={settingsOpen} onClose={() => setSettingsOpen(false)} />

      <style>{`
        @keyframes livepulse {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.4; }
        }
      `}</style>
    </div>
  );
}
