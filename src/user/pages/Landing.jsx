// src/pages/Landing.jsx
import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import HoldToTravel, { HoldHint } from './landing/HoldToTravel.jsx';
import { ArrowRight } from 'lucide-react';
import { BadgePlus } from 'lucide-react';
import GalaxyParticles from '../../shared/components/ui/GalaxyParticles';
import Shaders from '../../shared/components/ui/Shaders';
import { useParameters } from '../contexts/ParameterContext.jsx';

const Landing = ({ onClearSession }) => {
  const { removeAllParameters } = useParameters();

  useEffect(() => {
    // Clear all parameters when landing page is accessed
    removeAllParameters();
    // Clear App-level state and sessionStorage
    if (onClearSession) {
      onClearSession();
    }
  }, [removeAllParameters, onClearSession]);

  const location = useLocation();
  const [count, setCount] = useState(null);

  return (
    <>
    {/* Phone: the question, the archive, and press and hold to travel to a future */}
    <div className="md:hidden h-full">
      <HoldToTravel startNow={Boolean(location.state?.land)} onCount={setCount}>
        {({ holding }) => (
          <div className="relative flex h-full flex-col overflow-hidden">
            <GalaxyParticles />
            <div
              className="pointer-events-none absolute inset-0"
              style={{ background: 'radial-gradient(ellipse at 50% 40%, hsl(var(--background) / 0.85) 0%, hsl(var(--background) / 0.5) 60%, hsl(var(--background) / 0.2) 100%)' }}
            />
            {/* Light mode: the dots are darker on white, so a stronger wash keeps the words calm */}
            <div
              className="pointer-events-none absolute inset-0 dark:hidden"
              style={{ background: 'linear-gradient(to bottom, hsl(var(--background) / 0.7) 0%, hsl(var(--background) / 0.55) 55%, hsl(var(--background) / 0.75) 100%)' }}
            />
            <div className="relative z-10 flex flex-col gap-[18px] px-6 pt-16">
              <h1 className="m-0 text-[44px] font-bold leading-[1.05] tracking-tight text-primary">
                What kind of <i>futures</i> do you envision?
              </h1>
              <div className="text-[17px] leading-normal text-foreground/80">
                Explore speculative futures, challenge assumptions, and shape worlds that reflect the values you believe in.
              </div>
              <Link
                to="/library"
                className="mt-1 self-start text-[17px] font-semibold text-primary underline decoration-2 underline-offset-[6px]"
              >
                Explore the archive →
              </Link>
              {count > 0 && (
                <div className="text-sm text-muted-foreground"><b className="text-foreground">{count}</b> futures imagined so far</div>
              )}
            </div>
            <div className="relative z-10 mt-auto pb-16">
              <HoldHint holding={holding} />
            </div>
          </div>
        )}
      </HoldToTravel>
    </div>

    <div className="hidden md:flex items-center justify-center h-full relative">
      {/* Background particle system */}
      <GalaxyParticles />
      <Shaders />
      {/* Foreground content */}
      <div className="content__inner absolute z-10 top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center text-white">
        <div className="w-full mx-auto 2xl:px-[8rem] px-6">
          <h1 className="flex flex-wrap justify-center gap-4 text-[5rem] text-display text-primary mb-8 text-center">
            {["What", "kind", "of", "futures", "do", "you", "envision?"].map((word, i) => (
              <span key={i}>

                {word === "futures" ? (
                  <Link
                    to="/library"
                    className="
                      group relative inline-block italic cursor-pointer
                      transition-all duration-500 ease-out
                      hover:scale-125 hover:text-primary hover:bg-popover hover:p-8 hover:pb-14
                      before:content-[''] before:fixed before:inset-0 before:bg-primary
                      before:opacity-0 group-hover:before:opacity-100
                      before:transition-opacity before:duration-500 before:ease-out
                      before:pointer-events-none before:-z-10
                      z-10
                    "
                  >
                    {word}
                    {/* subtext appears on hover */}
                    <span
                      className="
                        absolute left-0 w-3/4 top-[65%]
                        text-body font-normal not-italic opacity-0 tracking-normal
                        transition-opacity duration-200 ease-out bg-none whitespace-nowrap
                        group-hover:opacity-100
                      "
                    >
                      you can read →
                    </span>
                  </Link>
                ) : (
                  word
                )}
              </span>

            ))}
          </h1>


          <p className="text-xl text-foreground/80 mb-8 font-normal hover:bg-background/70 transition-colors">
            Explore speculative futures, challenge assumptions, and shape worlds that
            reflect the values you believe in.
          </p>
          <Link
            to="/parameters"
            className="inline-flex items-center bg-primary text-primary-foreground 
              px-6 py-3 rounded-md text-lg font-light hover:bg-accent/90 transition-colors"
          >
            Get Started
            <BadgePlus className="ml-2 h-5 w-5" />
          </Link>
          <Link
            to="/about"
            className="inline-flex items-center bg-primary text-primary-foreground 
              m-2 px-6 py-3 rounded-md text-lg font-light hover:bg-accent/90 transition-colors"
          >
            Learn More about the Project
            <ArrowRight className="ml-2 h-5 w-5" />
          </Link>
        </div>

      </div>

    </div>
    </>
  );
};

export default Landing;

