'use client';

import { CountUp, Reveal } from './motion';

export type BandStat = { value: string; label: string; note?: string };

// Splits "2.4K+" into 2.4 and "K+" so the number can count up; values that do not start with a number ("Verified")
// are shown as written.
function parseStat(value: string) {
  const match = /^(\d+(?:\.(\d+))?)(.*)$/.exec(value);
  if (!match) return null;
  return { number: Number(match[1]), decimals: match[2]?.length ?? 0, suffix: match[3] };
}

// Shows a figure like "12%" counting up when it scrolls into view, or as written if it is not a number.
export function CountUpText({ value }: { value: string }) {
  const parsed = parseStat(value);
  return parsed ? <CountUp value={parsed.number} suffix={parsed.suffix} decimals={parsed.decimals} /> : <>{value}</>;
}

// The ribbon needs enough words to run wider than the screen before it repeats.
const MIN_RIBBON_ITEMS = 14;

// A dark band of figures that count up on arrival, followed by an endless ribbon of words.
export default function StatsBand({ stats, ribbon, label }: { stats: BandStat[]; ribbon: string[]; label: string }) {
  const repeats = Math.max(1, Math.ceil(MIN_RIBBON_ITEMS / ribbon.length));
  const ribbonItems = Array.from({ length: repeats }, () => ribbon).flat();

  return (
    <section aria-label={label} className="relative z-20 overflow-hidden bg-[#001a43] text-white">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute -left-24 top-0 h-72 w-72 rounded-full bg-[#c9a227]/20 blur-[100px]" />
        <div className="absolute -right-24 bottom-0 h-72 w-72 rounded-full bg-[#3b82f6]/20 blur-[100px]" />
      </div>

      <div className="relative mx-auto grid max-w-[1280px] grid-cols-2 gap-px px-5 py-14 sm:px-8 lg:grid-cols-4 lg:px-12 lg:py-16">
        {stats.map((stat, index) => {
          return (
            <Reveal
              key={stat.label}
              delay={index * 110}
              className="px-2 py-4 lg:border-l lg:border-white/10 lg:px-8 lg:first:border-l-0"
            >
              <p className="text-5xl font-black tracking-[-0.04em] text-[#ffd977] lg:text-6xl">
                <CountUpText value={stat.value} />
              </p>
              <p className="mt-3 text-sm font-bold uppercase tracking-[0.18em] text-white">{stat.label}</p>
              {stat.note ? <p className="mt-1 text-sm text-white/60">{stat.note}</p> : null}
            </Reveal>
          );
        })}
      </div>

      <div className="relative border-t border-white/10 py-5" aria-hidden="true">
        <div className="home-marquee flex w-max gap-10 whitespace-nowrap">
          {[...ribbonItems, ...ribbonItems].map((item, index) => (
            <span
              key={`${item}-${index}`}
              className="flex items-center gap-10 text-sm font-semibold uppercase tracking-[0.3em] text-white/55"
            >
              {item}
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
