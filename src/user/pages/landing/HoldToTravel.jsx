// Phone only: press and hold anywhere and the years spin; let go and they settle on a
// random story's year, then you land in it. On landing: the picture over its blur,
// the year, the title and a short synopsis, with a link to read it. No permission needed.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { fetchArchiveIndex } from '../../services/api.js';
import { PixelField, DEFAULT_PALETTE } from '../../../shared/components/user/stories/HeroEffects.jsx';

const HOLD_START_MS = 180;   // a press shorter than this is a tap, not a hold
const SPIN_MS = 70;          // how often the spinning year changes
const END_YEAR = 2100;

const originalOf = (s) => (s?.image_thumbnail_url ? s.image_thumbnail_url.replace(/\/thumbnail$/, '/original') : null);


/**
 * The year as four digits. While spinning, each digit flickers through values on its own,
 * blurred, with cyan and magenta ghosts, like a number in several states at once.
 * Locked digits are sharp; they lock one by one, left to right.
 */
const QuantumYear = ({ target, locked, spinning }) => {
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!spinning && locked >= 4) return undefined;
    const id = setInterval(() => setTick((t) => t + 1), SPIN_MS);
    return () => clearInterval(id);
  }, [spinning, locked]);
  const digits = String(target || '2100').padStart(4, '0').split('');
  // Spinning digits come from a random year between now and 2100 that keeps the digits
  // already locked, so no past year ever flashes by
  const now = new Date().getFullYear();
  const prefix = digits.slice(0, locked).join('');
  const options = [];
  for (let y = now; y <= 2100; y += 1) if (String(y).startsWith(prefix)) options.push(String(y));
  const blur = options.length ? options[Math.floor(Math.random() * options.length)] : digits.join('');
  return (
    <div className="flex justify-center gap-1 text-[96px] font-extrabold leading-none tabular-nums" aria-live="polite" aria-label={locked >= 4 ? String(target) : 'Spinning'}>
      {digits.map((d, i) => {
        const isLocked = i < locked;
        const shown = isLocked ? d : blur[i];
        return (
          <span
            key={i}
            className={`relative inline-block w-[0.62em] text-center text-primary transition-[filter,transform] duration-150 ${isLocked ? 'scale-100' : 'scale-[0.97]'}`}
            style={isLocked ? undefined : {
              filter: 'blur(1.6px)',
              transform: `translateY(${(Math.random() - 0.5) * 10}px)`,
              textShadow: `${-4 - Math.random() * 4}px 0 0 rgba(0,229,255,0.55), ${4 + Math.random() * 4}px 0 0 rgba(255,0,170,0.5)`,
              opacity: 0.75 + Math.random() * 0.25
            }}
          >
            {shown}
          </span>
        );
      })}
    </div>
  );
};

/**
 * Wraps the phone home page. Children are the page; holding on it travels.
 * Links and buttons inside keep working as normal taps.
 */
