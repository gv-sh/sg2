// Card scenes: small pictures drawn in code behind each card in Simple mode.
// Each building block uses one scene type and a subject (what is drawn). The answer
// becomes a level from 0 to 1 that the scene grows or shrinks to. Positions come from
// a seed, so every deal looks a little different. See docs in the README.
//
// Scene types built so far: grow, fill, crowd. Blocks whose scene is not built yet
// use "ambient": a soft glow in the layer's colour.

/** Small seeded random number generator, so a card keeps its picture between frames */
export const seeded = (seed) => {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Which scene each building block uses: a type, a subject, and settings.
 *  inv: the picture grows as the answers go back towards the first one.
 *  glyphs: for symbol scenes, the pictures for each answer in order. */
const SCENES = {
  // Environment
  'environment-air-purity': { type: 'fill', subject: 'haze' },
  'environment-atmosphere': { type: 'weather', subject: 'sky' },
  'environment-biodiversity': { type: 'grow', subject: 'variety' },
  'environment-deforestation': { type: 'grow', subject: 'forest' },
  'environment-disaster-frequency': { type: 'weather', subject: 'often' },
  'environment-disaster-severity': { type: 'weather', subject: 'force' },
  'environment-disaster-types': { type: 'weather', subject: 'kind' },
  'environment-fauna': { type: 'gather', subject: 'animals' },
  'environment-flora': { type: 'grow', subject: 'plants' },
  'environment-light-quality': { type: 'light', subject: 'glare' },
  'environment-seasonality': { type: 'light', subject: 'seasons' },
  'environment-soil-fertility': { type: 'grow', subject: 'crops' },
  'environment-symbiosis': { type: 'network', subject: 'web' },
  'environment-temperature-range': { type: 'light', subject: 'swing' },
  'environment-urbanisation': { type: 'skyline', subject: 'city' },
  'environment-water-clarity': { type: 'fill', subject: 'water' },
  // Society
  'society-altruism': { type: 'gather', subject: 'give' },
  'society-aspirations': { type: 'light', subject: 'hope' },
  'society-censorship': { type: 'veil', subject: 'redact' },
  'society-community-bonds': { type: 'gather', subject: 'bonds' },
  'society-cultural-norms': { type: 'ink', subject: 'pattern' },
  'society-divine-focus': { type: 'symbol', glyphs: [['stars'], ['tree', 'spirits'], ['lights'], ['sun'], ['glow']] },
  'society-education-access': { type: 'crowd', subject: 'books' },
  'society-educational-content': { type: 'veil', subject: 'book', inv: true },
  'society-family-unit': { type: 'gather', subject: 'family' },
  'society-gender-roles': { type: 'gather', subject: 'lanes' },
  'society-healthcare-access': { type: 'crowd', subject: 'care' },
  'society-innovation': { type: 'symbol', glyphs: [['bulb', 'cross'], ['bulb', 'gate'], ['bulb', 'glow'], ['bulb', 'pedestal'], ['bulb', 'sparks']] },
  'society-knowledge-storage': { type: 'symbol', glyphs: [['mouth'], ['book'], ['screen'], ['cube'], ['dna']] },
  'society-life-expectancy': { type: 'pulse', subject: 'life' },
  'society-mental-health': { type: 'pulse', subject: 'calm' },
  'society-moral-basis': { type: 'balance', subject: 'compass' },
  'society-public-spaces': { type: 'crowd', subject: 'park' },
  'society-rebellion': { type: 'ripple', subject: 'protest' },
  'society-reigious-tolerance': { type: 'gather', subject: 'mix' },
  'society-religions-role': { type: 'symbol', glyphs: [['sun', 'small'], ['sun', 'small'], ['sun'], ['sun', 'big'], ['sun', 'huge']] },
  'society-social-classes': { type: 'stack', subject: 'levels' },
  'society-social-hierarchy': { type: 'stack', subject: 'order' },
  'society-work-life-balance': { type: 'light', subject: 'day' },
  // Economics
  'economics-currency-type': { type: 'symbol', glyphs: [['bar'], ['note'], ['token'], ['sack'], ['swap']] },
  'economics-economic-ideology': { type: 'symbol', glyphs: [['tent'], ['table'], ['factory'], ['castle'], ['ring'], ['half'], ['gear', 'glow']] },
  'economics-environmental-policy': { type: 'balance', subject: 'nature' },
  'economics-equity': { type: 'stack', subject: 'bars' },
  'economics-infrastructure': { type: 'network', subject: 'grid' },
  'economics-innovation-rate': { type: 'orbit', subject: 'spin' },
  'economics-labor-organisation': { type: 'flow', subject: 'line' },
  'economics-market-structure': { type: 'stack', subject: 'shops' },
  'economics-monetory-control': { type: 'network', subject: 'spread' },
  'economics-ownership-models': { type: 'symbol', glyphs: [['house', 'fence'], ['house', 'people'], ['house', 'flag'], ['ring', 'people']] },
  'economics-regulations': { type: 'wall', subject: 'fence' },
  'economics-resource-accesibility': { type: 'wall', subject: 'gate' },
  'economics-resource-availability': { type: 'fill', subject: 'store' },
  'economics-resource-renewability': { type: 'flow', subject: 'cycle' },
  'economics-trade-openness': { type: 'flow', subject: 'trade' },
  // Politics
  'politics-authority': { type: 'veil', subject: 'strings', inv: true },
  'politics-centralization': { type: 'network', subject: 'seat' },
  'politics-civic-engagement': { type: 'ripple', subject: 'voices' },
  'politics-civil-liberties': { type: 'wall', subject: 'boxes', inv: true },
  'politics-diplomatic-stance': { type: 'gather', subject: 'nations' },
  'politics-legitimacy-source': { type: 'light', subject: 'spotlight' },
  'politics-power-distribution': { type: 'network', subject: 'spread' },
  'politics-social-values': { type: 'ink', subject: 'path' },
  'politics-voting-rights': { type: 'crowd', subject: 'ballots' },
  // Legal
  'legal-ai-governance': { type: 'network', subject: 'council' },
  'legal-assembly': { type: 'gather', subject: 'assembly' },
  'legal-contracts': { type: 'ink', subject: 'deal' },
  'legal-corruption': { type: 'balance', subject: 'coins' },
  'legal-dispute-resolution': { type: 'balance', subject: 'fight' },
  'legal-enforcement-bodies': { type: 'crowd', subject: 'patrol' },
  'legal-freedom-of-speech': { type: 'ripple', subject: 'speech' },
  'legal-genetic-laws': { type: 'symbol', glyphs: [['dna', 'lock'], ['dna', 'tag'], ['dna', 'cross'], ['dna', 'sparks'], ['dna', 'crown']] },
  'legal-legal-philosophy': { type: 'symbol', glyphs: [['scales'], ['scales', 'bolt'], ['scales', 'mend'], ['scales', 'people'], ['scales', 'hand'], ['scales', 'fist']] },
  'legal-moral-basis': { type: 'ink', subject: 'rules' },
  'legal-movement': { type: 'wall', subject: 'paths' },
  'legal-penalties': { type: 'symbol', glyphs: [['coin'], ['bolt'], ['bars'], ['boat'], ['hand'], ['eraser'], ['dna']] },
  'legal-prisons': { type: 'veil', subject: 'bars' },
  'legal-source-of-law': { type: 'symbol', glyphs: [['book', 'glow'], ['ring', 'people'], ['seats'], ['papers'], ['factory'], ['chip']] },
  'legal-sovereignty': { type: 'wall', subject: 'border', inv: true },
  'legal-surveillance': { type: 'crowd', subject: 'eyes' },
  'legal-transparency': { type: 'veil', subject: 'frost', inv: true },
  'legal-trials': { type: 'symbol', glyphs: [['torches'], ['seats'], ['gavel'], ['eye'], ['hands']] },
  'legal-use-of-force': { type: 'pulse', subject: 'grip' },
  // Technology
  'technology-ai-integration': { type: 'network', subject: 'ai' },
  'technology-ai-rights': { type: 'symbol', glyphs: [['robot'], ['robot', 'shield'], ['robot', 'ballot'], ['robot', 'flag']] },
  'technology-communication': { type: 'ripple', subject: 'signals' },
  'technology-cybernetic-mods': { type: 'symbol', glyphs: [['person'], ['person', 'glasses'], ['person', 'chipdot'], ['person', 'brain'], ['person', 'machine']] },
  'technology-data-privacy': { type: 'veil', subject: 'data' },
  'technology-energy-sources': { type: 'symbol', glyphs: [['chimney'], ['atom'], ['sun', 'turbine'], ['vents'], ['star'], ['atom', 'sparks'], ['sparkle']] },
  'technology-genetic-editing': { type: 'symbol', glyphs: [['dna', 'lock'], ['dna', 'mend'], ['dna', 'glow'], ['dna', 'branch'], ['paw'], ['dna', 'sparkle']] },
  'technology-post-scarcity': { type: 'fill', subject: 'store' },
  'technology-space-colonization': { type: 'orbit', subject: 'space' },
  'technology-technology-adoption': { type: 'skyline', subject: 'tech' },
  'technology-time-manipulation': { type: 'orbit', subject: 'clock' },
  'technology-transportation': { type: 'flow', subject: 'speed' },
  // How it's told
  'narrative-ethos': { type: 'light', subject: 'dawn' },
  'narrative-message': { type: 'symbol', glyphs: [['star'], ['mirror'], ['fork'], ['ring']] },
  'narrative-plot-structure': { type: 'ink', subject: 'threads' },
  'narrative-point-of-view': { type: 'symbol', glyphs: [['eye'], ['hand'], ['eye', 'high']] },
  'narrative-style-type': { type: 'ink', subject: 'style' },
  'narrative-tone-mood': { type: 'light', subject: 'mood' }
};

export const sceneFor = (param) => SCENES[param.id] || { type: 'ambient' };

const lerp = (a, b, t) => a + (b - a) * t;
const mix = (c1, c2, t) => c1.map((v, i) => Math.round(lerp(v, c2[i], t)));
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const hexRgb = (hex) => {
  const h = (hex || '#888888').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((x) => x + x).join('') : h, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** Things a scene places once per seed and size (trees, people, specks) */
export const layout = (spec, w, h, seed) => {
  const r = seeded(seed);
  const n = (k) => Array.from({ length: k }, (_, i) => i);
  switch (spec.type) {
    case 'grow': {
      const count = spec.subject === 'crops' ? 9 : spec.subject === 'variety' ? 34 : Math.max(14, Math.round(w / 16));
      return n(count).map((i) => ({
        x: spec.subject === 'crops' ? (i + 0.5) * (w / count) : r() * w,
        base: h - r() * h * 0.06,
        size: 0.5 + r() * 0.5,
        phase: r() * Math.PI * 2,
        shade: r(),
        kind: Math.floor(r() * 4),
        rank: r()
      })).sort((a, b) => a.base - b.base);
    }
    case 'fill':
      return n(60).map(() => ({ x: r(), y: r(), s: 1 + r() * 2.2, v: 0.2 + r() * 0.6, phase: r() * 6 }));
    case 'crowd': {
      const cols = Math.max(6, Math.round(w / 34));
      const rows = Math.max(3, Math.round((h * 0.5) / 34));
      const out = [];
      for (let y = 0; y < rows; y += 1) {
        for (let x = 0; x < cols; x += 1) {
          out.push({
            x: ((x + 0.5 + (r() - 0.5) * 0.7) / cols) * w,
            y: h * 0.42 + ((y + 0.5 + (r() - 0.5) * 0.6) / rows) * h * 0.52,
            phase: r() * 6,
            rank: r(),
            blink: 2 + r() * 6
          });
        }
      }
      return out;
    }
    default:
      // Everything else: a pool of random points the scene can use as it likes
      return n(70).map(() => ({ x: r(), y: r(), s: 1 + r() * 2, v: 0.15 + r() * 0.5, phase: r() * 6, rank: r(), k: Math.floor(r() * 6) }));
  }
};

/** Draw one frame. t is seconds, level 0..1, items from layout(). */
export const draw = (ctx, w, h, t, level, spec, items, color, pick = {}) => {
  ctx.clearRect(0, 0, w, h);
  let L = Math.max(0, Math.min(1, level));
  if (spec.inv) L = 1 - L;
  const P = { idx: pick.idx ?? -1, n: pick.n || 0, age: pick.age ?? 9, color: hexRgb(color) };
  switch (spec.type) {
    case 'grow': return drawGrow(ctx, w, h, t, L, spec.subject, items);
    case 'fill': return drawFill(ctx, w, h, t, L, spec.subject, items);
    case 'crowd': return drawCrowd(ctx, w, h, t, L, spec.subject, items, P);
    case 'symbol': return drawSymbol(ctx, w, h, t, spec, P, items);
    case 'weather': return drawWeather(ctx, w, h, t, L, spec.subject, items, P);
    case 'gather': return drawGather(ctx, w, h, t, L, spec.subject, items, P);
    case 'stack': return drawStack(ctx, w, h, t, L, spec.subject, items, P);
    case 'network': return drawNetwork(ctx, w, h, t, L, spec.subject, items, P);
    case 'flow': return drawFlow(ctx, w, h, t, L, spec.subject, items, P);
    case 'light': return drawLight(ctx, w, h, t, L, spec.subject, items, P);
    case 'veil': return drawVeil(ctx, w, h, t, L, spec.subject, items, P);
    case 'wall': return drawWall(ctx, w, h, t, L, spec.subject, items, P);
    case 'pulse': return drawPulse(ctx, w, h, t, L, spec.subject, P);
    case 'ripple': return drawRipple(ctx, w, h, t, L, spec.subject, items, P);
    case 'balance': return drawBalance(ctx, w, h, t, L, spec.subject, P);
    case 'ink': return drawInk(ctx, w, h, t, L, spec.subject, items, P);
    case 'orbit': return drawOrbit(ctx, w, h, t, L, spec.subject, P);
    case 'skyline': return drawSkyline(ctx, w, h, t, L, spec.subject, items, P);
    default: return drawAmbient(ctx, w, h, t, L, items, color);
  }
};

const GREENS = [[47, 107, 69], [63, 164, 106], [37, 87, 58], [88, 150, 90]];

function drawGrow(ctx, w, h, t, L, subject, items) {
  const groundY = h;
  if (subject === 'crops') {
    // Rows of stalks; dry cracks when barren
    if (L < 0.25) {
      ctx.strokeStyle = 'rgba(140,110,70,0.35)'; ctx.lineWidth = 1;
      for (let i = 0; i < 6; i += 1) {
        ctx.beginPath(); ctx.moveTo((i / 6) * w, h - 4); ctx.lineTo((i / 6) * w + 18, h - 14); ctx.lineTo((i / 6) * w + 30, h - 6); ctx.stroke();
      }
    }
    items.forEach((it) => {
      const stalks = 5;
      for (let k = 0; k < stalks; k += 1) {
        const x = it.x + (k - 2) * 6;
        const tall = h * (0.08 + 0.42 * L) * (0.8 + it.size * 0.3);
        if (tall < 4) continue;
        const sway = Math.sin(t * 1.2 + it.phase + k) * 2 * L;
        ctx.strokeStyle = rgba(mix([150, 140, 70], [120, 170, 80], L), 0.85); ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.moveTo(x, groundY); ctx.quadraticCurveTo(x, groundY - tall / 2, x + sway, groundY - tall); ctx.stroke();
        if (L > 0.5) { ctx.fillStyle = 'rgba(235,184,64,0.8)'; ctx.beginPath(); ctx.ellipse(x + sway, groundY - tall, 2, 5, 0, 0, 7); ctx.fill(); }
      }
    });
    return;
  }
  const visible = (it) => it.rank < (subject === 'forest' ? 0.05 + L * 0.95 : 0.04 + L * 0.96);
  items.forEach((it) => {
    const sway = Math.sin(t * 0.9 + it.phase) * 2.2;
    if (!visible(it)) {
      if (subject === 'forest') { ctx.fillStyle = 'rgba(110,85,60,0.7)'; ctx.fillRect(it.x - 3, it.base - 6, 6, 6); }
      return;
    }
    const g = GREENS[Math.floor(it.shade * GREENS.length)];
    if (subject === 'forest') {
      const th = h * (0.22 + 0.24 * it.size);
      ctx.fillStyle = 'rgba(80,60,40,0.9)'; ctx.fillRect(it.x - 1.5, it.base - th * 0.22, 3, th * 0.22);
      ctx.fillStyle = rgba(g, 0.92);
      for (let k = 0; k < 2; k += 1) {
        const top = it.base - th + k * th * 0.28; const half = th * (0.2 + k * 0.05);
        ctx.beginPath(); ctx.moveTo(it.x + sway * (1 - k * 0.4), top); ctx.lineTo(it.x + half, it.base - th * 0.2 + k * 0.01); ctx.lineTo(it.x - half, it.base - th * 0.2); ctx.closePath(); ctx.fill();
      }
    } else if (subject === 'plants') {
      const r = 6 + 16 * it.size * (0.4 + L);
      ctx.fillStyle = rgba(g, 0.85);
      ctx.beginPath(); ctx.ellipse(it.x + sway, it.base - r * 0.7, r, r * 0.75, 0, 0, 7); ctx.fill();
      if (L > 0.8) { ctx.strokeStyle = rgba(g, 0.6); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(it.x, it.base); ctx.quadraticCurveTo(it.x + 20, it.base - h * 0.5, it.x + sway * 3, it.base - h * 0.75); ctx.stroke(); }
    } else {
      // variety: more kinds of shape and colour as the level rises
      const kinds = 1 + Math.round(L * 3);
      const kind = it.kind % kinds;
      const hue = kinds > 2 ? [g, [235, 184, 64], [155, 93, 229], [232, 96, 60]][it.kind % 4] : g;
      const s = 8 + 14 * it.size;
      ctx.fillStyle = rgba(hue, 0.85);
      ctx.beginPath();
      if (kind === 0) { ctx.moveTo(it.x + sway, it.base - s * 2); ctx.lineTo(it.x + s * 0.6, it.base); ctx.lineTo(it.x - s * 0.6, it.base); }
      else if (kind === 1) ctx.arc(it.x + sway, it.base - s, s * 0.7, 0, 7);
      else if (kind === 2) { ctx.rect(it.x - 1.5 + sway * 0.5, it.base - s * 2.2, 3, s * 2.2); ctx.arc(it.x + sway, it.base - s * 2.2, 4, 0, 7); }
      else { for (let p = 0; p < 5; p += 1) { const a = (p / 5) * 6.28 + t * 0.2; ctx.moveTo(it.x, it.base - s); ctx.arc(it.x + Math.cos(a) * s * 0.5 + sway * 0.3, it.base - s + Math.sin(a) * s * 0.5, 3.5, 0, 7); } }
      ctx.fill();
      // post-natural: a faint glow on everything
      if (L > 0.9) { ctx.fillStyle = 'rgba(120,220,255,0.12)'; ctx.beginPath(); ctx.arc(it.x, it.base - s, s * 1.3, 0, 7); ctx.fill(); }
    }
  });
}

function drawFill(ctx, w, h, t, L, subject, items) {
  if (subject === 'haze') {
    const surface = h * (1 - (0.06 + 0.82 * L));
    const c = mix([190, 170, 120], [175, 185, 60], L);
    const g = ctx.createLinearGradient(0, surface, 0, h);
    g.addColorStop(0, rgba(c, 0.18 + 0.45 * L)); g.addColorStop(1, rgba(c, 0.06 + 0.2 * L));
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 12) ctx.lineTo(x, surface + Math.sin(x / 40 + t * 0.6) * 3);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    items.forEach((p) => {
      const y = surface + (((p.y * (h - surface)) - t * 8 * p.v) % (h - surface) + (h - surface)) % (h - surface);
      ctx.fillStyle = `rgba(255,240,200,${0.12 + 0.35 * L})`; ctx.beginPath(); ctx.arc(p.x * w + Math.sin(t + p.phase) * 3, y, p.s * (0.6 + L * 0.6), 0, 7); ctx.fill();
    });
    return;
  }
  if (subject === 'water') {
    const surface = h * 0.5;
    const c = mix([70, 150, 200], [25, 30, 22], L);
    ctx.fillStyle = rgba(c, 0.35 + 0.55 * L);
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += 10) ctx.lineTo(x, surface + Math.sin(x / 30 + t * 1.2) * 2.5);
    ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    // fish fade out as the water darkens
    items.slice(0, 7).forEach((p, i) => {
      const x = ((p.x * w + t * 14 * p.v * (i % 2 ? 1 : -1)) % (w + 40) + w + 40) % (w + 40) - 20;
      const y = surface + 20 + p.y * (h - surface - 30);
      ctx.fillStyle = `rgba(235,184,64,${Math.max(0, 0.75 - L) })`;
      ctx.beginPath(); ctx.ellipse(x, y, 6, 3, 0, 0, 7); ctx.fill();
    });
    if (L > 0.8) { ctx.strokeStyle = 'rgba(160,120,200,0.25)'; ctx.beginPath(); ctx.moveTo(0, surface); ctx.lineTo(w, surface); ctx.stroke(); }
    return;
  }
  // store: a store of goods filling up
  const surface = h * (1 - (0.03 + 0.8 * L));
  const g = ctx.createLinearGradient(0, surface, 0, h);
  g.addColorStop(0, 'rgba(235,184,64,0.5)'); g.addColorStop(1, 'rgba(140,100,30,0.25)');
  ctx.fillStyle = g; ctx.fillRect(0, surface, w, h - surface);
  items.slice(0, 30).forEach((p) => {
    const y = surface + p.y * (h - surface);
    ctx.fillStyle = 'rgba(255,225,150,0.35)'; ctx.fillRect(p.x * w, y + Math.sin(t + p.phase) * 1.5, 3, 3);
  });
}

