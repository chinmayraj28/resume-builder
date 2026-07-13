'use client';

import { useEffect, useRef } from 'react';
import { gsap } from 'gsap';

interface Props {
  onComplete: () => void;
}

const LABEL = 'resume-builder';

export default function Preloader({ onComplete }: Props) {
  const rootRef  = useRef<HTMLDivElement>(null);
  const barRef   = useRef<HTMLDivElement>(null);
  const countRef = useRef<HTMLSpanElement>(null);
  const charsRef = useRef<HTMLSpanElement[]>([]);

  useEffect(() => {
    const root   = rootRef.current!;
    const bar    = barRef.current!;
    const count  = countRef.current!;
    const chars  = charsRef.current;

    gsap.set(chars, { yPercent: 110 });
    gsap.set(bar, { scaleX: 0, transformOrigin: 'left center' });
    gsap.set(count, { textContent: '0' });

    const tl = gsap.timeline({
      onComplete: () => {
        gsap.set(root, { display: 'none' });
        onComplete();
      },
    });

    tl.to(bar, { scaleX: 1, duration: 1.6, ease: 'power2.inOut' })
      .to(count, {
        textContent: '100',
        duration: 1.6,
        snap: { textContent: 1 },
        ease: 'power2.inOut',
      }, '<')
      .to(chars, {
        yPercent: 0,
        stagger: 0.028,
        duration: 0.55,
        ease: 'power3.out',
      }, '-=1.2')
      .to(root, {
        yPercent: -100,
        duration: 0.75,
        ease: 'power3.inOut',
        delay: 0.25,
      });

    return () => { tl.kill(); };
  }, [onComplete]);

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[100] flex flex-col items-center justify-center"
      style={{ background: 'var(--ink)' }}
    >
      {/* Label */}
      <div className="mb-10 flex overflow-hidden">
        {LABEL.split('').map((ch, i) => (
          <span
            key={i}
            className="char-wrap"
            style={{ display: 'inline-block', overflow: 'hidden', verticalAlign: 'bottom' }}
          >
            <span
              ref={(el) => { if (el) charsRef.current[i] = el; }}
              style={{
                display: 'inline-block',
                fontFamily: 'var(--font-mono)',
                fontSize: 'clamp(1.5rem, 3vw, 2.25rem)',
                letterSpacing: '0.04em',
                color: 'var(--text)',
              }}
            >
              {ch}
            </span>
          </span>
        ))}
      </div>

      {/* Progress bar */}
      <div className="w-48 h-px relative" style={{ background: 'var(--surface-3)' }}>
        <div
          ref={barRef}
          className="absolute inset-0"
          style={{ background: 'var(--accent)', transformOrigin: 'left center' }}
        />
      </div>

      {/* Counter */}
      <div className="mt-4 text-xs" style={{ color: 'var(--muted)', fontFamily: 'var(--font-mono)' }}>
        <span ref={countRef}>0</span>%
      </div>
    </div>
  );
}