const HoldToTravel = ({ children, startNow = false, onCount }) => {
  const navigate = useNavigate();
  const [stories, setStories] = useState([]);
  const [phase, setPhase] = useState('idle'); // idle | holding | landed
  const [year, setYear] = useState(null);
  const [locked, setLocked] = useState(0);
  const [story, setStory] = useState(null);
  const [imageReady, setImageReady] = useState(false);
  const hold = useRef({ timer: null, settle: [] });

  useEffect(() => {
    let live = true;
    fetchArchiveIndex()
      .then((data) => {
        if (!live) return;
        const all = data.stories || [];
        if (onCount) onCount(all.length);
        setStories(all.filter((s) => s.has_image && s.year));
      })
      .catch(() => {});
    return () => { live = false; };
  }, []); // eslint-disable-line

  const landOn = useCallback((next) => {
    if (!next) return;
    setStory(next);
    setImageReady(false);
    const img = new Image();
    img.onload = () => setImageReady(true);
    img.src = originalOf(next);
    setPhase('landed');
  }, []);

  // Let go: the digits lock one by one on a random story's year, then you land
  const settle = useCallback(() => {
    const pool = stories.filter((s) => s.id !== story?.id);
    const next = (pool.length ? pool : stories)[Math.floor(Math.random() * (pool.length || stories.length))];
    if (!next) return;
    setYear(next.year);
    setLocked(0);
    setPhase('settling');
    [1, 2, 3, 4].forEach((n, i) => {
      hold.current.settle.push(setTimeout(() => setLocked(n), 220 + i * 230));
    });
    hold.current.settle.push(setTimeout(() => landOn(next), 220 + 3 * 230 + 650));
  }, [stories, story, landOn]);

  // Holding: every digit spins
  const startHold = useCallback(() => {
    if (!stories.length) return;
    hold.current.settle.forEach(clearTimeout);
    hold.current.settle = [];
    setLocked(0);
    setYear(null);
    setPhase('holding');
  }, [stories.length]);

  // The finger is tracked from the moment it goes down, with every kind of "let go"
  // event, because on an iPhone the lift can be lost once the spinning screen covers
  // the page the touch started on.
  const phaseRef = useRef(phase);
  phaseRef.current = phase;
  const settleRef = useRef(settle);
  settleRef.current = settle;
  const fingerDown = useRef(false);

  const beginPress = (e) => {
    if (e.target.closest('a, button, [data-no-hold]')) return;
    if (phaseRef.current === 'holding' || phaseRef.current === 'settling') return;
    fingerDown.current = true;
    clearTimeout(hold.current.timer);
    hold.current.timer = setTimeout(() => { if (fingerDown.current) startHold(); }, HOLD_START_MS);
  };

  useEffect(() => {
    const release = () => {
      if (!fingerDown.current) return;
      fingerDown.current = false;
      clearTimeout(hold.current.timer);
      if (phaseRef.current === 'holding') settleRef.current();
    };
    const opts = { capture: true, passive: true };
    ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'].forEach((t) => window.addEventListener(t, release, opts));
    window.addEventListener('blur', release);
    return () => {
      ['pointerup', 'pointercancel', 'touchend', 'touchcancel', 'mouseup'].forEach((t) => window.removeEventListener(t, release, opts));
      window.removeEventListener('blur', release);
    };
  }, []);

  // Arrived from "Land in a future" on another page
  const started = useRef(false);
  useEffect(() => {
    if (startNow && !started.current && stories.length) {
      started.current = true;
      landOn(stories[Math.floor(Math.random() * stories.length)]);
    }
  }, [startNow, stories, landOn]);

  useEffect(() => () => {
    clearTimeout(hold.current.timer);
    hold.current.settle.forEach(clearTimeout);
  }, []); // eslint-disable-line

  const close = () => setPhase('idle');

  return (
    <div
      className="relative h-full select-none"
      style={{ WebkitTouchCallout: 'none', touchAction: 'manipulation' }}
      onPointerDown={(e) => { if (phase !== 'landed') beginPress(e); }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children({ holding: phase === 'holding' })}

      {phase !== 'idle' && createPortal(
        <div
          className="fixed inset-0 z-[70] overflow-hidden bg-background select-none"
          style={{ WebkitTouchCallout: 'none' }}
          onPointerDown={(e) => {
            // From the landed view, holding again travels again
            if (phase === 'landed') beginPress(e);
          }}
          onContextMenu={(e) => e.preventDefault()}
          role="dialog"
          aria-modal="true"
          aria-label={phase === 'landed' && story ? `A future in ${story.year}` : 'Travelling through time'}
        >
          {(phase === 'holding' || phase === 'settling') && (
            <div className="flex h-full flex-col items-center justify-center gap-6 px-4">
              <div className="relative aspect-[3/2] w-full overflow-hidden rounded-xl">
                <PixelField palette={DEFAULT_PALETTE} className="absolute inset-0 h-full w-full" cellSize={28} blendMs={phase === 'holding' ? 300 : 700} />
              </div>
              <div className="text-center">
                <div className="text-[13px] uppercase tracking-[0.18em] text-muted-foreground">
                  {phase === 'holding' ? 'Travelling…' : 'Landing…'}
                </div>
                <div className="mt-1"><QuantumYear target={year} locked={phase === 'settling' ? locked : 0} spinning={phase === 'holding'} /></div>
              </div>
              <div
                className={`mt-6 h-[120px] w-[120px] rounded-full ${phase === 'holding' ? 'animate-spin' : ''}`}
                style={{ background: 'conic-gradient(hsl(var(--primary)) 0 25%, hsl(var(--foreground) / 0.08) 25% 100%)', WebkitMask: 'radial-gradient(circle, transparent 52px, #000 53px)', mask: 'radial-gradient(circle, transparent 52px, #000 53px)' }}
                aria-hidden="true"
              />
            </div>
          )}

          {phase === 'landed' && story && (
            <div className="relative flex h-full flex-col overflow-y-auto overscroll-contain">
              {imageReady && (
                <img src={originalOf(story)} alt="" aria-hidden="true" className="fixed inset-0 h-full w-full scale-125 object-cover blur-2xl brightness-75 saturate-150" />
              )}
              <div
                className="fixed inset-0 pointer-events-none"
                style={{ background: 'linear-gradient(to bottom, hsl(var(--background) / 0.2) 0%, hsl(var(--background) / 0) 30%, hsl(var(--background) / 0.8) 55%, hsl(var(--background)) 85%)' }}
              />
              <button
                type="button"
                onClick={close}
                className="fixed right-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white"
                style={{ top: 'calc(env(safe-area-inset-top) + 12px)' }}
                aria-label="Close"
              >
                <X className="h-5 w-5" />
              </button>
              {/* Sizes follow the visible height, so it fits between the browser's own bars */}
              <div
                className="relative mx-4 aspect-[3/2] shrink-0 overflow-hidden rounded-xl bg-muted shadow-2xl"
                style={{ marginTop: 'calc(env(safe-area-inset-top) + 64px)' }}
              >
                {story.palette && !imageReady && (
                  <PixelField palette={story.palette} className="absolute inset-0 h-full w-full" cellSize={30} />
                )}
                <img
                  src={originalOf(story)}
                  alt={story.title}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${imageReady ? 'opacity-100' : 'opacity-0'}`}
                  draggable={false}
                />
              </div>
              <div className="relative flex flex-col px-5" style={{ paddingTop: 'clamp(16px, 3.5dvh, 28px)' }}>
                <span className="text-[11px] uppercase tracking-[0.18em] text-foreground/75">You landed in</span>
                <span className="mt-1 font-extrabold leading-[0.95] tracking-tight text-primary" style={{ fontSize: 'clamp(40px, 7.5dvh, 60px)' }}>{story.year}</span>
                <span className="mt-1.5 font-extrabold leading-[1.1] tracking-tight" style={{ fontSize: 'clamp(22px, 3.8dvh, 30px)' }}>{story.title}</span>
                {(story.synopsis || story.quote) && (
                  <span className="mt-3 text-[15px] leading-[1.55] text-foreground/80 line-clamp-4">
                    {story.synopsis || story.quote}
                  </span>
                )}
              </div>
              <div
                className="relative mt-auto flex items-center justify-between gap-4 px-5"
                style={{ paddingTop: 'clamp(20px, 4dvh, 36px)', paddingBottom: 'calc(env(safe-area-inset-bottom) + 24px)' }}
              >
                <button
                  type="button"
                  onClick={() => navigate(`/story?id=${story.id}`)}
                  className="flex h-11 shrink-0 items-center gap-2 rounded-full bg-primary px-5 text-[15px] font-semibold text-primary-foreground"
                >
                  Read this story <ArrowRight className="h-4 w-4" />
                </button>
                <span className="text-right text-[13px] leading-snug text-muted-foreground">Hold anywhere<br />to spin again</span>
              </div>
            </div>
          )}
        </div>,
        document.body
      )}
    </div>
  );
};

/** The hint at the bottom of the phone home page */
export const HoldHint = ({ holding }) => (
  <div className="flex flex-col items-center gap-3 text-center" aria-hidden={holding}>
    <div
      className="flex h-[62px] w-[62px] items-center justify-center rounded-full border-2 border-primary"
      style={{ boxShadow: '0 0 0 10px hsl(var(--primary) / 0.12), 0 0 0 22px hsl(var(--primary) / 0.05)' }}
    >
      <span className="h-[18px] w-[18px] rounded-full bg-primary animate-pulse" />
    </div>
    <span className="text-[15px] leading-snug text-foreground/70">
      Press and hold anywhere to spin through time.<br />Let go to land in a future.
    </span>
  </div>
);

export default HoldToTravel;
