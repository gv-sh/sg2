// Simple mode of Create Story: build a world from a table of picture cards.
//
// Six cards are dealt face up, one per layer, laid out as a table (three across). Each
// card is one building block: its question over a small scene drawn in code (scenes.js).
// Tap a card and it opens larger in place. Tap an answer, or set the slider, and it is
// kept: the meaning shows, the scene moves to the answer, and the next unanswered card
// opens. Shuffle (top right) deals another card from the same layer; the question
// arrives like the phone home page's quantum odometer while the scene flickers through
// other futures. Up to three extra cards can be dealt. Answered cards (and how the story
// should feel) are the selected building blocks, so generation is the same as Advanced.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Plus, ChevronDown, X } from 'lucide-react';
import Scene from './Scene.jsx';
import QuantumText from './QuantumText.jsx';
import { sceneFor } from './scenes.js';
import {
  optionsOf, optionValue, sliderWords, wordValue, valueWord, valueMeaning, blockLine, sample, rangeOf, nearestWord
} from './blocks.js';

// One continuous outline for a panel that sits above a button and wraps it:
// the panel, a rounded inside corner, then a tab around the button.
// side: 'right' when the tab is at the panel's right end, 'left' when at its left end.
function useJoinedOutline(open, panelRef, wrapRef, side = 'right') {
  const [d, setD] = useState('');
  useLayoutEffect(() => {
    if (!open) { setD(''); return undefined; }
    const build = () => {
      const pn = panelRef.current, wr = wrapRef.current;
      if (!pn || !wr) return;
      const H = wr.offsetHeight, Wd = wr.offsetWidth, h = 1; // h: half the stroke
      const L = pn.offsetLeft + h, T = pn.offsetTop + h, R = pn.offsetLeft + pn.offsetWidth - h;
      const Pb = pn.offsetTop + pn.offsetHeight - h;
      const X = -8 + h, B = H + 8 - h;
      const r = 24, rb = 28, ri = 14;
      if (side === 'left') {
        const X1 = Wd + 8 - h; // tab right
        setD([
          `M${L + r},${T}H${R - r}A${r},${r} 0 0 1 ${R},${T + r}`,
          `V${Pb - r}A${r},${r} 0 0 1 ${R - r},${Pb}`,
          `H${X1 + ri}A${ri},${ri} 0 0 0 ${X1},${Pb + ri}`,
          `V${B - rb}A${rb},${rb} 0 0 1 ${X1 - rb},${B}`,
          `H${X + rb}A${rb},${rb} 0 0 1 ${X},${B - rb}V${T + r}A${r},${r} 0 0 1 ${L + r},${T}Z`,
        ].join(''));
        return;
      }
      setD([
        `M${L + r},${T}H${R - r}A${r},${r} 0 0 1 ${R},${T + r}`,
        `V${B - rb}A${rb},${rb} 0 0 1 ${R - rb},${B}`,
        `H${X + rb}A${rb},${rb} 0 0 1 ${X},${B - rb}`,
        `V${Pb + ri}A${ri},${ri} 0 0 0 ${X - ri},${Pb}`,
        `H${L + r}A${r},${r} 0 0 1 ${L},${Pb - r}V${T + r}A${r},${r} 0 0 1 ${L + r},${T}Z`,
      ].join(''));
    };
    build();
    const ro = new ResizeObserver(build);
    if (panelRef.current) ro.observe(panelRef.current);
    if (wrapRef.current) ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, [open, panelRef, wrapRef, side]);
  return d;
}

const JoinedOutline = ({ d }) => (
  <svg aria-hidden="true" className="write-panel pointer-events-none absolute left-0 top-0 h-px w-px overflow-visible">
    <path d={d} fill="hsl(var(--card))" stroke="hsl(var(--primary))" strokeWidth="2" style={{ filter: 'drop-shadow(0 20px 40px rgba(0,0,0,.5))' }} />
  </svg>
);

const SIX = 6;
const MIN_TO_WRITE = 3; // cards that must be answered before the story can be written
const MAX_EXTRA = 3;
const CELL_H = 250;
const GAP = 24;
const SHUFFLE_MS = 650;

const hasAnswers = (p) => (p.type === 'range' ? sliderWords(p).length >= 2 : (p.type === 'radio' || p.type === 'select') && optionsOf(p).length >= 2);
/** The best cards ask a plain question too */
export const isCard = (p) => !!p.question && hasAnswers(p);

/** The answers on a card, as label/value pairs (slider words become steps) */
const answersOf = (param) => {
  if (param.type === 'range') {
    const words = sliderWords(param);
    return words.map((w, i) => ({ key: w.label, label: w.label, value: wordValue(param, i, words.length), today: !!w.today }));
  }
  return optionsOf(param).map((o) => ({ key: o.id || optionValue(o), label: o.label || optionValue(o), value: optionValue(o), today: !!o.today }));
};

/** Where an answer sits from 0 to 1, for the scene. Unanswered cards show today, or the middle. */
const levelOf = (param, value) => {
  const answers = answersOf(param);
  if (!answers.length) return 0.5;
  let i = answers.findIndex((a) => a.value === value);
  if (i < 0 && param.type === 'range' && value !== null && value !== undefined) {
    const { min, max } = rangeOf(param);
    return max > min ? (Number(value) - min) / (max - min) : 0.5;
  }
  if (i < 0) i = answers.findIndex((a) => a.today);
  if (i < 0) return 0.5;
  return answers.length > 1 ? i / (answers.length - 1) : 0.5;
};

/** Which answer is picked (its position in the list), or -1 */
const idxOf = (param, value) => (value === null || value === undefined ? -1 : answersOf(param).findIndex((a) => a.value === value));

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
let uidSeq = 0;
const uid = () => `c${++uidSeq}`;
const newSeed = () => Math.floor(Math.random() * 1e9);

/** A slider for range cards: tap anywhere on it, or drag; letting go keeps the answer */
const Slider = ({ param, value, onChange, onCommit }) => {
  const answers = answersOf(param);
  const n = answers.length;
  const idx = Math.max(0, answers.findIndex((a) => a.value === value));
  const has = value !== null && value !== undefined;
  const track = useRef(null);
  const dragging = useRef(false);
  const at = (clientX) => {
    const r = track.current.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, (clientX - r.left) / r.width));
    return answers[Math.round(p * (n - 1))];
  };
  const down = (e) => {
    dragging.current = true;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    onChange(at(e.clientX).value);
  };
  const move = (e) => { if (dragging.current) onChange(at(e.clientX).value); };
  const up = (e) => { if (!dragging.current) return; dragging.current = false; onCommit(at(e.clientX).value); };
  const key = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const next = answers[Math.min(n - 1, Math.max(0, (has ? idx : Math.floor(n / 2)) + (e.key === 'ArrowRight' ? 1 : -1)))];
    onChange(next.value);
  };
  const pos = (i) => (n > 1 ? (i / (n - 1)) * 100 : 50);
  return (
    <div className="select-none">
      <div
        ref={track}
        role="slider"
        tabIndex={0}
        aria-label={param.name}
        aria-valuemin={0}
        aria-valuemax={n - 1}
        aria-valuenow={has ? idx : undefined}
        aria-valuetext={has ? answers[idx].label : 'Not set'}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onKeyDown={key}
        onKeyUp={(e) => { if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && has) onCommit(answers[idx].value, true); }}
        className="relative h-12 cursor-pointer touch-none rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <div className="absolute left-3 right-3 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-foreground/20" />
        {has && <div className="absolute left-3 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-primary transition-[width] duration-150" style={{ width: `calc((100% - 1.5rem) * ${pos(idx) / 100})` }} />}
        {answers.map((a, i) => (
          <span key={a.key} className={`absolute top-1/2 h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full ${has && i <= idx ? 'bg-primary' : 'bg-foreground/30'}`} style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${pos(i) / 100})` }} />
        ))}
        {answers.map((a, i) => a.today && (
          <span key={`t${a.key}`} className="absolute top-0 -translate-x-1/2 text-[9px] font-bold uppercase tracking-[0.1em] text-muted-foreground" style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${pos(i) / 100})` }}>today</span>
        ))}
        {has && (
          <span className="absolute top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary shadow-[0_0_0_6px_rgba(235,184,64,0.22)] transition-[left] duration-150" style={{ left: `calc(0.75rem + (100% - 1.5rem) * ${pos(idx) / 100})` }} />
        )}
      </div>
      <div className="mt-1 flex justify-between px-1 text-[11px] text-muted-foreground">
        <span>{answers[0]?.label}</span>
        {!has && <span>tap or drag</span>}
        <span>{answers[n - 1]?.label}</span>
      </div>
    </div>
  );
};

