// A slider that snaps to words: bare · patchy · green · lush · overgrown.
// Tap a word or a stop, or drag along the track. Arrow keys move one word.
import React, { useRef } from 'react';
import { nearestWord, wordValue, configOf } from './blocks.js';

// unset: nothing chosen yet (shown plain, with no word picked)
const WordSlider = ({ param, words, value, onChange, unset = false }) => {
  const trackRef = useRef(null);
  const n = words.length;
  const idx = unset ? -1 : Math.max(0, nearestWord(param, value));
  const pct = (i) => (n > 1 ? (i / (n - 1)) * 100 : 0);
  const cfg = configOf(param);
  const todayIdx = typeof cfg.today === 'number' ? nearestWord(param, cfg.today) : -1;

  const setIndex = (i) => {
    const next = Math.max(0, Math.min(n - 1, i));
    onChange(wordValue(param, next, n));
  };
  const fromPointer = (e) => {
    const rect = trackRef.current.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setIndex(Math.round(t * (n - 1)));
  };

  return (
    <div className="px-7 pb-1 pt-3">
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={param.name}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={Math.max(0, idx)}
        aria-valuetext={idx >= 0 ? words[idx].label : 'not chosen'}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { e.preventDefault(); setIndex(idx < 0 ? Math.floor(n / 2) : idx + 1); }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { e.preventDefault(); setIndex(idx < 0 ? Math.floor(n / 2) : idx - 1); }
        }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); fromPointer(e); }}
        onPointerMove={(e) => { if (e.buttons) fromPointer(e); }}
        className="relative h-[3.75rem] cursor-pointer touch-none rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
      >
        {todayIdx >= 0 && (
          <span className="absolute -top-3 -translate-x-1/2 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground" style={{ left: `${pct(todayIdx)}%` }}>
            today
          </span>
        )}
        <span className="absolute inset-x-0 top-[9px] h-0.5 bg-foreground/20" />
        {idx >= 0 && <span className="absolute left-0 top-[9px] h-0.5 bg-primary transition-[width]" style={{ width: `${pct(idx)}%` }} />}
        {words.map((w, i) => (
          <span
            key={w.label}
            className={`absolute top-[5px] h-2.5 w-2.5 -translate-x-1/2 rounded-full ${i <= idx ? 'bg-primary' : 'bg-foreground/25'}`}
            style={{ left: `${pct(i)}%` }}
          />
        ))}
        {idx >= 0 && (
          <span
            className="absolute top-0 h-5 w-5 -translate-x-1/2 rounded-full bg-primary shadow-[0_0_0_5px_hsl(var(--primary)/0.25)] transition-[left]"
            style={{ left: `${pct(idx)}%` }}
          />
        )}
        {words.map((w, i) => (
          <span
            key={`l-${w.label}`}
            className={`absolute top-[26px] w-max max-w-[5.5rem] -translate-x-1/2 text-center text-xs leading-tight ${i === idx ? 'font-bold text-primary' : 'text-muted-foreground'}`}
            style={{ left: `${pct(i)}%` }}
          >
            {w.label}
          </span>
        ))}
      </div>
    </div>
  );
};

export default WordSlider;
