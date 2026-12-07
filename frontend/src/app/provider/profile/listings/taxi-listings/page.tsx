'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { REGISTER_TAXI_HREF, TAXI_TYPES, useProviderTaxis } from '@/lib/provider-taxis';

const filters = ['All', ...TAXI_TYPES];
const statusLabel = { PENDING: 'Awaiting approval', ACTIVE: 'Active', REJECTED: 'Rejected' } as const;

export default function TaxiListingsPage() {
  const taxis = useProviderTaxis();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return (taxis ?? []).filter(
      (taxi) =>
        (filter === 'All' || taxi.type === filter) &&
        (!query || `${taxi.name} ${taxi.plate} ${taxi.baseLocation}`.toLowerCase().includes(query)),
    );
  }, [taxis, search, filter]);

  let emptyMessage: React.ReactNode = 'No taxis match your search.';
  if (taxis === null) emptyMessage = 'Loading your taxis…';
  else if (taxis.length === 0) {
    emptyMessage = (
      <>
        You have not added any taxis yet.{' '}
        <Link href={REGISTER_TAXI_HREF} className="font-bold text-[#a28116] underline">
          Add your first taxi
        </Link>
      </>
    );
  }

  return (
    <ListingsShell
      title="Taxi Service Listings"
      description="Every taxi vehicle you have listed on EVOLANKA, filtered by vehicle type. Open one to edit its details."
      searchPlaceholder="Search by vehicle name, plate number or location"
      search={search}
      onSearchChange={setSearch}
      filters={filters}
      activeFilter={filter}
      onFilterChange={setFilter}
      isEmpty={visible.length === 0}
      emptyMessage={emptyMessage}
      addHref={REGISTER_TAXI_HREF}
      addLabel="Add taxi"
    >
      {visible.map((taxi) => (
        <ListingItemCard
          key={taxi.id}
          href={`${REGISTER_TAXI_HREF}?taxi=${taxi.id}`}
          image={null}
          title={taxi.name}
          badge={taxi.type}
          meta={[taxi.plate, taxi.baseLocation, `${taxi.seats} seats`].filter(Boolean).join(' · ')}
          rating={0}
          reviews={0}
          footer={statusLabel[taxi.status]}
        />
      ))}
    </ListingsShell>
  );
}
