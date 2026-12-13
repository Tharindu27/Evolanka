'use client';

import Link from 'next/link';
import { useRef } from 'react';

import { Reveal, clamp, useScrollProgress } from './motion';

const steps = [
  {
    icon: '🧭',
    title: 'Discover & plan',
    body: 'Browse verified destinations, read live traveler updates and build a day-by-day plan for your route.',
    link: { label: 'Plan your trip', href: '/trip-plan' },
  },
  {
    icon: '🤝',
    title: 'Book trusted locals',
    body: 'Stay in approved hotels, ride with checked drivers and explore with licensed guides, all reviewed by our team.',
    link: { label: 'Meet tour guides', href: '/tour-guides' },
  },
  {
    icon: '📸',
    title: 'Share your story',
    body: 'Post your moments, tag the places you loved and help the next traveler find the island’s hidden gems.',
    link: { label: 'Open the social feed', href: '/social-feed' },
  },
];

// Three steps joined by a line that draws itself as the section scrolls past.
export default function HowItWorks() {
  const line = useRef<HTMLDivElement>(null);
  // The section is shorter than the screen, so the line follows the section's own way across the screen instead.
  const sectionRef = useScrollProgress<HTMLElement>((_progress, element) => {
    if (!line.current) return;
    const rect = element.getBoundingClientRect();
    const drawn = clamp((window.innerHeight * 0.75 - rect.top) / (rect.height * 0.8));
    line.current.style.transform = `scaleX(${drawn.toFixed(4)})`;
  });

  return (
    <section ref={sectionRef} aria-labelledby="how-title" className="relative overflow-hidden bg-white py-24 lg:py-32">
      <div className="pointer-events-none absolute -right-32 top-10 h-96 w-96 rounded-full bg-[#c9a227]/10 blur-[120px]" />
      <div className="relative mx-auto max-w-[1280px] px-5 sm:px-8 lg:px-12">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#a28116]">How EVOLANKA works</p>
          <h2 id="how-title" className="mt-3 text-4xl font-black leading-[1.05] tracking-[-0.04em] text-[#001a43] sm:text-5xl">
            From first idea to the last sunset
          </h2>
        </Reveal>

        <div className="relative mt-16">
          <div
            className="absolute left-[16.66%] right-[16.66%] top-8 hidden h-0.5 rounded-full bg-[#e4eaf4] md:block"
            aria-hidden="true"
          >
            <div
              ref={line}
              className="h-full origin-left rounded-full bg-gradient-to-r from-[#c9a227] to-[#003d9b] motion-reduce:!transform-none"
              style={{ transform: 'scaleX(0)' }}
            />
          </div>

          <ol className="relative grid gap-12 md:grid-cols-3 md:gap-8">
            {steps.map((step, index) => (
              <Reveal as="li" key={step.title} delay={index * 160} className="text-center">
                <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#001a43] text-2xl shadow-[0_16px_36px_rgba(0,26,67,0.25)]">
                  {step.icon}
                  <span className="absolute -right-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full border-4 border-white bg-[#c9a227] text-[11px] font-black text-[#001a43]">
                    {index + 1}
                  </span>
                </span>
                <h3 className="mt-6 text-xl font-black text-[#001a43]">{step.title}</h3>
                <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-[#4e5568]">{step.body}</p>
                <Link
                  href={step.link.href}
                  className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-[#003d9b] transition hover:gap-2.5"
                >
                  {step.link.label} <span aria-hidden="true">→</span>
                </Link>
              </Reveal>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