function drawCrowd(ctx, w, h, t, L, subject, items, P = {}) {
  // Some crowds pick who is marked by the kind of answer, not by an amount
  const modes = {
    care: [(it) => true, (it) => it.rank < 0.4, (it) => it.x < w * 0.35, (it) => it.rank < 0.2, (it) => it.rank < 0.55 && Math.sin(t * 2 + it.phase) > -0.2],
    park: [(it) => it.rank < 0.35, (it) => it.rank < 0.85, (it) => it.rank < 0.6, (it) => it.rank < 0.95, (it) => it.rank < 0.7],
    patrol: [() => false, (it) => it.rank < 0.25, (it) => it.rank < 0.3, (it) => it.rank < 0.3, (it) => it.rank < 0.3, (it) => it.rank < 0.35]
  };
  const lit = modes[subject] && P.idx >= 0 ? (modes[subject][P.idx] || ((it) => it.rank < L)) : (it) => it.rank < L;
  items.forEach((it) => {
    const on = lit(it);
    const bob = Math.sin(t * 1.4 + it.phase) * 1.2;
    if (subject === 'eyes') {
      // eyes open as surveillance rises, and blink now and then
      const blinkNow = on && ((t + it.phase) % it.blink) < 0.14;
      const open = on ? (blinkNow ? 0.1 : 1) : 0.08;
      ctx.strokeStyle = on ? 'rgba(76,201,240,0.85)' : 'rgba(76,201,240,0.18)'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(it.x - 9, it.y);
      ctx.quadraticCurveTo(it.x, it.y - 8 * open, it.x + 9, it.y); ctx.quadraticCurveTo(it.x, it.y + 8 * open, it.x - 9, it.y); ctx.stroke();
      if (on && !blinkNow) { ctx.fillStyle = 'rgba(76,201,240,0.95)'; ctx.beginPath(); ctx.arc(it.x + Math.sin(t * 0.5 + it.phase) * 2, it.y, 2.6, 0, 7); ctx.fill(); }
      return;
    }
    const c = on ? [235, 184, 64] : [90, 90, 100];
    const y = it.y + (on ? bob : 0);
    ctx.fillStyle = rgba(c, on ? 0.95 : 0.5);
    ctx.beginPath(); ctx.arc(it.x, y - 9, 3.4, 0, 7); ctx.fill();
    ctx.fillStyle = rgba(c, on ? 0.6 : 0.3);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(it.x - 4.5, y - 4.5, 9, 10, [4, 4, 1, 1]) : ctx.rect(it.x - 4.5, y - 4.5, 9, 10); ctx.fill();
    if (on && subject === 'books') { ctx.fillStyle = 'rgba(245,245,245,0.9)'; ctx.fillRect(it.x + 4, y - 2, 6, 5); }
    if (on && subject === 'ballots') { ctx.fillStyle = 'rgba(245,245,245,0.9)'; ctx.fillRect(it.x + 3, y - 13, 6, 7); }
    if (on && subject === 'care') { ctx.fillStyle = 'rgba(232,96,60,0.95)'; ctx.fillRect(it.x + 5, y - 14, 5, 1.6); ctx.fillRect(it.x + 6.7, y - 15.7, 1.6, 5); }
    if (subject === 'park' && it.rank > 0.97) { ctx.fillStyle = 'rgba(63,164,106,0.7)'; ctx.beginPath(); ctx.arc(it.x, y - 16, 9, 0, 7); ctx.fill(); }
    if (subject === 'park' && P.idx === 0 && it.rank < 0.03) { eyeAt(ctx, it.x, h * 0.25, 1, t, it.phase); }
    if (subject === 'park' && P.idx === 2 && it.rank > 0.9) { ctx.fillStyle = 'rgba(235,184,64,0.5)'; ctx.fillRect(it.x - 8, h * 0.3, 16, 9); }
    if (subject === 'park' && P.idx === 4 && on) { ctx.strokeStyle = 'rgba(76,201,240,0.5)'; ctx.strokeRect(it.x - 6, y - 15, 12, 20); }
    if (on && subject === 'patrol') {
      const k = P.idx;
      if (k === 3) { ctx.fillStyle = 'rgba(0,0,0,0.55)'; ctx.beginPath(); ctx.arc(it.x, y - 4, 9, 0, 7); ctx.fill(); }
      if (k === 2 || k === 4) { ctx.fillStyle = k === 2 ? 'rgba(59,130,246,0.95)' : 'rgba(160,160,170,0.95)'; ctx.fillRect(it.x - 4, y - 14, 8, 3); }
      if (k === 5) { const dy = y - 30 + Math.sin(t * 3 + it.phase) * 3; ctx.strokeStyle = 'rgba(200,200,210,0.9)'; ctx.beginPath(); ctx.moveTo(it.x - 8, dy); ctx.lineTo(it.x + 8, dy); ctx.stroke(); ctx.fillStyle = 'rgba(232,96,60,0.9)'; ctx.beginPath(); ctx.arc(it.x, dy + 2, 1.6, 0, 7); ctx.fill(); }
    }
    if (on && subject === 'people' && Math.sin(t * 0.7 + it.phase) > 0.92) { ctx.strokeStyle = 'rgba(235,184,64,0.5)'; ctx.beginPath(); ctx.arc(it.x, y - 4, 10, 0, 7); ctx.stroke(); }
  });
}

