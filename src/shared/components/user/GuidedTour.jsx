// src/components/GuidedTour.jsx
import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { ChevronRight, X, BookOpen, Sparkles, Dices, ZoomIn, Settings2, Layers, Boxes } from 'lucide-react';

const GuidedTour = ({ onClose }) => {
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(true);
  
  
  // Simple mode (the card deck) has its own, shorter tour
  const [simple] = useState(() => typeof document !== 'undefined' && !!document.querySelector('[data-tour="simple-hand"]'));
  const simpleSteps = [
    {
      title: "Welcome",
      content: "Build a future with a hand of cards. Each card is one decision about the world. Answer at least three, and the AI writes a story set there.",
      position: "center",
      icon: <Sparkles className="h-4 w-4 text-primary" />,
      target: null
    },
    {
      title: "The year",
      content: "Pick when your story happens. Drag along the line, or click a year.",
      position: "bottom",
      icon: <ZoomIn className="h-4 w-4 text-primary" />,
      target: '[data-tour="year-timeline"]'
    },
    {
      title: "Your hand",
      content: "One card from each layer: environment, society, economics, politics, law and technology. Deal them to start.",
      position: "bottom",
      icon: <Layers className="h-4 w-4 text-primary" />,
      target: '[data-tour="simple-hand"]'
    },
    {
      title: "A card",
      content: "Pick an answer to see what it means, then keep it. Don't like the question? Shuffle for another card from the same layer.",
      position: "bottom",
      icon: <Boxes className="h-4 w-4 text-primary" />,
      target: ['[data-tour="simple-card"]', '[data-tour="simple-hand"]']
    },
    {
      title: "More cards",
      content: "Want more detail? Add up to three extra cards from any layer.",
      position: "bottom",
      icon: <Dices className="h-4 w-4 text-primary" />,
      target: '[data-tour="deal-more"]'
    },
    {
      title: "Write my story",
      content: "Once three cards are answered, write it. You'll be asked how the story should feel. Any card you haven't answered is left for the story to decide.",
      position: "top",
      icon: <BookOpen className="h-4 w-4 text-primary" />,
      target: '[data-tour="simple-write"]'
    },
    {
      title: "Simple or Advanced",
      content: "Want every building block? Switch to Advanced.",
      position: "bottom",
      icon: <Settings2 className="h-4 w-4 text-primary" />,
      target: '[data-tour="mode-switch"]'
    }
  ];

  // Define tour steps with icons and targets
  const advancedSteps = [
    {
      title: "Welcome",
      content: "A space where your choices shape the future. Pick a year, build a world from its building blocks, and the AI will weave them into a speculative story set there.",
      position: "center",
      icon: <Sparkles className="h-4 w-4 text-primary" />,
      target: null // No highlight for welcome step
    },
    {
      title: "Pick a Layer",
      content: "A world is built in layers, from the ground up. Pick one on the left: Environment, Society, Economics and more.",
      position: "left",
      icon: <BookOpen className="h-4 w-4 text-primary" />,
      target: '[data-tour="categories-panel"]' // Left panel
    },
    {
      title: "Add Building Blocks",
      content: "Each layer has building blocks in the middle. Add the ones that matter in your world. Each one asks a plain question.",
      position: "center-left",
      icon: <Layers className="h-4 w-4 text-primary" />,
      target: '[data-tour="parameters-panel"]' // Middle panel
    },
    {
      title: "Many Layers",
      content: "Add building blocks from as many layers as you like. The count beside each layer shows how many you have picked.",
      position: "left",
      icon: <Boxes className="h-4 w-4 text-primary" />,
      target: '[data-tour="categories-panel"]' // Left panel again
    },
    {
      title: "Shape Your World",
      content: "Make your choices on the right. Each choice shows what it means, and \"today\" marks where the real world is now.",
      position: "center-right",
      icon: <Settings2 className="h-4 w-4 text-primary" />,
      target: '[data-tour="selected-parameters-panel"]' // Right panel
    },
    {
      title: "Surprise Me",
      content: "Can't decide? Surprise me picks a year and some building blocks for you. You can change any of them after.",
      position: "right",
      icon: <Dices className="h-4 w-4 text-primary" />,
      target: '[data-tour="selected-parameters-panel"]' // Right panel
    },
    {
      title: "Generate Content",
      content: "When your world is ready, Generate creates a story and a picture of it, set in the year at the top.",
      position: "center",
      icon: <ZoomIn className="h-4 w-4 text-primary" />,
      target: '[data-tour="generate-button"]' // Generate button specifically
    }
  ];
  const steps = simple ? simpleSteps : advancedSteps;
  // A step may name several places to point at; use the first one on the page
  const targetOf = (step) => {
    const t = step.target;
    if (!Array.isArray(t)) return t;
    return t.find((sel) => document.querySelector(sel)) || null;
  };
  
  // Reset state when opened
  useEffect(() => {
    setCurrentStep(0);
    setIsVisible(true);
  }, []);
  
  // Handle navigation between steps
  const nextStep = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      completeTour();
    }
  };
  
  // Complete the tour
  const completeTour = () => {
    setIsVisible(false);
    
    // Notify parent component
    if (onClose) onClose();
  };
  
  
  if (!isVisible) {
    return null;
  }
  

  return <TourLayer step={steps[currentStep]} index={currentStep} count={steps.length} target={targetOf(steps[currentStep])} onNext={nextStep} onClose={completeTour} />;
};

