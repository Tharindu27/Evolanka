'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import RouteView from '@/components/trip-plan/route-view';
import { getErrorMessage, getToken } from '@/lib/api';
import { deleteItinerary, fetchItinerary, formatLongDate, isCurrentPlan, type SavedItinerary } from '@/lib/trip-planner-api';

const backLink = (
  <Link href="/customer/profile/itinerary" className="text-sm font-semibold text-[#0d4abe] hover:underline">
    ← Back to My Itinerary
  </Link>
);

export default function ItineraryDetail({ itineraryId }: { itineraryId: string }) {
  const router = useRouter();
  const [itinerary, setItinerary] = useState<SavedItinerary | null>(null);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      if (!getToken('tourist')) {
        setError('Sign in to see this itinerary.');
        return;
      }
      fetchItinerary(itineraryId)
        .then((item) => alive && setItinerary(item))
        .catch((caught: unknown) => alive && setError(getErrorMessage(caught)));
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [itineraryId]);

  const remove = async () => {
    if (!itinerary || !window.confirm(`Delete “${itinerary.name}”? This cannot be undone.`)) return;
    setDeleting(true);
    try {
      await deleteItinerary(itinerary.id);
      router.push('/customer/profile/itinerary');
    } catch (caught) {
      setError(getErrorMessage(caught));
      setDeleting(false);
    }
  };

  if (error && !itinerary) {
    return (
      <div>
        {backLink}
        <div className="mt-8 rounded-[1.5rem] border border-dashed border-[#c9d5ea] bg-white px-6 py-14 text-center">
          <h2 className="text-xl font-black tracking-[-0.03em] text-[#001a43]">{error}</h2>
        </div>
      </div>
    );
  }
  if (!itinerary) return <p className="mt-10 text-sm text-[#6d7280]">Loading itinerary…</p>;

  const { plan } = itinerary;

  return (
    <div>
      {backLink}

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="brand-page-title text-4xl font-black tracking-[-0.05em]">{itinerary.name}</h1>
          <p className="brand-page-subtitle mt-2 text-base">
            {itinerary.startDate ? `${formatLongDate(itinerary.startDate)} · ` : ''}
            {itinerary.days} day{itinerary.days === 1 ? '' : 's'} from {itinerary.start.name}
            {itinerary.end && itinerary.end.name !== itinerary.start.name ? ` to ${itinerary.end.name}` : ''}
          </p>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={remove}
            disabled={deleting}
            className="rounded-full border border-[#f1c9cb] bg-white px-5 py-2.5 text-sm font-semibold text-[#c4161c] transition hover:bg-[#fff1f1] disabled:opacity-60"
          >
            {deleting ? 'Deleting…' : 'Delete'}
          </button>
          <Link
            href={`/trip-plan?edit=${itinerary.id}`}
            className="btn-primary inline-flex items-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white transition hover:text-white"
          >
            Edit trip
          </Link>
        </div>
      </div>
      {error ? <p className="mt-4 text-sm font-semibold text-[#b3141a]">{error}</p> : null}

      <div className="mt-8">
        {isCurrentPlan(plan) ? (
          <RouteView plan={plan} startDate={itinerary.startDate} hotelChoices={itinerary.hotelChoices} />
        ) : (
          <div className="rounded-[1.5rem] border border-dashed border-[#c9d5ea] bg-white px-6 py-12 text-center">
            <h2 className="text-lg font-black text-[#001a43]">This trip was planned with an older version of the planner.</h2>
            <p className="mt-2 text-sm text-[#6d7280]">Open it in the planner and save it again to get the day-by-day plan.</p>
          </div>
        )}
      </div>
    </div>
  );
}
