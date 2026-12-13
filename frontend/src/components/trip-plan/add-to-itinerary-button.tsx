'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { addPlaceToWorkingTrip, plannerHref, readWorkingTrip, removePlaceFromWorkingTrip } from '@/lib/trip-planner-api';

type Props = {
  placeId: string;
  routable: boolean;
  // compact: on a list of places, adds in place so several can be picked; full: on a place page, adds and returns to the planner.
  variant?: 'full' | 'compact';
};

// Puts a place into the trip being planned.
export default function AddToItineraryButton({ placeId, routable, variant = 'full' }: Props) {
  const router = useRouter();
  const id = Number(placeId);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    // sessionStorage is only readable in the browser, after the first render.
    const timer = setTimeout(() => setAdded(Boolean(readWorkingTrip()?.locationIds.includes(id))), 0);
    return () => clearTimeout(timer);
  }, [id]);

  if (variant === 'compact') {
    if (!routable) return null;
    return (
      <div className="flex items-center gap-2">
        {added ? (
          <button
            type="button"
            onClick={() => router.push(plannerHref(readWorkingTrip()))}
            className="text-xs font-semibold text-[#003d9b] hover:underline"
          >
            Trip planner →
          </button>
        ) : null}
        <button
          type="button"
          aria-pressed={added}
          title={added ? 'Remove from itinerary' : 'Add to itinerary'}
          onClick={() => {
            if (added) removePlaceFromWorkingTrip(id);
            else addPlaceToWorkingTrip(id);
            setAdded(!added);
          }}
          className={[
            'rounded-full px-3.5 py-1.5 text-xs font-bold transition',
            added ? 'bg-emerald-50 text-emerald-700 hover:bg-rose-50 hover:text-rose-600' : 'bg-[#001a43] text-white hover:bg-[#0b2a5c]',
          ].join(' ')}
        >
          {added ? '✓ Added' : '+ Add to itinerary'}
        </button>
      </div>
    );
  }

  if (!routable) {
    return (
      <p className="rounded-2xl border border-dashed border-[#c9d5ea] px-4 py-2.5 text-xs text-slate-500">
        This place has no map position yet, so it cannot be added to an itinerary.
      </p>
    );
  }

  if (added) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-4 py-2.5 text-sm font-bold text-emerald-700">
          ✓ In your itinerary
        </span>
        <button
          type="button"
          onClick={() => router.push(plannerHref(readWorkingTrip()))}
          className="rounded-full bg-[#001a43] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#0b2a5c]"
        >
          Back to trip planner →
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => router.push(plannerHref(addPlaceToWorkingTrip(id)))}
      className="inline-flex items-center gap-2 rounded-full bg-[#001a43] px-6 py-3 text-sm font-bold text-white shadow-[0_14px_32px_-10px_rgba(0,26,67,0.6)] transition hover:-translate-y-0.5 hover:bg-[#0b2a5c]"
    >
      + Add to itinerary
    </button>
  );
}
