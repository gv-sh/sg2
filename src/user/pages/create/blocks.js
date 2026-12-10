// Shared rules for Create Story: the order of the layers, their colours, and how a
// building block's value is chosen, defaulted, randomised and put into words.

/** Layers from the ground up. Narrative Style is set apart: it is about the telling. */
export const LAYER_ORDER = ['environment', 'society', 'economics', 'politics', 'legal', 'technology'];
export const TELLING_ID = 'narrative-style';

/** Each layer takes the colour of the Archive theme it feeds */
export const LAYER_THEME = {
  environment: 'planet',
  society: 'people',
  economics: 'money',
  politics: 'power',
  legal: 'power',
  technology: 'technology'
};
export const NEUTRAL_DOT = '#8C8C8C';

export const sortLayers = (categories) => {
  const rank = (c) => {
    const i = LAYER_ORDER.indexOf(c.id);
    return i === -1 ? (c.id === TELLING_ID ? 1000 : 500) : i;
  };
  return [...categories].sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
};

export const firstSentence = (text) => {
  if (!text) return '';
  const m = text.match(/[^.?!]+[.?!]/);
  return (m ? m[0] : text).trim();
};

/** The one-line summary of a layer, or the first sentence of its description */
export const layerLine = (category) => category.summary || firstSentence(category.description);

/** The plain question of a building block, or the first sentence of its description */
export const blockLine = (param) => param.question || firstSentence(param.description);

export const optionsOf = (param) => (Array.isArray(param.parameter_values) ? param.parameter_values : []);
export const configOf = (param) => param.parameter_config || {};

/** The value stored for an option. Stories have always held the label, so keep that. */
export const optionValue = (option) => option.label || option.id;

/** The words along a slider (at least two), or none */
export const sliderWords = (param) => {
  const cfg = configOf(param);
  if (Array.isArray(cfg.labels) && cfg.labels.length >= 2) {
    return cfg.labels.map((l) => (typeof l === 'string' ? { label: l } : l)).filter((l) => l && l.label);
  }
  return [];
};

export const rangeOf = (param) => {
  const cfg = configOf(param);
  return { min: cfg.min ?? 0, max: cfg.max ?? 100, step: cfg.step ?? 1 };
};

/** The slider value of word i, with the words spread evenly from min to max */
export const wordValue = (param, i, count) => {
  const { min, max } = rangeOf(param);
  return count > 1 ? Math.round(min + ((max - min) * i) / (count - 1)) : min;
};

/** The word a slider value is closest to */
export const nearestWord = (param, value) => {
  const words = sliderWords(param);
  if (!words.length) return -1;
  const { min, max } = rangeOf(param);
  const t = max === min ? 0 : Math.min(1, Math.max(0, (Number(value) - min) / (max - min)));
  return Math.round(t * (words.length - 1));
};

/** The value a building block starts with when it is added */
export const defaultValue = (param) => {
  switch (param.type) {
    case 'radio':
    case 'select': {
      const first = optionsOf(param)[0];
      return first ? optionValue(first) : '';
    }
    case 'range': {
      const words = sliderWords(param);
      if (words.length) return wordValue(param, Math.floor((words.length - 1) / 2), words.length);
      const cfg = configOf(param);
      return cfg.default ?? rangeOf(param).min;
    }
    case 'boolean':
      return false;
    default:
      return '';
  }
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** A random value, for Surprise me */
export const randomValue = (param) => {
  switch (param.type) {
    case 'radio':
    case 'select': {
      const opts = optionsOf(param);
      return opts.length ? optionValue(pick(opts)) : '';
    }
    case 'range': {
      const words = sliderWords(param);
      if (words.length) return wordValue(param, Math.floor(Math.random() * words.length), words.length);
      const { min, max, step } = rangeOf(param);
      const steps = Math.floor((max - min) / step);
      return min + Math.floor(Math.random() * (steps + 1)) * step;
    }
    case 'boolean':
      return Math.random() >= 0.5;
    default:
      return '';
  }
};

/** A short word for the chosen value, for the "your world so far" line */
export const valueWord = (param) => {
  const v = param.value;
  if (v === null || v === undefined || v === '') return '';
  if (param.type === 'range') {
    const words = sliderWords(param);
    const i = nearestWord(param, v);
    if (i >= 0) return words[i].label;
    // No words yet: describe the value by its two end labels instead of a number
    const cfg = configOf(param);
    if (cfg.minLabel && cfg.maxLabel) {
      const { min, max } = rangeOf(param);
      const t = max === min ? 0.5 : (Number(v) - min) / (max - min);
      const lo = String(cfg.minLabel).toLowerCase();
      const hi = String(cfg.maxLabel).toLowerCase();
      if (t < 0.2) return lo;
      if (t < 0.4) return `fairly ${lo}`;
      if (t <= 0.6) return `between ${lo} and ${hi}`;
      if (t <= 0.8) return `fairly ${hi}`;
      return hi;
    }
    return String(v);
  }
  if (param.type === 'boolean') {
    const pv = param.parameter_values || {};
    return v ? (pv.on || 'yes') : (pv.off || 'no');
  }
  return String(v);
};

/** The meaning of the chosen value, if the content has one */
export const valueMeaning = (param) => {
  if (param.type === 'range') {
    const i = nearestWord(param, param.value);
    return i >= 0 ? sliderWords(param)[i].meaning || '' : '';
  }
  if (param.type === 'radio' || param.type === 'select') {
    const o = optionsOf(param).find((opt) => optionValue(opt) === param.value || opt.id === param.value);
    return o?.meaning || '';
  }
  return '';
};

export const sample = pick;
