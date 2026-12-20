// A card's scene: a canvas that draws the block's picture and eases towards the level of
// the chosen answer. Idles with slow motion unless the visitor prefers reduced motion.
import React, { useEffect, useRef } from 'react';
import { draw, layout } from './scenes.js';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const Scene = ({ spec, level, idx = -1, n = 0, seed, color, still = false, className = '' }) => {
  const ref = useRef(null);
  const state = useRef({ cur: level, target: level, items: [], w: 0, h: 0 });
  state.current.target = level;
  // Which answer is picked, and when it changed, for scenes that switch picture by answer
  if (state.current.idx !== idx) { state.current.idx = idx; state.current.changed = performance.now(); state.current.dirty = true; }
  state.current.n = n;

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    const ctx = canvas.getContext('2d');
    const s = state.current;
    let raf = 0;
    let visible = true;
    const fit = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      s.w = r.width; s.h = r.height;
      canvas.width = Math.max(1, Math.round(r.width * dpr));
      canvas.height = Math.max(1, Math.round(r.height * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      s.items = layout(spec, s.w, s.h, seed);
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(canvas);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(canvas);
    const calm = still || reduced();
    const t0 = performance.now();
    const frame = (now) => {
      const t = (now - t0) / 1000;
      s.cur += (s.target - s.cur) * (calm ? 1 : 0.12);
      const pick = { idx: s.idx, n: s.n, age: calm ? 9 : (now - (s.changed || 0)) / 1000 };
      if (visible) draw(ctx, s.w, s.h, calm ? 0 : t, s.cur, spec, s.items, color, pick);
      s.dirty = false;
      if (!calm || Math.abs(s.target - s.cur) > 0.002) raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    // A still scene redraws when its level changes
    const poll = calm ? setInterval(() => { if (s.dirty || Math.abs(s.target - s.cur) > 0.002) raf = requestAnimationFrame(frame); }, 120) : null;
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); if (poll) clearInterval(poll); };
  }, [spec.type, spec.subject, seed, color, still]);

  return <canvas ref={ref} aria-hidden="true" className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} />;
};

export default Scene;
