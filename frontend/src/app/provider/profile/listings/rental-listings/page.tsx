'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';

import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { useMyRentalService } from '@/lib/use-my-rental';

const statusFooter = {
  ACTIVE: 'Manage rental service',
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

export default function RentalListingsPage() {
  const { state } = useMyRentalService();
  const rental = state.status === 'ready' ? state.rental : null;

  let emptyMessage: ReactNode = 'Loading your listing…';
  if (state.status === 'signed-out') {
    emptyMessage = (
      <>
        Please{' '}
        <Link href="/provider/login" className={linkClass}>
          sign in
        </Link>{' '}
        to see your rental service listing.
      </>
    );
  } else if (state.status === 'none') {
    emptyMessage = (
      <>
        You have no active rental service listing yet.{' '}
        <Link href="/provider/verification-main/rental-verification/upload-details" className={linkClass}>
          Register your rental service
        </Link>
      </>
    );
  } else if (state.status === 'error') {
    emptyMessage = state.message;
  }

  return (
    <ListingsShell
      title="Rental Service Listing"
      description="Your rental/transport service profile on EVOLANKA. Open it to manage your fleet, bookings, and customer reviews."
      isEmpty={!rental}
      emptyMessage={emptyMessage}
    >
      {rental && (
        <ListingItemCard
          href="/dashboard/rental"
          image={rental.logoUrl}
          title={rental.companyName}
          badge={statusBadge[rental.status]}
          meta={`${rental.city}, ${rental.district}`}
          rating={0}
          reviews={0}
          footer={statusFooter[rental.status]}
        />
      )}
    </ListingsShell>
  );
}
