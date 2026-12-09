// src/shared/components/user/stories/GenerationReveal.jsx
// The screen visitors see while their story is made (kiosk flow):
//   0 s   "Imagining 2081…" and what they chose
//   ~3 s  the scene appears
//   ~15 s the story is ready and the page opens it (the image keeps coming into focus there)
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Check } from 'lucide-react';
import { Button } from '../../ui/button.tsx';
import { cn } from '../../../lib/utils';

const MAX_CHOICES = 6;

const Step = ({ label, state }) => (
  <li className="flex items-center gap-3">
    <span
      className={cn(
        'flex h-6 w-6 items-center justify-center rounded-full border text-xs transition-colors duration-500',
        state === 'done' && 'border-primary bg-primary text-primary-foreground',
        state === 'active' && 'border-primary text-primary',
        state === 'waiting' && 'border-muted-foreground/30 text-muted-foreground/50'
      )}
      aria-hidden="true"
    >
      {state === 'done' ? (
        <Check className="h-3.5 w-3.5" />
      ) : state === 'active' ? (
        <span className="h-2 w-2 rounded-full bg-primary animate-pulse" />
      ) : null}
    </span>
    <span
      className={cn(
        'text-sm transition-colors duration-500',
        state === 'waiting' ? 'text-muted-foreground/60' : 'text-foreground'
      )}
    >
      {label}
    </span>
  </li>
);

const GenerationReveal = ({ progress, error }) => {
  const navigate = useNavigate();
  const stage = progress?.stage || 'scene';
  const year = progress?.year;
  const scene = progress?.scene;
  const choices = progress?.choices || [];
  const shownChoices = choices.slice(0, MAX_CHOICES);
  const extraChoices = choices.length - shownChoices.length;

  const sceneDone = stage !== 'scene';

  // Fade the scene in once it arrives (plain transition; the site's .fade-in utility hides elements)
  const [sceneVisible, setSceneVisible] = useState(false);
  useEffect(() => {
    if (!scene) {
      setSceneVisible(false);
      return undefined;
    }
    const frame = requestAnimationFrame(() => setSceneVisible(true));
    return () => cancelAnimationFrame(frame);
  }, [scene]);
  const storyDone = stage === 'story_ready';

  if (error) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center px-6">
        <div className="max-w-md text-center">
          <AlertTriangle className="mx-auto mb-4 h-10 w-10 text-destructive" />
          <h2 className="mb-2 text-2xl font-semibold">This future couldn't be written</h2>
          <p className="mb-6 text-muted-foreground">{error}</p>
          <div className="flex justify-center gap-3">
            <Button onClick={() => navigate('/parameters')}>Try again</Button>
            <Button variant="outline" onClick={() => navigate('/library')}>Go to the Archive</Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-3xl flex-col justify-center px-6 py-12">
      {/* What they asked for */}
      <p className="mb-3 text-sm uppercase tracking-widest text-muted-foreground">
        {storyDone ? 'Opening your story' : 'Imagining'}
      </p>
      <h1 className="mb-6 text-5xl font-bold tracking-tight md:text-6xl">
        {year ? `${year}` : 'A future'}
        <span className="text-primary">{storyDone ? '' : '…'}</span>
      </h1>

      {shownChoices.length > 0 && (
        <div className="mb-10 flex flex-wrap gap-2" aria-label="Your choices">
          {shownChoices.map((choice, index) => (
            <span
              key={`${choice}-${index}`}
              className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground"
            >
              {choice}
            </span>
          ))}
          {extraChoices > 0 && (
            <span className="rounded-full px-3 py-1 text-sm text-muted-foreground">+{extraChoices} more</span>
          )}
        </div>
      )}

      {/* The scene: appears after a few seconds */}
      <div className="mb-12 min-h-[7rem]" aria-live="polite">
        {scene ? (
          <blockquote
            className={cn(
              'border-l-4 border-primary pl-6 text-2xl leading-relaxed text-foreground transition-all duration-700 ease-out md:text-3xl',
              sceneVisible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
            )}
          >
            {scene}
          </blockquote>
        ) : (
          <div className="space-y-3 border-l-4 border-muted pl-6" aria-hidden="true">
            <div className="h-6 w-11/12 rounded bg-muted animate-pulse" />
            <div className="h-6 w-8/12 rounded bg-muted animate-pulse" />
          </div>
        )}
      </div>

      {/* Progress */}
      <ol className="space-y-3" aria-label="Progress">
        <Step label="Imagining the scene" state={sceneDone ? 'done' : 'active'} />
        <Step label="Writing the story" state={storyDone ? 'done' : sceneDone ? 'active' : 'waiting'} />
        <Step label="Bringing it into focus" state={sceneDone ? 'active' : 'waiting'} />
      </ol>
    </div>
  );
};

export default GenerationReveal;
