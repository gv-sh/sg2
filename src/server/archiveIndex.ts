/**
 * Archive index: every story in a light form (no images, no full text) for the
 * Archive page's galaxy and grid. Each story gets its broad themes and a short
 * quote. Rebuilt only when stories are added, removed or get their image, or
 * after a few minutes, so repeated visits cost one small query.
 */
import { dataService, tidyTitle, HAS_IMAGE_SQL } from './services.js';

export interface ArchiveTheme {
  id: string;
  label: string;
  count: number;
}

export interface ArchiveStory {
  id: string;
  title: string;
  year: number | null;
  created_at: string;
  has_image: boolean;
  image_thumbnail_url: string | null;
  image_tile_url: string | null;
  themes: string[];
  quote: string | null;
  synopsis: string | null;
  palette: string[] | null;
}

export interface ArchiveIndex {
  facts: string[];
  total: number;
  themes: ArchiveTheme[];
  stories: ArchiveStory[];
}

/** Broad themes, in the order they are shown. Each follows one or more categories. */
const THEMES: { id: string; label: string; categories: string[] }[] = [
  { id: 'planet', label: 'Planet and climate', categories: ['environment'] },
  { id: 'money', label: 'Money and work', categories: ['economics'] },
  { id: 'people', label: 'People and community', categories: ['society'] },
  { id: 'technology', label: 'Technology', categories: ['technology'] },
  { id: 'power', label: 'Power and justice', categories: ['politics', 'legal'] }
];

const THEME_BY_CATEGORY: Record<string, string> = {};
THEMES.forEach((t) => t.categories.forEach((c) => { THEME_BY_CATEGORY[c] = t.id; }));

/** Parameter ids saved by early test builds, mapped to today's ids. */
export function canonicalParamId(id: string): string {
  return id.startsWith('test-category-') ? `narrative-style-${id.slice('test-category-'.length)}` : id;
}

/** Choices are saved flat ({paramId: value}) or grouped by category ({catId: {paramId: value}}). */
export function flattenChoices(promptData: any): [string, any][] {
  let pd = promptData;
  if (typeof pd === 'string') {
    try { pd = JSON.parse(pd); } catch { return []; }
  }
  if (!pd || typeof pd !== 'object') return [];
  if (pd.parameters && typeof pd.parameters === 'object') pd = pd.parameters;
  if (Array.isArray(pd)) return pd.map((x: any) => [canonicalParamId(String(x?.id || x?.parameterId || '')), x?.value]);
  const out: [string, any][] = [];
  for (const [k, v] of Object.entries(pd)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [pk, pv] of Object.entries(v as Record<string, any>)) out.push([canonicalParamId(pk), pv]);
    } else {
      out.push([canonicalParamId(k), v]);
    }
  }
  return out;
}

