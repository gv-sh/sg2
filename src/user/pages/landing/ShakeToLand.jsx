// Phone only: shake (or tap the hint) to land in a random story from the archive.
// The year rolls while the story's colours come into focus, then the picture,
// year, title and first line appear, with a link to read it.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, X } from 'lucide-react';
import { fetchArchiveIndex } from '../../services/api.js';
import { PixelField, prefersReducedMotion, DEFAULT_PALETTE } from '../../../shared/components/user/stories/HeroEffects.jsx';

const TRAVEL_MS = 1800;
const SHAKE_FORCE = 16; // change in acceleration (m/s²) that counts as a shake
const SHAKE_GAP_MS = 1200;

/** Listen for a shake. Returns whether motion is available and a function to ask for it (iPhone). */
const useShake = (onShake, active) => {
  const last = useRef({ x: null, y: null, z: null, t: 0 });
  const [granted, setGranted] = useState(() =>
    typeof window !== 'undefined' && 'DeviceMotionEvent' in window && typeof window.DeviceMotionEvent.requestPermission !== 'function'
  );

  useEffect(() => {
    if (!active || !granted) return undefined;
    const handler = (e) => {
      const a = e.accelerationIncludingGravity || e.acceleration;
      if (!a || a.x === null) return;
      const p = last.current;
      if (p.x !== null) {
        const delta = Math.abs(a.x - p.x) + Math.abs(a.y - p.y) + Math.abs(a.z - p.z);
        const now = Date.now();
        if (delta > SHAKE_FORCE && now - p.t > SHAKE_GAP_MS) {
          p.t = now;
          onShake();
        }
      }
      p.x = a.x; p.y = a.y; p.z = a.z;
    };
    window.addEventListener('devicemotion', handler);
    return () => window.removeEventListener('devicemotion', handler);
  }, [active, granted, onShake]);

  // iPhone asks once, and only from a tap
  const ask = useCallback(async () => {
    const DM = typeof window !== 'undefined' ? window.DeviceMotionEvent : null;
    if (!DM || typeof DM.requestPermission !== 'function') return;
    try {
      const answer = await DM.requestPermission();
      if (answer === 'granted') setGranted(true);
    } catch (e) {
      /* the person said no, or the browser refused: tapping still works */
    }
  }, []);

  // iPhone: the first tap anywhere on the page asks for motion, so a shake works after it
  const needsAsk = typeof window !== 'undefined' && window.DeviceMotionEvent && typeof window.DeviceMotionEvent.requestPermission === 'function';
  useEffect(() => {
    if (!needsAsk || granted || !active) return undefined;
    const once = () => { ask(); };
    document.addEventListener('touchend', once, { once: true });
    return () => document.removeEventListener('touchend', once);
  }, [needsAsk, granted, active, ask]);

  return { ask, granted, needsAsk };
};