function drawAmbient(ctx, w, h, t, L, items, color) {
  const c = hexRgb(color);
  const cx = w * (0.5 + Math.sin(t * 0.15) * 0.15); const cy = h * (0.62 + Math.cos(t * 0.11) * 0.08);
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.6);
  g.addColorStop(0, rgba(c, 0.10 + 0.22 * L)); g.addColorStop(1, rgba(c, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  items.forEach((p) => {
    const y = ((p.y * h - t * 6 * p.v) % h + h) % h;
    ctx.fillStyle = rgba(c, 0.15 + 0.35 * L); ctx.beginPath(); ctx.arc(p.x * w + Math.sin(t * 0.6 + p.phase) * 4, y, p.s, 0, 7); ctx.fill();
  });
}

// ---------------------------------------------------------------------------
// Shared bits
const Y = [235, 184, 64];
const INK = 'rgba(232,232,238,0.85)';
const SOFT = 'rgba(232,232,238,0.35)';
const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
const figure = (ctx, x, y, c, a = 1, s = 1) => {
  ctx.fillStyle = rgba(c, a); ctx.beginPath(); ctx.arc(x, y - 9 * s, 3.3 * s, 0, 7); ctx.fill();
  ctx.fillStyle = rgba(c, a * 0.6); ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x - 4.5 * s, y - 4.5 * s, 9 * s, 10 * s, [4 * s, 4 * s, 1, 1]); else ctx.rect(x - 4.5 * s, y - 4.5 * s, 9 * s, 10 * s);
  ctx.fill();
};
function eyeAt(ctx, x, y, s, t, phase) {
  const blink = ((t + phase) % 5) < 0.14;
  ctx.strokeStyle = 'rgba(76,201,240,0.85)'; ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(x - 12 * s, y); ctx.quadraticCurveTo(x, y - (blink ? 1 : 10) * s, x + 12 * s, y); ctx.quadraticCurveTo(x, y + (blink ? 1 : 10) * s, x - 12 * s, y); ctx.stroke();
  if (!blink) { ctx.fillStyle = 'rgba(76,201,240,0.95)'; ctx.beginPath(); ctx.arc(x + Math.sin(t * 0.5) * 2 * s, y, 3.4 * s, 0, 7); ctx.fill(); }
}

