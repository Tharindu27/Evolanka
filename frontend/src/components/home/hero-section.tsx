'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';

import { discoveryCards } from '@/data/landing-page/card-data';

import { clamp } from './motion';

const CARD_WIDTH = 236;
const CARD_HEIGHT = 156;
const CARD_GAP = 18;
const STEP = CARD_HEIGHT + CARD_GAP;
const SET_HEIGHT = discoveryCards.length * STEP;
// Pixels per second the column drifts up.
const SPEED = 26;
// Used for the centre while the column is hidden (small screens), so the background still cycles.
const FALLBACK_CENTER = 320;
// Three copies of the cards keep the column full while one copy's height scrolls by, then the offset wraps.
const COPIES = 3;
const stripCards = Array.from({ length: COPIES }, () => discoveryCards).flat();

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const getReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function HeroContent() {
  return (
    <div className="max-w-[640px] text-white">
      <span className="inline-flex items-center rounded-full border border-white/20 bg-white/10 px-4 py-2 text-[11px] font-bold uppercase tracking-[0.3em] text-[#ffd977] backdrop-blur-md">
        Discover Sri Lanka
      </span>

      <h1 className="mt-6 text-[2.6rem] font-black leading-[1.02] tracking-[-0.04em] drop-shadow-[0_4px_24px_rgba(0,0,0,0.35)] sm:text-6xl lg:text-[5.4rem]">
        Sri Lanka is Yours to Explore
      </h1>

      <p className="mt-6 max-w-xl text-base font-medium leading-relaxed text-white/85 sm:text-lg lg:text-xl">
        Experience the intersection of soulful adventure and premium service, from ancient kingdoms to golden coasts.
      </p>

      <div className="mt-9 flex flex-col items-stretch gap-4 sm:flex-row sm:items-center">
        <Link
          href="/trip-plan"
          className="inline-flex items-center justify-center rounded-full bg-[#c9a227] px-8 py-3.5 text-base font-bold text-[#001a43] shadow-[0_14px_36px_rgba(201,162,39,0.4)] transition-transform duration-300 hover:-translate-y-0.5"
        >
          Plan Your Trip
        </Link>
        <Link
          href="/social-feed"
          className="inline-flex items-center justify-center rounded-full border border-white/35 bg-white/10 px-8 py-3.5 text-base font-bold text-white backdrop-blur-md transition-colors duration-300 hover:bg-white/20"
        >
          Share Experience
        </Link>
      </div>
      <Link
        href="/provider/main-page/home"
        className="mt-7 inline-flex items-center gap-3 rounded-full border border-white/15 bg-black/20 py-1.5 pl-1.5 pr-4 text-sm text-white/85 backdrop-blur-md transition hover:border-[#ffd977]/60"
      >
        <span className="rounded-full bg-[#ffd977] px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-[#001a43]">
          New
        </span>
        Hotels, guides, rentals and taxis can now join EVOLANKA
        <span aria-hidden="true">→</span>
      </Link>
    </div>
  );
}

