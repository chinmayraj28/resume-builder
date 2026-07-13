'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

const FEATURES = [
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="23 4 23 10 17 10" /><polyline points="1 20 1 14 7 14" />
        <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
      </svg>
    ),
    label: 'Hot Reload',
    desc: 'Edit resume.md in any editor — or let an AI agent update it — and the preview refreshes instantly via SSE.',
  },
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" /><line x1="3" y1="9" x2="21" y2="9" />
        <line x1="9" y1="21" x2="9" y2="9" />
      </svg>
    ),
    label: 'Split Editor',
    desc: 'Side-by-side markdown editor and live preview. ⌘S to save, ⌘K to toggle the panel.',
  },
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
        <line x1="11" y1="8" x2="11" y2="14" /><line x1="8" y1="11" x2="14" y2="11" />
      </svg>
    ),
    label: 'Zoom Controls',
    desc: '50 / 75 / 100 / 125 % zoom plus a Fit mode that auto-scales to your viewport.',
  },
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
      </svg>
    ),
    label: 'PDF Export',
    desc: 'Browser-native print dialog on the resume iframe. No UI chrome — pure letter-size output.',
  },
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="16 18 22 12 16 6" /><polyline points="8 6 2 12 8 18" />
      </svg>
    ),
    label: '@Variable Templates',
    desc: 'Declare @KEY=value at the top. Use {KEY} anywhere. Update once, reflect everywhere.',
  },
  {
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" />
      </svg>
    ),
    label: 'Agent API',
    desc: 'GET /source · POST /update · GET /events. Any agent or script can update your resume programmatically.',
  },
];

export default function FeaturesSection() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const trackRef   = useRef<HTMLDivElement>(null);
  const cardsRef   = useRef<HTMLDivElement[]>([]);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const section = sectionRef.current!;
    const track   = trackRef.current!;
    const cards   = cardsRef.current;

    // Horizontal scroll distance = total track width - viewport width
    const getScrollDist = () => track.scrollWidth - window.innerWidth;

    // Horizontal scroll tween — containerAnimation reference for child triggers
    const hTween = gsap.to(track, {
      x: () => -getScrollDist(),
      ease: 'none',
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: () => `+=${getScrollDist() + 80}`,
        pin: true,
        scrub: 1.4,
        invalidateOnRefresh: true,
      },
    });

    // Card entrance as each card enters the horizontal viewport
    cards.forEach((card) => {
      gsap.fromTo(
        card,
        { opacity: 0, y: 30 },
        {
          opacity: 1,
          y: 0,
          duration: 0.6,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: card,
            containerAnimation: hTween,
            start: 'left 90%',
            toggleActions: 'play none none reverse',
          },
        },
      );
    });

    return () => { hTween.scrollTrigger?.kill(); };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden"
      style={{ height: '100svh', background: 'var(--ink)' }}
    >
      {/* Section label */}
      <div
        className="absolute top-12 left-12 z-10"
        style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase' }}
      >
        Features
      </div>

      {/* Horizontal track */}
      <div
        ref={trackRef}
        className="absolute top-0 left-0 h-full flex items-center"
        style={{ paddingLeft: '8rem', paddingRight: '8rem', gap: '1.5rem', willChange: 'transform' }}
      >
        {/* Hero card */}
        <div
          className="flex-shrink-0 flex flex-col justify-center"
          style={{ width: 'clamp(280px, 30vw, 400px)', paddingRight: '4rem' }}
        >
          <h2
            className="font-display"
            style={{ fontSize: 'clamp(2.5rem, 5vw, 4rem)', fontWeight: 300, lineHeight: 1.08, color: 'var(--text)' }}
          >
            Everything<br />
            <em style={{ color: 'var(--text-2)' }}>you need.</em>
          </h2>
          <p className="mt-4 text-sm leading-relaxed" style={{ color: 'var(--text-2)', maxWidth: 300 }}>
            Built for developers who version-control their resume and want frictionless iteration.
          </p>
        </div>

        {/* Feature cards */}
        {FEATURES.map((f, i) => (
          <div
            key={f.label}
            ref={(el) => { if (el) cardsRef.current[i] = el; }}
            className="flex-shrink-0 flex flex-col"
            style={{
              width: 'clamp(240px, 22vw, 300px)',
              background: 'var(--surface)',
              border: '1px solid var(--border-2)',
              borderRadius: 16,
              padding: '2rem 1.75rem',
              gap: '1rem',
            }}
          >
            <div style={{ color: 'var(--accent-2)' }}>{f.icon}</div>
            <h3 className="font-semibold text-base" style={{ color: 'var(--text)' }}>{f.label}</h3>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-2)' }}>{f.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