// ---------------------------------------------------------------------------
// Symbol: each answer has its own small picture, drawn from simple pieces
const GLYPH = {
  stars: (c, x, y, s, t) => { for (let i = 0; i < 14; i += 1) { const a = i * 2.4; c.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(t * 2 + i)})`; c.fillRect(x + Math.cos(a) * s * (0.4 + (i % 4) * 0.25), y - 30 + Math.sin(a) * s * 0.5, 2, 2); } },
  tree: (c, x, y, s) => { c.fillStyle = 'rgba(90,70,50,0.9)'; c.fillRect(x - 4, y - s * 0.2, 8, s * 0.6); c.fillStyle = 'rgba(63,164,106,0.85)'; c.beginPath(); c.arc(x, y - s * 0.4, s * 0.45, 0, 7); c.fill(); },
  spirits: (c, x, y, s, t) => { for (let i = 0; i < 5; i += 1) { c.fillStyle = 'rgba(180,255,220,0.6)'; c.beginPath(); c.arc(x + Math.cos(t * 0.7 + i * 1.3) * s * 0.7, y - s * 0.5 + Math.sin(t + i) * s * 0.3, 3, 0, 7); c.fill(); } },
  lights: (c, x, y, s, t) => { for (let i = 0; i < 7; i += 1) { const xx = x + (i - 3) * s * 0.28; const g = c.createRadialGradient(xx, y - s * 0.4, 0, xx, y - s * 0.4, 14); g.addColorStop(0, `rgba(255,220,140,${0.6 + 0.3 * Math.sin(t * 2 + i)})`); g.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = g; c.fillRect(xx - 14, y - s * 0.4 - 14, 28, 28); } },
  sun: (c, x, y, s, t, size = 1) => { const r = s * 0.28 * size; c.fillStyle = rgba(Y, 0.95); c.beginPath(); c.arc(x, y - s * 0.4, r, 0, 7); c.fill(); c.strokeStyle = rgba(Y, 0.7); c.lineWidth = 2; for (let i = 0; i < 12; i += 1) { const a = i * 0.524 + t * 0.15; c.beginPath(); c.moveTo(x + Math.cos(a) * r * 1.3, y - s * 0.4 + Math.sin(a) * r * 1.3); c.lineTo(x + Math.cos(a) * r * 1.7, y - s * 0.4 + Math.sin(a) * r * 1.7); c.stroke(); } },
  glow: (c, x, y, s, t) => { const g = c.createRadialGradient(x, y - s * 0.4, 0, x, y - s * 0.4, s * 1.4); g.addColorStop(0, `rgba(255,225,150,${0.45 + 0.1 * Math.sin(t)})`); g.addColorStop(1, 'rgba(255,225,150,0)'); c.fillStyle = g; c.fillRect(x - s * 1.5, y - s * 2, s * 3, s * 3); },
  bulb: (c, x, y, s) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.arc(x, y - s * 0.5, s * 0.25, Math.PI * 0.8, Math.PI * 2.2); c.lineTo(x + s * 0.1, y - s * 0.1); c.lineTo(x - s * 0.1, y - s * 0.1); c.closePath(); c.stroke(); c.fillRect(x - s * 0.1, y - s * 0.06, s * 0.2, 4); },
  cross: (c, x, y, s) => { c.strokeStyle = 'rgba(232,96,60,0.9)'; c.lineWidth = 3; c.beginPath(); c.moveTo(x - s * 0.35, y - s * 0.85); c.lineTo(x + s * 0.35, y - s * 0.05); c.moveTo(x + s * 0.35, y - s * 0.85); c.lineTo(x - s * 0.35, y - s * 0.05); c.stroke(); },
  gate: (c, x, y, s) => { c.strokeStyle = SOFT; c.lineWidth = 2; for (let i = -3; i <= 3; i += 1) { c.beginPath(); c.moveTo(x + i * s * 0.12, y - s * 0.95); c.lineTo(x + i * s * 0.12, y + 2); c.stroke(); } },
  pedestal: (c, x, y, s) => { c.fillStyle = SOFT; c.fillRect(x - s * 0.3, y, s * 0.6, 6); c.fillRect(x - s * 0.2, y - 4, s * 0.4, 4); },
  sparks: (c, x, y, s, t) => { for (let i = 0; i < 12; i += 1) { const a = i * 0.52 + t; const r = s * (0.45 + 0.25 * ((t * 1.5 + i * 0.3) % 1)); c.fillStyle = rgba(Y, 0.8); c.fillRect(x + Math.cos(a) * r, y - s * 0.5 + Math.sin(a) * r, 2.5, 2.5); } },
  mouth: (c, x, y, s, t) => { c.strokeStyle = INK; c.lineWidth = 2; for (let i = 1; i <= 3; i += 1) { c.globalAlpha = Math.max(0, 1 - ((t * 0.8 + i / 3) % 1)); c.beginPath(); c.arc(x - s * 0.3, y - s * 0.45, s * 0.2 * i * ((t * 0.8 + i / 3) % 1 + 0.5), -0.6, 0.6); c.stroke(); } c.globalAlpha = 1; },
  book: (c, x, y, s) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y - s * 0.2); c.lineTo(x - s * 0.45, y - s * 0.3); c.lineTo(x - s * 0.45, y - s * 0.85); c.lineTo(x, y - s * 0.75); c.lineTo(x + s * 0.45, y - s * 0.85); c.lineTo(x + s * 0.45, y - s * 0.3); c.closePath(); c.moveTo(x, y - s * 0.2); c.lineTo(x, y - s * 0.75); c.stroke(); },
  screen: (c, x, y, s, t) => { c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x - s * 0.45, y - s * 0.85, s * 0.9, s * 0.55); c.fillStyle = `rgba(59,130,246,${0.25 + 0.1 * Math.sin(t * 3)})`; c.fillRect(x - s * 0.4, y - s * 0.8, s * 0.8, s * 0.45); c.fillRect(x - 3, y - s * 0.3, 6, s * 0.12); },
  cube: (c, x, y, s, t) => { const a = t * 0.6; const pts = [[-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1], [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]].map(([px, py, pz]) => { const rx = px * Math.cos(a) - pz * Math.sin(a); const rz = px * Math.sin(a) + pz * Math.cos(a); return [x + rx * s * 0.25 + rz * s * 0.05, y - s * 0.5 + py * s * 0.25]; }); c.strokeStyle = 'rgba(120,220,255,0.8)'; c.lineWidth = 1.5; [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]].forEach(([i, j]) => { c.beginPath(); c.moveTo(...pts[i]); c.lineTo(...pts[j]); c.stroke(); }); },
  dna: (c, x, y, s, t) => { for (let i = 0; i < 16; i += 1) { const yy = y - s * 0.05 - i * s * 0.06; const ph = i * 0.6 + t * 1.2; const dx = Math.sin(ph) * s * 0.2; c.fillStyle = 'rgba(155,93,229,0.9)'; c.beginPath(); c.arc(x + dx, yy, 2.4, 0, 7); c.fill(); c.fillStyle = 'rgba(76,201,240,0.9)'; c.beginPath(); c.arc(x - dx, yy, 2.4, 0, 7); c.fill(); if (i % 2 === 0) { c.strokeStyle = SOFT; c.beginPath(); c.moveTo(x + dx, yy); c.lineTo(x - dx, yy); c.stroke(); } } },
  lock: (c, x, y, s) => { c.strokeStyle = 'rgba(232,96,60,0.95)'; c.lineWidth = 2.5; c.strokeRect(x + s * 0.18, y - s * 0.5, s * 0.3, s * 0.24); c.beginPath(); c.arc(x + s * 0.33, y - s * 0.5, s * 0.1, Math.PI, 0); c.stroke(); },
  tag: (c, x, y, s) => { c.fillStyle = rgba(Y, 0.9); c.fillRect(x + s * 0.18, y - s * 0.62, s * 0.32, s * 0.15); },
  mend: (c, x, y, s, t) => { c.strokeStyle = `rgba(63,164,106,${0.5 + 0.4 * Math.sin(t * 2)})`; c.lineWidth = 3; c.beginPath(); c.moveTo(x + s * 0.3, y - s * 0.5); c.lineTo(x + s * 0.45, y - s * 0.5); c.moveTo(x + s * 0.375, y - s * 0.58); c.lineTo(x + s * 0.375, y - s * 0.42); c.stroke(); },
  branch: (c, x, y, s, t) => { GLYPH.dna(c, x + s * 0.3, y - s * 0.1, s * 0.6, t); },
  crown: (c, x, y, s) => { c.fillStyle = rgba(Y, 0.95); c.beginPath(); c.moveTo(x - s * 0.2, y - s * 1.05); c.lineTo(x - s * 0.1, y - s * 1.17); c.lineTo(x, y - s * 1.05); c.lineTo(x + s * 0.1, y - s * 1.17); c.lineTo(x + s * 0.2, y - s * 1.05); c.lineTo(x + s * 0.2, y - s * 0.98); c.lineTo(x - s * 0.2, y - s * 0.98); c.fill(); },
  sparkle: (c, x, y, s, t) => { for (let i = 0; i < 20; i += 1) { const a = i * 1.7; const r = s * 0.6 * ((i * 0.37 + t * 0.2) % 1); c.fillStyle = `rgba(200,240,255,${0.8 - r / s})`; c.fillRect(x + Math.cos(a) * r, y - s * 0.5 + Math.sin(a) * r, 2, 2); } },
  bar: (c, x, y, s, t) => { c.fillStyle = rgba(Y, 0.9); c.beginPath(); c.moveTo(x - s * 0.35, y - s * 0.2); c.lineTo(x - s * 0.25, y - s * 0.45); c.lineTo(x + s * 0.25, y - s * 0.45); c.lineTo(x + s * 0.35, y - s * 0.2); c.fill(); c.fillStyle = `rgba(255,255,255,${0.3 + 0.3 * Math.sin(t * 2)})`; c.fillRect(x - s * 0.2, y - s * 0.42, s * 0.12, 3); },
  note: (c, x, y, s) => { c.fillStyle = 'rgba(63,164,106,0.75)'; c.fillRect(x - s * 0.4, y - s * 0.65, s * 0.8, s * 0.38); c.strokeStyle = INK; c.strokeRect(x - s * 0.4, y - s * 0.65, s * 0.8, s * 0.38); c.beginPath(); c.arc(x, y - s * 0.46, s * 0.1, 0, 7); c.stroke(); },
  token: (c, x, y, s, t) => { c.strokeStyle = 'rgba(120,220,255,0.9)'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 6; i += 1) { const a = i * 1.047 + t * 0.4; c.lineTo(x + Math.cos(a) * s * 0.3, y - s * 0.5 + Math.sin(a) * s * 0.3); } c.closePath(); c.stroke(); },
  sack: (c, x, y, s) => { c.fillStyle = 'rgba(190,160,100,0.85)'; c.beginPath(); c.ellipse(x, y - s * 0.35, s * 0.3, s * 0.3, 0, 0, 7); c.fill(); c.fillRect(x - s * 0.08, y - s * 0.72, s * 0.16, s * 0.12); },
  swap: (c, x, y, s, t) => { const d = Math.sin(t * 1.5) * s * 0.06; figure(c, x - s * 0.4, y, [232, 232, 238], 0.8, 1.6); figure(c, x + s * 0.4, y, [232, 232, 238], 0.8, 1.6); c.fillStyle = rgba(Y, 0.9); c.fillRect(x - s * 0.12 + d, y - s * 0.3, 8, 8); c.fillStyle = 'rgba(63,164,106,0.9)'; c.beginPath(); c.arc(x + s * 0.12 - d, y - s * 0.26, 4, 0, 7); c.fill(); },
  tent: (c, x, y, s) => { c.fillStyle = 'rgba(232,96,60,0.8)'; c.beginPath(); c.moveTo(x - s * 0.45, y - s * 0.55); c.lineTo(x, y - s * 0.85); c.lineTo(x + s * 0.45, y - s * 0.55); c.fill(); c.strokeStyle = INK; c.strokeRect(x - s * 0.4, y - s * 0.55, s * 0.8, s * 0.45); },
  table: (c, x, y, s) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - s * 0.35, s * 0.35, s * 0.12, 0, 0, 7); c.stroke(); for (let i = 0; i < 6; i += 1) { const a = i * 1.047; figure(c, x + Math.cos(a) * s * 0.5, y - s * 0.25 + Math.sin(a) * s * 0.2, Y, 0.85); } },
  factory: (c, x, y, s, t) => { c.fillStyle = 'rgba(150,150,160,0.8)'; c.fillRect(x - s * 0.45, y - s * 0.4, s * 0.9, s * 0.4); c.fillRect(x + s * 0.2, y - s * 0.75, s * 0.12, s * 0.35); for (let i = 0; i < 4; i += 1) { c.fillStyle = `rgba(200,200,200,${0.3 - i * 0.06})`; c.beginPath(); c.arc(x + s * 0.26 + i * 6, y - s * 0.8 - i * 8 - (t * 6) % 8, 4 + i, 0, 7); c.fill(); } },
  castle: (c, x, y, s) => { c.fillStyle = 'rgba(150,140,130,0.85)'; c.fillRect(x - s * 0.35, y - s * 0.55, s * 0.7, s * 0.55); for (let i = -2; i <= 2; i += 1) c.fillRect(x + i * s * 0.14 - 4, y - s * 0.65, 8, s * 0.1); c.fillStyle = 'rgba(63,164,106,0.5)'; c.fillRect(x - s * 0.9, y - 6, s * 1.8, 6); },
  ring: (c, x, y, s, t) => { c.strokeStyle = rgba(Y, 0.8); c.lineWidth = 2; c.beginPath(); c.arc(x, y - s * 0.45, s * 0.35, t * 0.3, t * 0.3 + Math.PI * 1.8); c.stroke(); },
  half: (c, x, y, s) => { c.fillStyle = 'rgba(232,96,60,0.75)'; c.beginPath(); c.arc(x, y - s * 0.45, s * 0.33, Math.PI / 2, Math.PI * 1.5); c.fill(); c.fillStyle = 'rgba(59,130,246,0.75)'; c.beginPath(); c.arc(x, y - s * 0.45, s * 0.33, -Math.PI / 2, Math.PI / 2); c.fill(); },
  gear: (c, x, y, s, t) => { c.save(); c.translate(x, y - s * 0.45); c.rotate(t * 0.8); c.fillStyle = 'rgba(200,200,210,0.85)'; for (let i = 0; i < 8; i += 1) { c.rotate(Math.PI / 4); c.fillRect(-4, -s * 0.33, 8, 10); } c.beginPath(); c.arc(0, 0, s * 0.25, 0, 7); c.fill(); c.fillStyle = 'rgba(15,15,17,1)'; c.beginPath(); c.arc(0, 0, s * 0.09, 0, 7); c.fill(); c.restore(); },
  house: (c, x, y, s) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x - s * 0.3, y - s * 0.2); c.lineTo(x - s * 0.3, y - s * 0.55); c.lineTo(x, y - s * 0.8); c.lineTo(x + s * 0.3, y - s * 0.55); c.lineTo(x + s * 0.3, y - s * 0.2); c.stroke(); c.strokeRect(x - s * 0.07, y - s * 0.38, s * 0.14, s * 0.18); },
  fence: (c, x, y, s) => { c.strokeStyle = 'rgba(190,160,100,0.85)'; c.lineWidth = 2; for (let i = -6; i <= 6; i += 1) { c.beginPath(); c.moveTo(x + i * s * 0.1, y - s * 0.2); c.lineTo(x + i * s * 0.1, y - s * 0.02); c.stroke(); } c.beginPath(); c.moveTo(x - s * 0.6, y - s * 0.12); c.lineTo(x + s * 0.6, y - s * 0.12); c.stroke(); },
  people: (c, x, y, s, t) => { for (let i = -2; i <= 2; i += 1) figure(c, x + i * s * 0.18, y - s * 0.05 + Math.sin(t * 1.5 + i) * 1.2, Y, 0.85, 1.3); },
  flag: (c, x, y, s, t) => { c.strokeStyle = INK; c.beginPath(); c.moveTo(x + s * 0.35, y - s * 0.6); c.lineTo(x + s * 0.35, y - s * 1.05); c.stroke(); c.fillStyle = 'rgba(232,96,60,0.9)'; c.beginPath(); c.moveTo(x + s * 0.35, y - s * 1.05); c.quadraticCurveTo(x + s * 0.5, y - s * (1.0 + 0.04 * Math.sin(t * 3)), x + s * 0.62, y - s * 0.98); c.lineTo(x + s * 0.35, y - s * 0.88); c.fill(); },
  coin: (c, x, y, s, t) => { c.fillStyle = rgba(Y, 0.9); c.beginPath(); c.ellipse(x, y - s * 0.45, s * 0.25 * Math.abs(Math.cos(t * 1.5)) + 2, s * 0.25, 0, 0, 7); c.fill(); },
  bolt: (c, x, y, s, t) => { c.fillStyle = `rgba(235,184,64,${0.6 + 0.4 * (Math.sin(t * 6) > 0.6 ? 1 : 0)})`; c.beginPath(); c.moveTo(x + s * 0.05, y - s * 0.95); c.lineTo(x - s * 0.15, y - s * 0.45); c.lineTo(x + s * 0.02, y - s * 0.45); c.lineTo(x - s * 0.08, y - s * 0.05); c.lineTo(x + s * 0.2, y - s * 0.55); c.lineTo(x + s * 0.03, y - s * 0.55); c.fill(); },
  bars: (c, x, y, s) => { c.strokeStyle = 'rgba(180,180,190,0.85)'; c.lineWidth = 3; for (let i = -3; i <= 3; i += 1) { c.beginPath(); c.moveTo(x + i * s * 0.11, y - s * 0.9); c.lineTo(x + i * s * 0.11, y); c.stroke(); } c.strokeRect(x - s * 0.38, y - s * 0.9, s * 0.76, s * 0.9); },
  boat: (c, x, y, s, t) => { const dx = ((t * 12) % (s * 1.2)) - s * 0.6; c.fillStyle = INK; c.beginPath(); c.moveTo(x - s * 0.25 + dx, y - s * 0.25); c.lineTo(x + s * 0.25 + dx, y - s * 0.25); c.lineTo(x + s * 0.15 + dx, y - s * 0.12); c.lineTo(x - s * 0.15 + dx, y - s * 0.12); c.fill(); c.strokeStyle = 'rgba(70,150,200,0.6)'; c.beginPath(); for (let i = 0; i <= 40; i += 1) c.lineTo(x - s + (i / 40) * s * 2, y - s * 0.1 + Math.sin(i + t * 2) * 2); c.stroke(); },
  hand: (c, x, y, s) => { c.fillStyle = 'rgba(232,232,238,0.8)'; c.fillRect(x - s * 0.15, y - s * 0.55, s * 0.3, s * 0.4); for (let i = 0; i < 4; i += 1) c.fillRect(x - s * 0.15 + i * s * 0.08, y - s * 0.8, s * 0.06, s * 0.26); c.fillRect(x - s * 0.25, y - s * 0.45, s * 0.1, s * 0.06); },
  fist: (c, x, y, s) => { c.fillStyle = 'rgba(232,96,60,0.85)'; c.beginPath(); c.arc(x + s * 0.4, y - s * 0.95, s * 0.12, 0, 7); c.fill(); },
  eraser: (c, x, y, s, t) => { const p = (t * 0.5) % 1; c.fillStyle = SOFT; for (let i = 0; i < 5; i += 1) c.fillRect(x - s * 0.45, y - s * 0.8 + i * s * 0.14, s * 0.9 * (i / 5 > p ? 1 : 0.15), 3); c.fillStyle = 'rgba(232,96,60,0.8)'; c.fillRect(x - s * 0.45 + s * 0.9 * p - 6, y - s * 0.85, 12, s * 0.75); },
  papers: (c, x, y, s) => { for (let i = 0; i < 5; i += 1) { c.fillStyle = `rgba(232,232,238,${0.25 + i * 0.12})`; c.fillRect(x - s * 0.3 + i * 2, y - s * 0.15 - i * s * 0.08, s * 0.6, s * 0.06); } },
  chip: (c, x, y, s, t) => { c.fillStyle = 'rgba(40,40,48,1)'; c.fillRect(x - s * 0.25, y - s * 0.7, s * 0.5, s * 0.5); c.strokeStyle = `rgba(120,220,255,${0.6 + 0.3 * Math.sin(t * 3)})`; c.lineWidth = 2; c.strokeRect(x - s * 0.25, y - s * 0.7, s * 0.5, s * 0.5); for (let i = 0; i < 4; i += 1) { c.beginPath(); c.moveTo(x - s * 0.25, y - s * 0.62 + i * s * 0.11); c.lineTo(x - s * 0.36, y - s * 0.62 + i * s * 0.11); c.moveTo(x + s * 0.25, y - s * 0.62 + i * s * 0.11); c.lineTo(x + s * 0.36, y - s * 0.62 + i * s * 0.11); c.stroke(); } },
  seats: (c, x, y, s) => { for (let r = 0; r < 2; r += 1) for (let i = 0; i < 6; i += 1) { const a = Math.PI + (i / 5) * Math.PI; figure(c, x + Math.cos(a) * s * (0.4 + r * 0.18), y - s * 0.15 + Math.sin(a) * s * (0.3 + r * 0.14), Y, 0.8, 1.1); } },
  gavel: (c, x, y, s, t) => { const a = -0.5 + Math.max(0, Math.sin(t * 2)) * 0.5; c.save(); c.translate(x, y - s * 0.3); c.rotate(a); c.fillStyle = 'rgba(160,120,80,0.95)'; c.fillRect(-2, -s * 0.5, 4, s * 0.5); c.fillRect(-s * 0.15, -s * 0.6, s * 0.3, s * 0.12); c.restore(); c.fillStyle = SOFT; c.fillRect(x - s * 0.4, y - s * 0.15, s * 0.8, 6); },
  eye: (c, x, y, s, t) => eyeAt(c, x, y - s * 0.45, s / 40, t, 0),
  high: () => {},
  torches: (c, x, y, s, t) => { for (let i = -3; i <= 3; i += 1) { figure(c, x + i * s * 0.16, y, [200, 120, 80], 0.8, 1.2); c.fillStyle = `rgba(255,${140 + 40 * Math.sin(t * 8 + i)},60,0.9)`; c.beginPath(); c.arc(x + i * s * 0.16 + 5, y - 24 + Math.sin(t * 9 + i), 3.5, 0, 7); c.fill(); } },
  hands: (c, x, y, s, t) => { for (let i = -3; i <= 3; i += 1) { figure(c, x + i * s * 0.16, y, Y, 0.8, 1.2); if ((i + 3) % 2 === 0 || Math.sin(t + i) > 0) { c.strokeStyle = rgba(Y, 0.8); c.beginPath(); c.moveTo(x + i * s * 0.16 + 4, y - 12); c.lineTo(x + i * s * 0.16 + 6, y - 24); c.stroke(); } } },
  robot: (c, x, y, s, t) => { c.strokeStyle = INK; c.lineWidth = 2; c.strokeRect(x - s * 0.18, y - s * 0.85, s * 0.36, s * 0.28); c.strokeRect(x - s * 0.22, y - s * 0.52, s * 0.44, s * 0.4); c.fillStyle = `rgba(120,220,255,${0.6 + 0.3 * Math.sin(t * 2)})`; c.fillRect(x - s * 0.1, y - s * 0.75, 5, 5); c.fillRect(x + s * 0.05, y - s * 0.75, 5, 5); },
  shield: (c, x, y, s) => { c.strokeStyle = 'rgba(63,164,106,0.9)'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x + s * 0.4, y - s * 0.7); c.lineTo(x + s * 0.6, y - s * 0.65); c.lineTo(x + s * 0.58, y - s * 0.45); c.lineTo(x + s * 0.5, y - s * 0.35); c.lineTo(x + s * 0.42, y - s * 0.45); c.closePath(); c.stroke(); },
  ballot: (c, x, y, s) => { c.fillStyle = 'rgba(245,245,245,0.9)'; c.fillRect(x + s * 0.3, y - s * 0.6, s * 0.2, s * 0.25); },
  person: (c, x, y, s) => figure(c, x, y - s * 0.1, [232, 232, 238], 0.85, s / 14),
  glasses: (c, x, y, s) => { c.strokeStyle = 'rgba(120,220,255,0.9)'; c.lineWidth = 2; c.strokeRect(x - s * 0.18, y - s * 0.82, s * 0.36, s * 0.08); },
  chipdot: (c, x, y, s, t) => { c.fillStyle = `rgba(120,220,255,${0.5 + 0.5 * Math.sin(t * 4)})`; c.beginPath(); c.arc(x + s * 0.12, y - s * 0.55, 3, 0, 7); c.fill(); },
  brain: (c, x, y, s, t) => { const g = c.createRadialGradient(x, y - s * 0.75, 0, x, y - s * 0.75, s * 0.4); g.addColorStop(0, `rgba(120,220,255,${0.5 + 0.2 * Math.sin(t * 3)})`); g.addColorStop(1, 'rgba(120,220,255,0)'); c.fillStyle = g; c.fillRect(x - s * 0.4, y - s * 1.15, s * 0.8, s * 0.8); },
  machine: (c, x, y, s) => { c.fillStyle = 'rgba(150,170,190,0.9)'; c.fillRect(x, y - s * 0.9, s * 0.35, s * 0.8); c.fillStyle = 'rgba(232,96,60,0.9)'; c.beginPath(); c.arc(x + s * 0.12, y - s * 0.75, 3, 0, 7); c.fill(); },
  chimney: (c, x, y, s, t) => GLYPH.factory(c, x, y, s, t),
  atom: (c, x, y, s, t) => { c.strokeStyle = 'rgba(120,220,255,0.85)'; c.lineWidth = 1.6; for (let i = 0; i < 3; i += 1) { c.beginPath(); c.ellipse(x, y - s * 0.45, s * 0.38, s * 0.13, i * 1.047 + t * 0.4, 0, 7); c.stroke(); } c.fillStyle = rgba(Y, 0.95); c.beginPath(); c.arc(x, y - s * 0.45, 5, 0, 7); c.fill(); },
  turbine: (c, x, y, s, t) => { [[x - s * 0.6, 0.8], [x + s * 0.6, 0.65]].forEach(([tx, k]) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(tx, y); c.lineTo(tx, y - s * 0.7 * k); c.stroke(); for (let b = 0; b < 3; b += 1) { const a = b * 2.094 + t * 2; c.beginPath(); c.moveTo(tx, y - s * 0.7 * k); c.lineTo(tx + Math.cos(a) * s * 0.28 * k, y - s * 0.7 * k + Math.sin(a) * s * 0.28 * k); c.stroke(); } }); },
  vents: (c, x, y, s, t) => { for (let i = -1; i <= 1; i += 1) for (let k = 0; k < 4; k += 1) { const p = (t * 0.6 + k / 4 + i * 0.2) % 1; c.fillStyle = `rgba(230,230,235,${0.35 * (1 - p)})`; c.beginPath(); c.arc(x + i * s * 0.3 + Math.sin(p * 6) * 4, y - p * s * 0.9, 4 + p * 10, 0, 7); c.fill(); } c.fillStyle = 'rgba(120,90,70,0.8)'; c.fillRect(x - s * 0.5, y - 5, s, 5); },
  star: (c, x, y, s, t) => { const g = c.createRadialGradient(x, y - s * 0.45, 0, x, y - s * 0.45, s * 0.4); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, `rgba(255,200,90,${0.8 + 0.2 * Math.sin(t * 5)})`); g.addColorStop(1, 'rgba(255,160,60,0)'); c.fillStyle = g; c.fillRect(x - s * 0.5, y - s * 0.95, s, s); },
  mirror: (c, x, y, s, t) => { c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y - s * 0.5, s * 0.22, s * 0.32, 0, 0, 7); c.stroke(); c.fillStyle = `rgba(200,220,255,${0.15 + 0.1 * Math.sin(t)})`; c.fill(); },
  fork: (c, x, y, s) => { c.strokeStyle = rgba(Y, 0.85); c.lineWidth = 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * 0.45); c.lineTo(x - s * 0.35, y - s * 0.9); c.moveTo(x, y - s * 0.45); c.lineTo(x + s * 0.35, y - s * 0.9); c.stroke(); },
  scales: (c, x, y, s, t) => { const a = Math.sin(t * 0.8) * 0.08; c.strokeStyle = INK; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - s * 0.8); c.stroke(); c.save(); c.translate(x, y - s * 0.75); c.rotate(a); c.beginPath(); c.moveTo(-s * 0.4, 0); c.lineTo(s * 0.4, 0); c.stroke(); [-1, 1].forEach((d) => { c.beginPath(); c.arc(d * s * 0.4, s * 0.15, s * 0.1, 0, Math.PI); c.stroke(); }); c.restore(); },
  paw: (c, x, y, s) => { c.fillStyle = 'rgba(190,160,120,0.85)'; c.beginPath(); c.ellipse(x, y - s * 0.4, s * 0.16, s * 0.13, 0, 0, 7); c.fill(); [-0.17, -0.06, 0.06, 0.17].forEach((d, i) => { c.beginPath(); c.arc(x + d * s, y - s * (0.6 + (i === 1 || i === 2 ? 0.05 : 0)), s * 0.05, 0, 7); c.fill(); }); }
};

function drawSymbol(ctx, w, h, t, spec, P) {
  const glyphs = spec.glyphs || [];
  const idx = P.idx >= 0 ? P.idx : Math.floor(glyphs.length / 2);
  const parts = glyphs[Math.min(idx, glyphs.length - 1)] || [];
  const grow = ease(P.age / 0.5);
  const s = Math.min(w * 0.3, h * 0.4) * (0.85 + 0.15 * grow);
  const x = w / 2; const y = h * 0.88;
  // a faint glow behind, in the layer's colour
  const g = ctx.createRadialGradient(x, y - s * 0.5, 0, x, y - s * 0.5, s * 1.1);
  g.addColorStop(0, rgba(P.color, 0.18)); g.addColorStop(1, rgba(P.color, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.save(); ctx.globalAlpha = 0.25 + 0.75 * grow;
  const high = parts.includes('high');
  const size = parts.includes('huge') ? 1.9 : parts.includes('big') ? 1.4 : parts.includes('small') ? 0.55 : 1;
  parts.forEach((p) => { if (GLYPH[p]) GLYPH[p](ctx, x, high ? y - s * 0.5 : y, s, t, size); });
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Weather
function drawWeather(ctx, w, h, t, L, subject, items, P) {
  const ground = h * 0.92;
  const shakeAmt = (amp) => (Math.random() - 0.5) * amp;
  let sx = 0; let sy = 0;
  if (subject === 'force') { const pulse = Math.max(0, Math.sin(t * 1.2)) ** 6; sx = shakeAmt(2 + L * 14) * pulse; sy = shakeAmt(1 + L * 6) * pulse; }
  ctx.save(); ctx.translate(sx, sy);
  ctx.strokeStyle = SOFT; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, ground); ctx.lineTo(w, ground); ctx.stroke();
  if (subject === 'force') {
    ctx.strokeStyle = 'rgba(232,96,60,0.7)'; ctx.lineWidth = 1.5;
    const cracks = Math.round(1 + L * 7);
    for (let i = 0; i < cracks; i += 1) { let cx = items[i].x * w; let cy = ground; ctx.beginPath(); ctx.moveTo(cx, cy); for (let k = 0; k < 4 + L * 6; k += 1) { cx += (items[i + k + 1].x - 0.5) * 30; cy -= 6 + items[i + k].y * 10 * L; ctx.lineTo(cx, cy); } ctx.stroke(); }
  } else if (subject === 'often') {
    const period = 9 - L * 7.5;
    const n = P.idx === 3 ? 3 : 1;
    for (let k = 0; k < n; k += 1) {
      const p = (((t + k * period / n) % period) / period);
      const loop = P.idx === 4 ? (Math.floor(t / period) % 2 ? 1 - p : p) : p;
      storm(ctx, -60 + loop * (w + 120), h * 0.35, 0.8 + L * 0.4, t, items);
    }
  } else if (subject === 'kind') {
    const k = P.idx >= 0 ? P.idx : 0;
    if (k === 0) { ctx.strokeStyle = 'rgba(232,96,60,0.75)'; ctx.beginPath(); ctx.moveTo(w * 0.2, ground); for (let i = 0; i < 8; i += 1) ctx.lineTo(w * (0.25 + i * 0.07), ground - (i % 2 ? 10 : 22) - Math.sin(t * 9) * 3); ctx.stroke(); }
    if (k === 1) { const p = (t * 0.25) % 1; const x0 = -w * 0.3 + p * w * 1.4; ctx.fillStyle = 'rgba(70,150,200,0.55)'; ctx.beginPath(); ctx.moveTo(x0 - w * 0.6, ground); ctx.quadraticCurveTo(x0 - w * 0.1, ground - h * 0.5, x0, ground - h * 0.35); ctx.quadraticCurveTo(x0 + 20, ground - h * 0.2, x0 + 10, ground); ctx.fill(); }
    if (k === 2) { for (let i = 0; i < 60; i += 1) { const a = i * 0.35 + t * 2; const r = 6 + i * 1.6; ctx.fillStyle = `rgba(200,210,230,${0.5 - i / 140})`; ctx.fillRect(w / 2 + Math.cos(a) * r, h * 0.5 + Math.sin(a) * r * 0.6, 2, 2); } }
    if (k === 3) { const top = ground - h * (0.2 + 0.08 * Math.sin(t * 0.5)); ctx.fillStyle = 'rgba(70,120,160,0.5)'; ctx.beginPath(); ctx.moveTo(0, h); for (let x = 0; x <= w; x += 10) ctx.lineTo(x, top + Math.sin(x / 25 + t) * 3); ctx.lineTo(w, h); ctx.fill(); }
  } else {
    // sky: breathable, thin (stars by day), toxic (green, churning), high pressure (squashed clouds)
    const k = P.idx >= 0 ? P.idx : 0;
    if (k === 1) items.slice(0, 30).forEach((p) => { ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.4 * Math.sin(t * 2 + p.phase)})`; ctx.fillRect(p.x * w, p.y * h * 0.8, 2, 2); });
    if (k === 2) { ctx.fillStyle = 'rgba(150,190,60,0.18)'; ctx.fillRect(0, 0, w, ground); }
    for (let i = 0; i < (k === 1 ? 1 : 4); i += 1) {
      const cx = ((items[i].x * w + t * 8 * (i + 1)) % (w + 120)) - 60;
      const cy = k === 3 ? ground - 30 - i * 8 : h * (0.3 + items[i].y * 0.3);
      cloud(ctx, cx, cy, k === 3 ? 2.2 : 1, k === 3 ? 0.4 : 1, k === 2 ? [150, 170, 90] : [210, 210, 220]);
    }
  }
  ctx.restore();
}
function cloud(ctx, x, y, sx, sy, c) {
  ctx.fillStyle = rgba(c, 0.45);
  [[0, 0, 22], [20, 4, 18], [-20, 5, 16], [8, -10, 16]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(x + dx * sx, y + dy * sy, r * sx, r * sy, 0, 0, 7); ctx.fill(); });
}
function storm(ctx, x, y, s, t, items) {
  cloud(ctx, x, y, s, s, [120, 120, 135]);
  ctx.strokeStyle = 'rgba(150,180,220,0.6)'; ctx.lineWidth = 1;
  for (let i = 0; i < 14; i += 1) { const rx = x - 30 * s + items[i].x * 60 * s; const ry = y + 15 + ((t * 120 + items[i].y * 80) % 80); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx - 3, ry + 8); ctx.stroke(); }
  if (Math.sin(t * 3.1) > 0.97) { ctx.strokeStyle = rgba(Y, 0.9); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x, y + 10); ctx.lineTo(x - 8, y + 40); ctx.lineTo(x + 4, y + 40); ctx.lineTo(x - 6, y + 70); ctx.stroke(); }
}

