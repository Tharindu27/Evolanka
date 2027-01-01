'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { useMyTourGuide } from '@/lib/use-my-tour-guide';
import { isAgencyProfile } from '@/lib/guides-api';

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
const REGISTER_HREF = '/provider/verification-main/guide-verification/guide-type';

export default function TourGuideListingsPage() {
  const { state } = useMyTourGuide();
  const guides = state.status === 'ready' ? state.guides : [];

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
        <Link href={REGISTER_HREF} className={linkClass}>
          Become a tour guide
        </Link>
      </>
    );
  } else if (state.status === 'error') {
    emptyMessage = state.message;
  }

  return (
    <ListingsShell
      title="Tour Guide Listings"
      description="Your tour guide profiles on EVOLANKA. Open one to manage its tours, bookings, and traveler reviews."
      isEmpty={guides.length === 0}
      emptyMessage={emptyMessage}
      addHref={REGISTER_HREF}
      addLabel="Add tour guide profile"
    >
      {guides.map((guide) => (
        <ListingItemCard
          key={guide.tourGuideId}
          href={isAgencyProfile(guide) ? `/dashboard/agency?agency=${guide.tourGuideId}` : `/dashboard/guide?guide=${guide.tourGuideId}`}
          image={guide.photoUrl}
          title={guide.fullName}
          badge={statusBadge[guide.status]}
          meta={`${isAgencyProfile(guide) ? 'Agency · ' : ''}${guide.location} · ${guide.languages.slice(0, 3).join(', ')}`}
          rating={0}
          reviews={0}
          footer={statusFooter[guide.status]}
        />
      ))}
    </ListingsShell>
  );
}
