// The choices behind a story: the year first, then every building block the visitor
// picked, in layer order, each with what it means. Two columns; the dot tells the layer.
import React from 'react';
import { LAYER_ORDER, TELLING_ID, LAYER_THEME, NEUTRAL_DOT, optionsOf, sliderWords, nearestWord, configOf } from '#user/pages/create/blocks.js';
import { THEME_COLOURS } from '../archive/DecadeMenu.jsx';
import { useDarkMode } from '../archive/ArchiveCone.jsx';

const LAYER_NAMES = {
  environment: 'Environment',
  society: 'Society',
  economics: 'Economics',
  politics: 'Politics',
  legal: 'Legal',
  technology: 'Technology',
  [TELLING_ID]: 'How it’s told'
};

const cap = (s) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s);
const humanize = (id) => String(id).split('-').slice(-2).join(' ').replace(/\b\w/g, (c) => c.toUpperCase());

const yearLine = (year) => {
  const diff = Number(year) - new Date().getFullYear();
  if (diff > 1) return `${diff} years from now.`;
  if (diff === 1) return 'Next year.';
  if (diff === 0) return 'This year.';
  if (diff === -1) return 'Last year.';
  return `${-diff} years ago.`;
};

/** The pick and its meaning, in words, for one stored value */
const describe = (def, value) => {
  if (!def) return typeof value === 'string' && value.trim() ? { pick: value.trim(), meaning: '' } : null;
  if (def.type === 'radio' || def.type === 'select') {
    const match = optionsOf(def).find((o) => o && (o.id === value || o.label === value));
    return { pick: match?.label || String(value), meaning: match?.meaning || '' };
  }
  if (def.type === 'range') {
    if (typeof value !== 'number') return null;
    const words = sliderWords(def);
    const i = nearestWord(def, value);
    if (i < 0) return null;
    const word = words[i];
    let meaning = word.meaning || '';
    const cfg = configOf(def);
    if (!meaning && word.built && cfg.minLabel && cfg.maxLabel) {
      meaning = `On a scale from ${String(cfg.minLabel).toLowerCase()} to ${String(cfg.maxLabel).toLowerCase()}.`;
    }
    return { pick: word.label, meaning };
  }
  if (def.type === 'boolean') {
    const pv = def.parameter_values || {};
    return { pick: value ? pv.on || 'Yes' : pv.off || 'No', meaning: '' };
  }
  return typeof value === 'string' ? { pick: value, meaning: '' } : null;
};

const rank = (layer) => {
  const i = LAYER_ORDER.indexOf(layer);
  if (i !== -1) return i;
  return layer === TELLING_ID ? 1000 : 500;
};

const StoryChoices = ({ parameterValues, year, paramDefs = {} }) => {
  const dark = useDarkMode();
  const colours = dark ? THEME_COLOURS.dark : THEME_COLOURS.light;
  const yearDot = 'hsl(var(--foreground))';
  const dotFor = (layer) => (LAYER_THEME[layer] ? colours[LAYER_THEME[layer]] : NEUTRAL_DOT);

  const rows = [];
  Object.entries(parameterValues || {}).forEach(([group, values]) => {
    if (!values || typeof values !== 'object') return;
    Object.entries(values).forEach(([key, value]) => {
      if (value === null || value === undefined || value === '') return;
      const def = paramDefs[key];
      const words = describe(def, value);
      if (!words) return;
      const layer = def?.category_id || (key.startsWith('narrative-') ? TELLING_ID : group);
      rows.push({ key, layer, name: def?.name || humanize(key), ...words });
    });
  });
  rows.sort((a, b) => rank(a.layer) - rank(b.layer));

  const all = [
    ...(year ? [{ key: 'year', layer: 'year', name: 'Year', pick: String(year), meaning: yearLine(year) }] : []),
    ...rows
  ];
  if (all.length <= (year ? 1 : 0)) return null;

  // The key: one entry per colour that appears
  const present = new Set(rows.map((r) => r.layer));
  const keyItems = year ? [{ label: 'Year', colour: yearDot }] : [];
  LAYER_ORDER.forEach((layer) => {
    if (!present.has(layer)) return;
    if (layer === 'legal' && present.has('politics')) return; // shares a colour with Politics
    const label = layer === 'politics' && present.has('legal') ? 'Politics & Legal' : LAYER_NAMES[layer];
    keyItems.push({ label, colour: dotFor(layer) });
  });
  if (present.has(TELLING_ID)) keyItems.push({ label: LAYER_NAMES[TELLING_ID], colour: NEUTRAL_DOT });

  return (
    <section className="mt-20 border-y bg-foreground/[0.025] py-11" aria-labelledby="story-choices-title">
      <div className="mx-auto flex w-full max-w-[760px] flex-col gap-3.5 px-6 md:px-0">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <div className="text-xs uppercase tracking-[0.16em] text-muted-foreground">How this world was built</div>
            <h2 id="story-choices-title" className="m-0 mt-1.5 text-2xl font-bold leading-tight lg:text-2xl">The choices behind this story</h2>
          </div>
          <div className="shrink-0 text-[13px] text-muted-foreground">{all.length} choices</div>
        </div>
        <div className="mt-1.5 grid grid-cols-1 gap-x-9 sm:grid-cols-2">
          {all.map((row) => (
            <div key={row.key} className="flex gap-2.5 border-t py-[11px]">
              <span
                className="mt-[7px] h-[7px] w-[7px] shrink-0 rounded-full"
                style={{ background: row.layer === 'year' ? yearDot : dotFor(row.layer) }}
                title={row.layer === 'year' ? 'Year' : LAYER_NAMES[row.layer] || ''}
              />
              <div className="min-w-0">
                <div className="text-[14px] leading-snug">
                  <span className="text-foreground/60">{row.name}</span>{' '}
                  <span className="font-bold text-primary">{cap(row.pick)}</span>
                </div>
                {row.meaning && <div className="mt-0.5 text-[13px] leading-snug text-muted-foreground">{row.meaning}</div>}
              </div>
            </div>
          ))}
        </div>
        {keyItems.length > 1 && (
          <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {keyItems.map((k) => (
              <span key={k.label} className="inline-flex items-center gap-1.5">
                <span className="h-[7px] w-[7px] rounded-full" style={{ background: k.colour }} />
                {k.label}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

export default StoryChoices;
