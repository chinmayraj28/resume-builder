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

export default function ResumeDashboard() {
  const [resumes, setResumes] = useState<Resume[]>([]);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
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
    if (!newName.trim()) return;
    await fetch('/api/resumes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() }),
    });
    setNewName('');
    setCreating(false);
    load();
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
              className="rounded-2xl p-8 w-full max-w-sm"
              style={{ background: 'var(--surface)', border: '1px solid var(--border-2)' }}
              onClick={e => e.stopPropagation()}
            >
              <h2 className="text-base font-semibold mb-6" style={{ color: 'var(--text)' }}>New Resume</h2>
              <input
                autoFocus
                type="text"
                placeholder="Resume name…"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') createResume(); if (e.key === 'Escape') setCreating(false); }}
                className="w-full rounded-lg px-3 py-2 text-sm outline-none"
                style={{
                  background: 'var(--surface-2)',
                  border: '1px solid var(--border-2)',
                  color: 'var(--text)',
                  fontFamily: 'var(--font-mono)',
                }}
              />
              <div className="flex gap-3 mt-5">
                <button
                  onClick={createResume}
                  disabled={!newName.trim()}
                  className="flex-1 py-2 rounded-lg text-sm font-semibold transition-all"
                  style={{
                    background: newName.trim() ? 'var(--accent)' : 'var(--surface-3)',
                    color: newName.trim() ? 'white' : 'var(--muted)',
                    border: 'none',
                    cursor: newName.trim() ? 'pointer' : 'default',
                  }}
                >
                  Create
                </button>
                <button
                  onClick={() => setCreating(false)}
                  className="flex-1 py-2 rounded-lg text-sm"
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