// ---------------------------------------------------------------------------
// Gather: figures drawn together or apart by simple rules
function drawGather(ctx, w, h, t, L, subject, items, P) {
  const pts = items.slice(0, 36);
  const top = h * 0.4; const bh = h * 0.55;
  const colors = [[235, 184, 64], [76, 201, 240], [232, 96, 60], [155, 93, 229], [63, 164, 106]];
  pts.forEach((p, i) => {
    let x = p.x * w; let y = top + p.y * bh; let c = Y; let a = 0.9;
    const drift = (k) => Math.sin(t * 0.5 + p.phase * k) * 6;
    if (subject === 'bonds' || subject === 'family' || subject === 'assembly') {
      // groups by answer: alone, small groups, neighbourhoods, one big group, company uniform
      const k = P.idx >= 0 ? P.idx : 2;
      const groupsBy = subject === 'family' ? [6, 3, 5, 1, 36][k] : subject === 'assembly' ? [36, 3, 3, 36][k] : [36, 7, 4, 1, 2][k];
      if (groupsBy >= 36) { x = ((i % 9) + 0.5) / 9 * w; y = top + (Math.floor(i / 9) + 0.5) / 4 * bh; }
      else { const g = i % groupsBy; const gx = ((g + 0.5) / groupsBy) * w; const gy = top + bh * 0.5; const ang = i * 2.4; const rad = 8 + Math.sqrt(i / groupsBy) * (groupsBy === 1 ? 14 : 9); x = gx + Math.cos(ang) * rad; y = gy + Math.sin(ang) * rad * 0.7; }
      if (subject === 'bonds' && k === 4) c = [160, 160, 175];
      if (subject === 'assembly' && k === 2 && i === 0) eyeAt(ctx, w / 2, top - 10, 0.9, t, 1);
      if (subject === 'assembly' && k === 3) { ctx.strokeStyle = 'rgba(76,201,240,0.5)'; ctx.strokeRect(x - 7, y - 16, 14, 21); }
      if (subject === 'assembly' && k === 0) a = 0.45;
    } else if (subject === 'mix') {
      const k = i % 4; c = colors[k];
      const apart = 1 - L; const gx = ((k + 0.5) / 4) * w;
      x = lerp(p.x * w, gx + (p.x - 0.5) * w * 0.18, apart) + drift(1) * L; y = top + p.y * bh + (L > 0.85 ? Math.sin(t * 3 + i) * 3 : 0);
    } else if (subject === 'lanes') {
      const k = i % 2; c = k ? [76, 201, 240] : [232, 96, 60];
      const lane = top + bh * (k ? 0.75 : 0.25);
      y = lerp(top + p.y * bh, lane + (p.y - 0.5) * 8, L);
      x = p.x * w + Math.sin(t * 0.4 + p.phase) * 8 * (1 - L);
    } else if (subject === 'give') {
      x = p.x * w + drift(1) * 0.5;
      if (p.rank < L && i < pts.length - 1) { const q = pts[i + 1]; const pr = (t * 0.6 + p.phase) % 1; ctx.fillStyle = rgba(Y, 0.8); ctx.fillRect(lerp(x, q.x * w, pr) - 2, lerp(y, top + q.y * bh, pr) - 8, 4, 4); }
    } else if (subject === 'nations') {
      if (i > 1) return;
      const gap = (0.08 + 0.36 * L) * w;
      x = w / 2 + (i ? 1 : -1) * gap; y = top + bh * 0.5;
      ctx.fillStyle = rgba(i ? [76, 201, 240] : [232, 96, 60], 0.75); ctx.beginPath(); ctx.arc(x, y, 30, 0, 7); ctx.fill();
      if (i === 1 && L > 0.6) for (let k = 0; k < 8; k += 1) { const sxp = w / 2 + (Math.random() - 0.5) * gap; ctx.fillStyle = rgba(Y, 0.9); ctx.fillRect(sxp, y + (Math.random() - 0.5) * 30, 2, 2); }
      if (i === 1 && L < 0.25) { ctx.strokeStyle = rgba(Y, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(w / 2 - gap + 30, y); ctx.lineTo(w / 2 + gap - 30, y); ctx.stroke(); }
      return;
    } else if (subject === 'animals') {
      const speed = 0.2 + L * 1.6;
      x = ((p.x * w + t * 20 * speed * (p.rank > 0.5 ? 1 : -1)) % w + w) % w; y = top + p.y * bh + Math.sin(t * speed * 3 + p.phase) * 3;
      c = L > 0.8 && p.rank < 0.12 ? [232, 96, 60] : [200, 180, 140];
      ctx.fillStyle = rgba(c, 0.85); ctx.beginPath(); ctx.ellipse(x, y, p.rank < 0.12 && L > 0.8 ? 10 : 6, 3.5, 0, 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(x + 6, y - 3, 2.5, 0, 7); ctx.fill();
      return;
    }
    figure(ctx, x, y, c, a);
  });
}

// ---------------------------------------------------------------------------
// Stack: levels, pyramids, towers
function drawStack(ctx, w, h, t, L, subject, items, P) {
  const base = h * 0.94;
  if (subject === 'bars' || subject === 'shops') {
    const n = subject === 'shops' ? 12 : 7;
    const bw = w / n;
    for (let i = 0; i < n; i += 1) {
      const even = 0.18 + items[i].y * 0.05;
      const tall = subject === 'shops'
        ? (i === 6 ? lerp(0.15, 0.75, L) : lerp(0.15 + items[i].y * 0.06, 0.02, L))
        : (i === 3 ? lerp(even, 0.72, L) : lerp(even, 0.08 + items[i].y * 0.05, L));
      const hh = h * tall + Math.sin(t * 1.2 + i) * 1.5;
      ctx.fillStyle = subject === 'shops' ? rgba(i === 6 && L > 0.6 ? [150, 150, 165] : Y, 0.7) : rgba(Y, 0.7);
      ctx.fillRect(i * bw + bw * 0.18, base - hh, bw * 0.64, hh);
    }
    return;
  }
  // levels / order: people on rows; steepness by level or by the kind of order
  const rows = 4;
  const k = P.idx;
  const steep = subject === 'order' ? [0, 0.9, 0.7, 0.5, 0.75, 0.75, 0.8, 0.2, 0.4, 0.95][k >= 0 ? k : 0] : L;
  let n = 0;
  for (let r = 0; r < rows; r += 1) {
    const count = Math.max(1, Math.round(lerp(9, [1, 3, 6, 11][r], steep)));
    const y = base - (rows - 1 - r) * h * 0.13;
    for (let i = 0; i < count; i += 1) {
      const x = w / 2 + (i - (count - 1) / 2) * Math.min(26, (w * 0.9) / count);
      let c = r === 0 && steep > 0.3 ? Y : [190, 190, 200];
      if (subject === 'order' && k === 4) c = r < 2 ? [76, 201, 240] : [190, 190, 200];
      if (subject === 'order' && k === 5) c = r < 2 ? [232, 96, 60] : [190, 190, 200];
      if (subject === 'order' && k === 6 && r === 0) c = [120, 220, 255];
      // on an easy ladder, some figures hop between rows
      const hop = subject === 'levels' && L < 0.5 && items[n % items.length].rank < 0.15 ? Math.sin(t * 2 + n) * h * 0.06 : 0;
      figure(ctx, x + (subject === 'order' && k === 7 ? Math.sin(t * 0.5 + n) * 10 : 0), y - hop, c, 0.85);
      n += 1;
    }
    if (subject === 'levels' && steep > 0.6) { ctx.strokeStyle = rgba([232, 96, 60], 0.35 + steep * 0.3); ctx.beginPath(); ctx.moveTo(w * 0.08, y + 4); ctx.lineTo(w * 0.92, y + 4); ctx.stroke(); }
  }
  if (subject === 'order' && k === 9) { ctx.fillStyle = 'rgba(63,164,106,0.35)'; ctx.fillRect(0, base + 2, w, 6); }
}

// ---------------------------------------------------------------------------
// Network: hubs and webs
function drawNetwork(ctx, w, h, t, L, subject, items, P) {
  const nodes = items.slice(0, 22).map((p) => ({ x: w * (0.08 + p.x * 0.84), y: h * (0.36 + p.y * 0.56), phase: p.phase, rank: p.rank }));
  let central = L; // 1: one hub, 0: many small hubs
  let links = 0.6; let hubColor = P.color;
  if (subject === 'spread') central = 1 - L;
  if (subject === 'web') { central = 0; links = L; }
  if (subject === 'grid') { central = 0; links = L; }
  if (subject === 'ai') { central = 0.7; links = L; hubColor = [120, 220, 255]; }
  if (subject === 'seat' || subject === 'council') { const k = P.idx >= 0 ? P.idx : 2; central = subject === 'seat' ? [1, 0.7, 0.2, 0.9, 0][k] : [0, 0.3, 0.55, 1][k]; if (subject === 'council') hubColor = [120, 220, 255]; }
  const hub = { x: w / 2, y: h * 0.62 };
  const hubs = central > 0.5 ? [hub] : nodes.filter((n) => n.rank < 0.25);
  ctx.lineWidth = 1;
  nodes.forEach((n, i) => {
    const near = hubs.reduce((b, hb) => (Math.hypot(hb.x - n.x, hb.y - n.y) < Math.hypot(b.x - n.x, b.y - n.y) ? hb : b), hubs[0] || hub);
    if (subject === 'web' || subject === 'grid' || subject === 'ai') {
      nodes.forEach((m, j) => { if (j > i && Math.hypot(m.x - n.x, m.y - n.y) < w * (0.12 + 0.28 * links)) { ctx.strokeStyle = rgba(subject === 'grid' ? Y : hubColor, 0.15 + 0.4 * links); ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(m.x, m.y); ctx.stroke(); } });
    } else if (near && near !== n) {
      ctx.strokeStyle = rgba(hubColor, 0.35); ctx.beginPath(); ctx.moveTo(n.x, n.y); ctx.lineTo(near.x, near.y); ctx.stroke();
      const p = (t * 0.5 + n.phase) % 1; ctx.fillStyle = rgba(Y, 0.8); ctx.fillRect(lerp(near.x, n.x, p) - 1.5, lerp(near.y, n.y, p) - 1.5, 3, 3);
    }
    ctx.fillStyle = rgba(subject === 'grid' && n.rank > links ? [90, 90, 100] : [230, 230, 236], 0.85); ctx.beginPath(); ctx.arc(n.x, n.y, 3, 0, 7); ctx.fill();
  });
  if (central > 0.5 && subject !== 'web') { const r = 6 + 8 * central + Math.sin(t * 2) * 1.5; ctx.fillStyle = rgba(hubColor, 0.95); ctx.beginPath(); ctx.arc(hub.x, hub.y, r, 0, 7); ctx.fill(); if (subject === 'seat' && P.idx === 3) GLYPH.sun(ctx, hub.x, hub.y + 20, 40, t, 0.5); }
  else if (subject !== 'web' && subject !== 'grid') hubs.forEach((hb) => { ctx.fillStyle = rgba(hubColor, 0.85); ctx.beginPath(); ctx.arc(hb.x, hb.y, 5, 0, 7); ctx.fill(); });
  if (subject === 'ai' && L > 0.8) GLYPH.glow(ctx, w / 2, h * 0.55, w * 0.25, t);
}

// ---------------------------------------------------------------------------
// Flow: things moving along paths
function drawFlow(ctx, w, h, t, L, subject, items, P) {
  if (subject === 'cycle') {
    const k = P.idx >= 0 ? P.idx : 2; const cx = w / 2; const cy = h * 0.62; const r = Math.min(w, h) * 0.22;
    const closed = [0.15, 0.45, 0.85, 1][k];
    ctx.strokeStyle = 'rgba(63,164,106,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * closed); ctx.stroke();
    for (let i = 0; i < 12; i += 1) { const p = ((t * 0.15 + i / 12) % 1) * closed; const a = -Math.PI / 2 + Math.PI * 2 * p; ctx.fillStyle = rgba(Y, 0.85 * (1 - (k === 0 ? p * 3 : 0))); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3, 0, 7); ctx.fill(); }
    if (k === 3) GLYPH.sparkle(ctx, cx, cy + r * 0.5, r, t);
    return;
  }
  const lanes = subject === 'trade' ? 3 : 4;
  const busy = subject === 'trade' ? L : 0.6;
  const speed = subject === 'speed' ? 10 + L * L * 600 : subject === 'line' ? 30 : 20 + L * 40;
  for (let ln = 0; ln < lanes; ln += 1) {
    const y = h * (0.45 + ln * 0.14);
    ctx.strokeStyle = 'rgba(232,232,238,0.12)'; ctx.beginPath();
    for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y + (subject === 'trade' ? Math.sin(x / 40 + ln) * 10 : 0));
    ctx.stroke();
    const count = Math.round(2 + busy * 10);
    for (let i = 0; i < count; i += 1) {
      const p = ((t * speed / w + i / count + ln * 0.17) % 1);
      const x = p * w; const yy = y + (subject === 'trade' ? Math.sin(x / 40 + ln) * 10 : 0);
      if (subject === 'speed' && L > 0.55) { ctx.strokeStyle = rgba(Y, 0.7); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 10 - L * 60, yy); ctx.lineTo(x, yy); ctx.stroke(); }
      else if (subject === 'line') {
        const robot = items[(i + ln * 7) % items.length].rank < L;
        if (robot) { ctx.strokeStyle = 'rgba(150,170,190,0.9)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo((i + 0.5) / count * w, y - 22); ctx.lineTo((i + 0.5) / count * w + Math.sin(t * 3 + i) * 6, y - 6); ctx.stroke(); }
        else figure(ctx, (i + 0.5) / count * w, y - 6 + Math.sin(t * 2 + i) * 1, Y, 0.7, 0.8);
        ctx.fillStyle = 'rgba(232,232,238,0.6)'; ctx.fillRect(x - 3, y - 3, 6, 4);
      } else if (subject === 'trade') { ctx.fillStyle = 'rgba(232,232,238,0.85)'; ctx.beginPath(); ctx.moveTo(x - 6, yy - 2); ctx.lineTo(x + 6, yy - 2); ctx.lineTo(x + 4, yy + 2); ctx.lineTo(x - 4, yy + 2); ctx.fill(); }
      else figure(ctx, x, yy, Y, 0.8, 0.8);
    }
  }
}