const stripMarkdown = (s: string) => s.replace(/[*_#>`]+/g, '').replace(/\s+/g, ' ').trim();

/** A short line from the story for quote cards: a line of dialogue if there is one, else a short sentence. */
export function pickQuote(text: string | null | undefined): string | null {
  if (!text) return null;
  let paras = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  if (paras.length && /^(#|\*\*|title\s*:)/i.test(paras[0]) && paras[0].length < 120) paras = paras.slice(1);
  paras = paras.map(stripMarkdown).filter((p) => p.length > 0);
  if (paras.length < 2) return null;

  for (const p of paras.slice(1)) {
    const m = p.match(/[“"]([^”"]{20,140})[”"]/);
    if (m) return m[1].trim();
  }
  const middle = paras.slice(1, -1).length ? paras.slice(1, -1) : paras.slice(1);
  const sentences: string[] = [];
  middle.forEach((p) => (p.match(/[^.!?]+[.!?]+/g) || []).forEach((s) => sentences.push(s.trim())));
  const fits = sentences.filter((s) => s.length >= 50 && s.length <= 130);
  if (!fits.length) return null;
  // A medium-length sentence reads best on a card
  return fits.reduce((best, s) => (Math.abs(s.length - 90) < Math.abs(best.length - 90) ? s : best), fits[0]);
}

const TTL_MS = 5 * 60 * 1000;
let cache: { key: string; at: number; value: ArchiveIndex } | null = null;
let building: Promise<ArchiveIndex> | null = null;

async function stateKey(): Promise<string> {
  // Kept to cheap queries: each one reads an index, never a row's image data
  const a = await dataService.get('SELECT COUNT(*) AS n, MAX(created_at) AS m FROM generated_content');
  const b = await dataService.get('SELECT COUNT(synopsis) AS s FROM generated_content INDEXED BY idx_content_synopsis');
  const c = await dataService.get(`SELECT SUM(${HAS_IMAGE_SQL}) AS i FROM generated_content INDEXED BY idx_content_has_picture`);
  return `${a?.n || 0}|${a?.m || ''}|${c?.i || 0}|${b?.s || 0}`;
}

async function build(key: string): Promise<ArchiveIndex> {
  const params = await dataService.query('SELECT id, category_id FROM parameters');
  const categoryOf: Record<string, string> = {};
  params.forEach((p: any) => { categoryOf[p.id] = p.category_id; });

  const rows = await dataService.query(
    `SELECT id, title, fiction_content, prompt_data, metadata, created_at, synopsis,
            ${HAS_IMAGE_SQL} AS has_image
     FROM generated_content
     ORDER BY created_at DESC`
  );

  const counts: Record<string, number> = {};
  const stories: ArchiveStory[] = rows.map((r: any) => {
    let meta: any = null;
    try { meta = r.metadata ? JSON.parse(r.metadata) : null; } catch { meta = null; }
    const yearNum = Number(meta?.year);
    const themes = new Set<string>();
    flattenChoices(r.prompt_data).forEach(([pid]) => {
      const theme = THEME_BY_CATEGORY[categoryOf[pid]];
      if (theme) themes.add(theme);
    });
    themes.forEach((t) => { counts[t] = (counts[t] || 0) + 1; });
    const created = new Date(r.created_at);
    return {
      id: r.id,
      title: tidyTitle(r.title),
      year: Number.isFinite(yearNum) && yearNum > 0 ? yearNum : null,
      created_at: Number.isNaN(created.getTime()) ? String(r.created_at) : created.toISOString(),
      has_image: Boolean(r.has_image),
      image_thumbnail_url: r.has_image ? `/api/images/${r.id}/thumbnail` : null,
      image_tile_url: r.has_image ? `/api/images/${r.id}/tile` : null,
      themes: THEMES.map((t) => t.id).filter((id) => themes.has(id)),
      quote: pickQuote(r.fiction_content),
      synopsis: r.synopsis ? String(r.synopsis) : null,
      palette: Array.isArray(meta?.palette) && meta.palette.every((c: any) => /^#[0-9a-f]{6}$/i.test(String(c)))
        ? meta.palette.slice(0, 5)
        : null
    };
  });

  const value: ArchiveIndex = {
    facts: await buildFacts(rows),
    total: stories.length,
    themes: THEMES.map((t) => ({ id: t.id, label: t.label, count: counts[t.id] || 0 })),
    stories
  };
  cache = { key, at: Date.now(), value };
  return value;
}

/**
 * A few true sentences about what people have imagined, counted from the stories.
 * Each slider fact counts only the futures that set it, and uses its own end words.
 */
const FACT_SLIDERS: { id: string; subject: string }[] = [
  { id: 'environment-air-purity', subject: 'the air is' },
  { id: 'environment-deforestation', subject: 'the forests are' },
  { id: 'environment-water-clarity', subject: 'the water is' },
  { id: 'society-education-access', subject: 'education is' }
];

async function buildFacts(rows: any[]): Promise<string[]> {
  const facts: string[] = [];
  // The most imagined decade
  const decades: Record<number, number> = {};
  rows.forEach((r: any) => {
    let meta: any = null;
    try { meta = r.metadata ? JSON.parse(r.metadata) : null; } catch { meta = null; }
    const y = Number(meta?.year);
    if (Number.isFinite(y) && y > 0) decades[Math.floor(y / 10) * 10] = (decades[Math.floor(y / 10) * 10] || 0) + 1;
  });
  const top = Object.entries(decades).sort((a, b) => b[1] - a[1])[0];
  if (top) facts.push(`The ${top[0]}s are the most imagined decade, with ${top[1]} futures.`);

  // Slider choices: how many futures sit at each end
  const defs = await dataService.query(`SELECT id, parameter_config FROM parameters WHERE id IN (${FACT_SLIDERS.map(() => '?').join(',')})`, FACT_SLIDERS.map((f) => f.id));
  const cfgOf: Record<string, any> = {};
  defs.forEach((d: any) => { try { cfgOf[d.id] = JSON.parse(d.parameter_config || '{}'); } catch { cfgOf[d.id] = {}; } });
  for (const f of FACT_SLIDERS) {
    const cfg = cfgOf[f.id];
    if (!cfg) continue;
    const min = Number(cfg.min ?? -100);
    const max = Number(cfg.max ?? 100);
    const third = (max - min) / 3;
    const word = (l: any) => String(typeof l === 'string' ? l : l?.label || '').toLowerCase();
    const lowWord = Array.isArray(cfg.labels) && cfg.labels.length ? word(cfg.labels[0]) : String(cfg.minLabel || '').toLowerCase();
    const highWord = Array.isArray(cfg.labels) && cfg.labels.length ? word(cfg.labels[cfg.labels.length - 1]) : String(cfg.maxLabel || '').toLowerCase();
    if (!lowWord || !highWord) continue;
    let low = 0; let high = 0; let set = 0;
    rows.forEach((r: any) => {
      flattenChoices(r.prompt_data).forEach(([pid, v]) => {
        if (canonicalParamId(pid) !== f.id || typeof v !== 'number') return;
        set += 1;
        if (v < min + third) low += 1;
        else if (v > max - third) high += 1;
      });
    });
    if (set < 10) continue; // too few to say anything
    const [moreWord, moreN, lessWord, lessN] = low >= high ? [lowWord, low, highWord, high] : [highWord, high, lowWord, low];
    facts.push(`In ${moreN} of the ${set} futures that chose, ${f.subject} ${moreWord}; in ${lessN}, ${f.subject.split(' ').slice(-1)[0] === 'is' ? 'it is' : 'they are'} ${lessWord}.`);
  }
  return facts;
}

export async function getArchiveIndex(): Promise<ArchiveIndex> {
  const key = await stateKey();
  if (cache) {
    // Serve what is ready straight away; rebuild in the background when stories changed
    // (or the copy is old). Building reads past every image, so nobody waits for it.
    if ((cache.key !== key || Date.now() - cache.at > TTL_MS) && !building) {
      building = build(key)
        .catch((e) => { console.warn('Archive rebuild failed:', e?.message); return cache!.value; })
        .finally(() => { building = null; });
    }
    return cache.value;
  }
  if (!building) {
    building = build(key).finally(() => { building = null; });
  }
  return building;
}

/** Build the archive list once at server start, so the first visitor does not wait */
export function warmArchiveIndex(): void {
  getArchiveIndex().then(() => console.log('Archive list ready')).catch((e) => console.warn('Archive warm-up failed:', e?.message));
}

/** Same shape as saved, with old test parameter ids renamed to today's ids. */
export function canonicalizePromptData(promptData: any): any {
  if (!promptData || typeof promptData !== 'object' || Array.isArray(promptData)) return promptData;
  const out: Record<string, any> = {};
  for (const [k, v] of Object.entries(promptData)) {
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const inner: Record<string, any> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, any>)) inner[canonicalParamId(pk)] = pv;
      out[k] = inner;
    } else {
      out[canonicalParamId(k)] = v;
    }
  }
  return out;
}
