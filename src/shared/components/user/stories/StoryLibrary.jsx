// The Archive page: every story as a cone of futures (default) or a grid with rhythm.
// The same five broad themes filter both views; the grid also has a year slider.
// View, theme and decade live in the address (?view=grid&theme=planet&decade=2070)
// so the back button returns to the same place.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Button } from '../../ui/button.tsx';
import { Alert, AlertDescription } from '../../ui/alert.tsx';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { EmptyLibrary } from './EmptyStates.jsx';
import { fetchArchiveIndex } from '#user/services/api.js';
import ArchiveCone, { canUseWebGL, useDarkMode } from '../archive/ArchiveCone.jsx';
import ArchiveGrid from '../archive/ArchiveGrid.jsx';
import { ThemeChips, YearSlider } from '../archive/ArchiveFilters.jsx';

const ConeIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12 L20 4 M3 12 L20 20" /><ellipse cx="20" cy="12" rx="2.2" ry="8" />
  </svg>
);
const GridIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="3" width="8" height="8" /><rect x="13" y="3" width="8" height="5" /><rect x="13" y="10" width="8" height="11" /><rect x="3" y="13" width="8" height="8" />
  </svg>
);

const ViewSwitch = ({ view, onChange, coneAvailable }) => {
  const btn = (id, label, Icon) => {
    const on = view === id;
    return (
      <button
        type="button"
        aria-pressed={on}
        onClick={() => onChange(id)}
        className={`flex h-11 items-center gap-2 rounded-full px-5 text-[15px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? 'bg-primary font-semibold text-primary-foreground' : 'text-foreground/75 hover:text-foreground'}`}
      >
        <Icon />{label}
      </button>
    );
  };
  if (!coneAvailable) return null;
  return (
    <div className="flex shrink-0 rounded-full border border-border bg-background/70 p-1 backdrop-blur-sm" role="group" aria-label="Archive view">
      {btn('cone', 'Cone', ConeIcon)}
      {btn('grid', 'Grid', GridIcon)}
    </div>
  );
};

const Heading = ({ total, compact }) => (
  <div className="flex flex-col gap-1.5">
    <h1 className={`m-0 font-extrabold leading-[1.05] tracking-tight text-foreground ${compact ? 'text-3xl md:text-5xl' : 'text-4xl md:text-[56px]'}`}>
      An Archive of Futures
    </h1>
    <p className="m-0 text-base text-muted-foreground md:text-lg">
      {typeof total === 'number' && total > 0
        ? <><span className="font-semibold text-primary">{total.toLocaleString('en-IN')}</span> {total === 1 ? 'future' : 'futures'} so far</>
        : 'Futures so far'}
    </p>
  </div>
);

// Phones get the grid only; the cone needs a wider screen
const WIDE_QUERY = '(min-width: 768px)';
const useWideScreen = () => {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(WIDE_QUERY).matches : true);
  const [wide, setWide] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(WIDE_QUERY);
    const onChange = () => setWide(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', onChange); else mq.addListener(onChange);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', onChange); else mq.removeListener(onChange); };
  }, []);
  return wide;
};