/** The page blurs and dims everywhere except the part being explained, which keeps a
 *  yellow outline; the box sits beside that part so it never covers it. */
const PAD = 8;
const TourLayer = ({ step, index, count, target, onNext, onClose }) => {
  const boxRef = useRef(null);
  const [rect, setRect] = useState(null);
  const [box, setBox] = useState({ top: 0, left: 0, ready: false });

  useLayoutEffect(() => {
    if (!target) { setRect(null); return undefined; }
    const el = document.querySelector(target);
    if (!el) { setRect(null); return undefined; }
    const r0 = el.getBoundingClientRect();
    if (r0.top < 0 || r0.bottom > window.innerHeight) el.scrollIntoView({ block: 'center' });
    const measure = () => {
      const r = el.getBoundingClientRect();
      setRect({ top: r.top - PAD, left: r.left - PAD, width: r.width + PAD * 2, height: r.height + PAD * 2 });
    };
    measure();
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => { window.removeEventListener('resize', measure); window.removeEventListener('scroll', measure, true); };
  }, [target, index]);

  // Place the box below the highlight, or above, or to the side; centred when there is none
  useLayoutEffect(() => {
    const b = boxRef.current;
    if (!b) return;
    const bw = b.offsetWidth; const bh = b.offsetHeight;
    const vw = window.innerWidth; const vh = window.innerHeight; const m = 16;
    if (!rect) { setBox({ top: (vh - bh) / 2, left: (vw - bw) / 2, ready: true }); return; }
    const clampX = (x) => Math.min(Math.max(x, m), vw - bw - m);
    const clampY = (y) => Math.min(Math.max(y, m), vh - bh - m);
    const cx = rect.left + rect.width / 2 - bw / 2;
    if (rect.top + rect.height + m + bh <= vh - m) setBox({ top: rect.top + rect.height + m, left: clampX(cx), ready: true });
    else if (rect.top - m - bh >= m) setBox({ top: rect.top - m - bh, left: clampX(cx), ready: true });
    else if (rect.left + rect.width + m + bw <= vw - m) setBox({ top: clampY(rect.top), left: rect.left + rect.width + m, ready: true });
    else if (rect.left - m - bw >= m) setBox({ top: clampY(rect.top), left: rect.left - m - bw, ready: true });
    else setBox({ top: vh - bh - m, left: clampX(cx), ready: true });
  }, [rect, index]);

  const veil = 'fixed bg-black/45 backdrop-blur-[3px] transition-all duration-300';
  return (
    <div className="fixed inset-0" style={{ zIndex: 9999 }} role="dialog" aria-modal="true" aria-label={step.title}>
      {rect ? (
        <>
          <div className={veil} style={{ top: 0, left: 0, right: 0, height: Math.max(0, rect.top) }} />
          <div className={veil} style={{ top: rect.top + rect.height, left: 0, right: 0, bottom: 0 }} />
          <div className={veil} style={{ top: rect.top, left: 0, width: Math.max(0, rect.left), height: rect.height }} />
          <div className={veil} style={{ top: rect.top, left: rect.left + rect.width, right: 0, height: rect.height }} />
          <div className="pointer-events-none fixed rounded-2xl ring-2 ring-primary transition-all duration-300" style={rect} />
        </>
      ) : (
        <div className={`${veil} inset-0`} />
      )}
      <div
        ref={boxRef}
        className="fixed w-[min(26rem,calc(100vw-2rem))] rounded-xl border bg-card p-5 shadow-2xl transition-[top,left,opacity] duration-300"
        style={{ top: box.top, left: box.left, opacity: box.ready ? 1 : 0 }}
      >
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-3">
            {step.icon}
            <h3 className="text-base font-semibold text-foreground">{step.title}</h3>
          </div>
          <button type="button" onClick={onClose} aria-label="Close the tour" className="rounded-sm p-1 text-muted-foreground transition-colors hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-5 text-sm leading-relaxed text-muted-foreground">{step.content}</p>
        <div className="flex items-center justify-between gap-4">
          <div className="flex space-x-1.5">
            {Array.from({ length: count }, (_, i) => (
              <div key={i} className={`h-1.5 w-4 rounded-full transition-colors ${i === index ? 'bg-primary' : 'bg-muted'}`} />
            ))}
          </div>
          <button type="button" onClick={onNext} className="flex items-center rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">
            {index < count - 1 ? <>Next <ChevronRight className="ml-1 h-3.5 w-3.5" /></> : 'Get started'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default GuidedTour;