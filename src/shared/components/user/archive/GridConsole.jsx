// The grid's console, fixed at the top under the menu: the title row, then one row
// with the theme pills and a short decade timeline filling the space after them
// (the needle at now means every year). Scrolling down tucks the title away (and
// on phones the pills too); scrolling up, hovering or tapping brings it back.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import DensityTimeline from './DensityTimeline.jsx';
import { START_YEAR, END_YEAR, clamp, yearToT, tToYear, decadeOf } from './timeline.js';

const ALL_UNTIL = 0.03; // the needle near now means every year

export const decadeToPos = (decade) => (decade === 'all' ? 0 : clamp(yearToT(decade + 5), 0.045, 1));
const posToDecade = (t) => (t < ALL_UNTIL ? 'all' : decadeOf(tToYear(t)));

const GridConsole = ({ stories, decade, onDecade, theme, header, children }) => {
  const [pos, setPos] = useState(() => decadeToPos(decade));
  const [small, setSmall] = useState(false);
  const [space, setSpace] = useState(0);
  const boxRef = useRef(null);

  // Keep the needle in step when the decade changes from elsewhere ("Show all futures")
  useEffect(() => {
    setPos((p) => (posToDecade(p) === decade ? p : decadeToPos(decade)));
  }, [decade]);

  // Shrink while scrolling down, grow again on the way up
  useEffect(() => {
    const lastY = new WeakMap(); // per scroller, since the page or a panel may scroll
    const onScroll = (e) => {
      const el = e.target === document || e.target === window ? document.scrollingElement : e.target;
      if (!el || (boxRef.current && boxRef.current.contains(el))) return;
      const y = el.scrollTop;
      const dy = y - (lastY.get(el) || 0);
      if (Math.abs(dy) < 6) return;
      setSmall(dy > 0 && y > 80);
      lastY.set(el, y);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, []);

  // The cards start below the open console; measure it so nothing hides behind it
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || small || typeof ResizeObserver === 'undefined') return undefined;
    // Only ever grow: shrinking the room while the console opens would shift the page,
    // and the browser's scroll correction would read as scrolling down again
    const ro = new ResizeObserver(() => setSpace((h) => Math.max(h, el.offsetHeight - 24)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [small]);

  const decades = useMemo(() => {
    const out = [];
    for (let d = decadeOf(START_YEAR); d <= END_YEAR; d += 10) out.push(d);
    return out;
  }, []);

  const count = useMemo(() => (decade === 'all' ? null : stories.filter((s) => s.year >= decade && s.year < decade + 10
    && (theme === 'all' || (s.themes || []).includes(theme))).length), [stories, decade, theme]);

  const scrub = (t, { done }) => {
    const d = posToDecade(t);
    setPos(done ? decadeToPos(d) : t);
    if (d !== decade) onDecade(d);
  };
  const step = (dir) => {
    const stops = ['all', ...decades];
    const i = Math.max(0, stops.indexOf(decade));
    const next = dir === 'home' ? 0 : dir === 'end' ? stops.length - 1 : clamp(i + dir, 0, stops.length - 1);
    onDecade(stops[next]);
    setPos(decadeToPos(stops[next]));
  };

  const label = decade === 'all' ? 'All years' : `${decade}s${count !== null ? ` · ${count}` : ''}`;
  const tuck = `overflow-hidden transition-all duration-300 ${small ? 'max-h-0 opacity-0' : 'max-h-28 opacity-100'}`;

  return (
    <>
      <div aria-hidden="true" style={{ height: space }} />
      <div className="pointer-events-none fixed inset-x-0 top-0 z-30 md:top-14">
        <div
          ref={boxRef}
          onPointerEnter={() => setSmall(false)}
          onPointerDown={() => setSmall(false)}
          onFocusCapture={() => setSmall(false)}
          className="pointer-events-auto bg-gradient-to-b from-background from-65% via-background/85 via-85% to-transparent pb-5"
        >
          {header && <div className={tuck} aria-hidden={small}>{header}</div>}
          <div className="flex flex-col gap-1 px-5 pt-1 md:flex-row md:flex-wrap md:items-center md:gap-x-8 md:px-8">
            <div className={`max-w-full shrink-0 ${small ? 'max-h-0 overflow-hidden opacity-0 md:max-h-none md:overflow-visible md:opacity-100' : ''} transition-opacity duration-300`}>
              {children}
            </div>
            <div className="flex min-w-[300px] flex-1 items-center gap-4">
              <span className="w-[84px] shrink-0 text-sm font-bold text-primary" aria-hidden="true">{label}</span>
              <DensityTimeline
                stories={stories}
                position={pos}
                litDecade={decade === 'all' ? null : decade}
                valueText={label}
                onScrub={scrub}
                onStep={step}
                dense
                className="flex-1"
              />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default GridConsole;
