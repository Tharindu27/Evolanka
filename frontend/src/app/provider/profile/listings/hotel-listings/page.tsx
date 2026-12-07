'use client';

import { useMemo, useState } from 'react';
import { ListingItemCard, ListingsShell } from '@/components/provider/listings/listings-shell';
import { providerHotelListings, REGISTER_HOTEL_HREF } from '@/data/provider-listings-data/hotel-listings';

const filters = ['All', 'Homes', 'Apartment', 'Hotels', 'Unique Places'];


export default function HotelListingsPage() {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return providerHotelListings.filter(
      (hotel) =>
        (filter === 'All' || hotel.type === filter) &&
        (!query || `${hotel.name} ${hotel.location}`.toLowerCase().includes(query)),
    );
  }, [search, filter]);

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
      addHref={REGISTER_HOTEL_HREF}
      addLabel="Add property"
    >
      {visible.map((hotel) => (
        <ListingItemCard
          key={hotel.id}
          href={`/dashboard/hotel-owner/${hotel.id}/overview`}
          image={hotel.image}
          title={hotel.name}
          badge={hotel.type}
          meta={hotel.location}
          rating={hotel.rating}
          reviews={hotel.reviews}
          footer="Manage property"
        />
      ))}
    </ListingsShell>
  );
}
