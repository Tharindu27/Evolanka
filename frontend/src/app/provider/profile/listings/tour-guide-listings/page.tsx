'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { useMyTourGuide } from '@/lib/use-my-tour-guide';

const statusFooter = {
  ACTIVE: 'Manage guide profile',
  PENDING: 'Awaiting approval',
  REJECTED: 'Application rejected',
  SUSPENDED: 'Listing suspended',
} as const;

const statusBadge = {
  ACTIVE: 'Active',
  PENDING: 'Pending review',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
} as const;

const linkClass = 'font-bold text-[#a28116] underline';

export default function TourGuideListingsPage() {
  const { state } = useMyTourGuide();
  const guide = state.status === 'ready' ? state.guide : null;

  let emptyMessage: ReactNode = 'Loading your listing…';
  if (state.status === 'signed-out') {
    emptyMessage = (
      <>
        Please{' '}
        <Link href="/provider/login" className={linkClass}>
          sign in
        </Link>{' '}
        to see your tour guide listing.
      </>
    );
  } else if (state.status === 'none') {
    emptyMessage = (
      <>
        You have no active tour guide listing yet.{' '}
        <Link href="/provider/verification-main/guide-verification/guide-type" className={linkClass}>
          Become a tour guide
        </Link>
      </>
    );
  } else if (state.status === 'error') {
    emptyMessage = state.message;
  }

  return (
    <ListingsShell
      title="Tour Guide Listing"
      description="Your tour guide profile on EVOLANKA. Open it to manage your tours, bookings, and traveler reviews."
      isEmpty={!guide}
      emptyMessage={emptyMessage}
    >
      {guide && (
        <ListingItemCard
          href="/dashboard/guide"
          image={guide.photoUrl}
          title={guide.fullName}
          badge={statusBadge[guide.status]}
          meta={`${guide.location} · ${guide.languages.slice(0, 3).join(', ')}`}
          rating={0}
          reviews={0}
          footer={statusFooter[guide.status]}
        />
      )}
    </ListingsShell>
  );
}
