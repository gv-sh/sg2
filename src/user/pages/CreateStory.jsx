// Create Story: pick when the world is, then build it layer by layer.
// Year in the title (with the Archive's timeline), layers on the left, a few of the
// chosen layer's building blocks in the middle, and "Your world" on the right: a
// short list of picks, one open at a time. It opens with a world already rolled.
// How the story is told sits in the bottom bar, above Generate.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Monitor } from 'lucide-react';
import { useIsPhone } from '../../shared/lib/useIsPhone.js';
import { fetchCategories, fetchAllParameters, fetchArchiveIndex } from '../services/api';
import { Alert, AlertDescription } from '../../shared/components/ui/alert.tsx';
import DensityTimeline from '../../shared/components/user/archive/DensityTimeline.jsx';
import { THEME_COLOURS } from '../../shared/components/user/archive/DecadeMenu.jsx';
import { useDarkMode } from '../../shared/components/user/archive/ArchiveCone.jsx';
import { START_YEAR, END_YEAR, yearToT, tToYear, decadeOf } from '../../shared/components/user/archive/timeline.js';
import BlockCard, { Pills, Picked } from './create/BlockCard.jsx';
import WordSlider from './create/WordSlider.jsx';
import SimpleDeck from './create/SimpleDeck.jsx';
import { ChevronDown, ChevronUp } from 'lucide-react';
import {
  sortLayers, TELLING_ID, LAYER_THEME, NEUTRAL_DOT, layerLine, blockLine,
  defaultValue, randomValue, valueWord, sample, sliderWords
} from './create/blocks.js';

/** How many building blocks a world holds */
const MAX_BLOCKS = 6;
/** Building blocks shown for a layer before "More in …" */
const SHOWN = 7;
/** Of the Narrative Style blocks, the ones offered under "How it's told" (matched by the end of the id) */
const TELLING = ['tone-mood', 'point-of-view', 'ethos'];
const SCRATCH_KEY = 'specgen-start-from-scratch';

const randomYear = () => START_YEAR + 1 + Math.floor(Math.random() * (END_YEAR - START_YEAR));
const YEAR_KEY = 'specgen-draft-year';
const MODE_KEY = 'specgen-create-mode';

const Dice = (props) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" /><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
  </svg>
);