// ---------------------------------------------------------------------------
// Light: the card's light and sky
const MOODS = [[255, 200, 90], [80, 110, 170], [190, 170, 150], [200, 60, 60], [255, 150, 200], [90, 70, 150], [220, 150, 90], [120, 190, 200], [232, 96, 60]];
function drawLight(ctx, w, h, t, L, subject, items, P) {
  let top = [20, 20, 26]; let bottom = P.color; let glow = 0.3; let flicker = 0;
  const k = P.idx;
  if (subject === 'glare') { glow = lerp(0.85, 0.05, L); bottom = mix([255, 250, 230], [90, 90, 100], L); }
  if (subject === 'hope' || subject === 'dawn') { glow = 0.08 + 0.6 * L; bottom = mix([90, 80, 90], [255, 190, 90], L); }
  if (subject === 'spotlight') { glow = 0.2; bottom = mix([235, 184, 64], [255, 255, 255], L); }
  if (subject === 'mood') { bottom = MOODS[k >= 0 ? k % MOODS.length : 2]; glow = 0.4; flicker = k === 3 ? 1 : 0; }
  if (subject === 'swing') { const sw = Math.sin(t * (0.3 + L * 2)) * (0.1 + L * 0.9); bottom = sw > 0 ? mix([150, 150, 160], [255, 120, 60], sw) : mix([150, 150, 160], [80, 150, 255], -sw); glow = 0.35; }
  if (subject === 'day') { const workShare = [0.9, 0.5, 0.2, 0.5 + Math.sin(t) * 0.3, 0.5][k >= 0 ? k : 1]; const p = (t * 0.08) % 1; bottom = p < workShare ? [150, 160, 180] : [255, 190, 110]; glow = 0.3; if (k === 4) bottom = mix([150, 160, 180], [255, 190, 110], 0.5 + Math.sin(t * 0.5) * 0.5); }
  if (subject === 'seasons') { const kk = k >= 0 ? k : 1; const speeds = [0, 0.12, 0.2, 0, 0]; const cols = [[63, 164, 106], [235, 184, 64], [180, 100, 60], [220, 230, 240]]; let si = Math.floor(t * speeds[kk]) % 4; if (kk === 3) si = Math.floor((Math.sin(t * 3.7) + 1) * 2) % 4; if (kk === 0 || kk === 4) si = 0; bottom = cols[si]; glow = kk === 2 ? 0.55 : 0.3; GLYPH.tree(ctx, w / 2, h * 0.92, h * 0.45); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = rgba(bottom, 0.55); ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over'; }
  const f = flicker ? (Math.sin(t * 13) > 0.7 ? 0.5 : 1) : 1;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, rgba(top, 0)); g.addColorStop(1, rgba(bottom, glow * f));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  if (subject === 'spotlight') { ctx.fillStyle = `rgba(255,250,220,${0.06 + 0.25 * L})`; ctx.beginPath(); ctx.moveTo(w / 2 - 10, 0); ctx.lineTo(w / 2 + 10, 0); ctx.lineTo(w / 2 + 40 + L * 20, h * 0.92); ctx.lineTo(w / 2 - 40 - L * 20, h * 0.92); ctx.fill(); figure(ctx, w / 2, h * 0.9, L < 0.4 ? Y : [255, 255, 255], 0.95, 1.6); if (L < 0.4) GLYPH.crown(ctx, w / 2, h * 1.33, 40); }
  if (subject === 'hope' || subject === 'dawn') { const sy = h * (0.95 - 0.35 * L); GLYPH.sun(ctx, w / 2, sy + 40 * 0.4, 40 * (0.6 + L * 0.6), t, 0.8); ctx.fillStyle = 'rgba(15,15,17,0.9)'; ctx.fillRect(0, h * 0.9, w, h); if (subject === 'hope') for (let i = 0; i < 7; i += 1) figure(ctx, w * (0.15 + i * 0.12), h * 0.9, [200, 200, 210], 0.7); }
  if (subject === 'glare' || subject === 'mood' || subject === 'day') items.slice(0, 18).forEach((p) => { ctx.fillStyle = rgba(bottom, 0.3); ctx.beginPath(); ctx.arc(p.x * w, ((p.y * h - t * 5 * p.v) % h + h) % h, p.s, 0, 7); ctx.fill(); });
}

