// The Archive on a phone, like a photo gallery: square tiles grouped by decade, oldest
// first, so scrolling down travels forward in time. A scrubber on the right edge flies
// through the years. Tapping a tile raises a card: picture, year, title, synopsis,
// with Read this story, More like this, and a swipe to the next story.
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, ChevronDown, X } from 'lucide-react';

const originalOf = (s) => (s?.image_thumbnail_url ? s.image_thumbnail_url.replace(/\/thumbnail$/, '/original') : null);
const decadeOf = (s) => (s.year ? Math.floor(s.year / 10) * 10 : null);
const TOP = 56; // the phone menu bar

/** Stories that share themes with this one, nearest in time first */
const relatedTo = (story, stories, n = 3) => {
  const mine = new Set(story.themes || []);
  return stories
    .filter((s) => s.id !== story.id && s.image_thumbnail_url)
    .map((s) => ({
      s,
      shared: (s.themes || []).filter((t) => mine.has(t)).length,
      gap: Math.abs((s.year || 0) - (story.year || 0))
    }))
    .filter((x) => x.shared > 0)
    .sort((a, b) => b.shared - a.shared || a.gap - b.gap)
    .slice(0, n)
    .map((x) => x.s);
};

const Tile = ({ story, onTap }) => (
  <button
    type="button"
    onClick={() => onTap(story)}
    className="relative aspect-square w-full overflow-hidden bg-muted"
    aria-label={`${story.year || ''} ${story.title}`}
  >
    {story.image_thumbnail_url && (
      <img src={story.image_tile_url || story.image_thumbnail_url} alt="" loading="lazy" decoding="async" draggable={false} className="absolute inset-0 h-full w-full object-cover" />
    )}
    {story.year && (
      <span className="absolute bottom-1 left-1.5 text-[11px] font-bold text-white" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>
        {story.year}
      </span>
    )}
  </button>
);

