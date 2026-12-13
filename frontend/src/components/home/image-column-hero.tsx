'use client';

import Image from 'next/image';
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';

import { clamp } from './motion';

const CARD_WIDTH = 236;
const CARD_HEIGHT = 156;
const CARD_GAP = 18;
const STEP = CARD_HEIGHT + CARD_GAP;
// Pixels per second the column drifts up.
const SPEED = 26;
// Used for the centre while the column is hidden (small screens), so the background still cycles.
const FALLBACK_CENTER = 320;
// Three copies of the cards keep the column full while one copy's height scrolls by, then the offset wraps.
const COPIES = 3;

const subscribeReducedMotion = (onChange: () => void) => {
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const getReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type HeroSlide = { id: string; image: string; title: string; tag: string };

// A full-screen hero whose background is whichever card sits in the middle of the image column on the right. The
// column drifts up on its own; hovering a card pauses it and shows that card's photo instead. The cards are pictures
// only, not links. `children` is the hero copy, which never changes.
export default function ImageColumnHero({
  slides,
  label,
  caption = 'Now viewing',
  bottomSpace = 'pb-16',
  children,
}: {
  slides: HeroSlide[];
  label: string;
  caption?: string;
  // Padding under the copy, for pages that overlap the bottom of the hero with the next section.
  bottomSpace?: string;
  children: ReactNode;
}) {
  const setHeight = slides.length * STEP;
  const columnCards = Array.from({ length: COPIES }, () => slides).flat();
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
        if (offset.current === null) offset.current = setHeight + CARD_HEIGHT / 2 - center;
        if (!paused.current && !reducedMotion) {
          offset.current += SPEED * elapsed;
          if (offset.current >= setHeight * 2 - center) offset.current -= setHeight;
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

        const place = nearest % slides.length;
        if (!paused.current && place !== activeRef.current) {
          activeRef.current = place;
          setActive(place);
        }
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [reducedMotion, setHeight, slides.length]);

  const focusCard = (place: number) => {
    paused.current = true;
    activeRef.current = place;
    setActive(place);
  };
  const release = () => {
    paused.current = false;
  };

  const current = slides[active];

  return (
    <section aria-label={label} className="relative flex min-h-[100svh] overflow-hidden bg-[#001a43]">
      {/* Every photo is stacked and the active one fades in with a slow zoom. */}
      {slides.map((card, index) => (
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

      <div
        className={`relative z-10 mx-auto flex w-full max-w-[1280px] flex-col justify-center px-5 pt-28 sm:px-8 lg:px-12 ${bottomSpace}`}
      >
        {children}
      </div>

      {/* Place column */}
      <div className="absolute bottom-0 right-6 top-[70px] z-20 hidden items-center gap-6 lg:flex xl:right-14">
        <div aria-live="polite" className="hidden w-56 text-right text-white xl:block">
          <p className="text-[10px] font-bold uppercase tracking-[0.3em] text-[#ffd977]">
            {caption} · {current.tag}
          </p>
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
              {columnCards.map((card, index) => {
                const copy = Math.floor(index / slides.length);
                const place = index % slides.length;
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
                      <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#ffd977]">{card.tag}</p>
                      <p className="mt-0.5 line-clamp-2 text-sm font-black leading-tight">{card.title}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5" aria-hidden="true">
          {slides.map((card, index) => (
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