const RollButton = ({ onClick, big = false, label = 'Roll again' }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg border border-primary font-bold text-primary transition-colors hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${big ? 'h-12 px-5 text-base' : 'h-10 px-4 text-[15px]'}`}
  >
    <Dice />{label}
  </button>
);

// ---------- Title: "Make a future in 2085" with the timeline ----------
const YearTitle = ({ year, setYear, archive, onShowTour, mode, setMode }) => {
  const decade = decadeOf(year);
  const inDecade = archive.filter((s) => s.year >= decade && s.year < decade + 10).length;
  const away = year - START_YEAR;
  return (
    <section className="flex shrink-0 flex-col gap-3 border-b py-4 md:flex-row md:items-center md:gap-6 xl:gap-10">
      {/* A fixed width, so the timeline beside it doesn't stretch as the text changes */}
      <div className="min-w-0 shrink-0 md:w-[310px] xl:w-[400px]">
        <h1 className="m-0 text-3xl font-extrabold leading-none tracking-tight md:text-[28px] xl:text-[34px]">
          Make a future in <span className="tabular-nums text-primary">{year}</span>
        </h1>
        <div className="mt-2 truncate text-[13px] tabular-nums text-muted-foreground">
          <span className="text-foreground">{away <= 0 ? 'This year' : `${away} ${away === 1 ? 'year' : 'years'} from now`}</span>
          {inDecade > 0 && (
            <>
              {' · '}
              <Link to={`/library?view=grid&decade=${decade}`} className="text-muted-foreground no-underline hover:text-foreground">
                {inDecade} {inDecade === 1 ? 'future' : 'futures'} already imagined in the {decade}s <span className="text-primary">&rarr;</span>
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="md:flex-1" data-tour="year-timeline">
      <DensityTimeline
        stories={archive}
        position={yearToT(year)}
        litDecade={decade}
        valueText={String(year)}
        onScrub={(t) => setYear(Math.max(START_YEAR, tToYear(t)))}
        onStep={(d) => setYear((y) => (d === 'home' ? START_YEAR : d === 'end' ? END_YEAR : Math.min(END_YEAR, Math.max(START_YEAR, y + d))))}
        compact
      />
      </div>
      <div className="hidden shrink-0 items-center rounded-full border p-[3px] text-[13px] md:inline-flex" role="radiogroup" aria-label="Create mode" data-tour="mode-switch">
        {[['simple', 'Simple'], ['advanced', 'Advanced']].map(([id, name]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mode === id}
            onClick={() => setMode(id)}
            className={`h-[30px] rounded-full px-3.5 transition-colors ${mode === id ? 'bg-foreground font-semibold text-background' : 'text-muted-foreground hover:text-foreground'}`}
          >
            {name}
          </button>
        ))}
      </div>
      <button
        type="button"
        onClick={onShowTour}
        className="hidden h-9 shrink-0 items-center rounded-full border px-4 text-[13px] text-foreground/80 hover:border-foreground/50 md:inline-flex"
      >
        Take the tour
      </button>
    </section>
  );
};

// ---------- Left: layers ----------
const LayerItem = ({ layer, dot, picked, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`-mx-2.5 mb-0.5 block w-[calc(100%+1.25rem)] rounded-lg px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? 'bg-foreground/[0.06]' : 'hover:bg-foreground/[0.03]'}`}
  >
    <span className="flex items-center gap-2.5">
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
      <span className={`flex-1 text-[15px] ${active ? 'font-bold text-foreground' : 'font-medium text-foreground/80'}`}>{layer.name}</span>
      {picked > 0 && <span className="text-xs text-primary">{picked}</span>}
    </span>
    {active && <span className="mt-1 block pl-[18px] text-xs leading-snug text-muted-foreground">{layerLine(layer)}</span>}
  </button>
);

// ---------- Middle: building blocks of the chosen layer ----------
const BlockItem = ({ param, added, full, onToggle }) => (
  <div className="flex items-center gap-3 border-b py-3">
    <button type="button" onClick={onToggle} disabled={!added && full} className="flex-1 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed">
      <span className={`block text-[15px] font-semibold ${added ? 'text-foreground' : 'text-foreground/85'}`}>{param.name}</span>
      <span className="mt-0.5 block text-[13px] leading-snug text-muted-foreground">{blockLine(param)}</span>
    </button>
    {added ? (
      <button type="button" onClick={onToggle} className="shrink-0 text-xs text-primary" title="Remove from your world">&#10003; Added</button>
    ) : (
      <button
        type="button"
        onClick={onToggle}
        disabled={full}
        title={full ? `Your world holds ${MAX_BLOCKS}. Remove one to add another.` : 'Add to your world'}
        className="inline-flex h-[26px] w-[26px] shrink-0 items-center justify-center rounded-full border text-base text-foreground/80 hover:border-foreground/50 disabled:opacity-30"
        aria-label={`Add ${param.name}`}
      >
        +
      </button>
    )}
  </div>
);

// ---------- Right, empty: how to start ----------
const Stack = () => (
  <svg width="120" height="96" viewBox="0 0 120 96" fill="none" aria-hidden="true">
    <path d="M60 70 L110 52 L60 34 L10 52 Z" stroke={THEME_COLOURS.dark.planet} strokeWidth="2" fill="rgba(95,179,107,0.12)" />
    <path d="M60 56 L110 38 L60 20 L10 38 Z" stroke={THEME_COLOURS.dark.people} strokeWidth="2" fill="rgba(224,122,82,0.10)" strokeDasharray="5 5" />
    <path d="M60 42 L110 24 L60 6 L10 24 Z" stroke={THEME_COLOURS.dark.technology} strokeWidth="2" fill="rgba(90,141,232,0.08)" strokeDasharray="5 5" />
  </svg>
);
const Step = ({ n, title, children }) => (
  <div className="flex items-start gap-3.5 text-left">
    <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-primary text-sm font-bold text-primary">{n}</span>
    <span>
      <span className="block text-[15px] font-semibold">{title}</span>
      <span className="block text-[13px] text-muted-foreground">{children}</span>
    </span>
  </div>
);
const EmptyWorld = ({ year, firstLayer, onSurprise }) => (
  <div className="flex min-h-[420px] flex-col items-center justify-center gap-5 rounded-2xl border border-dashed px-6 py-10 text-center md:h-full">
    <Stack />
    <h2 className="m-0 text-2xl font-extrabold tracking-tight">Your world starts here</h2>
    <div className="flex w-full max-w-sm flex-col gap-3.5">
      <Step n={1} title="Pick a year">Drag the timeline at the top. It&rsquo;s set to {year} for now.</Step>
      <Step n={2} title="Choose a layer">Start from the ground: {firstLayer} is open on the left.</Step>
      <Step n={3} title="Add building blocks">Up to six. Each one shows what it means.</Step>
    </div>
    <div className="flex w-full max-w-sm items-center gap-3.5 text-xs uppercase tracking-[0.14em] text-muted-foreground">
      <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
    </div>
    <div className="flex flex-col items-center gap-2.5">
      <RollButton onClick={onSurprise} big label="Surprise me" />
      <span className="max-w-xs text-[13px] text-muted-foreground">We&rsquo;ll pick a year and a few building blocks. You can change any of them after.</span>
    </div>
  </div>
);

const CreateStoryPage = ({ selectedParameters, setSelectedParameters, onNavigateToGenerate, onShowTour }) => {
  const dark = useDarkMode();
  const colours = dark ? THEME_COLOURS.dark : THEME_COLOURS.light;
  const [layers, setLayers] = useState([]);
  const [params, setParams] = useState([]);
  const [archive, setArchive] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [moreIn, setMoreIn] = useState({});
  const [openId, setOpenId] = useState(null);
  const [rolled, setRolled] = useState(false);
  const [toldOpen, setToldOpen] = useState(false);
  const [error, setError] = useState(null);
  const [mode, setModeState] = useState(() => {
    try { return sessionStorage.getItem(MODE_KEY) === 'advanced' ? 'advanced' : 'simple'; } catch { return 'simple'; }
  });
  const setMode = useCallback((m) => {
    setModeState(m);
    try { sessionStorage.setItem(MODE_KEY, m); } catch { /* storage may be off */ }
  }, []);
  const [year, setYearState] = useState(() => {
    const saved = Number(sessionStorage.getItem(YEAR_KEY));
    return saved >= START_YEAR && saved <= END_YEAR ? saved : randomYear();
  });
  const setYear = useCallback((y) => {
    setYearState((prev) => {
      const next = typeof y === 'function' ? y(prev) : y;
      try { sessionStorage.setItem(YEAR_KEY, String(next)); } catch { /* storage may be off */ }
      return next;
    });
  }, []);

  useEffect(() => {
    let live = true;
    Promise.all([fetchCategories(), fetchAllParameters()])
      .then(([c, p]) => {
        if (!live) return;
        const sorted = sortLayers(c.data || []).filter((l) => l.id !== TELLING_ID);
        setLayers(sorted);
        setParams(p.data || []);
        setActiveId((id) => id || sorted[0]?.id || null);
      })
      .catch(() => live && setError('The building blocks could not be loaded. Please try again.'));
    // The timeline's density comes from the Archive; it is fine to go without it
    fetchArchiveIndex().then((a) => live && setArchive(a.stories || [])).catch(() => {});
    return () => { live = false; };
  }, []);

  const byLayer = useMemo(() => {
    const m = {};
    params.forEach((p) => { (m[p.category_id] = m[p.category_id] || []).push(p); });
    // Blocks with plain-language content first, then by name
    Object.values(m).forEach((list) => list.sort((a, b) => (b.question ? 1 : 0) - (a.question ? 1 : 0) || a.name.localeCompare(b.name)));
    return m;
  }, [params]);
  const tone = useMemo(() => (byLayer[TELLING_ID] || []).find((p) => p.id.endsWith('tone-mood')) || null, [byLayer]);
  const telling = useMemo(
    () => TELLING.map((end) => (byLayer[TELLING_ID] || []).find((p) => p.id.endsWith(end))).filter(Boolean),
    [byLayer]
  );
  const layerById = useMemo(() => Object.fromEntries(layers.map((l) => [l.id, l])), [layers]);
  const dotFor = (layerId) => (LAYER_THEME[layerId] ? colours[LAYER_THEME[layerId]] : NEUTRAL_DOT);

  const world = selectedParameters.filter((p) => p.category_id !== TELLING_ID);
  const told = selectedParameters.filter((p) => p.category_id === TELLING_ID);
  const full = world.length >= MAX_BLOCKS;
  const pickedIn = (layerId) => world.filter((p) => p.category_id === layerId).length;
  const isAdded = (id) => selectedParameters.some((p) => p.id === id);

  // A random world: one building block from each of a few layers, and a year
  const rollWorld = useCallback(() => {
    // Prefer layers and blocks that already have plain-language content, so the
    // first world a visitor sees explains itself
    const shuffle = (list) => [...list].sort(() => Math.random() - 0.5);
    const pickable = layers.filter((l) => (byLayer[l.id] || []).length);
    const hasWritten = (l) => byLayer[l.id].some((p) => p.question);
    const order = [...shuffle(pickable.filter(hasWritten)), ...shuffle(pickable.filter((l) => !hasWritten(l)))];
    const blocks = order.slice(0, Math.min(5, MAX_BLOCKS)).map((l) => {
      const list = byLayer[l.id];
      const written = list.filter((p) => p.question);
      return sample(written.length ? written : list);
    });
    setYear(randomYear());
    setSelectedParameters((prev) => [
      ...blocks.map((p) => ({ ...p, value: randomValue(p) })),
      ...prev.filter((p) => p.category_id === TELLING_ID)
    ]);
    setOpenId(null);
    setRolled(true);
    try { sessionStorage.removeItem(SCRATCH_KEY); } catch { /* ignore */ }
  }, [layers, byLayer, setYear, setSelectedParameters]);

  // Arrive to a world already made, unless the visitor chose to start from scratch
  useEffect(() => {
    if (!layers.length || !params.length) return;
    let scratch = false;
    try { scratch = sessionStorage.getItem(SCRATCH_KEY) === '1'; } catch { /* ignore */ }
    if (mode === 'advanced' && !scratch && selectedParameters.length === 0) rollWorld();
    // only once the building blocks have loaded, and only in Advanced
  }, [layers.length, params.length, mode]);

  const startFromScratch = () => {
    setSelectedParameters((prev) => prev.filter((p) => p.category_id === TELLING_ID));
    setRolled(false);
    setOpenId(null);
    try { sessionStorage.setItem(SCRATCH_KEY, '1'); } catch { /* ignore */ }
  };

  const touched = () => setRolled(false);
  const add = (param) => {
    if (full) return;
    // New blocks go to the top of the list, open, so they're in view
    setSelectedParameters((prev) => (prev.some((p) => p.id === param.id) ? prev : [{ ...param, value: defaultValue(param) }, ...prev]));
    setOpenId(param.id);
    touched();
  };
  const remove = (id) => { setSelectedParameters((prev) => prev.filter((p) => p.id !== id)); touched(); };
  const update = (id, value) => { setSelectedParameters((prev) => prev.map((p) => (p.id === id ? { ...p, value } : p))); touched(); };
  const toggle = (param) => (isAdded(param.id) ? remove(param.id) : add(param));

  // How it's told: a pick adds the block; picking it again (or nothing) leaves it to the story
  const setTold = (param, value) => {
    setSelectedParameters((prev) => {
      const rest = prev.filter((p) => p.id !== param.id);
      return value === null || value === undefined ? rest : [...rest, { ...param, value }];
    });
  };
  const toldValue = (param) => told.find((p) => p.id === param.id)?.value ?? null;
  const toldLine = told.length
    ? telling.filter((p) => toldValue(p) !== null).map((p) => valueWord({ ...p, value: toldValue(p) })).join(' · ')
    : '';

  const activeLayer = layerById[activeId];
  const activeBlocks = byLayer[activeId] || [];
  const showAll = !!moreIn[activeId];
  const visibleBlocks = showAll ? activeBlocks : activeBlocks.slice(0, SHOWN);

  if (error) {
    return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto md:overflow-hidden">
      <YearTitle year={year} setYear={setYear} archive={archive} onShowTour={onShowTour} mode={mode} setMode={setMode} />

      {mode === 'simple' ? (
        <div className="md:min-h-0 md:flex-1 md:overflow-y-auto">
          <SimpleDeck
            layers={layers}
            byLayer={byLayer}
            tone={tone}
            dotFor={dotFor}
            onSelection={setSelectedParameters}
            onWrite={() => onNavigateToGenerate(year)}
            year={year}
          />
        </div>
      ) : (
      <div className="grid grid-cols-1 md:min-h-0 md:flex-1 md:grid-cols-[15rem_18rem_1fr] lg:grid-cols-[16rem_19rem_1fr]">
        {/* Layers */}
        <div className="border-b py-5 md:min-h-0 md:overflow-y-auto md:border-b-0 md:pr-6" data-tour="categories-panel">
          <h2 className="m-0 mb-3 text-[13px] font-semibold leading-5">Layers</h2>
          {layers.map((l) => (
            <LayerItem key={l.id} layer={l} dot={dotFor(l.id)} picked={pickedIn(l.id)} active={l.id === activeId} onClick={() => setActiveId(l.id)} />
          ))}
        </div>

        {/* A few building blocks of the chosen layer, then the rest */}
        <div className="max-h-[60vh] overflow-y-auto border-b py-5 md:max-h-none md:min-h-0 md:border-b-0 md:border-l md:border-r md:px-6" data-tour="parameters-panel">
          {activeLayer && (
            <>
              <h2 className="m-0 text-[13px] font-semibold leading-5">{activeLayer.name}</h2>
              <div className="mb-2 mt-1 text-xs text-muted-foreground">
                {activeBlocks.length > SHOWN && !showAll ? 'Start with these. There are more below.' : 'Add the ones that matter in your world.'}
              </div>
              {visibleBlocks.map((p) => (
                <BlockItem key={p.id} param={p} added={isAdded(p.id)} full={full} onToggle={() => toggle(p)} />
              ))}
              {activeBlocks.length > SHOWN && (
                <button
                  type="button"
                  onClick={() => setMoreIn((m) => ({ ...m, [activeId]: !showAll }))}
                  className="mt-4 inline-flex items-center gap-1 text-sm text-primary hover:underline"
                >
                  {showAll ? 'Fewer' : `More in ${activeLayer.name} (${activeBlocks.length - SHOWN})`}
                  {showAll ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>
              )}
            </>
          )}
        </div>

        {/* Your world */}
        <div className="flex flex-col py-5 md:min-h-0 md:pl-6" data-tour="selected-parameters-panel">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="m-0 text-[13px] font-semibold leading-5">Your world</h2>
            <span className={`text-xs ${full ? 'text-primary' : 'text-muted-foreground'}`}>
              {world.length ? `${world.length} of ${MAX_BLOCKS} building blocks` : 'Nothing yet'}
            </span>
          </div>
          <div className="md:min-h-0 md:flex-1 md:overflow-y-auto">
            {world.length === 0 ? (
              <EmptyWorld year={year} firstLayer={layers[0]?.name || 'Environment'} onSurprise={rollWorld} />
            ) : (
              <>
                <div className="mb-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-[10px] bg-primary/[0.07] px-3.5 py-2.5 text-[13px]">
                  <span className="flex-1 text-foreground/80">
                    {rolled ? 'We started you off with a world. Change anything you like.' : full ? `Your world holds ${MAX_BLOCKS}. Remove one to add another.` : 'Add, change or remove building blocks.'}
                  </span>
                  <button type="button" onClick={rollWorld} className="inline-flex items-center gap-1.5 text-primary hover:underline">
                    <Dice width="14" height="14" />Roll again
                  </button>
                  <button type="button" onClick={startFromScratch} className="text-muted-foreground hover:text-foreground">Start from scratch</button>
                </div>
                {world.map((p) => (
                  <BlockCard
                    key={p.id}
                    param={p}
                    layerName={layerById[p.category_id]?.name || ''}
                    dot={dotFor(p.category_id)}
                    open={openId === p.id}
                    onToggle={() => setOpenId((id) => (id === p.id ? null : p.id))}
                    onChange={update}
                    onRemove={remove}
                  />
                ))}
              </>
            )}
          </div>

          {/* How it's told, and Generate */}
          <div className="sticky bottom-0 mt-3 flex shrink-0 flex-col gap-3.5 rounded-[14px] border bg-card px-5 py-4">
            {toldOpen && telling.length > 0 && (
              <>
                <div className="flex flex-col gap-3.5">
                  {telling.map((p) => {
                    const v = toldValue(p);
                    const words = sliderWords(p);
                    return (
                      <div key={p.id} className="flex flex-col gap-1.5 sm:flex-row sm:gap-3">
                        <span className="w-28 shrink-0 pt-2 text-xs uppercase tracking-[0.1em] text-muted-foreground">{p.name}</span>
                        <div className="min-w-0 flex-1 space-y-1.5">
                          {p.type === 'range' && words.length ? (
                            <div className="max-w-md">
                              <WordSlider param={p} words={words} value={v ?? defaultValue(p)} unset={v === null} onChange={(nv) => setTold(p, nv)} />
                            </div>
                          ) : (
                            <Pills param={p} value={v} onChange={(nv) => setTold(p, nv)} small allowNone />
                          )}
                          {v !== null && <Picked param={{ ...p, value: v }} />}
                        </div>
                      </div>
                    );
                  })}
                  <div className="text-xs text-muted-foreground sm:pl-[7.75rem]">Leave any of these and the story picks what fits your world.</div>
                </div>
                <div className="h-px bg-border" />
              </>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {telling.length > 0 && (
                <button
                  type="button"
                  onClick={() => setToldOpen((o) => !o)}
                  aria-expanded={toldOpen}
                  className={`flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[10px] border px-3.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${toldOpen ? 'bg-foreground/[0.06]' : 'bg-foreground/[0.03] hover:bg-foreground/[0.05]'}`}
                >
                  <span className="shrink-0 text-xs uppercase tracking-[0.12em] text-muted-foreground">How it&rsquo;s told</span>
                  <span className={`min-w-0 flex-1 truncate text-sm ${toldLine ? 'text-foreground' : 'text-muted-foreground'}`}>{toldLine || 'The story will decide'}</span>
                  {toldOpen ? <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground" /> : <ChevronUp className="h-4 w-4 shrink-0 text-muted-foreground" />}
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigateToGenerate(year)}
                disabled={!world.length}
                data-tour="generate-button"
                className="inline-flex h-11 shrink-0 items-center justify-center rounded-[10px] bg-primary px-5 text-[15px] font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                Generate story
              </button>
            </div>
          </div>
        </div>
      </div>
      )}
    </div>
  );
};

/** On a phone: making a future needs a bigger screen */
const NeedsBiggerScreen = () => {
  const navigate = useNavigate();
  return (
    <div className="flex h-full flex-col px-6 pt-16 pb-10">
      <Monitor className="h-14 w-14 text-primary" strokeWidth={1.75} aria-hidden="true" />
      <h1 className="m-0 mt-6 text-[34px] font-bold leading-[1.1] tracking-tight">Making a future needs a bigger screen</h1>
      <div className="mt-4 text-[17px] leading-relaxed text-foreground/80">
        There are a lot of choices to make. Open <b className="text-foreground">futuresofhope.org</b> on a computer, or find the kiosk.
      </div>
      <div className="mt-auto flex flex-col gap-3">
        <button
          type="button"
          onClick={() => navigate('/', { state: { land: true } })}
          className="h-[54px] rounded-[10px] bg-primary text-[17px] font-semibold text-primary-foreground"
        >
          Land in a future instead
        </button>
        <Link to="/library" className="flex h-[54px] items-center justify-center rounded-[10px] border border-border text-[17px] font-semibold">
          Explore the archive
        </Link>
      </div>
    </div>
  );
};

const CreateStory = (props) => {
  const phone = useIsPhone();
  return phone ? <NeedsBiggerScreen /> : <CreateStoryPage {...props} />;
};

export default CreateStory;
