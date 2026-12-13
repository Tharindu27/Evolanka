'use client';

import Link from 'next/link';

import { discoveryCards } from '@/data/landing-page/card-data';

import ImageColumnHero from './image-column-hero';

const slides = discoveryCards.map((card) => ({ id: card.id, image: card.image, title: card.title, tag: card.district }));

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

export default function HeroSection() {
  return (
    <ImageColumnHero slides={slides} label="Discover Sri Lanka">
      <HeroContent />
    </ImageColumnHero>
  );
}