// ---------------------------------------------------------------------------
// Veil: something hides or holds back
function drawVeil(ctx, w, h, t, L, subject, items, P) {
  if (subject === 'redact' || subject === 'book') {
    const lines = 9; const x0 = w * 0.12; const lw = w * 0.76;
    for (let i = 0; i < lines; i += 1) {
      const y = h * 0.38 + i * h * 0.06; const len = lw * (0.6 + items[i].x * 0.4);
      ctx.fillStyle = 'rgba(232,232,238,0.3)'; ctx.fillRect(x0, y, len, 3);
      if (items[i].rank < L) { ctx.fillStyle = 'rgba(5,5,7,0.95)'; ctx.fillRect(x0 - 2, y - 4, len * (0.4 + items[i + 9].x * 0.6) + 4, 11); }
      if (subject === 'book' && items[i].rank >= L && i % 3 === 0) { ctx.fillStyle = rgba([76, 201, 240, 155, 93, 229][i % 2 ? 0 : 3] ? [76, 201, 240] : Y, 0.5); ctx.fillRect(x0 + len + 6, y - 2, 6, 6); }
    }
    return;
  }
  if (subject === 'bars') {
    const n = Math.round(4 + L * 10); ctx.strokeStyle = `rgba(150,150,160,${0.4 + 0.5 * L})`; ctx.lineWidth = 2 + L * 4;
    for (let i = 0; i < n; i += 1) { const x = ((i + 0.5) / n) * w; ctx.beginPath(); ctx.moveTo(x, h * 0.3); ctx.lineTo(x, h); ctx.stroke(); }
    if (L < 0.35) for (let i = 0; i < 3; i += 1) GLYPH.tree(ctx, w * (0.25 + i * 0.25), h * 0.98, h * 0.25);
    ctx.fillStyle = `rgba(0,0,0,${0.5 * L})`; ctx.fillRect(0, 0, w, h);
    return;
  }
  if (subject === 'strings') {
    for (let i = 0; i < 7; i += 1) { const x = w * (0.14 + i * 0.12); const y = h * 0.85 + Math.sin(t + i) * 2; figure(ctx, x, y, Y, 0.85); if (L > 0.1) { ctx.strokeStyle = `rgba(232,232,238,${0.15 + 0.6 * L})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, y - 12); ctx.lineTo(x + Math.sin(t * 0.8 + i) * 4 * (1 - L), h * 0.3); ctx.stroke(); } }
    if (L > 0.1) { ctx.fillStyle = `rgba(232,232,238,${0.2 + 0.5 * L})`; ctx.fillRect(w * 0.1, h * 0.29, w * 0.8, 3); }
    return;
  }
  if (subject === 'frost') {
    // a courtroom seen through frosted glass that clears as the level falls
    GLYPH.seats(ctx, w / 2, h * 0.9, w * 0.42, t); GLYPH.gavel(ctx, w / 2, h * 0.55, w * 0.2, t);
    ctx.fillStyle = `rgba(200,205,215,${0.05 + 0.6 * L})`; ctx.fillRect(0, 0, w, h);
    items.slice(0, Math.round(40 * L)).forEach((p) => { ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.beginPath(); ctx.arc(p.x * w, p.y * h, 4 + p.s * 3, 0, 7); ctx.fill(); });
    return;
  }
  // data: dots around a person, open to all, piped away, shielded, chosen, locked, scattered
  const k = P.idx >= 0 ? P.idx : 0; const cx = w / 2; const cy = h * 0.72;
  figure(ctx, cx, cy + 10, [232, 232, 238], 0.85, 1.8);
  items.slice(0, 18).forEach((p, i) => {
    const a = i * 0.35 + t * 0.4; let x = cx + Math.cos(a) * 50; let y = cy - 10 + Math.sin(a) * 30; let al = 0.9;
    if (k === 1) { const pr = (t * 0.4 + i / 18) % 1; x = lerp(cx, w - 20, pr); y = lerp(cy - 10, h * 0.35, pr); }
    if (k === 4) al = 0.15;
    if (k === 3) al = i % 3 === 0 ? 0.9 : 0.15;
    if (k === 5) { x = p.x * w; y = h * 0.35 + p.y * h * 0.55; }
    ctx.fillStyle = rgba([120, 220, 255], al); ctx.fillRect(x - 2, y - 2, 4, 4);
  });
  if (k === 1) { ctx.fillStyle = 'rgba(150,150,165,0.85)'; ctx.fillRect(w - 24, h * 0.3, 18, 18); }
  if (k === 2) GLYPH.shield(ctx, cx - 30, cy + 24, 60);
  if (k === 4) GLYPH.lock(ctx, cx - 20, cy, 60);
  if (k === 0) eyeAt(ctx, w * 0.8, h * 0.4, 0.8, t, 0);
}

// ---------------------------------------------------------------------------
// Wall: barriers and openings
function drawWall(ctx, w, h, t, L, subject, items, P) {
  const ground = h * 0.92;
  if (subject === 'border' || subject === 'fence' || subject === 'gate') {
    const k = P.idx;
    const height = subject === 'gate' ? [0.05, 0.25, 0.45, 0.55][k >= 0 ? k : 1] : 0.05 + L * 0.5;
    const solid = subject === 'gate' ? k >= 2 : L > 0.55;
    const x = w / 2;
    if (subject === 'fence') { [w * 0.12, w * 0.88].forEach((fx) => { ctx.strokeStyle = `rgba(190,160,100,${0.3 + 0.6 * L})`; ctx.lineWidth = 2; for (let i = 0; i < 5; i += 1) { ctx.beginPath(); ctx.moveTo(fx, ground - i * 6); ctx.lineTo(fx, ground - h * height); ctx.stroke(); } }); ctx.fillStyle = 'rgba(235,184,64,0.6)'; for (let i = 0; i < 5; i += 1) ctx.fillRect(w * (0.25 + i * 0.12), ground - 14, 16, 10); if (L > 0.3) { ctx.strokeStyle = `rgba(190,160,100,${0.3 + 0.5 * L})`; ctx.beginPath(); ctx.moveTo(w * 0.12, ground - h * height * 0.6); ctx.lineTo(w * 0.88, ground - h * height * 0.6); ctx.stroke(); } return; }
    if (solid) { ctx.fillStyle = 'rgba(150,150,160,0.75)'; ctx.fillRect(x - 6, ground - h * height, 12, h * height); }
    else { ctx.strokeStyle = 'rgba(180,180,190,0.6)'; ctx.setLineDash([5, 6]); ctx.beginPath(); ctx.moveTo(x, ground - h * height); ctx.lineTo(x, ground); ctx.stroke(); ctx.setLineDash([]); }
    if (subject === 'gate') { ctx.fillStyle = rgba(Y, 0.8); ctx.beginPath(); ctx.arc(x + 40, ground - 14, 10, 0, 7); ctx.fill(); if (k === 3) figure(ctx, x + 60, ground, [232, 96, 60], 0.9, 1.3); if (k === 2) GLYPH.lock(ctx, x - 26, ground - h * height * 0.4, 50); }
    // people crossing, fewer as the wall rises
    items.slice(0, 10).forEach((p, i) => { const pass = subject === 'gate' ? (k === 0 ? 1 : k === 1 ? 0.5 : 0) : 1 - L; const pr = (t * 0.12 + p.x) % 1; const across = p.rank < pass; const px = across ? pr * w : (i % 2 ? lerp(w * 0.05, x - 14, pr) : lerp(w * 0.95, x + 14, pr)); figure(ctx, px, ground, Y, 0.75); });
    return;
  }
  if (subject === 'boxes') {
    const free = 1 - L; const cells = 4;
    for (let i = 0; i < 8; i += 1) {
      const cx = ((i % cells) + 0.5) / cells * w; const cy = h * (0.55 + Math.floor(i / cells) * 0.22);
      const roam = free * 30;
      figure(ctx, cx + Math.sin(t * 0.6 + i) * roam, cy + Math.cos(t * 0.5 + i) * roam * 0.4, Y, 0.85);
      if (L > 0.15) { ctx.strokeStyle = `rgba(232,232,238,${0.15 + 0.6 * L})`; ctx.strokeRect(cx - 18, cy - 24, 36, 34); }
    }
    return;
  }
  // paths: restricted, monitored, free, AI-guided
  const k = P.idx >= 0 ? P.idx : 2;
  for (let i = 0; i < 4; i += 1) {
    const y = h * (0.45 + i * 0.13);
    ctx.strokeStyle = 'rgba(232,232,238,0.15)'; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    const stop = k === 0 ? w * 0.45 : w;
    const pr = ((t * 0.15 + i * 0.3) % 1); const x = Math.min(stop - 10, pr * w);
    figure(ctx, x, y + 2, Y, 0.85);
    if (k === 0) { ctx.fillStyle = 'rgba(232,96,60,0.8)'; ctx.fillRect(w * 0.45, y - 14, 4, 18); }
    if (k === 3) { ctx.fillStyle = 'rgba(120,220,255,0.8)'; for (let a = 0; a < 3; a += 1) { const ax = (x + 20 + a * 16) % w; ctx.beginPath(); ctx.moveTo(ax, y - 6); ctx.lineTo(ax + 6, y - 3); ctx.lineTo(ax, y); ctx.fill(); } }
  }
  if (k === 1) eyeAt(ctx, w * 0.8, h * 0.33, 0.9, t, 0);
}

// ---------------------------------------------------------------------------
// Pulse: a rhythm line
function drawPulse(ctx, w, h, t, L, subject, P) {
  const y0 = h * 0.68;
  ctx.lineWidth = 2;
  if (subject === 'grip') {
    const close = L; const cx = w / 2; const cy = h * 0.66; const s = Math.min(w, h) * 0.25;
    ctx.fillStyle = rgba(mix([232, 232, 238], [232, 96, 60], close), 0.85);
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(cx - s * 0.35, cy - s * 0.2, s * 0.7, s * (0.55 - 0.15 * close), 8); ctx.fill();
    for (let i = 0; i < 4; i += 1) { const len = s * lerp(0.55, 0.12, close); ctx.fillRect(cx - s * 0.33 + i * s * 0.17, cy - s * 0.2 - len + Math.sin(t * 2 + i) * (1 - close) * 2, s * 0.13, len); }
    if (close > 0.8) for (let i = 0; i < 6; i += 1) { ctx.strokeStyle = 'rgba(232,96,60,0.5)'; ctx.beginPath(); ctx.moveTo(cx + Math.cos(i) * s * 0.6, cy + Math.sin(i) * s * 0.5); ctx.lineTo(cx + Math.cos(i) * s * 0.75, cy + Math.sin(i) * s * 0.62); ctx.stroke(); }
    return;
  }
  const length = subject === 'life' ? lerp(0.2, 1.1, L) : 1;
  const calm = subject === 'calm' ? L : 0.6;
  ctx.strokeStyle = subject === 'calm' ? rgba(mix([232, 96, 60], [63, 164, 106], calm), 0.85) : rgba(Y, 0.85);
  ctx.beginPath();
  const end = w * Math.min(1, length);
  for (let x = 0; x <= end; x += 3) {
    const ph = x / 18 - t * 3;
    let y = y0;
    if (subject === 'calm') y += Math.sin(x / 40 - t) * 12 * calm + (1 - calm) * (Math.sin(ph * 2.3) * 14 + (Math.sin(ph * 7.1) > 0.8 ? -26 : 0));
    else { const beat = (ph % 6.28 + 6.28) % 6.28; y += beat < 0.4 ? -24 * Math.sin(beat / 0.4 * Math.PI) : 0; }
    if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  if (subject === 'life') { ctx.fillStyle = rgba(Y, 0.9); ctx.beginPath(); ctx.arc(end, y0, 4, 0, 7); ctx.fill(); if (L > 0.95) GLYPH.sparkle(ctx, w * 0.9, y0 + 20, 40, t); }
}

// ---------------------------------------------------------------------------
// Ripple: voices and signals spreading
function drawRipple(ctx, w, h, t, L, subject, items, P) {
  const ground = h * 0.9;
  const people = items.slice(0, 12).map((p, i) => ({ x: w * (0.08 + (i / 11) * 0.84), y: ground - p.y * h * 0.08, phase: p.phase, rank: p.rank }));
  if (subject === 'signals') {
    const k = P.idx >= 0 ? P.idx : 2; const a = people[2]; const b = people[9];
    figure(ctx, a.x, a.y, Y, 0.9, 1.3); figure(ctx, b.x, b.y, Y, 0.9, 1.3);
    const p = (t * [0.25, 0.3, 0.8, 1.2, 3][k]) % 1;
    ctx.strokeStyle = rgba([[232, 232, 238], [235, 184, 64], [59, 130, 246], [120, 220, 255], [255, 255, 255]][k], 0.8); ctx.lineWidth = 2;
    if (k === 0) { for (let i = 1; i <= 3; i += 1) { ctx.globalAlpha = 1 - ((p + i / 3) % 1); ctx.beginPath(); ctx.arc(a.x, a.y - 10, ((p + i / 3) % 1) * (b.x - a.x) * 0.6, -0.5, 0.5); ctx.stroke(); } ctx.globalAlpha = 1; }
    else if (k === 1) { const x = lerp(a.x, b.x, p); ctx.strokeRect(x - 6, a.y - 30 - Math.sin(p * Math.PI) * 20, 12, 8); }
    else if (k === 4) { ctx.beginPath(); ctx.moveTo(a.x, a.y - 10); ctx.lineTo(b.x, b.y - 10); ctx.stroke(); if (Math.sin(t * 8) > 0.5) { ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(0, 0, w, h); } }
    else { ctx.beginPath(); for (let x = a.x; x <= b.x; x += 3) ctx.lineTo(x, a.y - 30 + Math.sin((x - a.x) / 8 - t * 6) * (k === 3 ? 2 : 6)); ctx.stroke(); }
    return;
  }
  people.forEach((pp, i) => {
    const speaking = pp.rank < (subject === 'speech' ? 0.2 + 0.8 * L : 0.1 + 0.9 * L);
    const marching = subject === 'protest' && L > 0.3;
    const x = marching ? ((pp.x + t * 10 * L) % w) : pp.x;
    figure(ctx, x, pp.y, speaking ? Y : [120, 120, 130], 0.85);
    if (!speaking) return;
    const period = 2.5 - (subject === 'protest' ? L * 1.6 : 0);
    const p = ((t + pp.phase) % period) / period;
    const maxR = (subject === 'speech' ? 20 + L * 50 : 14 + L * 60);
    if (subject === 'speech') {
      const popped = L < 0.25 && p > 0.4;
      if (!popped) { ctx.strokeStyle = rgba(Y, 0.7 * (1 - p)); ctx.lineWidth = 1.5; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x - 10 - p * 6, pp.y - 34 - p * maxR * 0.6, 20 + p * 12, 12, 6); ctx.stroke(); }
      else { ctx.strokeStyle = 'rgba(232,96,60,0.8)'; ctx.beginPath(); ctx.moveTo(x - 6, pp.y - 36); ctx.lineTo(x + 6, pp.y - 28); ctx.moveTo(x + 6, pp.y - 36); ctx.lineTo(x - 6, pp.y - 28); ctx.stroke(); }
    } else {
      ctx.strokeStyle = rgba(subject === 'protest' && L > 0.75 ? [232, 96, 60] : Y, 0.6 * (1 - p)); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, pp.y - 8, p * maxR, 0, 7); ctx.stroke();
    }
  });
}

// ---------------------------------------------------------------------------
// Balance: a beam that tips
function drawBalance(ctx, w, h, t, L, subject, P) {
  const cx = w / 2; const cy = h * 0.55; const arm = w * 0.32;
  if (subject === 'compass') {
    const needles = Math.round(1 + L * 11);
    ctx.strokeStyle = SOFT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, h * 0.65, Math.min(w, h) * 0.22, 0, 7); ctx.stroke();
    for (let i = 0; i < needles; i += 1) { const a = -Math.PI / 2 + (needles === 1 ? 0 : (i / needles) * Math.PI * 2 + t * 0.2 * (i % 2 ? 1 : -1)); const r = Math.min(w, h) * 0.2; ctx.strokeStyle = i === 0 ? rgba(Y, 0.95) : 'rgba(232,232,238,0.55)'; ctx.lineWidth = i === 0 ? 3 : 1.5; ctx.beginPath(); ctx.moveTo(cx, h * 0.65); ctx.lineTo(cx + Math.cos(a) * r, h * 0.65 + Math.sin(a) * r); ctx.stroke(); }
    return;
  }
  let tilt = 0; let leftLabel = null; let rightLabel = null;
  if (subject === 'nature') { tilt = lerp(0.35, -0.35, L); leftLabel = 'factory'; rightLabel = 'tree'; }
  if (subject === 'coins') { tilt = lerp(0.4, 0, L) + Math.sin(t * 1.5) * 0.03 * (1 - L); leftLabel = L < 0.6 ? 'coin' : null; }
  if (subject === 'fight') { const k = P.idx >= 0 ? P.idx : 4; tilt = [0.45, 0.3, 0.12, 0.05, 0][k] * Math.sin(t * 1.2); leftLabel = k <= 1 ? 'fist' : 'person'; rightLabel = k <= 1 ? 'fist' : 'person'; }
  ctx.strokeStyle = INK; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx, h * 0.92); ctx.lineTo(cx, cy); ctx.stroke();
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
  ctx.beginPath(); ctx.moveTo(-arm, 0); ctx.lineTo(arm, 0); ctx.stroke();
  [-1, 1].forEach((d) => { ctx.beginPath(); ctx.moveTo(d * arm, 0); ctx.lineTo(d * arm - 16, 26); ctx.lineTo(d * arm + 16, 26); ctx.closePath(); ctx.stroke(); });
  ctx.restore();
  const panY = (d) => cy + 26 + Math.sin(tilt) * arm * d;
  const put = (name, d) => { if (!name) return; const x = cx + d * arm * Math.cos(tilt); if (name === 'person') figure(ctx, x, panY(d), Y, 0.9, 1.2); else if (name === 'fist') { ctx.fillStyle = 'rgba(232,96,60,0.85)'; ctx.beginPath(); ctx.arc(x, panY(d) - 8, 8, 0, 7); ctx.fill(); } else if (GLYPH[name]) GLYPH[name](ctx, x, panY(d), 36, t); };
  put(leftLabel, -1); put(rightLabel, 1);
}

// ---------------------------------------------------------------------------
// Ink: lines being written
function drawInk(ctx, w, h, t, L, subject, items, P) {
  const x0 = w * 0.1; const x1 = w * 0.9;
  if (subject === 'deal') {
    const k = P.idx >= 0 ? P.idx : 2;
    if (k <= 1) { figure(ctx, w * 0.38, h * 0.86, Y, 0.9, 1.6); figure(ctx, w * 0.62, h * 0.86, [76, 201, 240], 0.9, 1.6); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(w * 0.42, h * 0.8 + Math.sin(t * 4) * 2); ctx.lineTo(w * 0.58, h * 0.8 - Math.sin(t * 4) * 2); ctx.stroke(); return; }
    ctx.fillStyle = 'rgba(232,232,238,0.12)'; ctx.fillRect(w * 0.25, h * 0.36, w * 0.5, h * 0.56);
    for (let i = 0; i < 6; i += 1) { ctx.fillStyle = 'rgba(232,232,238,0.35)'; ctx.fillRect(w * 0.3, h * 0.42 + i * h * 0.05, w * 0.4 * (0.6 + items[i].x * 0.4), 2.5); }
    const p = Math.min(1, ((t * 0.4) % 1.4)); ctx.strokeStyle = rgba(Y, 0.9); ctx.lineWidth = 2; ctx.beginPath();
    for (let i = 0; i <= 30 * p; i += 1) { const x = w * 0.32 + i * w * 0.008; ctx.lineTo(x, h * 0.8 + Math.sin(i * 0.9) * 5); } ctx.stroke();
    if (k >= 3) { ctx.strokeStyle = 'rgba(232,96,60,0.85)'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.8, 14, 0, 7); ctx.stroke(); }
    if (k === 4) { ctx.fillStyle = 'rgba(232,96,60,0.8)'; ctx.beginPath(); ctx.arc(w * 0.64, h * 0.8, 9, 0, 7); ctx.fill(); }
    return;
  }
  // pattern / path / rules / threads / style: lines that stay in step or wander off
  const loose = subject === 'rules' ? L : subject === 'threads' ? L : subject === 'style' ? [0.1, 0.8, 0.95, 0.05, 0.6][P.idx >= 0 ? P.idx : 0] : L;
  const count = subject === 'threads' ? Math.round(1 + L * 5) : subject === 'rules' ? 6 : 4;
  for (let i = 0; i < count; i += 1) {
    const yBase = h * (0.45 + (count === 1 ? 0.2 : (i / Math.max(1, count - 1)) * 0.42));
    ctx.strokeStyle = rgba(i === 0 ? Y : [232, 232, 238], 0.75 - i * 0.07); ctx.lineWidth = subject === 'style' && P.idx === 4 ? 3 : 1.8;
    ctx.beginPath();
    const steps = 60; const drawn = ((t * 0.25 + i * 0.1) % 1.2) / 1.2;
    for (let s = 0; s <= steps * Math.min(1, drawn + 0.3); s += 1) {
      const x = lerp(x0, x1, s / steps);
      const regular = Math.sin(s * 0.8) * 6;
      const wander = Math.sin(s * 0.21 + items[i].phase * 3) * 26 * (s / steps) + Math.sin(s * 1.7 + i) * 4;
      let y = yBase + lerp(regular * (subject === 'path' ? 0 : 1), wander, loose);
      if (subject === 'threads') y = h * 0.66 + Math.sin(s * 0.18 + i * 1.3 + t * 0.5) * (6 + L * 40) * ((i % 2) ? 1 : -1);
      if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  if (subject === 'rules' && L < 0.25) { ctx.fillStyle = 'rgba(150,150,160,0.18)'; ctx.fillRect(x0 - 10, h * 0.4, x1 - x0 + 20, h * 0.5); }
}

// ---------------------------------------------------------------------------
// Orbit: rings, planets and clocks
function drawOrbit(ctx, w, h, t, L, subject, P) {
  const cx = w / 2; const cy = h * 0.64;
  if (subject === 'clock') {
    const k = P.idx >= 0 ? P.idx : 0; const r = Math.min(w, h) * 0.22;
    ctx.strokeStyle = SOFT; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke();
    for (let i = 0; i < 12; i += 1) { const a = i * 0.524; ctx.fillStyle = SOFT; ctx.fillRect(cx + Math.cos(a) * r * 0.85 - 1.5, cy + Math.sin(a) * r * 0.85 - 1.5, 3, 3); }
    const speed = [0.5, 0.5, 0.08, 4, 0.5, 0.5][k]; let a = t * speed * (k === 4 ? (Math.floor(t / 3) % 2 ? -3 : 3) : 1);
    if (k === 1) { ctx.strokeStyle = 'rgba(235,184,64,0.25)'; ctx.lineWidth = 2; for (let g = 1; g <= 3; g += 1) { ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a + g * 0.5 - Math.PI / 2) * r * 0.75, cy + Math.sin(a + g * 0.5 - Math.PI / 2) * r * 0.75); ctx.stroke(); } }
    const fade = k === 5 ? 0.5 + 0.5 * Math.sin(t * 1.5) : 1;
    ctx.strokeStyle = rgba(Y, 0.95 * fade); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a - Math.PI / 2) * r * 0.75, cy + Math.sin(a - Math.PI / 2) * r * 0.75); ctx.stroke();
    ctx.strokeStyle = rgba([232, 232, 238], 0.8 * fade); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a / 12 - Math.PI / 2) * r * 0.5, cy + Math.sin(a / 12 - Math.PI / 2) * r * 0.5); ctx.stroke();
    if (k === 4) { ctx.strokeStyle = 'rgba(120,220,255,0.5)'; ctx.beginPath(); ctx.arc(cx, cy, r * 1.25, t, t + 4.5); ctx.stroke(); }
    return;
  }
  if (subject === 'space') {
    const rings = P.idx >= 0 ? P.idx : Math.round(L * 4);
    ctx.fillStyle = 'rgba(59,130,246,0.85)'; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(63,164,106,0.8)'; ctx.beginPath(); ctx.arc(cx - 4, cy - 3, 5, 0, 7); ctx.fill();
    const bodies = [[30, [232, 232, 238], 2], [52, [200, 200, 205], 5], [80, [232, 96, 60], 6], [Math.max(w, h), [255, 255, 255], 2]];
    for (let i = 0; i < rings; i += 1) {
      const [r, c, s] = bodies[i]; const rr = Math.min(r, Math.min(w, h) * 0.45);
      ctx.strokeStyle = 'rgba(232,232,238,0.15)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * 0.45, 0, 0, 7); ctx.stroke();
      if (i < 3) { const a = t * (0.8 - i * 0.2); ctx.fillStyle = rgba(c, 0.9); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.45, s, 0, 7); ctx.fill(); }
      else for (let k2 = 0; k2 < 30; k2 += 1) { ctx.fillStyle = `rgba(255,255,255,${0.3 + 0.4 * Math.sin(t * 2 + k2)})`; ctx.fillRect((k2 * 53) % w, (k2 * 37) % (h * 0.5), 1.5, 1.5); }
    }
    return;
  }
  // spin: a wheel of ideas
  const speed = 0.05 + L * L * 6; const r = Math.min(w, h) * 0.2;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(t * speed);
  ctx.strokeStyle = rgba(Y, 0.8); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, r, 0, 7); ctx.stroke();
  for (let i = 0; i < 8; i += 1) { ctx.rotate(Math.PI / 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, r); ctx.stroke(); ctx.fillStyle = rgba(Y, 0.9); ctx.beginPath(); ctx.arc(0, r, 3, 0, 7); ctx.fill(); }
  ctx.restore();
  if (L > 0.7) GLYPH.sparks(ctx, cx, cy + r * 0.5, r * 2, t);
}

// ---------------------------------------------------------------------------
// Skyline: buildings on a horizon
function drawSkyline(ctx, w, h, t, L, subject, items, P) {
  const ground = h * 0.95; const n = 16; const bw = w / n;
  const k = P.idx; const tech = subject === 'tech' ? (k >= 0 ? k / 6 : L) : L;
  for (let i = 0; i < n; i += 1) {
    const it = items[i]; const x = i * bw;
    if (subject === 'city' && it.rank > 0.15 + L * 0.85) { GLYPH.tree(ctx, x + bw / 2, ground, h * 0.16); continue; }
    const tall = h * (0.06 + tech * 0.55 * (0.4 + it.y * 0.6));
    const floating = subject === 'tech' && k >= 5 && it.rank < 0.3 ? h * 0.12 + Math.sin(t + i) * 4 : 0;
    ctx.fillStyle = rgba(mix([120, 100, 80], [70, 80, 100], tech), 0.85);
    if (tech < 0.12) { ctx.beginPath(); ctx.moveTo(x + 2, ground); ctx.lineTo(x + bw / 2, ground - tall * 2); ctx.lineTo(x + bw - 2, ground); ctx.fill(); continue; }
    ctx.fillRect(x + 1.5, ground - tall - floating, bw - 3, tall);
    // windows light up as the place gets busier
    for (let wy = ground - tall - floating + 5; wy < ground - floating - 4; wy += 7) {
      for (let wx = x + 4; wx < x + bw - 5; wx += 5) {
        const on = ((wx * 13 + wy * 7) % 10) / 10 < 0.25 + tech * 0.5;
        if (on) { ctx.fillStyle = `rgba(235,184,64,${0.35 + 0.3 * Math.sin(t * 0.7 + wx + wy)})`; ctx.fillRect(wx, wy, 2, 3); }
      }
    }
    if (subject === 'tech' && k === 1 && i % 4 === 0) { ctx.fillStyle = 'rgba(200,200,200,0.25)'; ctx.beginPath(); ctx.arc(x + bw / 2, ground - tall - 8 - (t * 5) % 10, 5, 0, 7); ctx.fill(); }
    if (subject === 'tech' && k >= 4) { ctx.fillStyle = 'rgba(120,220,255,0.25)'; ctx.fillRect(x + 1.5, ground - tall - floating, bw - 3, 2); }
  }
  if (subject === 'tech' && k === 6) GLYPH.glow(ctx, w / 2, h * 0.5, w * 0.3, t);
  ctx.fillStyle = 'rgba(232,232,238,0.15)'; ctx.fillRect(0, ground, w, 1);
}
