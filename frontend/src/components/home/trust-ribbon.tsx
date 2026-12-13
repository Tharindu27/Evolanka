'use client';

import { CountUp, Reveal } from './motion';

const stats = [
  {
    value: 25,
    suffix: '',
    label: 'Districts covered',
    note: 'From Jaffna to Hambantota',
  },
  {
    value: 100,
    suffix: '+',
    label: 'Curated destinations',
    note: 'Verified by locals',
  },
  {
    value: 24,
    suffix: '/7',
    label: 'Local support',
    note: 'Real people, any hour',
  },
  {
    value: 100,
    suffix: 'k+',
    label: 'Community members',
    note: 'Travelers and providers',
  },
];

const districts = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Monaragala',
  'Ratnapura',
  'Kegalle',
];

// Island-wide numbers that count up on arrival, followed by an endless ribbon of all 25 districts.
export default function TrustRibbon() {
  return (
    <section aria-label="EVOLANKA in numbers" className="relative z-20 overflow-hidden bg-[#001a43] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-[#c9a227]/20 blur-[100px]" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-[#3b82f6]/20 blur-[100px]" />
      </div>

      <div className="relative mx-auto grid max-w-[1280px] grid-cols-2 gap-px px-5 py-14 sm:px-8 lg:grid-cols-4 lg:px-12 lg:py-16">
        {stats.map((stat, index) => (
          <Reveal
            key={stat.label}
            delay={index * 110}
            className="px-2 py-4 lg:border-l lg:border-white/10 lg:px-8 lg:first:border-l-0"
          >
            <p className="text-5xl font-black tracking-[-0.04em] text-[#ffd977] lg:text-6xl">
              <CountUp value={stat.value} suffix={stat.suffix} />
            </p>
            <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-white">{stat.label}</p>
            <p className="mt-1 text-sm text-white/60">{stat.note}</p>
          </Reveal>
        ))}
      </div>

      <div className="relative border-t border-white/10 py-5" aria-hidden="true">
        <div className="home-marquee flex w-max gap-10 whitespace-nowrap">
          {[...districts, ...districts].map((district, index) => (
            <span
              key={`${district}-${index}`}
              className="flex items-center gap-10 text-sm font-semibold uppercase tracking-[0.3em] text-white/55"
            >
              {district}
              <span className="h-1.5 w-1.5 rounded-full bg-[#c9a227]" />
            </span>
          ))}
        </div>
        <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#001a43] to-transparent" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-[#001a43] to-transparent" />
      </div>
    </section>
  );
}
