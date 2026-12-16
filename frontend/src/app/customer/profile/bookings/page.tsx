'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import Sidebar from '@/components/customer/common/sidebar';
import BookingCard, { type BookingCardData } from '@/components/customer/booking/booking-card';
import { navigationItems } from '@/data/customer-account-data';
import { getInitials } from '@/lib/initials';
import {
  bookingGroup,
  formatDateRange,
  guideAmount,
  rentalAmount,
  statusMeta,
  todayKey,
  useMyBookings,
  type BookingGroup,
} from '@/lib/my-bookings';

type BookingTab = 'Tour Guide Bookings' | 'Rental Bookings' | 'Hotel Bookings';

const bookingTabs: BookingTab[] = ['Tour Guide Bookings', 'Rental Bookings', 'Hotel Bookings'];
const bookingFilters: BookingGroup[] = ['Upcoming', 'Past', 'Cancelled'];

type ListedBooking = BookingCardData & { tab: BookingTab; group: BookingGroup; sortKey: string };

export default function CustomerBookingsPage() {
  const { state } = useMyBookings();
  const [chosenTab, setChosenTab] = useState<BookingTab | null>(null);
  const [activeFilter, setActiveFilter] = useState<BookingGroup>('Upcoming');

  const allBookings = useMemo<ListedBooking[]>(() => {
    if (state.status !== 'ready') return [];
    const today = todayKey();
    const guide = state.guide.map<ListedBooking>((booking) => ({
      key: `guide-${booking.id}`,
      href: `/customer/profile/bookings/guide-${booking.id}`,
      tab: 'Tour Guide Bookings',
      group: bookingGroup(booking.status, booking.endDate, today),
      sortKey: booking.startDate,
      category: 'Tour guide',
      title: booking.guide.name,
      subtitle: `${booking.guide.location} · ${booking.guests} ${booking.guests === 1 ? 'guest' : 'guests'}`,
      image: booking.guide.photoUrl,
      initials: getInitials(booking.guide.name),
      statusLabel: statusMeta[booking.status].label,
      tone: statusMeta[booking.status].tone,
      reference: booking.reference,
      dateRange: formatDateRange(booking.startDate, booking.endDate),
      meta: booking.days === 1 ? 'Day tour' : `${booking.days}-day tour`,
      totalAmount: guideAmount(booking.totalAmount),
    }));
    const rental = state.rental.map<ListedBooking>((booking) => ({
      key: `rental-${booking.id}`,
      href: `/customer/profile/bookings/rental-${booking.id}`,
      tab: 'Rental Bookings',
      group: bookingGroup(booking.status, booking.endDate, today),
      sortKey: booking.startDate,
      category: 'Vehicle rental',
      title: booking.vehicle.name,
      subtitle: `${booking.provider.name} · ${booking.provider.location}`,
      image: null,
      initials: getInitials(booking.vehicle.name),
      statusLabel: statusMeta[booking.status].label,
      tone: statusMeta[booking.status].tone,
      reference: booking.reference,
      dateRange: formatDateRange(booking.startDate, booking.endDate),
      meta: `${booking.days} ${booking.days === 1 ? 'day' : 'days'}`,
      totalAmount: rentalAmount(booking.totalAmount),
    }));
    return [...guide, ...rental];
  }, [state]);

  // Until the traveller picks a tab, open the first one that has bookings.
  const activeTab = chosenTab ?? bookingTabs.find((tab) => allBookings.some((booking) => booking.tab === tab)) ?? bookingTabs[0];

  const visibleBookings = allBookings
    .filter((booking) => booking.tab === activeTab && booking.group === activeFilter)
    // Upcoming trips soonest first; past and cancelled ones most recent first.
    .sort((a, b) => (activeFilter === 'Upcoming' ? a.sortKey.localeCompare(b.sortKey) : b.sortKey.localeCompare(a.sortKey)));

  const countFor = (tab: BookingTab, group?: BookingGroup) =>
    allBookings.filter((booking) => booking.tab === tab && (!group || booking.group === group)).length;

  return (
    <div className="brand-backdrop h-screen overflow-hidden bg-[#f2f5fa] text-[#001a43]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="relative mx-auto flex h-full max-w-[1600px]">
        <Sidebar items={navigationItems} />

        <main className="flex-1 overflow-y-auto bg-[#f3f5fa] px-8 py-8 lg:px-10">
          <div className="max-w-[1120px]">
            <h1 className="brand-page-title text-4xl font-black tracking-[-0.05em]">Bookings</h1>
            <p className="brand-page-subtitle mt-2 text-base">Track your tour guide, vehicle rental and stay reservations in one place.</p>

            {state.status === 'loading' ? (
              <div className="mt-8 space-y-4" aria-live="polite" aria-busy="true">
                {[0, 1].map((item) => (
                  <div key={item} className="h-[184px] animate-pulse rounded-[1.5rem] border border-[#dde6f4] bg-white/70" />
                ))}
                <span className="sr-only">Loading your bookings…</span>
              </div>
            ) : null}

            {state.status === 'signed-out' ? (
              <div className="mt-8 rounded-[1.5rem] border border-[#dde6f4] bg-white px-6 py-10 text-center">
                <p className="text-[#434654]">Sign in as a traveller to see your bookings.</p>
                <Link
                  href={`/auth/login?next=${encodeURIComponent('/customer/profile/bookings')}`}
                  className="btn-primary mt-4 inline-flex rounded-xl px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Sign in
                </Link>
              </div>
            ) : null}

            {state.status === 'error' ? (
              <p role="alert" className="mt-8 rounded-xl border border-[#f3c8c4] bg-[#fdecea] px-4 py-3 text-sm font-semibold text-[#b3261e]">
                {state.message}
              </p>
            ) : null}

            {state.status === 'ready' ? (
              <>
                <div className="mt-7 flex flex-wrap items-center gap-3 border-b border-[#dfe7f5] pb-3" role="tablist" aria-label="Booking type">
                  {bookingTabs.map((tab) => {
                    const isActive = tab === activeTab;
                    return (
                      <button
                        key={tab}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        onClick={() => setChosenTab(tab)}
                        className={[
                          'rounded-t-lg px-4 py-2 text-sm font-semibold transition-all',
                          isActive ? 'border-b-2 border-[#0d4abe] text-[#0d4abe]' : 'text-[#4e5568] hover:text-[#001a43]',
                        ].join(' ')}
                      >
                        {tab}
                        <span className="ml-2 rounded-full bg-[#edf4ff] px-2 py-0.5 text-xs text-[#0d4abe]">{countFor(tab)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 inline-flex rounded-xl bg-[#edf2fa] p-1.5 shadow-inner">
                  {bookingFilters.map((filter) => {
                    const isActive = activeFilter === filter;
                    return (
                      <button
                        key={filter}
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => setActiveFilter(filter)}
                        className={[
                          'rounded-lg px-4 py-2 text-sm font-semibold transition-all',
                          isActive ? 'bg-white text-[#001a43] shadow-[0_6px_18px_rgba(15,23,42,0.08)]' : 'text-[#4e5568] hover:text-[#001a43]',
                        ].join(' ')}
                      >
                        {filter}
                        <span className="ml-1.5 text-xs text-[#6d7280]">{countFor(activeTab, filter)}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-6 space-y-5">
                  {visibleBookings.length > 0 ? (
                    visibleBookings.map((booking) => <BookingCard key={booking.key} booking={booking} />)
                  ) : (
                    <div className="rounded-[1.5rem] border border-dashed border-[#dfe7f5] bg-white/60 px-6 py-12 text-center text-[#566277]">
                      {activeTab === 'Hotel Bookings' ? (
                        <p>Hotel bookings are not available yet.</p>
                      ) : (
                        <>
                          <p>No {activeFilter.toLowerCase()} {activeTab === 'Tour Guide Bookings' ? 'tour guide' : 'rental'} bookings.</p>
                          {activeFilter === 'Upcoming' ? (
                            <Link
                              href={activeTab === 'Tour Guide Bookings' ? '/tour-guides' : '/rentals'}
                              className="mt-3 inline-block text-sm font-semibold text-[#0d4abe] hover:underline"
                            >
                              {activeTab === 'Tour Guide Bookings' ? 'Find a tour guide' : 'Browse rental vehicles'}
                            </Link>
                          ) : null}
                        </>
                      )}
                    </div>
                  )}
                </div>
              </>
            ) : null}
          </div>
        </main>
      </div>
    </div>
  );
}
