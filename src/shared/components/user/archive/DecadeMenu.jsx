// The grid's decade picker: a button beside the theme pills that opens a list of
// decades. Each decade shows what it dreams about (five dots in the theme colours,
// sized by how many of its stories touch each theme), how many futures it holds,
// and a short line like "mostly the planet". "All years" sits at the top and the
// futures we've already reached at the bottom.
import React, { useEffect, useId, useMemo, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { START_YEAR, END_YEAR, decadeOf } from './timeline.js';

const THEME_ORDER = ['planet', 'money', 'people', 'technology', 'power'];
export const THEME_COLOURS = {
  dark: { planet: '#5FB36B', money: '#E8B04A', people: '#E07A52', technology: '#5A8DE8', power: '#B072D8' },
  light: { planet: '#2F9A45', money: '#C98A10', people: '#CF5A30', technology: '#2F6FD6', power: '#8F4FC0' }
};
const SHORT = { planet: 'the planet', money: 'money and work', people: 'people', technology: 'technology', power: 'power and justice' };
const PAIR = { planet: 'the planet', money: 'money', people: 'people', technology: 'technology', power: 'power' };

/** A few words on what a decade's stories are mostly about */
const mostly = (counts) => {
  const ranked = THEME_ORDER.map((id) => [id, counts[id] || 0]).sort((a, b) => b[1] - a[1]);
  const [[a, ca], [b, cb], [, cc]] = ranked;
  if (!ca) return '';
  if (ca >= cb * 1.4) return `mostly ${SHORT[a]}`;
  if (cb >= cc * 1.3) return `${PAIR[a]} and ${PAIR[b]}`;
  return 'a bit of everything';
};

export const decadeLabel = (decade) => (decade === 'all' ? 'All years' : decade === 'reached' ? 'Already reached' : decade >= END_YEAR ? String(decade) : `${decade}s`);

/** Does a story belong to the chosen decade? */
export const inDecade = (story, decade) => {
  if (decade === 'all') return true;
  if (!story.year) return false;
  if (decade === 'reached') return story.year < START_YEAR;
  return story.year >= Math.max(decade, START_YEAR) && story.year < decade + 10;
};

const DecadeMenu = ({ stories, value, onChange, theme = 'all', dark = true }) => {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const listId = useId();
  const colours = dark ? THEME_COLOURS.dark : THEME_COLOURS.light;

  const options = useMemo(() => {
    const matches = (s) => theme === 'all' || (s.themes || []).includes(theme);
    const build = (decade) => {
      const inside = stories.filter((s) => inDecade(s, decade));
      const counts = {};
      inside.forEach((s) => (s.themes || []).forEach((t) => { counts[t] = (counts[t] || 0) + 1; }));
      return { decade, count: inside.filter(matches).length, counts, line: decade === 'all' ? '' : mostly(counts) };
    };
    const out = [build('all')];
    for (let d = decadeOf(START_YEAR); d <= END_YEAR; d += 10) out.push(build(d));
    const reached = build('reached');
    if (reached.count || stories.some((s) => inDecade(s, 'reached'))) out.push(reached);
    return out;
  }, [stories, theme]);

  const current = Math.max(0, options.findIndex((o) => o.decade === value));

  // Close on a click outside or Escape
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [open]);

  useEffect(() => {
    if (open) {
      setActive(current);
      requestAnimationFrame(() => listRef.current && listRef.current.focus());
    }
  }, [open, current]);

  const choose = (i) => {
    const o = options[i];
    if (!o || (o.count === 0 && o.decade !== 'all')) return;
    onChange(o.decade);
    setOpen(false);
  };

  const onListKey = (e) => {
    const step = (d) => {
      let i = active;
      for (let n = 0; n < options.length; n++) {
        i = (i + d + options.length) % options.length;
        if (options[i].count > 0 || options[i].decade === 'all') break;
      }
      setActive(i);
    };
    if (e.key === 'ArrowDown') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'Home') { e.preventDefault(); setActive(0); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape' || e.key === 'Tab') setOpen(false);
  };

  const dots = (counts, small = false) => {
    const max = Math.max(1, ...THEME_ORDER.map((id) => counts[id] || 0));
    return (
      <span className={`flex shrink-0 items-center ${small ? 'w-[110px] gap-1.5' : 'w-[132px] gap-2'}`} aria-hidden="true">
        {THEME_ORDER.map((id) => {
          const v = counts[id] || 0;
          const px = Math.round((small ? 4 : 5) + (small ? 12 : 15) * (v / max));
          const faded = !v || (theme !== 'all' && theme !== id);
          return <span key={id} className="rounded-full" style={{ width: px, height: px, background: colours[id], opacity: faded ? (v ? 0.3 : 0.15) : 1 }} />;
        })}
      </span>
    );
  };

  const futures = (n) => `${n} ${n === 1 ? 'future' : 'futures'}`;

  return (
    <div ref={boxRef} className="relative">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        onClick={() => setOpen((o) => !o)}
        className={`flex h-9 items-center gap-3 rounded-lg border bg-background/70 pl-4 pr-3 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${open ? 'border-primary' : 'border-foreground/20 hover:border-foreground/45'}`}
      >
        <span className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Decade</span>
        <span className="font-bold text-primary">{decadeLabel(value)}</span>
        <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {open && (
        <div
          id={listId}
          ref={listRef}
          role="listbox"
          tabIndex={-1}
          aria-label="Decade"
          aria-activedescendant={`${listId}-${active}`}
          onKeyDown={onListKey}
          className="absolute right-0 top-[calc(100%+8px)] z-50 max-h-[min(640px,calc(100svh-220px))] w-[min(600px,calc(100vw-40px))] overflow-y-auto rounded-xl border border-border bg-background/90 py-1.5 text-foreground shadow-[0_30px_80px_rgba(0,0,0,0.45)] backdrop-blur-xl supports-[backdrop-filter]:bg-background/70 focus:outline-none"
        >
          {options.map((o, i) => {
            const selected = i === current;
            const empty = o.count === 0 && o.decade !== 'all';
            const reached = o.decade === 'reached';
            return (
              <React.Fragment key={String(o.decade)}>
                {reached && <div className="my-1.5 h-px bg-border" />}
                <div
                  id={`${listId}-${i}`}
                  role="option"
                  aria-selected={selected}
                  aria-disabled={empty}
                  onPointerEnter={() => !empty && setActive(i)}
                  onClick={() => choose(i)}
                  className={`flex min-h-12 cursor-pointer flex-wrap items-center gap-x-4 border-l-[3px] px-4 py-2 sm:h-12 sm:flex-nowrap sm:py-0 ${selected ? 'border-primary bg-primary/10' : 'border-transparent'} ${i === active && !selected ? 'bg-foreground/5' : ''} ${empty ? 'cursor-default opacity-40' : ''}`}
                >
                  {reached ? (
                    <span className="flex-1 text-[15px] italic text-muted-foreground">Futures we&rsquo;ve already reached</span>
                  ) : (
                    <>
                      <span className={`w-[84px] shrink-0 text-lg font-extrabold tracking-tight md:text-xl ${selected ? 'text-primary' : ''}`}>{decadeLabel(o.decade)}</span>
                      {o.decade !== 'all' && dots(o.counts)}
                      <span className="hidden text-[13px] text-foreground/85 sm:inline">{o.decade !== 'all' ? futures(o.count) : ''}</span>
                      <span className="hidden flex-1 sm:block" />
                    </>
                  )}
                  {o.decade === 'all' || reached ? (
                    <span className="ml-auto whitespace-nowrap text-[13px] text-muted-foreground">{futures(o.count)}</span>
                  ) : (
                    // On phones the line drops under the decade
                    <span className="w-full whitespace-nowrap pl-[100px] text-[13px] text-muted-foreground sm:w-auto sm:pl-0">
                      <span className="italic">{o.line}</span>
                      <span className="sm:hidden">{o.line ? ' · ' : ''}{futures(o.count)}</span>
                    </span>
                  )}
                </div>
              </React.Fragment>
            );
          })}
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 border-t border-border px-4 pb-1.5 pt-2.5 text-xs text-muted-foreground" aria-hidden="true">
            {THEME_ORDER.map((id) => (
              <span key={id} className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ background: colours[id] }} />
                {SHORT[id].replace('the ', '').replace(/^./, (c) => c.toUpperCase())}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default DecadeMenu;
