// Create Story: pick when the world is, then build it layer by layer.
// Year in the title (with the Archive's timeline), layers on the left, the chosen
// layer's building blocks in the middle, and "Your world" on the right.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchCategories, fetchAllParameters, fetchArchiveIndex } from '../services/api';
import { Alert, AlertDescription } from '../../shared/components/ui/alert.tsx';
import DensityTimeline from '../../shared/components/user/archive/DensityTimeline.jsx';
import { THEME_COLOURS } from '../../shared/components/user/archive/DecadeMenu.jsx';
import { useDarkMode } from '../../shared/components/user/archive/ArchiveCone.jsx';
import { START_YEAR, END_YEAR, yearToT, tToYear, decadeOf } from '../../shared/components/user/archive/timeline.js';
import BlockCard from './create/BlockCard.jsx';
import {
  sortLayers, TELLING_ID, LAYER_THEME, NEUTRAL_DOT, layerLine, blockLine,
  defaultValue, randomValue, valueWord, sample
} from './create/blocks.js';

const randomYear = () => START_YEAR + 1 + Math.floor(Math.random() * (END_YEAR - START_YEAR));
const YEAR_KEY = 'specgen-draft-year';

const Dice = (props) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
    <rect x="3" y="3" width="18" height="18" rx="4" />
    <circle cx="8.5" cy="8.5" r="1.2" fill="currentColor" /><circle cx="15.5" cy="15.5" r="1.2" fill="currentColor" />
    <circle cx="15.5" cy="8.5" r="1.2" fill="currentColor" /><circle cx="8.5" cy="15.5" r="1.2" fill="currentColor" />
    <circle cx="12" cy="12" r="1.2" fill="currentColor" />
  </svg>
);

