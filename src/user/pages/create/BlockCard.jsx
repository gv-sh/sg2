// One building block in "Your world". Folded, it is one line: the layer, the term
// and the pick. Open, it shows the plain question, where the world is today, the
// choices, and the meaning of whatever is picked.
import React from 'react';
import { X, ChevronDown, ChevronUp } from 'lucide-react';
import { Input } from '../../../shared/components/ui/input.tsx';
import { Slider } from '../../../shared/components/ui/slider.jsx';
import WordSlider from './WordSlider.jsx';
import { optionsOf, optionValue, sliderWords, rangeOf, configOf, valueWord, valueMeaning, firstSentence } from './blocks.js';

const TodayTag = ({ dark }) => (
  <span className={`ml-1.5 text-[9px] font-bold uppercase tracking-[0.1em] ${dark ? 'text-primary-foreground/80' : 'text-muted-foreground'}`}>today</span>
);

export const Pills = ({ param, value, onChange, small = false, allowNone = false }) => (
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
          onClick={() => onChange(on && allowNone ? null : v)}
          className={`inline-flex items-center rounded-full border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${small ? 'h-[30px] px-3 text-[13px]' : 'h-8 px-3.5 text-sm'} ${on ? 'border-primary bg-primary font-semibold text-primary-foreground' : 'border-foreground/20 hover:border-foreground/45'}`}
        >
          {opt.label || v}
          {opt.today && <TodayTag dark={on} />}
        </button>
      );
    })}
  </div>
);

export const Picked = ({ param }) => {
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

const BlockCard = ({ param, layerName, dot, open, onToggle, onChange, onRemove }) => {
  const word = valueWord(param);
  if (!open) {
    return (
      <div className="group mb-2 flex items-center gap-3 rounded-[10px] bg-foreground/[0.04] px-4 py-3 transition-colors hover:bg-foreground/[0.07]">
        <button type="button" onClick={onToggle} aria-expanded={false} className="flex min-w-0 flex-1 items-center gap-3 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
          <span className="flex w-[8.5rem] shrink-0 flex-col sm:w-[11.5rem]">
            <span className="text-[10px] uppercase tracking-[0.12em] text-muted-foreground">{layerName}</span>
            <span className="truncate text-[15px] text-foreground/85">{param.name}</span>
          </span>
          <span className="w-[7rem] shrink-0 truncate text-[15px] font-bold text-primary sm:w-[9rem]">{word}</span>
          {/* what the chosen answer means, in the empty space beside it */}
          <span className="hidden min-w-0 flex-1 text-[14px] leading-snug text-foreground/75 md:line-clamp-2">{valueMeaning(param) || firstSentence(param.description)}</span>
        </button>
        <button
          type="button"
          onClick={() => onRemove(param.id)}
          className="rounded p-1 text-muted-foreground opacity-0 hover:text-foreground focus:opacity-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary group-hover:opacity-100"
          aria-label={`Remove ${param.name}`}
          title="Remove"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={onToggle} className="text-muted-foreground" aria-label={`Open ${param.name}`}>
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>
    );
  }
  return (
    <article className="mb-2 rounded-xl border bg-card px-[18px] pb-[18px] pt-4 text-card-foreground">
      <div className="flex items-center gap-3">
        <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: dot }} />
        <button type="button" onClick={onToggle} aria-expanded className="flex min-w-0 flex-1 items-baseline gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          <h3 className="m-0 truncate text-[15px] font-bold leading-6 tracking-normal">{param.name}</h3>
          <span className="text-xs text-muted-foreground">{layerName}</span>
        </button>
        <button
          type="button"
          onClick={() => onRemove(param.id)}
          className="rounded p-1 text-muted-foreground hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          aria-label={`Remove ${param.name}`}
          title="Remove"
        >
          <X className="h-3.5 w-3.5" />
        </button>
        <button type="button" onClick={onToggle} className="text-muted-foreground" aria-label={`Fold ${param.name}`}>
          <ChevronUp className="h-4 w-4" />
        </button>
      </div>
      <div className="pl-5">
        {param.question ? (
          <div className="mt-2 text-base font-medium text-primary">{param.question}</div>
        ) : (
          param.description && <div className="mt-2 text-[13px] leading-snug text-muted-foreground">{firstSentence(param.description)}</div>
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
      </div>
    </article>
  );
};

export default BlockCard;
