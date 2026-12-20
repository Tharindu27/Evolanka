'use client';

import dynamic from 'next/dynamic';

// The planner reads the session and browser location, so it only renders in the browser.
const TripPlanner = dynamic(() => import('@/components/trip-plan/trip-planner'), {
  ssr: false,
  loading: () => <p className="py-20 text-center text-sm text-[#6d7280]">Loading planner…</p>,
});

export default function TripPlannerEntry({ editId, resume, fromWishlist }: { editId?: string; resume?: boolean; fromWishlist?: boolean }) {
  return <TripPlanner editId={editId} resume={resume} fromWishlist={fromWishlist} />;
}
