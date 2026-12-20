'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import { getErrorMessage, getToken } from '@/lib/api';
import { fetchItineraries, formatLongDate, type SavedItinerary } from '@/lib/trip-planner-api';

const emptyBox = 'mt-8 rounded-[1.5rem] border border-dashed border-[#c9d5ea] bg-white px-6 py-14 text-center';

export default function ItineraryList() {
  const [itineraries, setItineraries] = useState<SavedItinerary[] | null>(null);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      if (!getToken('tourist')) {
        setSignedOut(true);
        return;
      }
      fetchItineraries()
        .then((items) => alive && setItineraries(items))
        .catch((caught: unknown) => alive && setError(getErrorMessage(caught)));
    }, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, []);

  if (signedOut) {
    return (
      <div className={emptyBox}>
        <h2 className="text-xl font-black tracking-[-0.03em] text-[#001a43]">Sign in to see your trips</h2>
        <Link
          href={`/auth/login?next=${encodeURIComponent('/customer/profile/itinerary')}`}
          className="btn-primary mt-5 inline-flex rounded-full px-6 py-2.5 text-sm font-bold text-white hover:text-white"
        >
          Sign in
        </Link>
      </div>
    );
  }
  if (error) return <p className="mt-10 text-sm font-semibold text-[#b3141a]">{error}</p>;
  if (itineraries === null) return <p className="mt-10 text-sm text-[#6d7280]">Loading your itineraries…</p>;

  if (itineraries.length === 0) {
    return (
      <div className={emptyBox}>
        <h2 className="text-xl font-black tracking-[-0.03em] text-[#001a43]">No itineraries yet</h2>
        <p className="mt-2 text-sm text-[#6d7280]">Plan a trip and save it to see it here.</p>
        <Link
          href="/trip-plan"
          className="btn-primary mt-5 inline-flex rounded-full px-6 py-2.5 text-sm font-bold text-white hover:text-white"
        >
          Plan a trip
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-8">
      <div className="flex justify-end">
        <Link href="/trip-plan" className="btn-primary inline-flex rounded-full px-5 py-2.5 text-sm font-bold text-white hover:text-white">
          + Plan a new trip
        </Link>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {itineraries.map((itinerary) => {
          const { plan } = itinerary;
          const placeCount = plan.clusters.reduce((sum, cluster) => sum + cluster.stops.length, 0);
          const cover = plan.clusters.flatMap((cluster) => cluster.stops).find((stop) => stop.image)?.image;

          return (
            <Link
              key={itinerary.id}
              href={`/customer/profile/itinerary/${itinerary.id}`}
              className="group overflow-hidden rounded-[1.5rem] border border-[#dfe4f2] bg-white shadow-[0_18px_45px_rgba(0,26,67,0.06)] transition hover:-translate-y-0.5 hover:shadow-[0_22px_55px_rgba(0,26,67,0.1)]"
            >
              <div className="relative h-32 bg-[#001a43]">
                <img src={cover ?? '/images/landing-page/sigiriya.png'} alt="" className="h-full w-full object-cover opacity-80" />
                <span className="absolute left-4 top-4 rounded-full bg-white/90 px-3 py-1 text-[0.65rem] font-bold uppercase tracking-[0.08em] text-[#001a43]">
                  {itinerary.days} day{itinerary.days === 1 ? '' : 's'}
                </span>
              </div>
              <div className="p-6">
                <h2 className="text-xl font-black tracking-[-0.03em] text-[#001a43]">{itinerary.name}</h2>
                <p className="mt-1 text-sm text-[#6d7280]">
                  {itinerary.startDate ? formatLongDate(itinerary.startDate) : 'No start date'} · from {itinerary.start.name}
                </p>
                <p className="mt-4 text-sm font-semibold text-[#001a43]">{plan.clusters.map((cluster) => cluster.name).join(' → ')}</p>
                <p className="mt-1 text-xs text-[#6d7280]">
                  {placeCount} place{placeCount === 1 ? '' : 's'} · {plan.clusters.length} area{plan.clusters.length === 1 ? '' : 's'} · ~
                  {Math.round(plan.totalKm)} km
                </p>
                <p className="mt-5 text-xs font-bold uppercase tracking-[0.1em] text-[#a28116]">View details →</p>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
