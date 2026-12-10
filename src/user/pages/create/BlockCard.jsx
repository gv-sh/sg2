// One building block in "Your world": the term, its plain question, where the world
// is today, and the choice itself. The meaning of whatever is picked shows below it.
import React from 'react';
import { X } from 'lucide-react';
import { Input } from '../../../shared/components/ui/input.tsx';
import { Slider } from '../../../shared/components/ui/slider.jsx';
import WordSlider from './WordSlider.jsx';
import { optionsOf, optionValue, sliderWords, rangeOf, configOf, valueWord, valueMeaning, firstSentence } from './blocks.js';

const TodayTag = ({ dark }) => (
  <span className={`ml-1.5 text-[9px] font-bold uppercase tracking-[0.1em] ${dark ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>today</span>
);

const Pills = ({ param, value, onChange }) => (
  <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={param.name}>
    {optionsOf(param).map((opt) => {
      const v = optionValue(opt);
      const on = value === v || value === opt.id;
      return (
        <button
          key={opt.id || v}
          type="button"
          role="radio"
          aria-checked={on}
          onClick={() => onChange(v)}
          className={`inline-flex h-8 items-center rounded-full border px-3.5 text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
        >
          {opt.label || v}
          {opt.today && <TodayTag dark={on} />}
        </button>
      );
    })}
  </div>
);

const Picked = ({ param }) => {
  const meaning = valueMeaning(param);
  const word = valueWord(param);
  if (!meaning || !word) return null;
  return (
    <div className="text-[13px] leading-snug text-muted-foreground">
      <span className="font-semibold text-primary">{word.charAt(0).toUpperCase() + word.slice(1)}</span> &middot; {meaning}
    </div>
  );
};

const Control = ({ param, onChange }) => {
  const value = param.value;
  switch (param.type) {
    case 'radio':
    case 'select':
      return <Pills param={param} value={value} onChange={onChange} />;
    case 'range': {
      const words = sliderWords(param);
      if (words.length) return <WordSlider param={param} words={words} value={value} onChange={onChange} />;
      const { min, max, step } = rangeOf(param);
      const cfg = configOf(param);
      return (
        <div className="space-y-1.5 pt-1">
          <Slider min={min} max={max} step={step} value={value ?? min} onValueChange={onChange} className="w-full accent-primary" />
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>{cfg.minLabel || min}</span>
            <span className="text-sm text-primary">{value ?? min}</span>
            <span>{cfg.maxLabel || max}</span>
          </div>
        </div>
      );
    }
    case 'boolean': {
      const pv = param.parameter_values || {};
      return (
        <div className="flex gap-2">
          {[[true, pv.on || 'Yes'], [false, pv.off || 'No']].map(([v, label]) => (
            <button
              key={String(v)}
              type="button"
              onClick={() => onChange(v)}
              className={`inline-flex h-8 items-center rounded-full border px-3.5 text-sm ${!!value === v ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20'}`}
            >
              {label}
            </button>
          ))}
        </div>
      );
    }
    default:
      return <Input type="text" value={value || ''} onChange={(e) => onChange(e.target.value)} placeholder="Type your answer…" />;
  }
};

const BlockCard = ({ param, layerName, dot, onChange, onRemove }) => (
  <article className="mb-4 break-inside-avoid rounded-xl border bg-card p-4 text-card-foreground">
    <div className="mb-1.5 flex items-center justify-between">
      <span className="inline-flex items-center gap-2 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">
        <span className="h-2 w-2 rounded-full" style={{ background: dot }} />
        {layerName}
      </span>
      <button
        type="button"
        onClick={() => onRemove(param.id)}
        className="-mr-1 rounded p-1 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-label={`Remove ${param.name}`}
        title="Remove"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
    <h3 className="m-0 text-xl font-extrabold leading-tight tracking-tight">{param.name}</h3>
    {param.question ? (
      <div className="mt-1 text-[15px] font-medium text-primary">{param.question}</div>
    ) : (
      param.description && <div className="mt-1 text-[13px] leading-snug text-muted-foreground">{firstSentence(param.description)}</div>
    )}
    {param.today && (
      <div className="mt-2.5 flex items-start gap-2 text-[13px] leading-snug text-foreground/80">
        <span className="mt-px shrink-0 rounded bg-foreground/80 px-1.5 py-px text-[10px] font-bold uppercase tracking-[0.08em] text-background">Today</span>
        <span>{param.today}</span>
      </div>
    )}
    <div className="mt-3 space-y-2.5">
      <Control param={param} onChange={(v) => onChange(param.id, v)} />
      <Picked param={param} />
    </div>
  </article>
);

export default BlockCard;
