import Link from 'next/link';
import { Reveal } from './motion';
import TrendingPlacesRow from './trending-places-row';

export default function DiscoveryPreview() {
  return (
    <section className="mx-auto max-w-[1440px] px-4 py-20 sm:px-6 md:px-12">
      <div className="relative overflow-hidden rounded-[30px] border border-[#dfe4f2] bg-[#f4f7fb] p-6 shadow-[0_24px_70px_rgba(0,26,67,0.08)] sm:p-8 lg:p-10">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-12 top-10 h-44 w-44 rounded-full bg-[#003d9b]/10 blur-3xl" />
          <div className="absolute -right-14 bottom-6 h-52 w-52 rounded-full bg-[#c9a227]/10 blur-3xl" />
        </div>

        <Reveal className="relative mx-auto mb-10 flex max-w-2xl flex-col items-center text-center">
          <p className="brand-secondary-text mb-2 text-xs font-bold uppercase tracking-[0.28em]">Trending Now</p>
          <h2 className="brand-page-title mb-2 text-3xl font-black tracking-tight sm:text-4xl">Discover Your Next Adventure</h2>
          <p className="text-balance text-base text-[#4e5568] sm:whitespace-nowrap sm:text-lg">Handpicked places from every province of Sri Lanka.</p>
        </Reveal>

        <Reveal from="right" className="relative">
          <TrendingPlacesRow />
        </Reveal>

        <div className="relative mt-8 flex justify-center">
          <Link
            href="/locations"
            className="inline-flex items-center justify-center gap-2 rounded-full bg-[#001a43] px-7 py-3 text-sm font-bold text-white shadow-[0_10px_30px_rgba(0,26,67,0.2)] transition-all hover:bg-[#c9a227] hover:text-[#001a43]"
          >
            View all locations <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </section>
  );
}
