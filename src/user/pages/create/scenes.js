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

/** Which scene each building block uses. Anything not listed uses the layer's ambient scene. */
const SCENES = {
  // Grow
  'environment-deforestation': { type: 'grow', subject: 'forest' },
  'environment-flora': { type: 'grow', subject: 'plants' },
  'environment-biodiversity': { type: 'grow', subject: 'variety' },
  'environment-soil-fertility': { type: 'grow', subject: 'crops' },
  // Fill
  'environment-air-purity': { type: 'fill', subject: 'haze' },
  'environment-water-clarity': { type: 'fill', subject: 'water' },
  'economics-resource-availability': { type: 'fill', subject: 'store' },
  'technology-post-scarcity': { type: 'fill', subject: 'store' },
  // Crowd
  'society-education-access': { type: 'crowd', subject: 'books' },
  'politics-voting-rights': { type: 'crowd', subject: 'ballots' },
  'legal-surveillance': { type: 'crowd', subject: 'eyes' },
  'politics-civic-engagement': { type: 'crowd', subject: 'people' },
  'society-altruism': { type: 'crowd', subject: 'people' }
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
      return n(26).map(() => ({ x: r(), y: r(), s: 1 + r() * 2, v: 0.15 + r() * 0.5, phase: r() * 6 }));
  }
};

/** Draw one frame. t is seconds, level 0..1, items from layout(). */
export const draw = (ctx, w, h, t, level, spec, items, color) => {
  ctx.clearRect(0, 0, w, h);
  const L = Math.max(0, Math.min(1, level));
  if (spec.type === 'grow') return drawGrow(ctx, w, h, t, L, spec.subject, items);
  if (spec.type === 'fill') return drawFill(ctx, w, h, t, L, spec.subject, items);
  if (spec.type === 'crowd') return drawCrowd(ctx, w, h, t, L, spec.subject, items);
  return drawAmbient(ctx, w, h, t, L, items, color);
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

function drawCrowd(ctx, w, h, t, L, subject, items) {
  const lit = (it) => it.rank < L;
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