// The hero's background is whichever place card sits in the middle of the column. The column drifts up on its own;
// hovering a card pauses it and shows that card's photo instead. The cards are pictures only, not links.
export default function HeroSection() {
  const reducedMotion = useSyncExternalStore(subscribeReducedMotion, getReducedMotion, () => false);
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLDivElement | null)[]>([]);
  const paused = useRef(false);
  const offset = useRef<number | null>(null);

  useEffect(() => {
    let frame = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const elapsed = Math.min(now - last, 64) / 1000;
      last = now;
      const strip = viewport.current;
      if (strip && track.current) {
        const center = strip.clientHeight / 2 || FALLBACK_CENTER;
        // Start with the first card of the middle copy in the centre, so there are cards above and below.
        if (offset.current === null) offset.current = SET_HEIGHT + CARD_HEIGHT / 2 - center;
        if (!paused.current && !reducedMotion) {
          offset.current += SPEED * elapsed;
          if (offset.current >= SET_HEIGHT * 2 - center) offset.current -= SET_HEIGHT;
        }
        const position = offset.current;
        track.current.style.transform = `translate3d(0, ${(-position).toFixed(2)}px, 0)`;

        let nearest = 0;
        let nearestDistance = Infinity;
        cards.current.forEach((card, index) => {
          if (!card) return;
          const distance = Math.abs(index * STEP + CARD_HEIGHT / 2 - position - center);
          const closeness = 1 - clamp(distance / (STEP * 1.6));
          card.style.transform = `scale(${(0.86 + closeness * 0.16).toFixed(4)})`;
          card.style.opacity = (0.45 + closeness * 0.55).toFixed(3);
          if (distance < nearestDistance) {
            nearestDistance = distance;
            nearest = index;
          }
        });

        const place = nearest % discoveryCards.length;
        if (!paused.current && place !== activeRef.current) {
          activeRef.current = place;
          setActive(place);
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion]);

  const focusCard = (place: number) => {
    paused.current = true;
    activeRef.current = place;
    setActive(place);
  };
  const release = () => {
    paused.current = false;
  };

  const current = discoveryCards[active];

  return (
    <section aria-label="Discover Sri Lanka" className="relative flex min-h-[100svh] overflow-hidden bg-[#001a43]">
      {/* Background: every place photo is stacked and the active one fades in with a slow zoom. */}
      {discoveryCards.map((card, index) => (
        <div
          key={card.id}
          aria-hidden="true"
          className={`absolute inset-0 transition-opacity duration-[1400ms] ease-out ${index === active ? 'opacity-100' : 'opacity-0'}`}
        >
          <Image
            src={card.image}
            alt=""
            fill
            preload={index === 0}
            sizes="100vw"
            className={`object-cover brightness-[0.62] saturate-[1.08] transition-transform duration-[9000ms] ease-out ${
              index === active ? 'scale-100' : 'scale-110'
            }`}
          />
        </div>
      ))}

      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgba(0,18,48,0.82)_0%,rgba(0,18,48,0.45)_45%,rgba(0,18,48,0.1)_78%)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-64 bg-gradient-to-t from-[#001a43]/85 to-transparent" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_12%_18%,rgba(242,196,86,0.18),transparent_28%)]" />

      <div className="relative z-10 mx-auto flex w-full max-w-[1280px] flex-col justify-center px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <HeroContent />
      </div>

      {/* Place column */}
      <div className="absolute bottom-0 right-6 top-[70px] z-20 hidden items-center gap-6 lg:flex xl:right-14">
        <div aria-live="polite" className="hidden w-56 text-right text-white xl:block">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#ffd977]">Now viewing · {current.district}</p>
          <p className="mt-1 text-2xl font-black leading-tight tracking-tight">{current.title}</p>
          <span className="ml-auto mt-3 block h-px w-16 bg-gradient-to-l from-[#ffd977] to-transparent" />
        </div>

        <div className="relative h-full border-x border-white/15 bg-white/[0.06] px-5 shadow-[0_30px_80px_rgba(0,0,0,0.35)] backdrop-blur-md">
          {/* Centre marker */}
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 z-10 h-0 w-0 -translate-y-1/2 border-y-[7px] border-l-[8px] border-y-transparent border-l-[#ffd977]"
          />
          <div
            ref={viewport}
            onMouseLeave={release}
            className="h-full overflow-hidden [mask-image:linear-gradient(180deg,transparent,black_16%,black_84%,transparent)]"
          >
            <div ref={track} className="flex flex-col will-change-transform" style={{ gap: CARD_GAP }}>
              {stripCards.map((card, index) => {
                const copy = Math.floor(index / discoveryCards.length);
                const place = index % discoveryCards.length;
                const isActive = place === active;
                return (
                  <div
                    key={`${card.id}-${copy}`}
                    ref={(element) => {
                      cards.current[index] = element;
                    }}
                    onMouseEnter={() => focusCard(place)}
                    className={`group relative block shrink-0 overflow-hidden rounded-[22px] transition-[box-shadow,border-color] duration-500 ${
                      isActive
                        ? 'border-2 border-[#ffd977] shadow-[0_20px_50px_rgba(255,217,119,0.28)]'
                        : 'border border-white/25 shadow-[0_14px_34px_rgba(0,0,0,0.35)]'
                    }`}
                    style={{ width: CARD_WIDTH, height: CARD_HEIGHT }}
                  >
                    <Image
                      src={card.image}
                      alt={copy === 1 ? card.title : ''}
                      fill
                      sizes={`${CARD_WIDTH}px`}
                      className="object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/90 via-[#001a43]/15 to-transparent" />
                    <span className="absolute left-3 top-3 rounded-full border border-white/20 bg-black/25 px-2 py-0.5 font-mono text-[10px] font-bold text-white/85 backdrop-blur">
                      {String(place + 1).padStart(2, '0')}
                    </span>
                    <div className="absolute inset-x-3 bottom-3 text-white">
                      <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#ffd977]">{card.district}</p>
                      <p className="mt-0.5 line-clamp-2 text-sm font-black leading-tight">{card.title}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5" aria-hidden="true">
          {discoveryCards.map((card, index) => (
            <span
              key={card.id}
              className={`w-1.5 rounded-full transition-all duration-500 ${index === active ? 'h-6 bg-[#ffd977]' : 'h-1.5 bg-white/40'}`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
