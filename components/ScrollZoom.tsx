'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

export default function ScrollZoom() {
  const sectionRef = useRef<HTMLDivElement>(null);
  const frameRef   = useRef<HTMLDivElement>(null);
  const labelRef   = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    gsap.registerPlugin(ScrollTrigger);

    const section = sectionRef.current!;
    const frame   = frameRef.current!;
    const label   = labelRef.current!;
    const heading = headingRef.current!;

    // clip-path: inset(top% right% bottom% left% round radius)
    // Start: small centred window. End: full screen reveal.
    const startClip = 'inset(18% 24% 18% 24% round 14px)';
    const endClip   = 'inset(0% 0% 0% 0% round 0px)';

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: 'top top',
        end: '+=120%',
        pin: true,
        scrub: 1.6,
        pinSpacing: true,
      },
    });

    tl.fromTo(frame,
      { clipPath: startClip },
      { clipPath: endClip, ease: 'none' },
    )
    .to(heading, { opacity: 0, y: -20, ease: 'none' }, '<')
    .to(label,   { opacity: 0, ease: 'none' }, '<+=0.2');

    return () => {
      ScrollTrigger.getAll().forEach((t) => {
        if (t.vars.trigger === section) t.kill();
      });
    };
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative w-full"
      style={{ height: '100vh' }}
    >
      {/* Heading above the preview */}
      <div
        ref={headingRef}
        className="absolute top-16 left-0 w-full flex flex-col items-center z-10 px-6"
        style={{ pointerEvents: 'none' }}
      >
        <p className="text-sm tracking-widest uppercase mb-3" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          See it live
        </p>
        <h2
          className="text-center font-display"
          style={{
            fontSize: 'clamp(2rem, 5vw, 3.5rem)',
            fontWeight: 300,
            lineHeight: 1.1,
            color: 'var(--text)',
          }}
        >
          Your resume,<br />
          <em style={{ color: 'var(--text-2)' }}>rendered perfectly.</em>
        </h2>
      </div>

      {/* Scroll hint */}
      <div
        ref={labelRef}
        className="absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2"
        style={{ pointerEvents: 'none' }}
      >
        <span className="text-xs tracking-widest uppercase" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
          Scroll to explore
        </span>
        <div className="w-px h-10 overflow-hidden" style={{ background: 'var(--surface-3)' }}>
          <div
            className="w-full h-1/2"
            style={{
              background: 'var(--accent)',
              animation: 'slideDown 1.6s ease-in-out infinite',
            }}
          />
        </div>
      </div>

      {/* Preview frame — full-size, clip-path reveals it */}
      <div
        ref={frameRef}
        className="absolute inset-0 overflow-hidden"
        style={{
          clipPath: 'inset(18% 24% 18% 24% round 14px)',
          willChange: 'clip-path',
        }}
      >
        {/* Iframe shows live resume */}
        <iframe
          src="/preview"
          title="Resume live preview"
          className="w-full h-full"
          style={{
            border: 'none',
            background: 'white',
            display: 'block',
          }}
        />
        {/* Overlay gradient at edges for polish */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'linear-gradient(to bottom, transparent 85%, rgba(6,6,8,0.3) 100%)',
          }}
        />
      </div>

      <style>{`
        @keyframes slideDown {
          0%   { transform: translateY(-100%); }
          100% { transform: translateY(200%); }
        }
      `}</style>
    </section>
  );
}
