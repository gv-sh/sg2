// Text that arrives like the phone home page's quantum odometer: when it changes, every
// letter spins through random letters, blurred with a cyan and magenta split, and the
// letters lock into place one by one from left to right.
import React, { useEffect, useRef, useState } from 'react';

const CHARS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const QuantumText = ({ text, duration = 650, className = '' }) => {
  const [locked, setLocked] = useState(text.length);
  const [, setTick] = useState(0);
  const first = useRef(true);

  useEffect(() => {
    if (first.current) { first.current = false; return undefined; }
    if (reduced()) { setLocked(text.length); return undefined; }
    setLocked(0);
    const start = performance.now();
    let raf = 0;
    const step = (now) => {
      const p = Math.min(1, (now - start) / duration);
      setLocked(Math.floor(p * text.length));
      setTick((x) => x + 1);
      if (p < 1) raf = requestAnimationFrame(step);
      else setLocked(text.length);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [text, duration]);

  if (locked >= text.length) return <span className={className}>{text}</span>;
  return (
    <span className={className} aria-label={text}>
      {text.split('').map((ch, i) => {
        if (i < locked || ch === ' ') return <span key={i}>{ch}</span>;
        return (
          <span
            key={i}
            aria-hidden="true"
            style={{
              display: 'inline-block',
              filter: 'blur(1.2px)',
              transform: `translateY(${(Math.random() - 0.5) * 6}px)`,
              textShadow: `${-2 - Math.random() * 3}px 0 0 rgba(0,229,255,0.55), ${2 + Math.random() * 3}px 0 0 rgba(255,0,170,0.5)`,
              opacity: 0.7 + Math.random() * 0.3
            }}
          >
            {CHARS[Math.floor(Math.random() * CHARS.length)]}
          </span>
        );
      })}
    </span>
  );
};

export default QuantumText;