/** The card that rises when a tile is tapped; swipe sideways for the next or previous story */
const StoryCard = ({ story, list, onClose, onOpen, onPick }) => {
  const index = list.findIndex((s) => s.id === story.id);
  const touch = useRef(null);
  const [dx, setDx] = useState(0);
  const related = useMemo(() => relatedTo(story, list), [story, list]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && list[index + 1]) onPick(list[index + 1]);
      if (e.key === 'ArrowLeft' && list[index - 1]) onPick(list[index - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, list, onClose, onPick]);

  const start = (e) => { touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }; };
  const move = (e) => {
    if (!touch.current) return;
    const ddx = e.touches[0].clientX - touch.current.x;
    const ddy = e.touches[0].clientY - touch.current.y;
    if (Math.abs(ddx) > Math.abs(ddy)) setDx(ddx);
  };
  const end = () => {
    if (dx < -60 && list[index + 1]) onPick(list[index + 1]);
    else if (dx > 60 && list[index - 1]) onPick(list[index - 1]);
    touch.current = null;
    setDx(0);
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end" role="dialog" aria-modal="true" aria-label={story.title}>
      <button type="button" className="absolute inset-0 bg-black/65" onClick={onClose} aria-label="Close" />
      <div
        className="relative mx-3 w-full overflow-hidden rounded-[20px] border border-border bg-card shadow-2xl transition-transform duration-150"
        style={{ marginBottom: 'calc(env(safe-area-inset-bottom) + 16px)', transform: `translateX(${dx * 0.4}px)`, maxHeight: 'calc(100dvh - 72px)', overflowY: 'auto' }}
        onTouchStart={start}
        onTouchMove={move}
        onTouchEnd={end}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-3 top-3 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/45 text-white"
          aria-label="Close"
        >
          <X className="h-4 w-4" />
        </button>
        <div className="relative aspect-[3/2] w-full bg-muted">
          {story.image_thumbnail_url && <img src={story.image_thumbnail_url} alt="" className="absolute inset-0 h-full w-full object-cover" />}
          {story.image_thumbnail_url && <img src={originalOf(story)} alt={story.title} className="absolute inset-0 h-full w-full object-cover" />}
        </div>
        <div className="flex flex-col gap-1.5 p-[18px]">
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-[44px] font-extrabold leading-none text-primary">{story.year || '····'}</span>
            {list.length > 1 && (
              <span className="text-xs text-muted-foreground">{index > 0 ? '← ' : ''}swipe{list[index + 1] ? ' →' : ''}</span>
            )}
          </div>
          <span className="text-[23px] font-extrabold leading-tight">{story.title}</span>
          {(story.synopsis || story.quote) && (
            <span className="mt-1 text-[15px] leading-[1.55] text-foreground/80 line-clamp-4">{story.synopsis || story.quote}</span>
          )}
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              onClick={() => onOpen(story.id)}
              className="flex h-11 items-center gap-1.5 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground"
            >
              Read this story <ArrowRight className="h-4 w-4" />
            </button>
          </div>
          {related.length > 0 && (
            <div className="mt-4">
              <div className="mb-2 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">More like this</div>
              <div className="grid grid-cols-3 gap-1.5">
                {related.map((r) => (
                  <button key={r.id} type="button" onClick={() => onPick(r)} className="relative aspect-square overflow-hidden rounded-md bg-muted" aria-label={`${r.year || ''} ${r.title}`}>
                    <img src={r.image_tile_url || r.image_thumbnail_url} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                    <span className="absolute bottom-1 left-1.5 text-[11px] font-bold text-white" style={{ textShadow: '0 1px 4px rgba(0,0,0,0.8)' }}>{r.year}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ArchivePhone = ({ stories, themes, theme, onTheme, total, onOpen, status }) => {
  const [card, setCard] = useState(null);
  const [scrub, setScrub] = useState(null); // year shown beside the thumb while dragging
  const [thumbAt, setThumbAt] = useState(0); // 0..1 down the track
  const [scrolling, setScrolling] = useState(false);
  const sectionRefs = useRef({});
  const trackRef = useRef(null);
  const idle = useRef(null);

  // Oldest first, undated at the end
  const list = useMemo(() => {
    const filtered = stories.filter((s) => theme === 'all' || (s.themes || []).includes(theme));
    return [...filtered].sort((a, b) => (a.year || 99999) - (b.year || 99999));
  }, [stories, theme]);

  const sections = useMemo(() => {
    const map = new Map();
    list.forEach((s) => {
      const d = decadeOf(s);
      if (!map.has(d)) map.set(d, []);
      map.get(d).push(s);
    });
    return [...map.entries()];
  }, [list]);

  const years = useMemo(() => list.filter((s) => s.year).map((s) => s.year), [list]);
  const minY = years[0] || 2025;
  const maxY = years[years.length - 1] || 2100;

  // The thumb follows the scroll; it shows strongly while scrolling, faintly when still
  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (scrub === null) setThumbAt(max > 0 ? window.scrollY / max : 0);
      setScrolling(true);
      clearTimeout(idle.current);
      idle.current = setTimeout(() => setScrolling(false), 1200);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [scrub]);

  // Drag the scrubber: the year follows the finger, and the page flies to that year's tiles
  const jumpTo = useCallback((frac) => {
    const year = Math.round(minY + (maxY - minY) * frac);
    setScrub(year);
    setThumbAt(frac);
    const target = list.find((s) => s.year && s.year >= year) || list[list.length - 1];
    if (!target) return;
    const el = document.querySelector(`[data-tile="${target.id}"]`);
    if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - TOP - 48, behavior: 'auto' });
  }, [list, minY, maxY]);

  const fracFromTouch = (clientY) => {
    const r = trackRef.current.getBoundingClientRect();
    return Math.min(1, Math.max(0, (clientY - r.top) / r.height));
  };
  const onScrubStart = (e) => { e.preventDefault(); jumpTo(fracFromTouch(e.touches ? e.touches[0].clientY : e.clientY)); };
  const onScrubMove = (e) => { e.preventDefault(); jumpTo(fracFromTouch(e.touches ? e.touches[0].clientY : e.clientY)); };
  const onScrubEnd = () => setScrub(null);

  const themeLabel = theme === 'all' ? 'All themes' : (themes.find((t) => t.id === theme)?.label || 'All themes');

  return (
    <div className="relative w-full pb-16">
      <div className="flex items-end justify-between gap-3 px-4 pb-3 pt-5">
        <div>
          <h1 className="m-0 text-[26px] font-extrabold leading-tight">The Archive</h1>
          <div className="text-[13px] text-muted-foreground">
            {total ? `${list.length === total ? total : `${list.length} of ${total}`} futures · scroll to travel forward` : ''}
          </div>
        </div>
        <label className="relative flex h-9 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 text-[13px] text-foreground/85">
          {themeLabel}
          <ChevronDown className="h-3.5 w-3.5" />
          <select
            value={theme}
            onChange={(e) => onTheme(e.target.value)}
            className="absolute inset-0 cursor-pointer opacity-0"
            aria-label="Show stories about"
          >
            <option value="all">All themes</option>
            {themes.map((t) => <option key={t.id} value={t.id}>{t.label} ({t.count})</option>)}
          </select>
        </label>
      </div>

      {status}

      {sections.map(([d, items]) => (
        <section key={d ?? 'undated'} ref={(el) => { sectionRefs.current[d] = el; }} aria-label={d ? `${d}s` : 'Undated'}>
          <div className="sticky z-10 flex items-baseline gap-2 bg-background/95 px-4 py-2.5 backdrop-blur" style={{ top: TOP }}>
            <span className="text-[17px] font-bold">{d ? `${d}s` : 'Undated'}</span>
            <span className="text-[13px] text-muted-foreground">{items.length} {items.length === 1 ? 'future' : 'futures'}</span>
          </div>
          <div className="grid grid-cols-3 gap-[2px]">
            {items.map((s) => (
              <div key={s.id} data-tile={s.id}>
                <Tile story={s} onTap={setCard} />
              </div>
            ))}
          </div>
        </section>
      ))}

      {/* The scrubber: a thin bar on the right edge; drag it to fly through the years */}
      {list.length > 12 && (
        <div
          ref={trackRef}
          className="fixed right-0 z-20 w-9 touch-none select-none"
          style={{ top: TOP + 64, bottom: 'calc(env(safe-area-inset-bottom) + 28px)' }}
          onTouchStart={onScrubStart}
          onTouchMove={onScrubMove}
          onTouchEnd={onScrubEnd}
          onMouseDown={(e) => {
            onScrubStart(e);
            const mm = (ev) => onScrubMove(ev);
            const mu = () => { onScrubEnd(); window.removeEventListener('mousemove', mm); window.removeEventListener('mouseup', mu); };
            window.addEventListener('mousemove', mm);
            window.addEventListener('mouseup', mu);
          }}
          role="slider"
          aria-label="Travel through the years"
          aria-valuemin={minY}
          aria-valuemax={maxY}
          aria-valuenow={Math.round(minY + (maxY - minY) * thumbAt)}
        >
          <span
            className={`absolute right-1.5 h-11 w-1.5 -translate-y-1/2 rounded-full transition-opacity duration-300 ${scrub !== null ? 'bg-primary opacity-100' : scrolling ? 'bg-foreground/60 opacity-100' : 'bg-foreground/40 opacity-50'}`}
            style={{ top: `${thumbAt * 100}%` }}
          />
          {scrub !== null && (
            <span
              className="pointer-events-none absolute right-11 -translate-y-1/2 whitespace-nowrap rounded-xl border border-border bg-card/95 px-3.5 py-1.5 text-[34px] font-extrabold text-primary shadow-2xl"
              style={{ top: `${thumbAt * 100}%` }}
            >
              {scrub}
            </span>
          )}
        </div>
      )}

      {card && (
        <StoryCard
          story={card}
          list={list}
          onClose={() => setCard(null)}
          onOpen={onOpen}
          onPick={setCard}
        />
      )}
    </div>
  );
};

export default ArchivePhone;
