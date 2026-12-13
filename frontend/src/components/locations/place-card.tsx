import Link from 'next/link';

import WishlistButton from '@/components/common/wishlist-button';
import AddToItineraryButton from '@/components/trip-plan/add-to-itinerary-button';
import type { Place } from '@/lib/places';

type PlaceCardProps = {
  place: Place;
  backTo?: string;
};

export default function PlaceCard({ place, backTo }: PlaceCardProps) {
  const destination = backTo ? { pathname: `/locations/place/${place.id}`, query: { from: backTo } } : `/locations/place/${place.id}`;

  return (
    <article className="place-card group relative flex flex-col">
      <WishlistButton kind="location" id={Number(place.id)} name={place.name} className="absolute right-4 top-4 z-10" />
      <Link href={destination} className="block flex-1">
        <div className="relative h-56 w-full overflow-hidden">
          <img
            src={place.image}
            alt={place.name}
            className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-110"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/92 via-[#001a43]/25 to-transparent" />

          <div className="absolute left-4 top-4 rounded-full border border-white/20 bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white backdrop-blur">
            {place.district}
          </div>

          <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between gap-3">
            <p className="line-clamp-1 text-xl font-black tracking-tight text-white">{place.name}</p>
            <span className="rounded-full border border-white/20 bg-white/15 px-2.5 py-1 text-xs font-semibold text-[#ffd977] backdrop-blur">
              View
            </span>
          </div>
        </div>

        <div className="bg-gradient-to-b from-white to-[#f7f9fc] p-5">
          {place.categories.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {place.categories.map((category) => (
                <span
                  key={category.id}
                  className="rounded-full border border-[#c9a227]/40 bg-[#c9a227]/10 px-2.5 py-1 text-[11px] font-bold text-[#7a5f0b]"
                >
                  {category.name}
                </span>
              ))}
            </div>
          ) : null}
          <p className="line-clamp-3 text-sm leading-relaxed text-[#4e5568]">{place.shortDescription}</p>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-3 border-t border-[#eef2f8] bg-[#f7f9fc] px-5 py-3.5">
        <Link
          href={destination}
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#003d9b] transition-transform duration-300 group-hover:translate-x-1"
        >
          Explore details
          <span aria-hidden="true">→</span>
        </Link>
        <AddToItineraryButton placeId={place.id} routable={Boolean(place.coordinates)} variant="compact" />
      </div>
    </article>
  );
}
