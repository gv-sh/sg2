// Simple mode of Create Story: build a world from a hand of cards.
// Six cards are dealt face down, one per layer. Each card is one building block: its
// plain question and its options. The open card lifts above its place in the hand;
// pick an option and keep it, or shuffle for another card from the same layer. Kept
// cards lie face up with their answer. Up to three extra cards can be dealt; once the
// hand is wider than the row, the cards overlap and show their answer in the corner.
// The kept cards (and how the story should feel) are the selected building blocks,
// so Generate works exactly as in Advanced.
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { RotateCcw, Plus, ChevronDown } from 'lucide-react';
import { Picked } from './BlockCard.jsx';
import {
  optionsOf, optionValue, sliderWords, wordValue, valueWord, valueMeaning, blockLine, sample
} from './blocks.js';

const SIX = 6;
const MAX_EXTRA = 3;
const CARD_W = 176;
const CARD_H = 270;
const OPEN_W = 300;
const GAP = 24;

/** A building block can be a card when it has named answers */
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

let uidSeq = 0;
const uid = () => `c${++uidSeq}`;

const Back = ({ dot, dim }) => (
  <div
    className={`relative h-full w-full rounded-2xl border bg-card transition-opacity ${dim ? 'opacity-50' : ''}`}
    style={{ backgroundImage: 'repeating-linear-gradient(45deg, hsl(var(--foreground) / 0.035) 0 6px, transparent 6px 12px)' }}
  >
    <span className="absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full" style={{ background: dot }} />
  </div>
);

/** A kept card: layer and answer in the corner, question and meaning at the bottom */
const Face = ({ card, layerName, dot, raised }) => {
  const p = { ...card.param, value: card.value };
  const word = valueWord(p);
  const meaning = valueMeaning(p);
  return (
    <div className={`relative h-full w-full rounded-2xl border bg-card text-left transition-shadow ${raised ? 'shadow-2xl ring-2 ring-primary ring-offset-2 ring-offset-background' : ''}`}>
      <div className="pointer-events-none absolute inset-[7px] rounded-[11px] border border-foreground/[0.06]" />
      <div className="absolute left-3.5 right-3.5 top-3.5">
        <span className="block h-2 w-2 rounded-full" style={{ background: dot }} />
        <span className="mt-1.5 block text-[10px] uppercase tracking-[0.1em] text-muted-foreground">{layerName}</span>
        <span className="mt-1.5 block text-[15px] font-semibold leading-tight text-primary">{word.charAt(0).toUpperCase() + word.slice(1)}</span>
      </div>
      <div className="absolute bottom-4 left-3.5 right-3.5">
        <span className="block text-sm font-semibold leading-snug text-foreground">{blockLine(card.param)}</span>
        {meaning && <span className="mt-1.5 block text-xs leading-snug text-muted-foreground">{meaning}</span>}
      </div>
    </div>
  );
};

/** The open card: question, answers, meaning of the pick */
const OpenCard = ({ card, layerName, dot, onPick, flipKey }) => {
  const answers = answersOf(card.param);
  return (
    <div key={flipKey} className="deal-in relative flex w-full flex-col rounded-2xl border bg-card p-5 text-left shadow-[0_30px_70px_rgba(0,0,0,0.55)] ring-2 ring-primary ring-offset-2 ring-offset-background" style={{ minHeight: 380 }}>
      <div className="pointer-events-none absolute inset-[7px] rounded-[11px] border border-foreground/[0.06]" />
      <span className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        <span className="h-2 w-2 rounded-full" style={{ background: dot }} />{layerName}
      </span>
      <h3 className="m-0 mt-3 text-[22px] font-semibold leading-tight text-primary">{blockLine(card.param)}</h3>
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label={card.param.name}>
        {answers.map((a) => {
          const on = card.value === a.value;
          return (
            <button
              key={a.key}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onPick(a.value)}
              className={`inline-flex h-[30px] items-center rounded-full border px-3 text-[13px] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
            >
              {a.label.charAt(0).toUpperCase() + a.label.slice(1)}
              {a.today && <span className={`ml-1.5 text-[9px] font-bold uppercase tracking-[0.1em] ${on ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>today</span>}
            </button>
          );
        })}
      </div>
      <div className="mt-3">
        {card.value === null
          ? <span className="text-[13px] text-muted-foreground">Pick one to see what it means.</span>
          : <Picked param={{ ...card.param, value: card.value }} />}
      </div>
      <span className="absolute bottom-4 right-4 h-2 w-2 rounded-full" style={{ background: dot }} />
    </div>
  );
};