const StoryLibrary = ({ onCreateNew, highlightedStoryId }) => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [index, setIndex] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const coneAvailable = useMemo(() => canUseWebGL(), []);
  const [coneFailed, setConeFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setIndex(await fetchArchiveIndex());
    } catch (e) {
      setError('The archive could not be loaded. Please try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const wide = useWideScreen();
  const dark = useDarkMode();
  const canCone = coneAvailable && !coneFailed && wide;
  const view = canCone && params.get('view') !== 'grid' ? 'cone' : 'grid';
  const themeIds = useMemo(() => (index?.themes || []).map((t) => t.id), [index]);
  const theme = themeIds.includes(params.get('theme')) ? params.get('theme') : 'all';
  const decadeParam = Number(params.get('decade'));
  const decade = Number.isFinite(decadeParam) && decadeParam > 0 ? decadeParam : 'all';

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => {
      if (v === null || v === 'all' || (k === 'view' && v === 'cone')) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next, { replace: true });
  };

  const stories = useMemo(() => index?.stories || [], [index]);

  const decades = useMemo(() => {
    const years = stories.map((s) => s.year).filter(Boolean);
    if (!years.length) return [];
    const lo = Math.floor(Math.min(...years) / 10) * 10;
    const hi = Math.floor(Math.max(...years) / 10) * 10;
    const out = [];
    for (let d = lo; d <= hi; d += 10) out.push(d);
    return out;
  }, [stories]);

  const gridStories = useMemo(() => stories.filter((s) => {
    if (theme !== 'all' && !(s.themes || []).includes(theme)) return false;
    if (decade !== 'all' && !(s.year >= decade && s.year < decade + 10)) return false;
    return true;
  }), [stories, theme, decade]);

  const openStory = useCallback((id) => navigate(`/story?id=${id}`), [navigate]);

  const total = index?.total;
  const themes = index?.themes || [];

  const status = (
    <>
      {loading && !index && (
        <div className="my-10 flex flex-col items-center gap-3" role="status">
          <p className="text-sm text-muted-foreground">Loading the archive…</p>
          <div className="h-2 w-full max-w-md rounded-full bg-muted">
            <div className="h-2 w-3/5 animate-pulse rounded-full bg-primary" />
          </div>
        </div>
      )}
      {error && (
        <Alert className="my-6" variant="destructive">
          <AlertTriangle className="mr-2 h-4 w-4" />
          <AlertDescription className="flex w-full items-center justify-between">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load} className="ml-4">
              <RefreshCw className="mr-1.5 h-3.5 w-3.5" />Retry
            </Button>
          </AlertDescription>
        </Alert>
      )}
    </>
  );

  if (index && total === 0) {
    return <div className="w-full px-6 pb-20 pt-10"><Heading total={0} /><EmptyLibrary onCreateNew={onCreateNew} /></div>;
  }

  if (view === 'cone') {
    return (
      <section className="relative h-[100svh] min-h-[520px] w-full overflow-hidden bg-background md:h-[calc(100svh-125px)]" aria-label="Archive cone">
        {index ? (
          <ArchiveCone
            stories={stories}
            activeTheme={theme}
            onOpen={openStory}
            onFail={() => setConeFailed(true)}
            dark={dark}
            className="absolute inset-0"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-6">
            <div className="w-full max-w-md">{status}</div>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 flex flex-col items-start gap-4 p-5 md:flex-row md:justify-between md:p-10 md:px-16">
          <div className="pointer-events-auto flex flex-col gap-3">
            <Heading total={total} compact />
            <span className="hidden text-sm text-muted-foreground md:block">Scroll to travel through time · Drag to turn · Tap a story</span>
          </div>
          <div className="pointer-events-auto"><ViewSwitch view={view} onChange={(v) => update({ view: v })} coneAvailable={canCone} /></div>
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-3 p-5 md:p-8 md:px-16">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <span className="text-[13px] uppercase tracking-[0.14em] text-muted-foreground">Light up a theme</span>
            <span className="hidden text-[13px] text-muted-foreground md:inline">Each dot is a story. The further along, the further ahead.</span>
          </div>
          <div className="pointer-events-auto">
            <ThemeChips themes={themes} active={theme} onChange={(t) => update({ theme: t })} total={total} overlay scroll />
          </div>
        </div>
        <p className="sr-only">
          The cone is a visual map of the archive. Switch to Grid for a list of every story you can browse with the keyboard.
        </p>
      </section>
    );
  }

  return (
    <div className="w-full px-5 pb-20 pt-10 md:px-12 xl:px-[120px]">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <Heading total={total} />
        <ViewSwitch view={view} onChange={(v) => update({ view: v })} coneAvailable={canCone} />
      </div>
      {status}
      {index && (
        <>
          <div className="mb-10 flex flex-col gap-7">
            <div className="flex flex-col gap-3">
              <span className="text-[13px] uppercase tracking-[0.14em] text-muted-foreground">Themes</span>
              <ThemeChips themes={themes} active={theme} onChange={(t) => update({ theme: t })} total={total} />
            </div>
            {decades.length > 1 && (
              <YearSlider decades={decades} value={decade} onChange={(d) => update({ decade: d })} />
            )}
          </div>
          {gridStories.length === 0 ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <p className="text-lg text-muted-foreground">No futures match these filters yet.</p>
              <Button variant="outline" onClick={() => update({ theme: 'all', decade: 'all' })}>Show all futures</Button>
            </div>
          ) : (
            <ArchiveGrid stories={gridStories} onOpen={openStory} highlightedId={highlightedStoryId} />
          )}
        </>
      )}
    </div>
  );
};

export default StoryLibrary;
