// The grid's console, fixed at the top under the menu: the title row, then one row
// with the theme pills and the decade picker. Scrolling down tucks the title away
// (and on phones the pills too); scrolling up, hovering or tapping brings it back.
// It is frosted glass like the menu above it, with a clean edge.
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import DecadeMenu from './DecadeMenu.jsx';

const GridConsole = ({ stories, decade, onDecade, theme, dark, header, children }) => {
  const [small, setSmall] = useState(false);
  const [space, setSpace] = useState(0);
  const boxRef = useRef(null);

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

  // The cards start below the open console; measure it so nothing hides behind it.
  // Only ever grow: shrinking the room while the console opens would shift the page,
  // and the browser's scroll correction would read as scrolling down again.
  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el || small || typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => setSpace((h) => Math.max(h, el.offsetHeight + 16)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [small]);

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
          className="pointer-events-auto relative isolate"
        >
          {/* The glass sits on its own layer: a blur on the bar itself would stop the
              decade list inside it from blurring the cards underneath */}
          <div className="absolute inset-0 -z-10 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60" aria-hidden="true" />
          {header && <div className={tuck} aria-hidden={small}>{header}</div>}
          <div className="flex flex-col gap-2 px-5 py-3 md:flex-row md:items-center md:gap-6 md:px-8">
            <div className={`min-w-0 md:flex-1 ${small ? 'max-h-0 overflow-hidden opacity-0 md:max-h-none md:overflow-visible md:opacity-100' : ''} transition-opacity duration-300`}>
              {children}
            </div>
            <div className="shrink-0">
              <DecadeMenu stories={stories} value={decade} onChange={onDecade} theme={theme} dark={dark} />
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default GridConsole;