const ShakeToLand = ({ startNow = false, onCount }) => {
  const navigate = useNavigate();
  const [stories, setStories] = useState([]);
  const [phase, setPhase] = useState('idle'); // idle | travel | landed
  const [story, setStory] = useState(null);
  const [rollingYear, setRollingYear] = useState(null);
  const [imageReady, setImageReady] = useState(false);
  const timers = useRef([]);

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
    const pending = timers.current;
    return () => { live = false; pending.forEach(clearTimeout); };
  }, []); // eslint-disable-line

  const land = useCallback(() => {
    if (!stories.length) return;
    let next = stories[Math.floor(Math.random() * stories.length)];
    if (story && stories.length > 1) {
      while (next.id === story.id) next = stories[Math.floor(Math.random() * stories.length)];
    }
    timers.current.forEach(clearTimeout);
    timers.current = [];
    setStory(next);
    setImageReady(false);
    // Start loading the picture straight away
    const img = new Image();
    img.onload = () => setImageReady(true);
    img.src = next.image_thumbnail_url.replace(/\/thumbnail$/, '/original');

    if (prefersReducedMotion()) {
      setPhase('landed');
      return;
    }
    setPhase('travel');
    const from = new Date().getFullYear();
    const to = next.year;
    const steps = 18;
    for (let i = 1; i <= steps; i += 1) {
      timers.current.push(setTimeout(() => {
        const t = i / steps;
        const eased = 1 - Math.pow(1 - t, 3);
        setRollingYear(Math.round(from + (to - from) * eased));
      }, (TRAVEL_MS / steps) * i));
    }
    timers.current.push(setTimeout(() => setPhase('landed'), TRAVEL_MS + 150));
  }, [stories, story]);

  const { ask: askMotion, granted: motionOn, needsAsk } = useShake(land, phase !== 'travel');

  // Arrived from "Land in a future" on another page
  const started = useRef(false);
  useEffect(() => {
    if (startNow && !started.current && stories.length) {
      started.current = true;
      land();
    }
  }, [startNow, stories.length, land]);

  const tapHint = () => {
    askMotion();
    land();
  };

  const close = () => {
    timers.current.forEach(clearTimeout);
    setPhase('idle');
  };

  const original = story ? story.image_thumbnail_url.replace(/\/thumbnail$/, '/original') : null;

  return (
    <>
      {/* The hint: not a button to look at, but a tap works too */}
      <div
        role="button"
        tabIndex={0}
        onClick={tapHint}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tapHint(); } }}
        className="flex flex-col items-center gap-3 text-center select-none"
        aria-label="Land in a random future"
      >
        <div className="flex items-center gap-2 text-primary" aria-hidden="true">
          <span className="text-xl opacity-50">(</span>
          <span className="relative block h-14 w-[34px] rounded-lg border-[2.5px] border-primary animate-[foh-wiggle_2.4s_ease-in-out_infinite]">
            <span className="absolute bottom-[5px] left-1/2 h-[2px] w-2.5 -translate-x-1/2 rounded bg-primary" />
          </span>
          <span className="text-xl opacity-50">)</span>
        </div>
        <span className="text-[15px] leading-snug text-foreground/70">
          {needsAsk && !motionOn ? (
            <>Tap here, then shake your phone<br />to land in a random future</>
          ) : (
            <>Shake your phone to land<br />in a random future</>
          )}
        </span>
      </div>

      {phase !== 'idle' && story && createPortal(
        <div className="fixed inset-0 z-[70] overflow-hidden bg-background" role="dialog" aria-modal="true" aria-label={`A future in ${story.year}`}>
          <button
            type="button"
            onClick={close}
            className="absolute right-4 top-4 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-white/20 bg-black/40 text-white"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>

          {phase === 'travel' && (
            <div className="flex h-full flex-col items-center justify-center gap-6 px-6">
              <div className="relative aspect-[3/2] w-full overflow-hidden rounded-xl">
                <PixelField palette={story.palette || DEFAULT_PALETTE} className="absolute inset-0 h-full w-full" cellSize={30} blendMs={500} />
              </div>
              <div className="text-center">
                <div className="text-[13px] uppercase tracking-[0.18em] text-muted-foreground">Travelling…</div>
                <div className="mt-2 text-[84px] font-extrabold leading-none text-primary tabular-nums">{rollingYear}</div>
              </div>
            </div>
          )}

          {phase === 'landed' && (
            <div className="relative flex h-full flex-col">
              {imageReady && (
                <img src={original} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover blur-2xl brightness-75 saturate-150" />
              )}
              <div
                className="absolute inset-0 pointer-events-none"
                style={{ background: 'linear-gradient(to bottom, hsl(var(--background) / 0.2) 0%, hsl(var(--background) / 0) 35%, hsl(var(--background) / 0.75) 65%, hsl(var(--background)) 100%)' }}
              />
              <div className="relative mx-4 mt-16 aspect-[3/2] overflow-hidden rounded-xl bg-muted shadow-2xl">
                {story.palette && !imageReady && (
                  <PixelField palette={story.palette} className="absolute inset-0 h-full w-full" cellSize={30} />
                )}
                <img
                  src={original}
                  alt={story.title}
                  className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-700 ${imageReady ? 'opacity-100' : 'opacity-0'}`}
                />
              </div>
              <div className="relative flex flex-col gap-2 px-5 pt-8">
                <span className="text-xs uppercase tracking-[0.18em] text-foreground/80">You landed in</span>
                <span className="text-[64px] font-extrabold leading-[0.95] tracking-tight text-primary">{story.year}</span>
                <span className="text-[32px] font-extrabold leading-[1.08] tracking-tight">{story.title}</span>
                {story.quote && (
                  <span className="mt-1 text-[15px] leading-normal text-foreground/75 line-clamp-4">{story.quote}</span>
                )}
              </div>
              <div className="relative mt-auto flex flex-col gap-3 px-5 pb-10">
                <button
                  type="button"
                  onClick={() => navigate(`/story?id=${story.id}`)}
                  className="flex h-[54px] items-center justify-center gap-2 rounded-[10px] bg-primary text-[17px] font-semibold text-primary-foreground"
                >
                  Read this story <ArrowRight className="h-4 w-4" />
                </button>
                <button type="button" onClick={land} className="text-center text-sm text-muted-foreground">
                  Shake again, or tap here, for another future
                </button>
              </div>
            </div>
          )}
        </div>,
        document.body
      )}
    </>
  );
};

export default ShakeToLand;