const SurpriseButton = ({ onClick, big = false }) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex shrink-0 items-center gap-2.5 rounded-lg border border-primary font-bold text-primary transition-colors hover:bg-primary/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${big ? 'h-12 px-5 text-base' : 'h-10 px-4 text-[15px]'}`}
  >
    <Dice />Surprise me
  </button>
);

// ---------- Title: "Make a future in 2085" with the timeline ----------
const YearTitle = ({ year, setYear, archive, onShowTour }) => {
  const decade = decadeOf(year);
  const inDecade = archive.filter((s) => s.year >= decade && s.year < decade + 10).length;
  const away = year - START_YEAR;
  return (
    <section className="flex shrink-0 flex-col gap-3 border-b py-4 md:flex-row md:items-center md:gap-10">
      <div className="shrink-0">
        <h1 className="m-0 text-3xl font-extrabold leading-none tracking-tight md:text-[34px]">
          Make a future in <span className="text-primary">{year}</span>
        </h1>
        <div className="mt-2 text-[13px] text-muted-foreground">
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
      <DensityTimeline
        stories={archive}
        position={yearToT(year)}
        litDecade={decade}
        valueText={String(year)}
        onScrub={(t) => setYear(Math.max(START_YEAR, tToYear(t)))}
        onStep={(d) => setYear((y) => (d === 'home' ? START_YEAR : d === 'end' ? END_YEAR : Math.min(END_YEAR, Math.max(START_YEAR, y + d))))}
        compact
        className="md:flex-1"
      />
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
const LayerItem = ({ layer, dot, picked, total, active, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-pressed={active}
    className={`mb-1.5 w-full rounded-lg border px-2.5 py-2 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${active ? 'border-primary bg-primary/10' : 'hover:border-foreground/30'}`}
  >
    <span className="flex items-center gap-2.5">
      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot }} />
      <span className={`flex-1 text-sm ${active ? 'font-bold' : 'font-semibold'}`}>{layer.name}</span>
      <span className={`text-xs ${picked ? 'text-primary' : 'text-muted-foreground'}`}>{picked ? `${picked} of ${total}` : total}</span>
    </span>
    <span className="mt-0.5 block pl-5 text-xs leading-snug text-muted-foreground">{layerLine(layer)}</span>
  </button>
);

// ---------- Middle: building blocks of the chosen layer ----------
const BlockItem = ({ param, added, onToggle }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-pressed={added}
    className={`mb-1.5 flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${added ? 'border-primary bg-primary/10' : 'hover:border-foreground/30'}`}
  >
    <span className="flex-1">
      <span className="block text-sm font-semibold">{param.name}</span>
      <span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{blockLine(param)}</span>
    </span>
    {added ? (
      <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 text-[11px] font-semibold text-primary-foreground">Added</span>
    ) : (
      <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-base text-foreground/80" aria-hidden="true">+</span>
    )}
  </button>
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
      <Step n={3} title="Add building blocks">Four to eight is a good start. Each one shows what it means.</Step>
    </div>
    <div className="flex w-full max-w-sm items-center gap-3.5 text-xs uppercase tracking-[0.14em] text-muted-foreground">
      <span className="h-px flex-1 bg-border" />or<span className="h-px flex-1 bg-border" />
    </div>
    <div className="flex flex-col items-center gap-2.5">
      <SurpriseButton onClick={onSurprise} big />
      <span className="max-w-xs text-[13px] text-muted-foreground">We&rsquo;ll pick a year and a few building blocks. You can change any of them after.</span>
    </div>
  </div>
);

const CreateStory = ({ selectedParameters, setSelectedParameters, onNavigateToGenerate, onShowTour }) => {
  const dark = useDarkMode();
  const colours = dark ? THEME_COLOURS.dark : THEME_COLOURS.light;
  const [layers, setLayers] = useState([]);
  const [params, setParams] = useState([]);
  const [archive, setArchive] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [error, setError] = useState(null);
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
        const sorted = sortLayers(c.data || []);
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
    return m;
  }, [params]);
  const layerById = useMemo(() => Object.fromEntries(layers.map((l) => [l.id, l])), [layers]);
  const dotFor = (layerId) => (LAYER_THEME[layerId] ? colours[LAYER_THEME[layerId]] : NEUTRAL_DOT);
  const pickedIn = (layerId) => selectedParameters.filter((p) => p.category_id === layerId).length;
  const isAdded = (id) => selectedParameters.some((p) => p.id === id);

  const add = (param, value = defaultValue(param)) => setSelectedParameters((prev) => (prev.some((p) => p.id === param.id) ? prev : [...prev, { ...param, value }]));
  const remove = (id) => setSelectedParameters((prev) => prev.filter((p) => p.id !== id));
  const update = (id, value) => setSelectedParameters((prev) => prev.map((p) => (p.id === id ? { ...p, value } : p)));
  const toggle = (param) => (isAdded(param.id) ? remove(param.id) : add(param));

  // Surprise me: with nothing picked, roll a whole world and a year. Otherwise fill
  // the layers that have nothing yet and keep what's there. If every layer already
  // has something, roll new values for everything picked.
  const surprise = () => {
    const pickable = layers.filter((l) => (byLayer[l.id] || []).length);
    if (!selectedParameters.length) {
      setYear(randomYear());
      const chosen = [];
      pickable.forEach((l) => { chosen.push(sample(byLayer[l.id])); });
      const world = pickable.filter((l) => l.id !== TELLING_ID);
      if (world.length) {
        const extra = sample(byLayer[sample(world).id]);
        if (!chosen.some((p) => p.id === extra.id)) chosen.push(extra);
      }
      setSelectedParameters(chosen.map((p) => ({ ...p, value: randomValue(p) })));
      return;
    }
    const empty = pickable.filter((l) => !pickedIn(l.id));
    if (empty.length) {
      setSelectedParameters((prev) => [...prev, ...empty.map((l) => { const p = sample(byLayer[l.id]); return { ...p, value: randomValue(p) }; })]);
    } else {
      setSelectedParameters((prev) => prev.map((p) => ({ ...p, value: randomValue(p) })));
    }
  };

  const activeLayer = layerById[activeId];
  const world = layers.filter((l) => l.id !== TELLING_ID);
  const telling = layers.filter((l) => l.id === TELLING_ID);
  const summary = selectedParameters.map((p) => `${p.name}: ${valueWord(p)}`).join(' · ');

  if (error) {
    return <div className="p-6"><Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert></div>;
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-y-auto md:overflow-hidden">
      <YearTitle year={year} setYear={setYear} archive={archive} onShowTour={onShowTour} />

      <div className="grid grid-cols-1 md:min-h-0 md:flex-1 md:grid-cols-[16rem_17rem_1fr] lg:grid-cols-[17rem_18rem_1fr]">
        {/* Layers */}
        <div className="border-b py-4 md:min-h-0 md:overflow-y-auto md:border-b-0 md:border-r md:pr-4" data-tour="categories-panel">
          <h2 className="m-0 text-[13px] font-semibold leading-5">Layers</h2>
          <div className="mb-3.5 mt-1 text-xs text-muted-foreground">A world is built in layers.</div>
          {world.map((l) => (
            <LayerItem key={l.id} layer={l} dot={dotFor(l.id)} picked={pickedIn(l.id)} total={(byLayer[l.id] || []).length} active={l.id === activeId} onClick={() => setActiveId(l.id)} />
          ))}
          {telling.length > 0 && (
            <>
              <div className="mb-2 mt-4 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">How it&rsquo;s told</div>
              {telling.map((l) => (
                <LayerItem key={l.id} layer={l} dot={dotFor(l.id)} picked={pickedIn(l.id)} total={(byLayer[l.id] || []).length} active={l.id === activeId} onClick={() => setActiveId(l.id)} />
              ))}
            </>
          )}
        </div>

        {/* Building blocks */}
        <div className="max-h-[60vh] overflow-y-auto border-b py-4 md:max-h-none md:min-h-0 md:border-b-0 md:border-r md:px-4" data-tour="parameters-panel">
          {activeLayer && (
            <>
              <h2 className="m-0 text-[13px] font-semibold leading-5">Building blocks of {activeLayer.name}</h2>
              <div className="mb-3.5 mt-1 text-xs text-muted-foreground">Add the ones that matter in your world.</div>
              {(byLayer[activeLayer.id] || []).map((p) => (
                <BlockItem key={p.id} param={p} added={isAdded(p.id)} onToggle={() => toggle(p)} />
              ))}
            </>
          )}
        </div>

        {/* Your world */}
        <div className="flex flex-col py-4 md:min-h-0 md:pl-4" data-tour="selected-parameters-panel">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="m-0 text-[13px] font-semibold leading-5">Your world</h2>
            <span className="text-xs text-muted-foreground">
              {selectedParameters.length ? `${selectedParameters.length} building ${selectedParameters.length === 1 ? 'block' : 'blocks'}` : 'Nothing yet'}
            </span>
          </div>
          <div className="md:min-h-0 md:flex-1 md:overflow-y-auto">
            {selectedParameters.length === 0 ? (
              <EmptyWorld year={year} firstLayer={layers[0]?.name || 'Environment'} onSurprise={surprise} />
            ) : (
              <div className="columns-1 gap-4 xl:columns-2">
                {selectedParameters.map((p) => (
                  <BlockCard
                    key={p.id}
                    param={p}
                    layerName={layerById[p.category_id]?.name || ''}
                    dot={dotFor(p.category_id)}
                    onChange={update}
                    onRemove={remove}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Your world so far, Surprise me, Generate */}
          <div className="sticky bottom-0 mt-3 flex shrink-0 flex-col gap-3 rounded-xl border bg-card px-4 py-3 sm:flex-row sm:items-center sm:gap-3.5 sm:px-5">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Your world so far</div>
              <div className={`mt-1 line-clamp-2 text-sm leading-snug ${selectedParameters.length ? 'text-foreground' : 'text-muted-foreground'}`}>
                {selectedParameters.length ? `In ${year}: ${summary}` : 'Pick a few building blocks and your world will take shape here.'}
              </div>
            </div>
            {selectedParameters.length > 0 && <SurpriseButton onClick={surprise} />}
            <button
              type="button"
              onClick={() => onNavigateToGenerate(year)}
              disabled={!selectedParameters.length}
              data-tour="generate-button"
              className="inline-flex h-10 shrink-0 items-center justify-center rounded-lg bg-primary px-5 text-[15px] font-bold text-primary-foreground transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
            >
              Generate story
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default CreateStory;
