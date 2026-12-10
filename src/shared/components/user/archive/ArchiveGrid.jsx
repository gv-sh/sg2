// The Archive as a grid with rhythm: big feature cards, quote cards and small
// year tiles mixed in with the regular cards. Images develop from blocks to
// sharp as they scroll into view.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DevelopImage, prefersReducedMotion } from '../stories/HeroEffects.jsx';

const PAGE = 24;
// Repeats every 16 stories. F feature, S standard, Q tall quote, W wide quote, Y year tile.
const PATTERN = ['F', 'S', 'S', 'S', 'Q', 'S', 'S', 'Y', 'Y', 'S', 'F', 'W', 'S', 'S', 'Y', 'Y'];
const BRAND_STRIP = ['#E16740', '#F1B828', '#4A9BE0', '#F1B828', '#E16740'];

const SPAN = {
  F: 'sm:col-span-2 row-span-2',
  S: 'row-span-2',
  Q: 'row-span-2',
  W: 'row-span-2 sm:row-span-1 sm:col-span-2',
  Y: 'row-span-1'
};

const formatDate = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
};

const DevelopThumb = ({ src, alt = '' }) => {
  const ref = useRef(null);
  const [inView, setInView] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);
  const reduced = useMemo(() => prefersReducedMotion(), []);

  useEffect(() => {
    const node = ref.current;
    if (!node) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setInView(true); return undefined; }
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) { setInView(true); io.disconnect(); }
    }, { rootMargin: '120px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} className="absolute inset-0 bg-muted">
      {inView && !failed && !reduced && !done && (
        <DevelopImage
          src={src}
          blocks={[32, 16, 8, 4]}
          stepMs={170}
          onDone={() => setDone(true)}
          className="absolute inset-0 h-full w-full"
        />
      )}
      {inView && !failed && (
        <img
          src={src}
          alt={alt}
          loading="lazy"
          draggable="false"
          onError={() => setFailed(true)}
          onLoad={() => { if (reduced) setDone(true); }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${done ? 'opacity-100' : 'opacity-0'}`}
        />
      )}
    </div>
  );
};

const CardLink = ({ story, onOpen, className, children, label }) => (
  <a
    href={`/story?id=${story.id}`}
    onClick={(e) => { e.preventDefault(); onOpen(story.id); }}
    aria-label={label}
    className={`group relative block overflow-hidden rounded-2xl no-underline transition-transform duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-background ${className}`}
  >
    {children}
  </a>
);

const FeatureCard = ({ story, onOpen, ring }) => (
  <CardLink story={story} onOpen={onOpen} className={`${SPAN.F} ${ring}`}>
    <DevelopThumb src={story.image_thumbnail_url} />
    <span className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-black/95 via-black/60 to-transparent" />
    <span className="absolute inset-x-6 bottom-6 flex flex-col gap-1.5 text-white">
      {story.year && <span className="text-6xl font-extrabold leading-none tracking-tight text-primary md:text-7xl">{story.year}</span>}
      <span className="text-2xl font-extrabold leading-tight md:text-[32px]">{story.title}</span>
      {story.synopsis && (
        <span className="mt-1 max-w-[520px] border-l-2 border-primary pl-3 text-[15px] leading-[1.5] text-white/85 line-clamp-3">{story.synopsis}</span>
      )}
      <span className="mt-1 text-sm text-white/60">{formatDate(story.created_at)}</span>
    </span>
  </CardLink>
);

const StandardCard = ({ story, onOpen, ring }) => (
  <CardLink story={story} onOpen={onOpen} className={`${SPAN.S} flex flex-col border border-border bg-card ${ring}`}>
    <span className={`relative block shrink-0 ${story.synopsis ? 'h-[196px]' : 'h-[236px]'}`}>
      {story.image_thumbnail_url
        ? <DevelopThumb src={story.image_thumbnail_url} />
        : <span className="absolute inset-0 bg-muted" />}
    </span>
    <span className="flex flex-1 flex-col gap-2 p-[18px] text-card-foreground">
      {story.year && <span className="text-[32px] font-extrabold leading-none text-primary">{story.year}</span>}
      <span className="text-lg font-bold leading-snug line-clamp-2">{story.title}</span>
      {story.synopsis && <span className="text-[13.5px] leading-[1.5] text-foreground/65 line-clamp-4">{story.synopsis}</span>}
      <span className="mt-auto pt-1 text-[12px] uppercase tracking-[0.08em] text-muted-foreground/80">{formatDate(story.created_at)}</span>
    </span>
  </CardLink>
);

const QuoteCard = ({ story, onOpen, ring, wide }) => (
  <CardLink
    story={story}
    onOpen={onOpen}
    label={`${story.title}${story.year ? `, ${story.year}` : ''}`}
    className={`${wide ? SPAN.W : SPAN.Q} flex flex-col p-7 ${wide ? 'justify-between bg-[#006EB6] text-white' : 'gap-4 bg-[#E16740] text-[#140C08]'} ${ring}`}
  >
    {!wide && <span className="text-[13px] font-semibold uppercase tracking-[0.14em]">From the story</span>}
    <span className={`block font-medium italic leading-snug ${wide ? 'text-xl line-clamp-4 sm:line-clamp-3' : 'text-2xl line-clamp-6'}`}>
      “{story.quote}”
    </span>
    {wide ? (
      <span className="mt-3 text-[15px] font-semibold">
        {story.year && <span className="font-extrabold text-[#FFD56B]">{story.year}</span>}
        {story.year && ' · '}{story.title} · Read →
      </span>
    ) : (
      <span className="mt-auto flex flex-col gap-1">
        {story.year && <span className="text-[15px] font-extrabold">{story.year}</span>}
        <span className="text-[17px] font-bold leading-snug line-clamp-2">{story.title}</span>
        <span className="mt-1.5 text-[15px] font-semibold">Read →</span>
      </span>
    )}
  </CardLink>
);

const YearTile = ({ story, onOpen, ring }) => {
  const strip = story.palette && story.palette.length ? story.palette : BRAND_STRIP;
  return (
    <CardLink
      story={story}
      onOpen={onOpen}
      className={`${SPAN.Y} flex flex-col justify-end gap-2 border border-border bg-muted px-[22px] pb-[30px] pt-[22px] text-foreground ${ring}`}
    >
      <span className="text-[56px] font-extrabold leading-none tracking-tight text-primary">{story.year || '····'}</span>
      <span className="text-[17px] font-semibold leading-snug line-clamp-2">{story.title}</span>
      <span className="absolute inset-x-0 bottom-0 flex h-2.5" aria-hidden="true">
        {strip.map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}
      </span>
    </CardLink>
  );
};

/** Decide each story's card type from the repeating pattern, falling back when a story lacks a quote or image. */
export const layoutStories = (stories) => stories.map((story, i) => {
  let kind = PATTERN[i % PATTERN.length];
  if ((kind === 'Q' || kind === 'W') && !story.quote) kind = 'S';
  if (kind === 'F' && !story.image_thumbnail_url) kind = 'S';
  return { story, kind };
});

const ArchiveGrid = ({ stories, onOpen, highlightedId }) => {
  const [shown, setShown] = useState(PAGE);
  const sentinel = useRef(null);

  useEffect(() => { setShown(PAGE); }, [stories]);

  useEffect(() => {
    const node = sentinel.current;
    if (!node || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries[0]?.isIntersecting) setShown((n) => Math.min(stories.length, n + PAGE));
    }, { rootMargin: '800px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [stories.length, shown]);

  const items = useMemo(() => layoutStories(stories.slice(0, shown)), [stories, shown]);

  return (
    <>
      <div className="grid grid-flow-row-dense auto-rows-[196px] grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {items.map(({ story, kind }) => {
          const ring = highlightedId === story.id ? 'ring-2 ring-primary' : '';
          const props = { story, onOpen, ring };
          if (kind === 'F') return <FeatureCard key={story.id} {...props} />;
          if (kind === 'Q') return <QuoteCard key={story.id} {...props} />;
          if (kind === 'W') return <QuoteCard key={story.id} {...props} wide />;
          if (kind === 'Y') return <YearTile key={story.id} {...props} />;
          return <StandardCard key={story.id} {...props} />;
        })}
      </div>
      {shown < stories.length && (
        <div ref={sentinel} className="flex items-center justify-center gap-2.5 pt-12 text-[15px] text-muted-foreground">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span className="h-1.5 w-1.5 rounded-full bg-primary/60" />
          <span className="h-1.5 w-1.5 rounded-full bg-primary/30" />
          <span>More futures loading as you scroll</span>
        </div>
      )}
    </>
  );
};

export default ArchiveGrid;
