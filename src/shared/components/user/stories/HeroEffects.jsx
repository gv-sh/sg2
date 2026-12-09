// src/shared/components/user/stories/HeroEffects.jsx
// Visual effects for the story page hero while the image is made:
//   PixelField    soft drifting pixels in the scene's palette, shown while the image is being made
//   DevelopImage  the real image arriving as large blocks that sharpen in about 1.4 s
import React, { useEffect, useRef } from 'react';

// Used when a story has no palette (older stories, or the scene step didn't return one)
export const DEFAULT_PALETTE = ['#3b2a5a', '#8c465c', '#d9733b', '#3c281e', '#1e1612'];

// Before the scene (and its colours) exists
export const NEUTRAL_PALETTE = ['#46464a', '#3a3a3e', '#2e2e32', '#222225', '#18181a'];

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
    : false;

const hexToRgb = (hex) => {
  const h = String(hex).replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

// Stable pseudo-random number in [0, 1) for a grid cell
const hash = (r, c) => {
  const n = Math.sin(r * 12.9898 + c * 78.233) * 43758.5453;
  return n - Math.floor(n);
};

// Resample any palette to exactly 5 stops so two palettes can blend
const toFiveStops = (rgbList) => {
  if (rgbList.length === 5) return rgbList;
  return Array.from({ length: 5 }, (_, i) => {
    const pos = (i / 4) * (rgbList.length - 1);
    const a = rgbList[Math.floor(pos)];
    const b = rgbList[Math.min(rgbList.length - 1, Math.floor(pos) + 1)];
    const f = pos - Math.floor(pos);
    return [0, 1, 2].map(k => a[k] + (b[k] - a[k]) * f);
  });
};

export const PixelField = ({ palette, className, cellSize = 44, blendMs = 1400 }) => {
  const canvasRef = useRef(null);
  const currentColorsRef = useRef(null); // colours on screen right now, so a new palette blends in
  const paletteKey = (palette || []).join(',');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const target = toFiveStops((palette && palette.length >= 2 ? palette : DEFAULT_PALETTE).map(hexToRgb));
    const from = currentColorsRef.current || target;
    const blendStart = performance.now();
    const reduce = prefersReducedMotion();
    let colors = from;
    const updateColors = () => {
      const p = reduce ? 1 : Math.min(1, (performance.now() - blendStart) / blendMs);
      colors = from.map((c, i) => c.map((v, k) => v + (target[i][k] - v) * p));
      currentColorsRef.current = colors;
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      canvas.width = Math.max(1, Math.round(rect.width));
      canvas.height = Math.max(1, Math.round(rect.height));
    };
    resize();

    // Palette runs from the top of the hero (sky/brightest) to the bottom (darkest)
    const colorAt = (y) => {
      const pos = Math.min(0.999, Math.max(0, y)) * (colors.length - 1);
      const i = Math.floor(pos);
      const f = pos - i;
      const a = colors[i];
      const b = colors[Math.min(colors.length - 1, i + 1)];
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
    };

    const draw = (time) => {
      updateColors();
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const W = canvas.width;
      const H = canvas.height;
      const cols = Math.ceil(W / cellSize);
      const rows = Math.ceil(H / cellSize);
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const n = hash(r, c);
          // slow drift: each cell breathes on its own phase, and the bands wander a little
          const wave = Math.sin(time * 0.35 + c * 0.25) * 0.04;
          const shimmer = Math.sin(time * 0.8 + n * Math.PI * 2) * 0.07;
          const [R, G, B] = colorAt((r + 0.5) / rows + wave + (n - 0.5) * 0.12);
          const k = 1 + (n - 0.5) * 0.18 + shimmer;
          ctx.fillStyle = `rgb(${Math.round(R * k)}, ${Math.round(G * k)}, ${Math.round(B * k)})`;
          ctx.fillRect(c * cellSize, r * cellSize, cellSize, cellSize);
        }
      }
    };

    let frame;
    let last = 0;
    const loop = (ts) => {
      if (ts - last > 110) {
        draw(ts / 1000);
        last = ts;
      }
      frame = requestAnimationFrame(loop);
    };

    const observer = typeof ResizeObserver !== 'undefined'
      ? new ResizeObserver(() => { resize(); draw(last / 1000); })
      : null;
    if (observer) observer.observe(canvas);

    if (reduce) draw(0);
    else frame = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(frame);
      if (observer) observer.disconnect();
    };
    // paletteKey stands in for palette so a new array with the same colours doesn't restart it
    // eslint-disable-next-line
  }, [paletteKey, cellSize]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};

/**
 * Draws the real image as large blocks that sharpen step by step (64 → 4 px blocks),
 * cropped like object-fit: cover. Calls onDone when finished (or if the image fails).
 */
const DEFAULT_BLOCKS = [64, 32, 16, 8, 4];

export const DevelopImage = ({ src, onDone, className, stepMs = 280, blocks: blockSizes = DEFAULT_BLOCKS }) => {
  const canvasRef = useRef(null);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !src) return undefined;
    let cancelled = false;
    const timers = [];
    const img = new Image();

    img.onload = () => {
      if (cancelled) return;
      const rect = canvas.getBoundingClientRect();
      const W = (canvas.width = Math.max(1, Math.round(rect.width)));
      const H = (canvas.height = Math.max(1, Math.round(rect.height)));
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        if (onDoneRef.current) onDoneRef.current();
        return;
      }

      // object-fit: cover crop
      const scale = Math.max(W / img.naturalWidth, H / img.naturalHeight);
      const sw = W / scale;
      const sh = H / scale;
      const sx = (img.naturalWidth - sw) / 2;
      const sy = (img.naturalHeight - sh) / 2;

      const small = document.createElement('canvas');
      const sctx = small.getContext('2d');
      const blocks = blockSizes;

      blocks.forEach((block, i) => {
        timers.push(setTimeout(() => {
          if (cancelled || !sctx) return;
          small.width = Math.max(1, Math.ceil(W / block));
          small.height = Math.max(1, Math.ceil(H / block));
          sctx.imageSmoothingEnabled = true;
          sctx.drawImage(img, sx, sy, sw, sh, 0, 0, small.width, small.height);
          ctx.imageSmoothingEnabled = false;
          ctx.clearRect(0, 0, W, H);
          ctx.drawImage(small, 0, 0, small.width, small.height, 0, 0, small.width * block, small.height * block);
        }, i * stepMs));
      });
      timers.push(setTimeout(() => {
        if (!cancelled && onDoneRef.current) onDoneRef.current();
      }, blocks.length * stepMs + 60));
    };
    img.onerror = () => {
      if (!cancelled && onDoneRef.current) onDoneRef.current();
    };
    img.src = src;

    return () => {
      cancelled = true;
      timers.forEach(clearTimeout);
    };
  }, [src, stepMs, blockSizes]);

  return <canvas ref={canvasRef} className={className} aria-hidden="true" />;
};
