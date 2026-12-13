'use client';

import Link from 'next/link';

import { provinces } from '@/data/location-data/location-taxonomy';
import type { Place } from '@/lib/places';
import { usePlaces } from '@/lib/use-places';

// One row: three cards side by side on large screens.
const MAX_PLACES = 3;

// One place from each province (those with their own photos first), so the cards show the whole island.
function pickTrending(places: Place[]) {
  const withPhotos = places.filter((place) => place.gallery.length > 0);
  const pool = withPhotos.length >= MAX_PLACES ? withPhotos : places;
  const picked = provinces.flatMap((province) => pool.find((place) => place.provinceId === province.id) ?? []);
  const rest = pool.filter((place) => !picked.includes(place));
  return [...picked, ...rest].slice(0, MAX_PLACES);
}

const cardWidth = 'w-[320px] md:w-[360px] xl:w-auto';

export default function TrendingPlacesRow() {
  const { places, failed } = usePlaces();

  if (failed) {
    return <p className="py-10 text-center text-sm font-semibold text-[#4e5568]">Places could not be loaded right now.</p>;
  }

  const trending = places ? pickTrending(places) : null;

  if (trending && trending.length === 0) {
    return <p className="py-10 text-center text-sm font-semibold text-[#4e5568]">New places are on their way.</p>;
  }

  return (
    <div
      className="-mx-2 flex gap-5 overflow-x-auto px-2 pb-4 [scrollbar-width:none] xl:grid xl:grid-cols-3 xl:overflow-visible [&::-webkit-scrollbar]:hidden"
      aria-busy={trending === null}
    >
      {trending
        ? trending.map((place) => (
            <div key={place.id} className="shrink-0 xl:shrink">
              <Link href={`/locations/place/${place.id}`} className={`group block h-full ${cardWidth}`}>
                <article className="flex h-full flex-col overflow-hidden rounded-[26px] border border-white/70 bg-white shadow-[0_18px_50px_rgba(0,26,67,0.11)] transition-all duration-500 hover:-translate-y-1.5 hover:shadow-[0_24px_60px_rgba(0,26,67,0.18)]">
                  <div className="relative h-56 w-full overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element -- location photos come from several outside hosts */}
                    <img
                      src={place.image}
                      alt={place.name}
                      className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/92 via-[#001a43]/25 to-transparent" />

                    {place.district ? (
                      <div className="absolute left-4 top-4 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur">
                        {place.district}
                      </div>
                    ) : null}

                    <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
                      <p className="line-clamp-1 text-xl font-black tracking-tight text-white">{place.name}</p>
                      <span className="rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-xs font-semibold text-[#ffd977] backdrop-blur">
                        View
                      </span>
                    </div>
                  </div>

                  <div className="flex-1 bg-gradient-to-b from-white to-[#f7f9fc] p-5">
                    <p className="line-clamp-3 text-sm leading-relaxed text-[#4e5568]">{place.shortDescription}</p>
                    <div className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-[#003d9b] transition-transform duration-300 group-hover:translate-x-1">
                      Explore details
                      <span aria-hidden="true">→</span>
                    </div>
                  </div>
                </article>
              </Link>
            </div>
          ))
        : Array.from({ length: 3 }, (_, index) => (
            <div key={index} className={`h-[360px] shrink-0 animate-pulse rounded-[26px] bg-white/80 xl:shrink ${cardWidth}`} />
          ))}
    </div>
  );
}
