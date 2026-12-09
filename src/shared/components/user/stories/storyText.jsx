// src/shared/components/user/stories/storyText.jsx
// Shapes a story's paragraphs for the story page: an opening paragraph, a pull quote,
// a break mark at the midpoint, and a closing line set apart. Also highlights years
// and makes spoken lines a touch brighter. All from the text itself, no AI calls.
import React from 'react';

const QUOTE_RE = /(“[^”]+”|"[^"]+")/g;
const YEAR_RE = /\b((?:19|20|21)\d{2})\b/g;
// No lookbehind here: older Safari versions can't parse it, and that would break the whole page
const SENTENCE_RE = /[^.!?…]+(?:[.!?…]+["”’]?|$)/g;

const splitSentences = (text) => (String(text).match(SENTENCE_RE) || []).map(s => s.trim()).filter(Boolean);

const highlightYears = (text, keyPrefix) =>
  text.split(YEAR_RE).map((part, i) =>
    /^(?:19|20|21)\d{2}$/.test(part)
      ? <span key={`${keyPrefix}-y${i}`} className="text-primary">{part}</span>
      : <React.Fragment key={`${keyPrefix}-t${i}`}>{part}</React.Fragment>
  );

/** Years in the accent colour; dialogue slightly brighter than narration. */
export const renderStoryText = (text, keyPrefix = 'p') =>
  String(text).split(QUOTE_RE).map((part, i) => {
    if (!part) return null;
    const isQuote = /^(“[^”]+”|"[^"]+")$/.test(part);
    return isQuote
      ? <span key={`${keyPrefix}-q${i}`} className="text-foreground">{highlightYears(part, `${keyPrefix}-q${i}`)}</span>
      : <React.Fragment key={`${keyPrefix}-n${i}`}>{highlightYears(part, `${keyPrefix}-n${i}`)}</React.Fragment>;
  });

const tidyQuote = (q) => {
  let out = q.trim().replace(/^[“"]|[”"]$/g, '').trim().replace(/[,;:—–-]+$/, '').trim();
  if (out && /[A-Za-z0-9]$/.test(out)) out += '.';
  return out;
};

// First line of dialogue from paragraph 2 onward, else the shortest good sentence from the middle
const findPullQuote = (paragraphs) => {
  for (let i = 1; i < paragraphs.length; i++) {
    const matches = paragraphs[i].match(QUOTE_RE) || [];
    for (const m of matches) {
      const q = tidyQuote(m);
      if (q.length >= 20 && q.length <= 160) return q;
    }
  }
  const middle = paragraphs.slice(1, Math.max(2, paragraphs.length - 1));
  const candidates = middle
    .flatMap(p => splitSentences(p))
    .filter(s => s.length >= 40 && s.length <= 140)
    .sort((a, b) => a.length - b.length);
  return candidates[0] || null;
};

/**
 * Returns blocks in reading order:
 *   { type: 'lead', text } | { type: 'p', text } | { type: 'pull', text } | { type: 'break' } | { type: 'closing', text }
 */
export const shapeStory = (paragraphs) => {
  const paras = (paragraphs || []).map(p => p.trim()).filter(Boolean);
  if (paras.length === 0) return [];
  if (paras.length === 1) return [{ type: 'lead', text: paras[0] }];

  // Closing line: the last sentence of the last paragraph (or the whole last paragraph if it's one sentence)
  const body = paras.slice(1);
  let closing = null;
  if (paras.length >= 3) {
    const lastSentences = splitSentences(body[body.length - 1]);
    if (lastSentences.length > 1) {
      closing = lastSentences.pop();
      body[body.length - 1] = lastSentences.join(' ');
    } else {
      closing = body.pop();
    }
  }

  const blocks = [{ type: 'lead', text: paras[0] }];
  const pull = paras.length >= 4 ? findPullQuote(paras) : null;
  const breakAt = body.length >= 4 ? Math.max(2, Math.floor(body.length / 2)) : -1;

  body.forEach((text, i) => {
    if (i === breakAt) blocks.push({ type: 'break' });
    blocks.push({ type: 'p', text });
    if (i === 0 && pull) blocks.push({ type: 'pull', text: pull });
  });
  if (closing) blocks.push({ type: 'closing', text: closing });
  return blocks;
};
