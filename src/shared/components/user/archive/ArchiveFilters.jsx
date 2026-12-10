// Theme chips (shared by the cone and the grid) and the year slider (grid).
import React from 'react';

export const ThemeChips = ({ themes, active, onChange, total, overlay = false, scroll = false, size = 'md' }) => {
  const small = size === 'sm';
  const chip = (id, label, count) => {
    const on = active === id;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        onClick={() => onChange(id)}
        className={[
          small
            ? 'inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-[13px] transition-colors'
            : 'inline-flex h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-[15px] transition-colors',
          'focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background',
          on
            ? 'border-primary bg-primary font-semibold text-primary-foreground'
            : small
              ? 'border-foreground/20 bg-transparent text-foreground/80 hover:border-foreground/45'
              : overlay
              ? 'border-border bg-background/70 text-foreground backdrop-blur-sm hover:border-foreground/40'
              : 'border-border bg-card text-foreground hover:border-foreground/40'
        ].join(' ')}
      >
        {label}
        {typeof count === 'number' && (
          <span className={`${small ? 'text-xs' : 'text-sm'} ${on ? 'text-primary-foreground/70' : 'opacity-60'}`}>{count}</span>
        )}
      </button>
    );
  };
  return (
    <div className={scroll && small ? '-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:justify-center md:overflow-visible md:px-0' : scroll ? '-mx-5 flex gap-2.5 overflow-x-auto px-5 pb-1 [scrollbar-width:none] md:mx-0 md:flex-wrap md:overflow-visible md:px-0' : `flex flex-wrap ${small ? 'justify-center gap-2' : 'gap-2.5'}`} role="group" aria-label="Themes">
      {chip('all', 'All', total)}
      {themes.map((t) => chip(t.id, t.label, t.count))}
    </div>
  );
};

/** "All" on the far left, then one stop per decade. value is 'all' or a decade like 2070. */
export const YearSlider = ({ decades, value, onChange }) => {
  const stops = ['all', ...decades];
  const index = Math.max(0, stops.indexOf(value));
  const last = stops.length - 1;
  const label = value === 'all' ? 'All years' : `${value}s`;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <span className="text-[13px] uppercase tracking-[0.14em] text-muted-foreground">Year</span>
        <span className="text-xl font-bold text-primary" aria-live="polite">{label}</span>
      </div>
      <div className="relative px-3 pb-7">
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={index}
          onChange={(e) => onChange(stops[Number(e.target.value)])}
          aria-label="Year"
          aria-valuetext={label}
          className="relative z-10 h-6 w-full cursor-pointer accent-[hsl(var(--primary))]"
        />
        <div className="pointer-events-none absolute left-3 right-3 top-7" aria-hidden="true">
          {stops.map((s, i) => {
            const pct = last ? (i / last) * 100 : 0;
            const shift = i === 0 ? '0%' : i === last ? '-100%' : '-50%';
            const on = i === index;
            // On narrow screens show every other label so they don't collide
            const sparse = i !== 0 && i !== last && i % 2 === 1;
            return (
              <span
                key={s}
                className={`absolute whitespace-nowrap text-[13px] ${on ? 'font-bold text-primary' : 'text-muted-foreground'} ${sparse && !on ? 'hidden md:inline' : ''}`}
                style={{ left: `${pct}%`, transform: `translateX(${shift})` }}
              >
                {s === 'all' ? 'All' : s}
              </span>
            );
          })}
        </div>
      </div>
    </div>
  );
};
