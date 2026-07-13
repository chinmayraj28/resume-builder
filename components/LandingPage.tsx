'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import Preloader from './Preloader';
import LenisProvider from './LenisProvider';
import ScrollZoom from './ScrollZoom';
import FeaturesSection from './FeaturesSection';

// Three.js is heavy — dynamic import, SSR off
const ThreeHero = dynamic(() => import('./ThreeHero'), { ssr: false });

export default function LandingPage() {
  const [ready, setReady] = useState(false);

  const heroRef     = useRef<HTMLDivElement>(null);
  const eyebrowRef  = useRef<HTMLParagraphElement>(null);
  const h1Ref       = useRef<HTMLHeadingElement>(null);
  const subRef      = useRef<HTMLParagraphElement>(null);
  const ctaRef      = useRef<HTMLDivElement>(null);
  const navRef      = useRef<HTMLElement>(null);
  const scrollHintRef = useRef<HTMLDivElement>(null);

  // Hero entrance after preloader
  useEffect(() => {
    if (!ready) return;
    gsap.registerPlugin(ScrollTrigger);

    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.from(navRef.current, { y: -20, opacity: 0, duration: 0.5 })
      .from(eyebrowRef.current, { y: 20, opacity: 0, duration: 0.5 }, '-=0.2')
      .from(h1Ref.current!.querySelectorAll('.word'), {
        yPercent: 110,
        stagger: 0.07,
        duration: 0.7,
        ease: 'power3.out',
      }, '-=0.25')
      .from(subRef.current, { y: 18, opacity: 0, duration: 0.5 }, '-=0.35')
      .from(ctaRef.current, { y: 16, opacity: 0, duration: 0.5 }, '-=0.3')
      .from(scrollHintRef.current, { opacity: 0, duration: 0.5 }, '-=0.2');

    // Parallax hero text on scroll
    gsap.to(heroRef.current, {
      yPercent: 20,
      ease: 'none',
      scrollTrigger: {
        trigger: heroRef.current,
        start: 'top top',
        end: 'bottom top',
        scrub: true,
      },
    });
  }, [ready]);

  const headline = ['Your resume,', 'always', 'in focus.'];

  return (
    <>
      <Preloader onComplete={() => setReady(true)} />

      {ready && (
        <LenisProvider>
          {/* Three.js canvas */}
          <ThreeHero />

          {/* Nav */}
          <nav
            ref={navRef}
            className="fixed top-0 left-0 w-full z-50 flex items-center justify-between px-8"
            style={{ height: 56, background: 'rgba(6,6,8,0.6)', backdropFilter: 'blur(12px)', borderBottom: '1px solid var(--border)' }}
          >
            <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-2)', letterSpacing: '0.04em' }}>
              resume-builder
            </span>
            <div className="flex items-center gap-4">
              <a
                href="https://github.com/chinmayraj28/resume-builder"
                target="_blank"
                rel="noreferrer"
                className="text-xs flex items-center gap-1.5 transition-colors"
                style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.05-.01-2.06-3.34.73-4.04-1.61-4.04-1.61-.54-1.38-1.33-1.75-1.33-1.75-1.09-.74.08-.73.08-.73 1.2.08 1.84 1.24 1.84 1.24 1.07 1.83 2.8 1.3 3.49 1 .11-.78.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.13-.3-.54-1.52.12-3.18 0 0 1.01-.32 3.3 1.23a11.5 11.5 0 0 1 3-.4c1.02.005 2.04.14 3 .4 2.28-1.55 3.29-1.23 3.29-1.23.66 1.66.25 2.88.12 3.18.77.84 1.24 1.91 1.24 3.22 0 4.61-2.8 5.63-5.48 5.92.43.37.82 1.1.82 2.22 0 1.6-.01 2.9-.01 3.29 0 .32.21.7.82.58C20.56 21.8 24 17.3 24 12 24 5.37 18.63 0 12 0z" />
                </svg>
                GitHub
              </a>
              <Link
                href="/editor"
                className="text-xs px-4 py-1.5 rounded-full font-medium transition-all"
                style={{ background: 'var(--accent)', color: 'white', fontFamily: 'var(--font-mono)' }}
              >
                Open Editor
              </Link>
            </div>
          </nav>

          {/* ── Hero ── */}
          <section
            ref={heroRef}
            className="relative w-full flex flex-col items-center justify-center text-center z-10"
            style={{ height: '100svh', paddingTop: 56 }}
          >
            <p
              ref={eyebrowRef}
              className="text-xs tracking-widest uppercase mb-6"
              style={{ color: 'var(--accent-2)', fontFamily: 'var(--font-mono)', letterSpacing: '0.14em' }}
            >
              Open Source · Local First · AI-Agent Ready
            </p>

            <h1
              ref={h1Ref}
              className="font-display px-6"
              style={{
                fontSize: 'clamp(3rem, 9vw, 7.5rem)',
                fontWeight: 300,
                lineHeight: 1.04,
                letterSpacing: '-0.02em',
                color: 'var(--text)',
                maxWidth: '14ch',
              }}
            >
              {headline.map((w, i) => (
                <span key={i} className="block overflow-hidden">
                  <span className="word block" style={{ fontStyle: i === 2 ? 'italic' : undefined }}>
                    {w}
                  </span>
                </span>
              ))}
            </h1>

            <p
              ref={subRef}
              className="mt-7 text-base leading-relaxed max-w-md px-6"
              style={{ color: 'var(--text-2)' }}
            >
              Markdown resume with hot-reload, zoom controls, PDF export,
              and an HTTP API so AI agents can update it on command.
            </p>

            <div ref={ctaRef} className="mt-10 flex items-center gap-4">
              <Link
                href="/editor"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm font-semibold transition-all hover:scale-[1.03] active:scale-[0.98]"
                style={{
                  background: 'var(--accent)',
                  color: 'white',
                  fontFamily: 'var(--font-mono)',
                  boxShadow: '0 0 32px var(--accent-glow)',
                }}
              >
                Open Editor
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
              <a
                href="https://github.com/chinmayraj28/resume-builder"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full text-sm transition-all hover:scale-[1.02]"
                style={{
                  background: 'var(--surface)',
                  border: '1px solid var(--border-2)',
                  color: 'var(--text-2)',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                View Source
              </a>
            </div>

            {/* Scroll hint */}
            <div
              ref={scrollHintRef}
              className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
            >
              <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
                scroll
              </span>
              <div className="w-px h-9 overflow-hidden" style={{ background: 'var(--surface-3)' }}>
                <div
                  className="w-full h-1/3"
                  style={{ background: 'var(--accent)', animation: 'scrollBar 1.8s ease-in-out infinite' }}
                />
              </div>
            </div>
          </section>

          {/* ── Scroll Zoom ── */}
          <ScrollZoom />

          {/* ── Features ── */}
          <FeaturesSection />

          {/* ── CTA ── */}
          <section
            className="relative flex flex-col items-center justify-center text-center px-6 z-10"
            style={{ height: '70svh', background: 'var(--ink)' }}
          >
            {/* Gradient orb */}
            <div
              className="absolute"
              style={{
                width: 500,
                height: 500,
                borderRadius: '50%',
                background: 'radial-gradient(circle, rgba(79,118,246,0.12) 0%, transparent 70%)',
                pointerEvents: 'none',
              }}
            />

            <p className="text-xs tracking-widest uppercase mb-5 z-10" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
              Get started
            </p>
            <h2
              className="font-display z-10"
              style={{ fontSize: 'clamp(2.5rem, 6vw, 5rem)', fontWeight: 300, color: 'var(--text)', lineHeight: 1.08 }}
            >
              Ready to build?
            </h2>
            <p className="mt-4 text-sm z-10" style={{ color: 'var(--text-2)', maxWidth: 340 }}>
              Run <code style={{ fontFamily: 'var(--font-mono)', background: 'var(--surface-2)', padding: '2px 6px', borderRadius: 4 }}>npm run dev</code> and open your editor.
            </p>

            <Link
              href="/editor"
              className="mt-10 z-10 inline-flex items-center gap-2 px-8 py-3.5 rounded-full text-sm font-semibold transition-all hover:scale-[1.04] active:scale-[0.97]"
              style={{
                background: 'var(--accent)',
                color: 'white',
                fontFamily: 'var(--font-mono)',
                boxShadow: '0 0 48px rgba(79,118,246,0.3)',
              }}
            >
              Open Editor →
            </Link>
          </section>

          {/* ── Footer ── */}
          <footer
            className="flex items-center justify-between px-10 text-xs"
            style={{
              height: 52,
              borderTop: '1px solid var(--border)',
              background: 'var(--surface)',
              color: 'var(--muted)',
              fontFamily: 'var(--font-mono)',
            }}
          >
            <span>resume-builder · MIT License</span>
            <a
              href="https://github.com/chinmayraj28/resume-builder"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--muted)' }}
            >
              github.com/chinmayraj28/resume-builder
            </a>
          </footer>

          <style>{`
            @keyframes scrollBar {
              0%   { transform: translateY(-100%); }
              100% { transform: translateY(300%); }
            }
          `}</style>
        </LenisProvider>
      )}
    </>
  );
}