const LayerLabel = ({ name, dot }) => (
  <span className="flex min-w-0 items-center gap-1.5 truncate text-[10.5px] uppercase tracking-[0.12em] text-muted-foreground">
    <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: dot }} />{name}
  </span>
);

const fade = 'linear-gradient(180deg, hsl(var(--card) / 0.94) 0%, hsl(var(--card) / 0.25) 38%, hsl(var(--card) / 0.08) 58%, hsl(var(--card) / 0.88) 100%)';

const SimpleDeck = ({ layers, byLayer, tone, dotFor, onSelection, onWrite, year }) => {
  const [hand, setHand] = useState([]); // [{ id, layerId, param, value, seed }]
  const [open, setOpen] = useState(null); // card id
  const [flicker, setFlicker] = useState(null); // card id being shuffled
  const [mood, setMood] = useState(null);
  const [menu, setMenu] = useState(false);
  const [writing, setWriting] = useState(false); // the write panel with the mood
  const [needMore, setNeedMore] = useState(false); // the note shown when Write is pressed too early
  const needTimer = useRef(null);
  const panelRef = useRef(null);
  const writeWrapRef = useRef(null);
  const outline = useJoinedOutline(writing, panelRef, writeWrapRef);
  const menuRef = useRef(null);
  const dealWrapRef = useRef(null);
  const menuOutline = useJoinedOutline(menu, menuRef, dealWrapRef, 'left');
  const advanceTimer = useRef(null);
  const gridRef = useRef(null);
  const cellRefs = useRef({});
  const [box, setBox] = useState(null); // where the open card sits

  // A layer deals its blocks with plain questions; one with none written yet deals any
  // block with named answers
  const cardsIn = (layerId) => {
    const all = byLayer[layerId] || [];
    const written = all.filter(isCard);
    return written.length ? written : all.filter(hasAnswers);
  };
  const deckLayers = useMemo(() => layers.filter((l) => cardsIn(l.id).length).slice(0, SIX), [layers, byLayer]);
  const layerName = (id) => layers.find((l) => l.id === id)?.name || '';

  // Each layer is a shuffled deck dealt in order; every card comes up before any repeats
  const decks = useRef({});
  const drawFrom = (layerId, exclude) => {
    const all = cardsIn(layerId);
    if (!all.length) return null;
    for (let tries = 0; tries < 2; tries += 1) {
      let d = decks.current[layerId];
      if (!d || !d.length) { d = all.map((p) => p.id).sort(() => Math.random() - 0.5); decks.current[layerId] = d; }
      while (d.length) {
        const id = d.shift();
        if (!exclude.has(id)) return all.find((p) => p.id === id) || null;
      }
    }
    return null;
  };

  // Deal six face up as soon as the building blocks are here
  useEffect(() => {
    if (hand.length || !deckLayers.length) return;
    const used = new Set();
    setHand(deckLayers.map((l) => {
      const p = drawFrom(l.id, used);
      if (p) used.add(p.id);
      return p && { id: uid(), layerId: l.id, param: p, value: null, seed: newSeed() };
    }).filter(Boolean));
  }, [deckLayers.length]);

  const answered = hand.filter((c) => c.value !== null);
  const allAnswered = hand.length > 0 && answered.length === hand.length;
  const extras = Math.max(0, hand.length - deckLayers.length);
  const card = hand.find((c) => c.id === open) || null;
  const qRef = useRef(null);
  const ctrlRef = useRef(null);
  const [band, setBand] = useState({ top: 110, bottom: 160 });
  const openId = open;
  useLayoutEffect(() => {
    if (!openId) return undefined;
    const measure = () => {
      const q = qRef.current, c = ctrlRef.current;
      if (!q || !c || !c.offsetParent) return;
      const H = c.offsetParent.offsetHeight;
      setBand({ top: q.offsetTop + q.offsetHeight + 8, bottom: H - c.offsetTop + 8 });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (qRef.current) ro.observe(qRef.current);
    if (ctrlRef.current) ro.observe(ctrlRef.current);
    return () => ro.disconnect();
  }, [openId, box]);

  // The answered cards and the feel are the selected building blocks
  useEffect(() => {
    if (!hand.length) return;
    const blocks = answered.map((c) => ({ ...c.param, value: c.value }));
    onSelection(tone && mood ? [...blocks, { ...tone, value: mood }] : blocks);
  }, [hand, mood, tone]);

  useEffect(() => { if (answered.length >= MIN_TO_WRITE) setNeedMore(false); }, [answered.length]);
  useEffect(() => () => clearTimeout(needTimer.current), []);

  const cancelAdvance = () => { clearTimeout(advanceTimer.current); advanceTimer.current = null; };
  const openCard = (id) => {
    cancelAdvance(); setMenu(false); setWriting(false);
    const c = hand.find((x) => x.id === id);
    openedWith.current = c ? { id, param: c.param.id, value: c.value } : null;
    setOpen(id);
  };
  const close = () => { cancelAdvance(); setOpen(null); };
  const setValue = (id, value) => setHand((h) => h.map((c) => (c.id === id ? { ...c, value } : c)));

  // Picking an answer saves it; the card stays open until Done or close
  const keep = (id, value) => { setValue(id, value); };
  // Close (×) puts back the answer the card had when it was opened; Done keeps it
  const openedWith = useRef(null);
  const done = () => close();
  const cancel = () => {
    const c = hand.find((x) => x.id === open);
    if (c && openedWith.current && openedWith.current.id === c.id && openedWith.current.param === c.param.id) setValue(c.id, openedWith.current.value);
    close();
  };

  // Shuffle: a new card from the same layer; the scene flickers through other futures
  const shuffle = (id) => {
    cancelAdvance();
    const c = hand.find((x) => x.id === id);
    if (!c) return;
    const p = drawFrom(c.layerId, new Set(hand.map((x) => x.param.id)));
    if (!p) return;
    setHand((h) => h.map((x) => (x.id === id ? { ...x, param: p, value: null } : x)));
    setFlicker(id);
    const start = performance.now();
    const tick = setInterval(() => {
      setHand((h) => h.map((x) => (x.id === id ? { ...x, seed: newSeed() } : x)));
      if (performance.now() - start > SHUFFLE_MS) { clearInterval(tick); setFlicker(null); }
    }, 90);
  };

  const dealOne = (layerId) => {
    setMenu(false);
    if (extras >= MAX_EXTRA) return;
    const used = new Set(hand.map((c) => c.param.id));
    const options = layerId ? [layerId] : deckLayers.map((l) => l.id).filter((lid) => cardsIn(lid).some((p) => !used.has(p.id)));
    const from = layerId || (options.length ? sample(options) : null);
    const p = from && drawFrom(from, used);
    if (!p) return;
    const c = { id: uid(), layerId: from, param: p, value: null, seed: newSeed() };
    setHand((h) => [...h, c]);
    setTimeout(() => openCard(c.id), 60);
  };
  const remove = (id) => { setHand((h) => h.filter((c) => c.id !== id)); close(); };

  // Escape closes
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { close(); setMenu(false); setWriting(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
  useEffect(() => () => cancelAdvance(), []);

  // Place the open card over its cell, a little larger, kept inside the table
  useLayoutEffect(() => {
    if (!open) { setBox(null); return undefined; }
    const place = () => {
      const g = gridRef.current; const cell = cellRefs.current[open];
      if (!g || !cell) return;
      const gw = g.clientWidth;
      const w = Math.min(gw, Math.max(cell.offsetWidth + 64, 400));
      const h = Math.max(CELL_H + 170, 430);
      const left = Math.min(Math.max(cell.offsetLeft - (w - cell.offsetWidth) / 2, 0), gw - w);
      const top = Math.max(cell.offsetTop - (h - cell.offsetHeight) / 2, 0);
      setBox({ left, top, width: w, height: h });
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [open, hand.length]);

  // Bring the open card fully into view, and the write step once everything is answered
  const openRef = useRef(null);
  useEffect(() => {
    if (box && openRef.current) openRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [box && box.top, open]);

  const intro = allAnswered
    ? `Your ${year} is ready. Write it, or add another card.`
    : `Imagine you could decide how ${year} turns out. Each card is one decision.`;
  const canWrite = answered.length >= MIN_TO_WRITE;
  const count = canWrite
    ? `${answered.length} of ${hand.length || SIX} answered`
    : `${answered.length} of ${hand.length || SIX} answered · ${MIN_TO_WRITE} needed to write`;
  const tableH = (box ? Math.max(box.top + box.height, 0) : 0);

  return (
    <div className="relative pb-28 pt-5">
      {/* Top line */}
      <div className="mb-4 flex min-h-[38px] items-baseline justify-between gap-6">
        <p className="m-0 text-[17px] leading-snug text-foreground">{intro}</p>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{count}</span>
      </div>

      {/* The table */}
      <div ref={gridRef} className="relative" data-tour="simple-hand" style={{ minHeight: tableH }}>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3" style={{ gap: GAP }}>
          {hand.map((c, i) => {
            const isOpen = c.id === open;
            const done = c.value !== null;
            const p = { ...c.param, value: c.value };
            return (
              <div
                key={c.id}
                ref={(el) => { cellRefs.current[c.id] = el; }}
                className={`deal-card relative transition-opacity duration-200 ${open && !isOpen ? 'opacity-45' : ''}`}
                style={{ height: CELL_H, animationDelay: `${i * 70}ms` }}
              >
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => openCard(c.id)}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCard(c.id); } }}
                  aria-label={`${layerName(c.layerId)}: ${blockLine(c.param)}${done ? `. Answer: ${valueWord(p)}` : ''}`}
                  className={`group relative h-full w-full cursor-pointer overflow-hidden rounded-2xl border bg-card text-left transition-transform duration-200 hover:-translate-y-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${isOpen ? 'invisible' : ''}`}
                >
                  {/* the scene keeps to the middle band, clear of the question and the answer text */}
                  <div className="pointer-events-none absolute inset-x-0" style={{ top: 78, bottom: done ? 70 : 40 }}>
                    <Scene spec={sceneFor(c.param)} level={levelOf(c.param, c.value)} idx={idxOf(c.param, c.value)} n={answersOf(c.param).length} seed={c.seed} color={dotFor(c.layerId)} />
                  </div>
                  <div className="pointer-events-none absolute inset-0" style={{ background: fade }} />
                  <div className="absolute left-4 right-4 top-3.5 flex items-center justify-between gap-2">
                    <LayerLabel name={layerName(c.layerId)} dot={dotFor(c.layerId)} />
                    {!done && (
                      <button
                        type="button"
                        onClick={(e) => { e.stopPropagation(); shuffle(c.id); }}
                        aria-label={`Not this one? Shuffle for another ${layerName(c.layerId)} card`}
                        title="Not this one? Shuffle." 
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-foreground/20 bg-background/60 text-muted-foreground transition-colors hover:text-foreground"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="absolute left-4 right-4 top-12 text-[16px] font-semibold leading-snug text-foreground">
                    <QuantumText text={blockLine(c.param)} />
                  </div>
                  <div className="absolute bottom-3.5 left-4 right-4">
                    {done ? (
                      <>
                        <div className="text-[15px] font-semibold text-primary">{cap(valueWord(p))}</div>
                        {valueMeaning(p) && <div className="mt-0.5 text-[12.5px] leading-snug text-foreground/80">{valueMeaning(p)}</div>}
                      </>
                    ) : (
                      <span className="text-xs text-muted-foreground">Tap to answer</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Click outside the open card to close it */}
        {card && <div className="absolute inset-0 z-20" onClick={close} aria-hidden="true" />}

        {/* The open card, larger, over its place */}
        {card && box && (
          <div
            ref={openRef}
            className="open-card absolute z-30 overflow-hidden rounded-2xl border bg-card shadow-[0_30px_80px_rgba(0,0,0,0.6)] ring-2 ring-primary"
            style={box}
            data-tour="simple-card"
            role="dialog"
            aria-label={blockLine(card.param)}
          >
            {/* the scene fills the space between the question and the answers */}
            <div className="pointer-events-none absolute inset-x-0" style={{ top: band.top, bottom: band.bottom, WebkitMaskImage: 'linear-gradient(180deg, transparent 0, #000 18%, #000 80%, transparent 100%)', maskImage: 'linear-gradient(180deg, transparent 0, #000 18%, #000 80%, transparent 100%)' }}>
              <Scene spec={sceneFor(card.param)} level={levelOf(card.param, card.value)} idx={idxOf(card.param, card.value)} n={answersOf(card.param).length} seed={card.seed} color={dotFor(card.layerId)} />
            </div>
            <div className="absolute left-5 right-4 top-4 flex items-center justify-between gap-3">
              <LayerLabel name={layerName(card.layerId)} dot={dotFor(card.layerId)} />
              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => shuffle(card.id)}
                  disabled={flicker === card.id}
                  className="inline-flex h-9 items-center gap-1.5 rounded-full border border-foreground/25 bg-background/60 px-3.5 text-[13px] transition-colors hover:border-foreground/50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />Shuffle
                </button>
                <button
                  type="button"
                  onClick={done}
                  disabled={card.value === null}
                  className="inline-flex h-9 items-center rounded-full bg-primary px-4 text-[13px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
                >
                  Done
                </button>
                <button type="button" onClick={cancel} aria-label="Close without changing" className="flex h-9 w-9 items-center justify-center rounded-full border border-foreground/25 bg-background/60 hover:border-foreground/50">
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <h3 ref={qRef} className="absolute left-5 right-5 top-[60px] m-0 text-[24px] font-semibold leading-tight text-primary">
              <QuantumText text={blockLine(card.param)} />
              {card.param.today && (
                <span className="mt-2 flex items-start gap-2 text-[13px] font-normal leading-snug text-foreground/80">
                  <span className="mt-px shrink-0 rounded bg-foreground/80 px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.08em] text-background">Today</span>
                  <span>{card.param.today}</span>
                </span>
              )}
            </h3>
            <div ref={ctrlRef} className="absolute bottom-5 left-5 right-5">
              <div className="mb-3 min-h-[38px] text-[13.5px] leading-snug">
                {card.value !== null ? (
                  <>
                    <span className="text-lg font-semibold text-foreground">{cap(valueWord({ ...card.param, value: card.value }))}</span>
                    {valueMeaning({ ...card.param, value: card.value }) && <span className="block text-foreground/80">{valueMeaning({ ...card.param, value: card.value })}</span>}
                  </>
                ) : (
                  <span className="text-muted-foreground">{card.param.type === 'range' ? 'Slide to choose.' : 'Pick one.'}</span>
                )}
              </div>
              {card.param.type === 'range' ? (
                <Slider
                  param={card.param}
                  value={card.value}
                  onChange={(v) => { cancelAdvance(); setValue(card.id, v); }}
                  onCommit={(v) => keep(card.id, v)}
                />
              ) : (
                <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={card.param.name}>
                  {answersOf(card.param).map((a) => {
                    const on = card.value === a.value;
                    return (
                      <button
                        key={a.key}
                        type="button"
                        role="radio"
                        aria-checked={on}
                        onClick={() => keep(card.id, a.value)}
                        className={`inline-flex h-10 items-center rounded-full border px-4 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/25 bg-background/50 hover:border-foreground/50'}`}
                      >
                        {cap(a.label)}
                        {a.today && <span className={`ml-1.5 text-[9px] font-bold uppercase tracking-[0.1em] ${on ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>today</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {hand.findIndex((c) => c.id === card.id) >= deckLayers.length && (
                <button type="button" onClick={() => remove(card.id)} className="mt-3 text-xs text-muted-foreground underline hover:text-foreground">Remove this card</button>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Floating actions, bottom right: deal another card (left), write my story (right) */}
      {hand.length > 0 && (
        <div className="fixed bottom-16 right-6 z-40 flex items-center gap-3 md:right-10">
          {extras < MAX_EXTRA && (
            <div ref={dealWrapRef} className="relative" data-tour="deal-more">
              {menu && menuOutline && <JoinedOutline d={menuOutline} />}
              {menu && (
                <div ref={menuRef} className="write-panel absolute bottom-[54px] -left-2 z-[1] w-64 px-3 pb-3 pt-3">
                  <div className="px-2.5 pb-1.5 pt-1 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Add a card about</div>
                  {deckLayers.map((l) => (
                    <button key={l.id} type="button" onClick={() => dealOne(l.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-foreground/[0.06]">
                      <span className="h-2 w-2 rounded-full" style={{ background: dotFor(l.id) }} />{l.name}
                    </button>
                  ))}
                  <div className="px-2.5 pb-1 pt-1.5 text-xs leading-snug text-muted-foreground">
                    {extras === 0
                      ? `You can add up to ${MAX_EXTRA} more cards on top of the six, to give the story more detail.`
                      : `You can add ${MAX_EXTRA - extras} more ${MAX_EXTRA - extras === 1 ? 'card' : 'cards'}.`}
                  </div>
                </div>
              )}
              <button
                type="button"
                onClick={() => { setWriting(false); setMenu((m) => !m); }}
                aria-expanded={menu}
                className="relative z-10 inline-flex h-12 items-center gap-2 rounded-full border-2 border-primary bg-background px-5 text-sm font-semibold text-primary shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-colors hover:bg-primary/10"
              >
                <Plus className="h-4 w-4" />Add a card
              </button>
            </div>
          )}
          <div ref={writeWrapRef} className="relative" data-tour="simple-write">
            {writing && (
              // the panel wraps the Write button, so the two read as one piece
              <div ref={panelRef} className="write-panel absolute bottom-[54px] -right-2 z-[1] w-[min(27rem,calc(100vw-2rem))] px-5 pb-5 pt-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="text-[15px] text-foreground">Last thing: how should the story feel?</div>
                  <button type="button" onClick={() => setWriting(false)} aria-label="Close" className="-mr-1 -mt-0.5 rounded-full p-1 text-muted-foreground hover:text-foreground"><X className="h-4 w-4" /></button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setMood(null)}
                    aria-pressed={mood === null}
                    className={`inline-flex h-9 items-center rounded-full border px-3.5 text-[13.5px] transition-colors ${mood === null ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
                  >
                    Let the story decide
                  </button>
                  {tone && optionsOf(tone).map((o) => {
                    const v = optionValue(o);
                    const on = mood === v;
                    return (
                      <button
                        key={o.id || v}
                        type="button"
                        onClick={() => setMood(v)}
                        aria-pressed={on}
                        className={`inline-flex h-9 items-center rounded-full border px-3.5 text-[13.5px] transition-colors ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
                      >
                        {o.label || v}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            {writing && outline && <JoinedOutline d={outline} />}
            {needMore && (
              <div role="status" className="absolute bottom-14 right-0 w-64 rounded-xl border-2 border-primary bg-card p-3.5 text-sm leading-snug shadow-2xl">
                Answer at least {MIN_TO_WRITE} cards to write your story.
                <span className="mt-1 block text-xs text-muted-foreground">
                  {MIN_TO_WRITE - answered.length} more to go.
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setMenu(false);
                if (!canWrite) {
                  setWriting(false); setNeedMore(true);
                  clearTimeout(needTimer.current);
                  needTimer.current = setTimeout(() => setNeedMore(false), 3200);
                  return;
                }
                setNeedMore(false);
                if (writing) onWrite(); else setWriting(true);
              }}
              data-tour="generate-button"
              aria-expanded={writing}
              aria-disabled={!canWrite}
              className={`relative z-10 inline-flex h-12 items-center rounded-full px-6 text-sm font-semibold shadow-[0_10px_30px_rgba(0,0,0,0.45)] transition-colors bg-primary text-primary-foreground ${canWrite ? 'hover:bg-primary/90' : 'cursor-not-allowed'} ${needMore ? 'write-nudge' : ''} ${allAnswered && !writing ? 'write-ready' : ''}`}
            >
              {canWrite ? <>Write my story &rarr;</> : <>Write my story <span className="ml-2 font-normal opacity-70">{answered.length} of {MIN_TO_WRITE}</span></>}
            </button>
          </div>
        </div>
      )}

      <style>{`
        @keyframes deal-card { from { opacity: 0; transform: translateY(24px) rotate(-2deg) scale(.96); } to { opacity: 1; transform: none; } }
        .deal-card { animation: deal-card .45s ease-out both; }
        @keyframes write-ready { 0%, 100% { box-shadow: 0 10px 30px rgba(0,0,0,.45), 0 0 0 0 rgba(235,184,64,.5); } 50% { box-shadow: 0 10px 30px rgba(0,0,0,.45), 0 0 0 10px rgba(235,184,64,0); } }
        .write-ready { animation: write-ready 1.8s ease-out infinite; }
        @keyframes write-nudge { 0%, 100% { transform: translateX(0); } 20% { transform: translateX(-5px); } 40% { transform: translateX(5px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); } }
        .write-nudge { animation: write-nudge .4s ease-in-out; }
        @keyframes write-panel { from { opacity: 0; transform: scale(.92); } to { opacity: 1; transform: none; } }
        .write-panel { transform-origin: bottom right; animation: write-panel .2s ease-out both; }
        [data-tour="deal-more"] .write-panel { transform-origin: bottom left; }
        @keyframes open-card { from { opacity: 0; transform: scale(.94); } to { opacity: 1; transform: none; } }
        .open-card { animation: open-card .22s ease-out; }
        @media (prefers-reduced-motion: reduce) { .deal-card, .open-card, .write-ready, .write-nudge, .write-panel { animation: none; } }
      `}</style>
    </div>
  );
};

export default SimpleDeck;
