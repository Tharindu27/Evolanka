'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRef } from 'react';

import { smooth, useScrollProgress } from './motion';

const experiences = [
  {
    title: 'Heritage',
    // A category id from the location taxonomy; the card opens that category's page.
    categoryId: 'heritage',
    line: 'Eight UNESCO sites and 2,500 years of kingdoms.',
    image: '/images/Location/Main-Location/category/heritage.png',
  },
  {
    title: 'Wildlife',
    categoryId: 'wild',
    line: 'Leopards in Yala, elephants gathering at Minneriya.',
    image: '/images/Location/Main-Location/category/wild.png',
  },
  {
    title: 'Beaches',
    categoryId: 'beach',
    line: 'Surf breaks, quiet coves and coral reefs on every coast.',
    image: '/images/Location/Main-Location/category/beach.png',
  },
  {
    title: 'Hill Country',
    categoryId: 'hill',
    line: 'Tea estates, waterfalls and the train ride to Ella.',
    image: '/images/Location/Main-Location/category/hill.png',
  },
  {
    title: 'Adventure',
    categoryId: 'adventure',
    line: "Rafting, hiking and sunrise climbs up Adam's Peak.",
    image: '/images/Location/Main-Location/category/adventure.png',
  },
  {
    title: 'Spiritual',
    categoryId: 'religious',
    line: 'Sacred temples, stupas and centuries of devotion.',
    image: '/images/Location/Main-Location/category/religious.png',
  },
];

// A pinned section whose cards travel sideways as the visitor scrolls down. On narrow screens with reduced
// motion it is still a normal swipeable row.
export default function ExperienceShowcase() {
  const track = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLAnchorElement | null)[]>([]);

  const sectionRef = useScrollProgress<HTMLElement>((progress) => {
    const element = track.current;
    if (!element || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const travel = Math.max(0, element.scrollWidth - element.clientWidth);
    element.style.transform = `translate3d(${(-travel * smooth(progress * 1.08 - 0.04)).toFixed(1)}px, 0, 0)`;
    if (bar.current) bar.current.style.transform = `scaleX(${progress.toFixed(4)})`;

    // Each card tilts and settles as it passes the centre of the screen.
    const centre = window.innerWidth / 2;
    cards.current.forEach((card) => {
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const offset = Math.max(-1, Math.min(1, (rect.left + rect.width / 2 - centre) / window.innerWidth));
      card.style.transform = `perspective(1200px) rotateY(${(offset * -10).toFixed(2)}deg) scale(${(1 - Math.abs(offset) * 0.08).toFixed(3)})`;
    });
  });

  return (
    <section ref={sectionRef} aria-labelledby="experiences-title" className="relative bg-[#f4f7fb] motion-safe:h-[240vh]">
      <div className="flex flex-col justify-center overflow-hidden py-20 motion-safe:sticky motion-safe:top-0 motion-safe:h-[100svh] motion-safe:py-0">
        <div className="mx-auto mb-10 flex w-full max-w-[1280px] flex-col gap-4 px-5 sm:px-8 md:flex-row md:items-end md:justify-between lg:px-12">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#a28116]">Six ways to fall in love</p>
            <h2
              id="experiences-title"
              className="mt-3 max-w-2xl text-4xl font-black leading-[1.05] tracking-[-0.04em] text-[#001a43] sm:text-5xl"
            >
              One island. Every kind of journey.
            </h2>
          </div>
          <Link
            href="/locations"
            className="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-[#cfd8eb] bg-white px-5 py-2.5 text-sm font-bold text-[#001a43] transition hover:border-[#001a43] hover:bg-[#001a43] hover:text-white md:self-auto"
          >
            Browse all destinations <span aria-hidden="true">→</span>
          </Link>
        </div>

        <div
          ref={track}
          className="flex gap-6 px-5 will-change-transform sm:px-8 lg:px-12 motion-reduce:overflow-x-auto motion-reduce:pb-4"
        >
          {experiences.map((experience, index) => (
            <Link
              key={experience.title}
              href={`/locations/category/${experience.categoryId}`}
              ref={(element) => {
                cards.current[index] = element;
              }}
              className="group relative h-[58vh] max-h-[520px] min-h-[380px] w-[78vw] max-w-[400px] shrink-0 overflow-hidden rounded-[32px] shadow-[0_30px_60px_rgba(0,26,67,0.18)] will-change-transform"
            >
              <Image
                src={experience.image}
                alt=""
                fill
                sizes="(min-width: 640px) 400px, 78vw"
                className="object-cover transition-transform duration-[1.2s] ease-out group-hover:scale-110"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/90 via-[#001a43]/20 to-transparent" />
              <span className="absolute left-6 top-6 font-mono text-sm font-bold text-white/70">
                {String(index + 1).padStart(2, '0')}
              </span>
              <div className="absolute inset-x-6 bottom-6 text-white">
                <h3 className="text-3xl font-black tracking-[-0.03em]">{experience.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/80">{experience.line}</p>
                <span className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-[#ffd977] opacity-0 transition-all duration-500 group-hover:translate-x-1 group-hover:opacity-100">
                  Explore <span aria-hidden="true">→</span>
                </span>
              </div>
            </Link>
          ))}
        </div>

        <div className="mx-auto mt-10 h-1 w-full max-w-[1280px] px-5 sm:px-8 lg:px-12 motion-reduce:hidden" aria-hidden="true">
          <div className="h-full overflow-hidden rounded-full bg-[#dce3f1]">
            <div ref={bar} className="h-full origin-left rounded-full bg-[#c9a227]" style={{ transform: 'scaleX(0)' }} />
          </div>
        </div>
      </div>
    </section>
  );
}
