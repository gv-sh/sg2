// The grid's console: the same theme pills and timeline as the cone, fixed at the
// bottom above the footer. Scrolling down shrinks it to a timeline strip so the
// cards get the room; scrolling up, hovering or tapping it brings it back.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import DensityTimeline from './DensityTimeline.jsx';
import { START_YEAR, END_YEAR, clamp, yearToT, tToYear, decadeOf } from './timeline.js';

const ALL_UNTIL = 0.03; // the needle near now means every year

export const decadeToPos = (decade) => (decade === 'all' ? 0 : clamp(yearToT(decade + 5), 0.045, 1));
const posToDecade = (t) => (t < ALL_UNTIL ? 'all' : decadeOf(tToYear(t)));

const GridConsole = ({ stories, decade, onDecade, theme, children }) => {
  const [pos, setPos] = useState(() => decadeToPos(decade));
  const [small, setSmall] = useState(false);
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
      setSmall(dy > 0 && y > 120);
      lastY.set(el, y);
    };
    window.addEventListener('scroll', onScroll, true);
    return () => window.removeEventListener('scroll', onScroll, true);
  }, []);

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

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 md:bottom-10">
      <div
        ref={boxRef}
        onPointerEnter={() => setSmall(false)}
        onPointerDown={() => setSmall(false)}
        onFocusCapture={() => setSmall(false)}
        className={`pointer-events-auto bg-gradient-to-t from-background from-45% via-background/85 via-75% to-transparent px-5 pb-3 transition-[padding] duration-300 md:px-16 ${small ? 'pt-6' : 'pt-14'}`}
      >
        <div
          className={`flex justify-center overflow-hidden transition-all duration-300 ${small ? 'max-h-0 opacity-0' : 'mb-2 max-h-24 opacity-100'}`}
          aria-hidden={small}
        >
          {children}
        </div>
        <DensityTimeline
          stories={stories}
          position={pos}
          litDecade={decade === 'all' ? null : decade}
          needleLabel={label}
          valueText={label}
          onScrub={scrub}
          onStep={step}
          compact={small}
        />
      </div>
    </div>
  );
};

export default GridConsole;
