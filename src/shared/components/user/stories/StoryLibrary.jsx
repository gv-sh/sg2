// The Archive page: every story as a cone of futures (default) or a grid with rhythm.
// Both views share the five broad themes. The cone travels a timeline from now to 2100;
// the grid picks a decade from a list.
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
import ArchivePhone from '../archive/ArchivePhone.jsx';
import { useIsPhone } from '../../../lib/useIsPhone.js';
import { ThemeChips } from '../archive/ArchiveFilters.jsx';
import GridConsole from '../archive/GridConsole.jsx';
import { inDecade } from '../archive/DecadeMenu.jsx';
import PageHeader from '../layout/PageHeader.jsx';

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
        className={`flex h-9 items-center gap-2 rounded-full px-4 text-[14px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? 'bg-primary font-semibold text-primary-foreground' : 'text-foreground/75 hover:text-foreground'}`}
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

const countLine = (total) => (typeof total === 'number' && total > 0
  ? <><span className="font-semibold text-primary">{total.toLocaleString('en-IN')}</span> {total === 1 ? 'future' : 'futures'} so far</>
  : 'Futures so far');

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
  const phone = useIsPhone();
  const dark = useDarkMode();
  const canCone = coneAvailable && !coneFailed && wide;
  const view = canCone && params.get('view') !== 'grid' ? 'cone' : 'grid';
  const themeIds = useMemo(() => (index?.themes || []).map((t) => t.id), [index]);
  const theme = themeIds.includes(params.get('theme')) ? params.get('theme') : 'all';
  const decadeParam = Number(params.get('decade'));
  const decade = params.get('decade') === 'reached' ? 'reached' : Number.isFinite(decadeParam) && decadeParam > 0 ? decadeParam : 'all';

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => {
      if (v === null || v === 'all' || (k === 'view' && v === 'cone')) next.delete(k);
      else next.set(k, String(v));
    });
    setParams(next, { replace: true });
  };

  const stories = useMemo(() => index?.stories || [], [index]);

  const gridStories = useMemo(() => stories.filter((s) => {
    if (theme !== 'all' && !(s.themes || []).includes(theme)) return false;
    if (!inDecade(s, decade)) return false;
    return true;
  }), [stories, theme, decade]);

  // The cone reports the decade it is in, so switching to the grid keeps it.
  // Read the address fresh each time, since the cone holds on to this callback.
  const paramsRef = React.useRef(params);
  paramsRef.current = params;
  const onConeDecade = useCallback((d) => {
    const next = new URLSearchParams(paramsRef.current);
    const cur = next.get('decade');
    if (d === null) { if (cur === null) return; next.delete('decade'); }
    else { if (cur === String(d)) return; next.set('decade', String(d)); }
    setParams(next, { replace: true });
  }, [setParams]);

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
    return <div className="w-full pb-20"><PageHeader title="An Archive of Futures" line={countLine(0)} /><div className="px-6"><EmptyLibrary onCreateNew={onCreateNew} /></div></div>;
  }

  // Phone: a photo-gallery mosaic you scroll through time
  if (phone) {
    return (
      <ArchivePhone
        stories={stories}
        themes={themes}
        theme={theme}
        onTheme={(t) => update({ theme: t })}
        total={total}
        onOpen={openStory}
        status={status}
      />
    );
  }

  if (view === 'cone') {
    return (
      // 96px = the 56px menu and the 40px footer
      <section className="relative h-[100svh] min-h-[520px] w-full overflow-hidden bg-background md:h-[calc(100svh-96px)]" aria-label="Archive cone">
        {index ? (
          <ArchiveCone
            stories={stories}
            activeTheme={theme}
            onOpen={openStory}
            onFail={() => setConeFailed(true)}
            dark={dark}
            initialDecade={typeof decade === 'number' ? decade : null}
            onDecadeChange={onConeDecade}
            className="absolute inset-0"
          >
            <ThemeChips themes={themes} active={theme} onChange={(t) => update({ theme: t })} total={total} size="sm" />
          </ArchiveCone>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-6">
            <div className="w-full max-w-md">{status}</div>
          </div>
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 [&>div>*]:pointer-events-auto">
          <PageHeader
            title="An Archive of Futures"
            line={countLine(total)}
            actions={<ViewSwitch view={view} onChange={(v) => update({ view: v })} coneAvailable={canCone} />}
          />
        </div>
        <p className="sr-only">
          The cone is a visual map of the archive. Switch to Grid for a list of every story you can browse with the keyboard.
        </p>
      </section>
    );
  }

  return (
    <div className="w-full pb-16">
      {!index && (
        <PageHeader
          title="An Archive of Futures"
          line={countLine(total)}
          actions={<ViewSwitch view={view} onChange={(v) => update({ view: v })} coneAvailable={canCone} />}
        />
      )}
      {/* The console sits at the top and keeps the room it needs above the cards */}
      {index && (
        <GridConsole
          stories={stories}
          decade={decade}
          theme={theme}
          onDecade={(d) => update({ decade: d })}
          dark={dark}
          header={(
            <PageHeader
              title="An Archive of Futures"
              line={countLine(total)}
              actions={<ViewSwitch view={view} onChange={(v) => update({ view: v })} coneAvailable={canCone} />}
            />
          )}
        >
          <ThemeChips themes={themes} active={theme} onChange={(t) => update({ theme: t })} total={total} size="sm" scroll />
        </GridConsole>
      )}
      <div className="px-5 md:px-8">
        {status}
        {index && (gridStories.length === 0 ? (
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <p className="text-lg text-muted-foreground">No futures match these filters yet.</p>
            <Button variant="outline" onClick={() => update({ theme: 'all', decade: 'all' })}>Show all futures</Button>
          </div>
        ) : (
          <ArchiveGrid stories={gridStories} onOpen={openStory} highlightedId={highlightedStoryId} />
        ))}
      </div>
    </div>
  );
};

export default StoryLibrary;
