'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import { gsap } from 'gsap';
import Link from 'next/link';

interface Resume {
  id: string;
  name: string;
  createdAt: number;
  updatedAt: number;
}

function timeAgo(ms: number): string {
  const diff = Date.now() - ms;
  const m = Math.floor(diff / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

interface Template {
  id: string;
  name: string;
  description: string;
}

export default function ResumeDashboard({ authSlot }: { authSlot?: React.ReactNode }) {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [templates, setTemplates] = useState<Template[]>([]);
  const [selectedTemplate, setSelectedTemplate] = useState('classic');
  const [creatingBusy, setCreatingBusy] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const gridRef  = useRef<HTMLDivElement>(null);
  const navRef   = useRef<HTMLElement>(null);

  const load = useCallback(async () => {
    const data = await fetch('/api/resumes').then(r => r.json());
    setResumes(data);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    fetch('/api/templates').then(r => r.json()).then((t: Template[]) => { if (Array.isArray(t)) setTemplates(t); }).catch(() => {});
  }, []);

  // Entrance animation
  useEffect(() => {
    if (!resumes.length) return;
    const cards = gridRef.current?.querySelectorAll('.resume-card');
    if (!cards?.length) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(navRef.current, { y: -20 }, { y: 0, duration: 0.5, ease: 'power3.out' });
      gsap.fromTo(cards,
        { y: 32 },
        { y: 0, stagger: 0.07, duration: 0.55, ease: 'power3.out' });
    });
    return () => ctx.revert();
  }, [resumes.length]);

  const createResume = async () => {
    if (!newName.trim() || creatingBusy) return;
    setCreatingBusy(true);
    try {
      await fetch('/api/resumes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newName.trim(), template: selectedTemplate }),
      });
      setNewName('');
      setSelectedTemplate('classic');
      setCreating(false);
      load();
    } finally {
      setCreatingBusy(false);
    }
  };

  const deleteResume = async (id: string) => {
    await fetch(`/api/resumes/${id}`, { method: 'DELETE' });
    setConfirmDelete(null);
    load();
  };

  const renameResume = async (id: string) => {
    if (!editName.trim()) { setEditingId(null); return; }
    await fetch(`/api/resumes/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: editName.trim() }),
    });
    setEditingId(null);
    load();
  };

  return (
    <div style={{ minHeight: '100svh', background: 'var(--ink)' }}>

      {/* Nav */}
      <nav
        ref={navRef}
        className="sticky top-0 z-20 flex items-center justify-between px-8"
        style={{ height: 56, background: 'rgba(6,6,8,0.8)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--border)' }}
      >
        <Link href="/" className="flex items-center gap-2 text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="15 18 9 12 15 6" />
          </svg>
          home
        </Link>
        <span className="text-sm font-semibold" style={{ color: 'var(--text)' }}>Resume Library</span>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setCreating(true)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold transition-all hover:scale-[1.03]"
            style={{ background: 'var(--accent)', color: 'white', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-mono)' }}
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            New Resume
          </button>
          {authSlot}
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-8 py-12">

        {/* Create modal */}
        {creating && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
            onClick={() => setCreating(false)}
          >
            <div
              className="rounded-2xl p-7 w-full max-w-2xl"
              style={{ background: 'var(--surface)', border: '1px solid var(--border-2)', maxHeight: '88vh', overflowY: 'auto' }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="text-base font-semibold mb-1" style={{ color: 'var(--text)' }}>New Resume</h2>
              <p className="text-xs mb-5" style={{ color: 'var(--muted)' }}>Name it, then pick a template to start from.</p>

              <input
                autoFocus
                type="text"
                placeholder="Resume name…"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createResume(); if (e.key === 'Escape') setCreating(false); }}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none mb-5"
                style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}
              />

              <p className="text-xs mb-2 uppercase tracking-wider" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>Template</p>
              <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))' }}>
                {templates.map(t => {
                  const active = selectedTemplate === t.id;
                  return (
                    <button
                      key={t.id}
                      onClick={() => setSelectedTemplate(t.id)}
                      className="text-left rounded-xl overflow-hidden transition-all"
                      style={{
                        background: 'var(--surface-2)',
                        border: `1.5px solid ${active ? 'var(--accent)' : 'var(--border-2)'}`,
                        boxShadow: active ? '0 0 0 3px var(--accent-glow)' : 'none',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ aspectRatio: '8.5/11', background: '#fff', overflow: 'hidden', position: 'relative' }}>
                        <iframe
                          src={`/preview/template/${t.id}`}
                          title={t.name}
                          scrolling="no"
                          tabIndex={-1}
                          style={{ border: 'none', width: '8.5in', height: '11in', transform: 'scale(0.176)', transformOrigin: 'top left', pointerEvents: 'none' }}
                        />
                        {active && (
                          <div className="absolute top-1.5 right-1.5 flex items-center justify-center" style={{ width: 18, height: 18, borderRadius: '50%', background: 'var(--accent)' }}>
                            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                          </div>
                        )}
                      </div>
                      <div className="px-2.5 py-2">
                        <div className="text-xs font-semibold" style={{ color: active ? 'var(--accent-2)' : 'var(--text)' }}>{t.name}</div>
                        <div className="text-xs mt-0.5" style={{ color: 'var(--muted)', lineHeight: 1.35 }}>{t.description}</div>
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={createResume}
                  disabled={!newName.trim() || creatingBusy}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: newName.trim() && !creatingBusy ? 'var(--accent)' : 'var(--surface-3)',
                    color: newName.trim() && !creatingBusy ? 'white' : 'var(--muted)',
                    border: 'none',
                    cursor: newName.trim() && !creatingBusy ? 'pointer' : 'default',
                  }}
                >
                  {creatingBusy ? 'Creating…' : 'Create Resume'}
                </button>
                <button
                  onClick={() => setCreating(false)}
                  className="px-6 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--muted)', cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete confirm */}
        {confirmDelete && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
            onClick={() => setConfirmDelete(null)}
          >
            <div
              className="rounded-2xl p-8 w-full max-w-sm"
              style={{ background: 'var(--surface)', border: '1px solid rgba(240,79,79,0.3)' }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="text-base font-semibold mb-2" style={{ color: 'var(--text)' }}>Delete resume?</h2>
              <p className="text-sm mb-6" style={{ color: 'var(--text-2)' }}>
                This deletes the resume files permanently. Cannot be undone.
              </p>
              <div className="flex gap-3">
                <button
                  onClick={() => deleteResume(confirmDelete)}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold"
                  style={{ background: 'var(--red)', color: 'white', border: 'none', cursor: 'pointer' }}
                >
                  Delete
                </button>
                <button
                  onClick={() => setConfirmDelete(null)}
                  className="flex-1 py-2 rounded-lg text-sm"
                  style={{ background: 'var(--surface-2)', border: '1px solid var(--border-2)', color: 'var(--muted)', cursor: 'pointer' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Grid */}
        <div
          ref={gridRef}
          className="grid gap-5"
          style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}
        >
          {resumes.map(resume => (
            <div
              key={resume.id}
              className="resume-card flex flex-col rounded-2xl overflow-hidden transition-all hover:scale-[1.015]"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', cursor: 'default' }}
            >
              {/* Mini preview */}
              <Link href={`/editor/${resume.id}`} className="block" style={{ aspectRatio: '8.5/11', overflow: 'hidden', position: 'relative', background: 'white' }}>
                <iframe
                  src={`/preview/${resume.id}`}
                  title={resume.name}
                  scrolling="no"
                  style={{
                    border: 'none',
                    width: '8.5in',
                    height: '11in',
                    transform: 'scale(0.235)',
                    transformOrigin: 'top left',
                    pointerEvents: 'none',
                  }}
                />
              </Link>

              {/* Footer */}
              <div className="flex items-center gap-2 px-4 py-3" style={{ borderTop: '1px solid var(--border)' }}>
                <div className="flex-1 min-w-0">
                  {editingId === resume.id ? (
                    <input
                      autoFocus
                      value={editName}
                      onChange={e => setEditName(e.target.value)}
                      onBlur={() => renameResume(resume.id)}
                      onKeyDown={e => { if (e.key === 'Enter') renameResume(resume.id); if (e.key === 'Escape') setEditingId(null); }}
                      className="w-full rounded px-1 py-0.5 text-sm outline-none"
                      style={{ background: 'var(--surface-2)', border: '1px solid var(--accent)', color: 'var(--text)', fontFamily: 'var(--font-mono)' }}
                    />
                  ) : (
                    <span
                      className="text-sm font-medium truncate block"
                      style={{ color: 'var(--text)', cursor: 'text' }}
                      onDoubleClick={() => { setEditingId(resume.id); setEditName(resume.name); }}
                      title="Double-click to rename"
                    >
                      {resume.name}
                    </span>
                  )}
                  <span className="text-xs mt-0.5" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                    {timeAgo(resume.updatedAt)}
                  </span>
                </div>

                {/* Actions */}
                <Link
                  href={`/editor/${resume.id}`}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-md text-xs transition-colors"
                  style={{ background: 'var(--accent-glow)', color: 'var(--accent-2)', fontFamily: 'var(--font-mono)' }}
                >
                  Edit
                </Link>
                {resume.id !== 'default' && (
                  <button
                    onClick={() => setConfirmDelete(resume.id)}
                    className="p-1.5 rounded-md transition-colors hover:bg-red-900/20"
                    style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--muted)' }}
                    title="Delete"
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14H6L5 6" /><path d="M10 11v6M14 11v6" />
                    </svg>
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* Add card */}
          <button
            onClick={() => setCreating(true)}
            className="resume-card flex flex-col items-center justify-center rounded-2xl transition-all hover:scale-[1.015]"
            style={{
              aspectRatio: '8.5/11',
              background: 'transparent',
              border: '1px dashed var(--border-2)',
              cursor: 'pointer',
              color: 'var(--muted)',
              gap: 12,
            }}
          >
            <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--surface-2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
              </svg>
            </div>
            <span className="text-xs" style={{ fontFamily: 'var(--font-mono)' }}>New Resume</span>
          </button>
        </div>
      </div>
    </div>
  );
}