const SimpleDeck = ({ layers, byLayer, tone, dotFor, onSelection, onWrite }) => {
  const [hand, setHand] = useState([]); // [{ id, layerId, param, value, kept }]
  const [active, setActive] = useState(null); // card id that is open
  const [flip, setFlip] = useState(0);
  const [shuffling, setShuffling] = useState(false);
  const [mood, setMood] = useState(null);
  const [menu, setMenu] = useState(false);
  const rowRef = useRef(null);
  const [rowW, setRowW] = useState(1100);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(() => setRowW(el.clientWidth));
    ro.observe(el);
    setRowW(el.clientWidth);
    return () => ro.disconnect();
  }, []);

  // The six layers in the deal, and the cards each can deal
  // A layer deals its blocks with plain questions; a layer with none written yet
  // deals its blocks that at least have named answers
  const cardsIn = (layerId) => {
    const all = byLayer[layerId] || [];
    const written = all.filter(isCard);
    return written.length ? written : all.filter(hasAnswers);
  };
  const deckLayers = useMemo(() => layers.filter((l) => cardsIn(l.id).length).slice(0, SIX), [layers, byLayer]);
  const layerName = (id) => layers.find((l) => l.id === id)?.name || '';

  // Each layer is a real deck: its cards in a shuffled order, dealt one after another.
  // Every card comes up once before any repeats; then the deck is shuffled again.
  // Cards already in the hand are skipped.
  const decks = useRef({});
  const drawFrom = (layerId, exclude) => {
    const all = cardsIn(layerId);
    if (!all.length) return null;
    for (let tries = 0; tries < 2; tries += 1) {
      let d = decks.current[layerId];
      if (!d || !d.order.length) {
        const order = all.map((p) => p.id).sort(() => Math.random() - 0.5);
        d = { order };
        decks.current[layerId] = d;
      }
      while (d.order.length) {
        const id = d.order.shift();
        if (!exclude.has(id)) return all.find((p) => p.id === id) || null;
      }
    }
    return null;
  };

  const dealSix = () => {
    const used = new Set();
    const cards = deckLayers.map((l) => {
      const p = drawFrom(l.id, used);
      if (p) used.add(p.id);
      return p && { id: uid(), layerId: l.id, param: p, value: null, kept: false };
    }).filter(Boolean);
    setHand(cards);
    setActive(cards[0]?.id || null);
    setFlip((f) => f + 1);
  };

  const extras = Math.max(0, hand.length - deckLayers.length);
  const dealOne = (layerId) => {
    setMenu(false);
    if (extras >= MAX_EXTRA) return;
    const used = new Set(hand.map((c) => c.param.id));
    const options = layerId ? [layerId] : deckLayers.map((l) => l.id).filter((id) => cardsIn(id).some((p) => !used.has(p.id)));
    const from = layerId || (options.length ? sample(options) : null);
    const p = from && drawFrom(from, used);
    if (!p) return;
    const card = { id: uid(), layerId: from, param: p, value: null, kept: false };
    setHand((h) => [...h, card]);
    setActive(card.id);
    setFlip((f) => f + 1);
  };

  const open = hand.find((c) => c.id === active) || null;
  const pick = (value) => setHand((h) => h.map((c) => (c.id === active ? { ...c, value } : c)));
  const keep = () => {
    if (!open || open.value === null) return;
    const next = hand.map((c) => (c.id === active ? { ...c, kept: true } : c));
    setHand(next);
    const after = next.slice(next.findIndex((c) => c.id === active) + 1).find((c) => !c.kept)
      || next.find((c) => !c.kept);
    setActive(after ? after.id : null);
    setFlip((f) => f + 1);
  };
  const shuffle = () => {
    if (!open) return;
    const used = new Set(hand.map((c) => c.param.id));
    const p = drawFrom(open.layerId, used);
    setShuffling(true);
    setTimeout(() => {
      setShuffling(false);
      if (p) setHand((h) => h.map((c) => (c.id === active ? { ...c, param: p, value: null, kept: false } : c)));
      setFlip((f) => f + 1);
    }, 420);
  };
  const removeExtra = (id) => {
    setHand((h) => h.filter((c) => c.id !== id));
    if (active === id) setActive(null);
  };
  const close = () => setActive(null);

  // The kept cards and the feel are the selected building blocks
  useEffect(() => {
    if (!hand.length) return;
    const blocks = hand.filter((c) => c.kept).map((c) => ({ ...c.param, value: c.value }));
    onSelection(tone && mood ? [...blocks, { ...tone, value: mood }] : blocks);
    // onSelection is a state setter from the page
  }, [hand, mood, tone]);

  // Escape closes the open card
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setActive(null); setMenu(false); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const dealt = hand.length > 0;
  const keptCount = hand.filter((c) => c.kept).length;
  const slots = dealt ? hand : deckLayers.map((l) => ({ id: `b-${l.id}`, layerId: l.id, back: true }));
  const n = slots.length || SIX;
  // Spread across the row; once there are more cards than fit, they overlap
  const step = n > 1 ? (rowW - CARD_W) / (n - 1) : 0;
  const overlapping = step < CARD_W + GAP - 1;
  const openIdx = open ? hand.findIndex((c) => c.id === open.id) : -1;
  const openLeft = openIdx >= 0 ? Math.min(Math.max(openIdx * step + CARD_W / 2 - OPEN_W / 2, 0), Math.max(0, rowW - OPEN_W)) : 0;
  const allKept = dealt && keptCount === hand.length;
  const label = !dealt
    ? `Your hand · ${deckLayers.length} cards, one per layer`
    : `Your hand · ${keptCount} of ${hand.length} kept${overlapping ? ' · hover to read' : allKept ? ' · click a card to change it' : ''}`;

  return (
    <div className="relative py-5">
      {/* Top line: what's in the hand, more cards, write early */}
      <div className="mb-4 flex min-h-[38px] items-center justify-between gap-4">
        <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{label}</span>
        <div className="flex items-center gap-3">
          <div className="relative" data-tour="deal-more">
            <button
              type="button"
              onClick={() => setMenu((m) => !m)}
              disabled={!dealt || extras >= MAX_EXTRA}
              aria-expanded={menu}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Plus className="h-3.5 w-3.5" />Deal another card<ChevronDown className="h-3.5 w-3.5" />
            </button>
            {menu && (
              <div className="absolute right-0 top-10 z-50 w-60 rounded-xl border bg-card p-2 shadow-2xl">
                <div className="px-2.5 pb-1.5 pt-1 text-[11px] uppercase tracking-[0.14em] text-muted-foreground">Deal a card from</div>
                <button type="button" onClick={() => dealOne(null)} className="block w-full rounded-lg px-2.5 py-2 text-left text-sm font-semibold hover:bg-foreground/[0.06]">Any layer</button>
                {deckLayers.map((l) => (
                  <button key={l.id} type="button" onClick={() => dealOne(l.id)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-foreground/[0.06]">
                    <span className="h-2 w-2 rounded-full" style={{ background: dotFor(l.id) }} />{l.name}
                  </button>
                ))}
                <div className="px-2.5 pb-1 pt-1.5 text-xs text-muted-foreground">{MAX_EXTRA - extras} more extra {MAX_EXTRA - extras === 1 ? 'card' : 'cards'}</div>
              </div>
            )}
          </div>
          {!allKept && (
            <button
              type="button"
              onClick={onWrite}
              disabled={!keptCount}
              data-tour="simple-write-top"
              className="inline-flex h-9 items-center rounded-full border px-4 text-[13px] font-medium transition-colors hover:border-foreground/50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Write my story &rarr;
            </button>
          )}
        </div>
      </div>

      {/* The hand */}
      <div ref={rowRef} className="relative" style={{ height: open || shuffling ? 480 : CARD_H }} data-tour="simple-hand">
        {slots.map((c, i) => {
          const isOpen = open && c.id === open.id;
          return (
            <div
              key={c.id}
              className={`group absolute top-0 transition-[left,transform] duration-300 ease-out ${isOpen ? 'invisible' : ''} ${overlapping ? 'hover:!z-30 hover:-translate-y-6' : ''}`}
              style={{ left: i * step, width: CARD_W, height: CARD_H, zIndex: i }}
            >
              {c.back || !c.kept ? (
                <button
                  type="button"
                  onClick={() => dealt && setActive(c.id)}
                  disabled={!dealt}
                  aria-label={dealt ? `Open the ${layerName(c.layerId)} card` : `${layerName(c.layerId)} card`}
                  className="block h-full w-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Back dot={dotFor(c.layerId)} dim={dealt} />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setActive(c.id)}
                  aria-label={`Change: ${blockLine(c.param)}`}
                  className="block h-full w-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <Face card={c} layerName={layerName(c.layerId)} dot={dotFor(c.layerId)} />
                </button>
              )}
              {dealt && i >= deckLayers.length && (
                <button
                  type="button"
                  onClick={() => removeExtra(c.id)}
                  aria-label="Remove this card"
                  className="absolute -right-2 -top-2 z-10 hidden h-6 w-6 items-center justify-center rounded-full border bg-card text-xs text-muted-foreground hover:text-foreground group-hover:flex"
                >
                  &times;
                </button>
              )}
            </div>
          );
        })}

        {/* The open card, lifted above its place */}
        {(open || shuffling) && (
          <div className="absolute z-40" style={{ left: openLeft, top: -8, width: OPEN_W }} data-tour="simple-card">
            {shuffling ? (
              <div className="shuffle-fan relative" style={{ height: 380 }}>
                {[-8, 7, 0].map((r, k) => (
                  <div key={k} className="absolute inset-0" style={{ transform: `rotate(${r}deg) translateX(${r * 6}px)` }}>
                    <Back dot={dotFor(open?.layerId)} />
                  </div>
                ))}
              </div>
            ) : (
              <OpenCard card={open} layerName={layerName(open.layerId)} dot={dotFor(open.layerId)} onPick={pick} flipKey={flip} />
            )}
            <div className="mt-5 flex gap-2.5">
              <button
                type="button"
                onClick={shuffle}
                disabled={shuffling}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full border bg-background text-sm transition-colors hover:border-foreground/50"
              >
                <RotateCcw className="h-4 w-4" />Shuffle
              </button>
              <button
                type="button"
                onClick={keep}
                disabled={shuffling || !open || open.value === null}
                className="inline-flex h-11 flex-[1.5] items-center justify-center rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
              >
                {open && open.value !== null && !shuffling ? `Keep ${valueWord({ ...open.param, value: open.value })}` : 'Keep this'}
              </button>
            </div>
            <div className="mt-2 text-center text-xs text-muted-foreground">
              {shuffling ? `Shuffling the ${layerName(open?.layerId)} deck…` : (
                <>
                  Shuffle deals another {layerName(open.layerId)} card
                  {open.kept && <> &middot; <button type="button" onClick={close} className="underline hover:text-foreground">close</button></>}
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Before the deal */}
      {!dealt && (
        <div className="mt-10 flex flex-col items-center gap-2.5">
          <button
            type="button"
            onClick={dealSix}
            disabled={!deckLayers.length}
            className="inline-flex h-12 items-center rounded-full bg-primary px-9 text-[15px] font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:bg-muted"
          >
            Deal my cards
          </button>
          <span className="text-xs text-muted-foreground">Pick your year on the timeline first.</span>
        </div>
      )}

      {/* How it should feel, and write */}
      {dealt && !open && !shuffling && (
        <div className="mt-10 flex flex-col gap-5 md:flex-row md:items-end md:justify-between" data-tour="simple-write">
          {tone && (
            <div>
              <div className="mb-3 text-[11px] uppercase tracking-[0.16em] text-muted-foreground">How should the story feel?</div>
              <div className="flex flex-wrap gap-2">
                {optionsOf(tone).map((o) => {
                  const v = optionValue(o);
                  const on = mood === v;
                  return (
                    <button
                      key={o.id || v}
                      type="button"
                      onClick={() => setMood(on ? null : v)}
                      aria-pressed={on}
                      className={`inline-flex h-8 items-center rounded-full border px-3.5 text-[13.5px] transition-colors ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
                    >
                      {o.label || v}
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">Leave it and the story picks what fits.</div>
            </div>
          )}
          <button
            type="button"
            onClick={onWrite}
            disabled={!keptCount}
            data-tour="generate-button"
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-full bg-primary px-8 text-base font-semibold text-primary-foreground transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground"
          >
            Write my story &rarr;
          </button>
        </div>
      )}

      <style>{`
        @keyframes deal-in { from { opacity: 0; transform: translateY(18px) rotateY(70deg); } to { opacity: 1; transform: none; } }
        .deal-in { animation: deal-in .38s ease-out; transform-origin: 50% 80%; }
        @keyframes shuffle-fan { 0% { transform: scale(.96); } 50% { transform: scale(1.02); } 100% { transform: scale(1); } }
        .shuffle-fan { animation: shuffle-fan .42s ease-in-out; }
        @media (prefers-reduced-motion: reduce) { .deal-in, .shuffle-fan { animation: none; } }
      `}</style>
    </div>
  );
};

export default SimpleDeck;
