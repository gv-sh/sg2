// src/pages/About.jsx
import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { fetchArchiveIndex } from '../services/api.js';
import QUESTIONS from './about/questions.json';

const STEPS = [
  {
    title: 'Choose',
    text: 'Pick a year and set values across politics, technology, society, law, the economy and the environment: the building blocks of a future world.'
  },
  {
    title: 'Co-create',
    text: 'You define the vision; the AI responds, weaving your choices into a speculative story and the scene it lives in.'
  },
  {
    title: 'Imagine',
    text: 'Each combination opens a path to a future that could be more just, resilient and regenerative.'
  }
];

const CREDITS = [
  {
    role: 'Commissioned by',
    name: 'QLO',
    text: 'A visionary space dedicated to crafting a sustainable future. Drawing on nature and play, it brings together youth, educators, leaders, policymakers, industry, funders and communities to reimagine, experiment with and co-create regenerative models for tomorrow.',
    url: 'https://questlearningobservatory.org',
    link: 'questlearningobservatory.org',
    logo: { light: '/QLO_logo_color.png', dark: '/QLO_logo_white.png', alt: 'Quest Learning Observatory', className: 'h-12' }
  },
  {
    role: 'Conceptualised by',
    name: 'Debanshu Bhaumik',
    text: 'An artist whose practice critically explores how technology shapes public life, perception and imagination. His installations invite audiences to pause and reflect on their relationship with technological systems. He leads a Bangalore-based studio creating large-scale interactive, kinetic, light and AI-driven installations.',
    url: 'https://www.debanshubhaumik.com',
    link: 'debanshubhaumik.com',
    logo: { light: '/credits/debanshu-bhaumik.png', invertInDark: true, alt: 'Debanshu Bhaumik', className: 'h-12' }
  },
  {
    role: 'Developed with',
    name: 'Mathscapes',
    text: 'A research, software and technical communication group working on applied machine learning, research tooling and technical figures for research and engineering teams. They built the software behind Futures of Hope.',
    url: 'https://mathscapes.xyz',
    link: 'mathscapes.xyz',
    logo: { light: '/credits/mathscapes.png', invertInDark: true, alt: 'Mathscapes', className: 'h-6' }
  }
];

const Label = ({ children }) => (
  <div className="mb-4 text-[11px] uppercase tracking-[0.18em] text-muted-foreground md:mb-0 md:pt-1">{children}</div>
);

const Section = ({ label, children }) => (
  <section className="md:grid md:grid-cols-[220px_1fr] md:gap-10">
    <Label>{label}</Label>
    <div>{children}</div>
  </section>
);

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const About = () => {
  const [archive, setArchive] = useState(null);
  const questions = useMemo(() => shuffle(QUESTIONS).slice(0, 3), []);

  useEffect(() => {
    let live = true;
    fetchArchiveIndex().then((data) => { if (live) setArchive(data); }).catch(() => {});
    return () => { live = false; };
  }, []);

  // Three of the archive's facts, different each visit
  const facts = useMemo(() => (archive?.facts ? shuffle(archive.facts).slice(0, 3) : []), [archive]);

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto flex max-w-[880px] flex-col gap-14 px-6 pb-20 pt-10 md:gap-16 md:px-0 md:pt-14">
        <header>
          <div className="text-[11px] uppercase tracking-[0.18em] text-muted-foreground">About</div>
          <h1 className="m-0 mt-3 text-[28px] font-bold leading-[1.2] tracking-tight text-primary md:text-[40px] md:leading-[1.18]">
            Futures of Hope speaks of the many possibilities that lie ahead, guided by hope: countless paths the future might take, each carrying the promise of something beautiful yet to come.
          </h1>
        </header>

        <section>
          <Label>How it works</Label>
          <div className="mt-0 grid gap-6 md:mt-5 md:grid-cols-3 md:gap-9">
            {STEPS.map((step, i) => (
              <div key={step.title} className="flex gap-4 md:flex-col md:gap-2.5">
                <span className="w-9 shrink-0 text-[28px] font-extrabold leading-none text-primary md:w-auto md:text-[44px]">0{i + 1}</span>
                <div>
                  <div className="text-lg font-bold md:text-xl">{step.title}</div>
                  <div className="mt-1 text-[15px] leading-relaxed text-muted-foreground">{step.text}</div>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 text-sm text-muted-foreground md:hidden">Making a future needs a bigger screen: a computer or the kiosk.</div>
        </section>

        <Section label="Why we built it">
          <div className="flex flex-col gap-4 text-[17px] leading-[1.65] text-foreground/80 md:text-lg">
            <div>
              Futures of Hope is a speculative fiction generator for exploring preferable futures. Speculative fiction lets us imagine what might unfold if we changed the way we think, live and shape our world.
            </div>
            <div>
              In a time of rapid change across politics, technology, climate and society, it invites us to pause and ask: where are we headed, and is that the future we truly want?
            </div>
            <div>
              It also supports <b className="text-foreground">regeneration culture</b>: not just fixing problems, but growing healthier, fairer and more caring systems for people and the planet. Imagining better worlds is the first step toward creating them.
            </div>
          </div>
        </Section>

        <Section label="Questions from the archive">
          <div className="flex flex-col gap-5">
            {questions.map((q) => (
              <div key={q.id} className="border-l-[3px] border-primary pl-4">
                <div className="text-[19px] font-semibold leading-snug md:text-[22px]">{q.q}</div>
                <Link to={`/story?id=${q.id}`} className="mt-1.5 inline-flex items-center gap-1 text-sm text-primary">
                  <b>{q.year}</b>
                  <span className="mx-1">·</span>
                  <span className="underline underline-offset-[3px]">{q.title}</span>
                  <ArrowRight className="ml-0.5 h-3.5 w-3.5" />
                </Link>
              </div>
            ))}
          </div>
        </Section>

        <Section label="The archive">
          <div className="text-[17px] leading-[1.65] text-foreground/80 md:text-lg">
            {archive?.total > 0 && <b className="text-[26px] text-primary md:text-[28px]">{archive.total} </b>}
            futures so far, made by students, visitors and anyone passing by. Every one is kept, with the choices that shaped it.
            {facts.length > 0 && <> {facts.join(' ')}</>}
          </div>
          <Link to="/library" className="mt-3 inline-flex items-center gap-1 font-semibold text-primary underline underline-offset-[5px]">
            Explore the archive <ArrowRight className="h-4 w-4" />
          </Link>
        </Section>

        <section className="grid gap-9 border-t pt-8 md:grid-cols-3 md:gap-10">
          {CREDITS.map((c) => (
            <div key={c.name} className="flex flex-col gap-2">
              <span className="text-[11px] uppercase tracking-[0.16em] text-muted-foreground">{c.role}</span>
              <div className="flex h-14 items-center">
                {c.logo.dark ? (
                  <>
                    <img src={c.logo.light} alt={c.logo.alt} className={`${c.logo.className} w-auto object-contain dark:hidden`} />
                    <img src={c.logo.dark} alt={c.logo.alt} className={`${c.logo.className} hidden w-auto object-contain dark:block`} />
                  </>
                ) : (
                  <img src={c.logo.light} alt={c.logo.alt} className={`${c.logo.className} w-auto object-contain ${c.logo.invertInDark ? 'dark:invert' : ''}`} />
                )}
              </div>
              <span className="text-xl font-bold">{c.name}</span>
              <span className="text-sm leading-relaxed text-muted-foreground">{c.text}</span>
              <a href={c.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-primary underline underline-offset-4">
                {c.link} <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
};

export default About;
