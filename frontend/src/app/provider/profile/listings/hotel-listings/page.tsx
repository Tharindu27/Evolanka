'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { REGISTER_HOTEL_HREF } from '@/data/provider-listings-data/hotel-listings';
import { getErrorMessage, getToken } from '@/lib/api';
import { fetchMyHotels, type HotelStatus, type MyHotelSummary } from '@/lib/hotels-api';

const filters = ['All', 'Homes', 'Apartment', 'Hotels', 'Unique Places'];

const categoryToFilter: Record<string, string> = {
  hotel: 'Hotels',
  home: 'Homes',
  apartment: 'Apartment',
  'unique-stay': 'Unique Places',
};

const statusFooter: Record<HotelStatus, string> = {
  ACTIVE: 'Manage property',
  PENDING: 'Awaiting approval',
  REJECTED: 'Application rejected',
  SUSPENDED: 'Listing suspended',
};

const statusLabel: Record<HotelStatus, string> = {
  ACTIVE: 'Active',
  PENDING: 'Pending review',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

const linkClass = 'font-bold text-[#a28116] underline';
const FALLBACK_IMAGE = '/images/landing-page/sigiriya.png';

type LoadState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'error'; message: string }
  | { status: 'ready'; hotels: MyHotelSummary[] };

export default function HotelListingsPage() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [state, setState] = useState<LoadState>({ status: 'loading' });

  useEffect(() => {
    if (!getToken('provider')) {
      setState({ status: 'signed-out' });
      return;
    }

    let cancelled = false;
    fetchMyHotels()
      .then((hotels) => {
        if (!cancelled) setState({ status: 'ready', hotels });
      })
      .catch((err) => {
        if (!cancelled) setState({ status: 'error', message: getErrorMessage(err) });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const visible = useMemo(() => {
    if (state.status !== 'ready') return [];
    const query = search.trim().toLowerCase();
    return state.hotels.filter((hotel) => {
      const filterType = categoryToFilter[hotel.category] ?? 'Hotels';
      return (
        (filter === 'All' || filterType === filter) &&
        (!query || `${hotel.name} ${hotel.location} ${hotel.reference}`.toLowerCase().includes(query))
      );
    });
  }, [state, search, filter]);

  let emptyMessage: ReactNode = 'Loading your hotel listings…';
  if (state.status === 'signed-out') {
    emptyMessage = (
      <>
        Please{' '}
        <Link href="/provider/login" className={linkClass}>
          sign in
        </Link>{' '}
        to view your hotel listings.
      </>
    );
  } else if (state.status === 'error') {
    emptyMessage = state.message;
  } else if (state.status === 'ready' && state.hotels.length === 0) {
    emptyMessage = (
      <>
        You haven&apos;t listed any properties yet.{' '}
        <Link href={REGISTER_HOTEL_HREF} className={linkClass}>
          Add your first property
        </Link>
      </>
    );
  } else if (state.status === 'ready' && visible.length === 0) {
    emptyMessage = 'No properties match your current search or filter.';
  }

  return (
    <ListingsShell
      title="Hotel Listings"
      description="Every property you have listed on EVOLANKA, filtered by property type. Open one to manage it on its own dashboard."
      searchPlaceholder="Search by property name or location"
      search={search}
      onSearchChange={setSearch}
      filters={filters}
      activeFilter={filter}
      onFilterChange={setFilter}
      isEmpty={visible.length === 0}
      emptyMessage={emptyMessage}
      addHref={REGISTER_HOTEL_HREF}
      addLabel="Add property"
    >
      {visible.map((hotel) => {
        const typeLabel = categoryToFilter[hotel.category] ?? 'Hotels';
        return (
          <ListingItemCard
            key={hotel.hotelId}
            href={`/dashboard/hotel-owner/${hotel.hotelId}/overview`}
            image={hotel.coverImage || FALLBACK_IMAGE}
            title={hotel.name}
            badge={`${typeLabel} · ${statusLabel[hotel.status]}`}
            meta={hotel.location}
            rating={hotel.rating}
            reviews={hotel.reviewCount}
            footer={statusFooter[hotel.status]}
          />
        );
      })}
    </ListingsShell>
  );
}
