// The Archive's timeline, shared by the cone and the grid: one thin bar a year
// (its height is how many stories are set in that year) and a needle like a radio
// dial. Drag or tap anywhere on it; arrow keys step through it.
import React, { useMemo, useRef } from 'react';
import { START_YEAR, END_YEAR, TICKS, clamp, yearToT } from './timeline.js';

const DensityTimeline = ({
  stories,
  position = 0,          // 0..1 along the timeline
  litDecade = null,      // the decade whose bars light up
  needleLabel = null,    // optional text beside the needle
  onScrub,               // (fraction 0..1, { done }) => void
  onStep,                // (+1 | -1 | 'home' | 'end') => void
  compact = false,
  dense = false,         // a short strip that fits beside the theme pills
  valueText,
  className = ''
}) => {
  const trackRef = useRef(null);

  const density = useMemo(() => {
    const counts = {};
    stories.forEach((st) => {
      if (st.year && st.year >= START_YEAR && st.year <= END_YEAR) counts[st.year] = (counts[st.year] || 0) + 1;
    });
    const bars = [];
    for (let y = START_YEAR; y <= END_YEAR; y++) bars.push({ year: y, pct: yearToT(y) * 100, count: counts[y] || 0 });
    return { bars, max: Math.max(1, ...Object.values(counts)) };
  }, [stories]);

  const fromPointer = (e, done = false) => {
    const rect = trackRef.current.getBoundingClientRect();
    if (onScrub) onScrub(clamp((e.clientX - rect.left) / rect.width, 0, 1), { done });
  };

  const onKeyDown = (e) => {
    const map = { ArrowRight: 1, ArrowUp: 1, PageUp: 1, ArrowLeft: -1, ArrowDown: -1, PageDown: -1, Home: 'home', End: 'end' };
    if (map[e.key] !== undefined && onStep) { e.preventDefault(); onStep(map[e.key]); }
  };

  const barMax = dense ? 14 : compact ? 22 : 36;
  const needleH = dense ? 28 : compact ? 40 : 58;
  const height = dense ? 46 : compact ? 62 : 84;
  const pos = `${clamp(position, 0, 1) * 100}%`;

  return (
    <div
      ref={trackRef}
      role="slider"
      tabIndex={0}
      aria-label="Travel through time"
      aria-valuemin={START_YEAR}
      aria-valuemax={END_YEAR}
      aria-valuenow={Math.round(START_YEAR + clamp(position, 0, 1) * (END_YEAR - START_YEAR))}
      aria-valuetext={valueText}
      onKeyDown={onKeyDown}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
      onPointerMove={(e) => { if (e.buttons) fromPointer(e); }}
      onPointerUp={(e) => fromPointer(e, true)}
      className={`relative w-full cursor-pointer touch-none transition-[height] duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${className}`}
      style={{ height }}
    >
      {density.bars.map((b) => (
        <span
          key={b.year}
          className={`absolute bottom-[22px] w-[2px] -translate-x-1/2 rounded-full transition-[height] duration-300 ${litDecade !== null && b.year >= litDecade && b.year < litDecade + 10 ? 'bg-primary/80' : 'bg-foreground/30'}`}
          style={{ left: `${b.pct}%`, height: `${3 + (b.count / density.max) * barMax}px` }}
        />
      ))}
      {TICKS.map((t, i) => (
        <span
          key={t}
          className={`absolute bottom-0 whitespace-nowrap text-muted-foreground ${dense ? 'text-[11px]' : 'text-[12px]'}`}
          style={{ left: `${yearToT(t) * 100}%`, transform: `translateX(${i === 0 ? '0' : i === TICKS.length - 1 ? '-100%' : '-50%'})` }}
        >
          {t === START_YEAR ? 'Now' : t}
        </span>
      ))}
      <span className="pointer-events-none absolute bottom-[16px] w-[2px] -translate-x-1/2 bg-primary transition-[height] duration-300" style={{ left: pos, height: needleH }} />
      <span
        className="pointer-events-none absolute h-0 w-0 -translate-x-1/2 border-x-[7px] border-t-[9px] border-x-transparent border-t-primary"
        style={{ left: pos, bottom: 16 + needleH - 2 }}
      />
      {needleLabel && (
        <span
          className="pointer-events-none absolute whitespace-nowrap text-sm font-bold text-primary"
          style={{ left: pos, bottom: 16 + needleH - 18, transform: position > 0.8 ? 'translateX(calc(-100% - 12px))' : 'translateX(12px)' }}
        >
          {needleLabel}
        </span>
      )}
    </div>
  );
};

export default DensityTimeline;
