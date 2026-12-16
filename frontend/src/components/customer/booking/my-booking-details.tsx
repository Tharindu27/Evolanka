"use client";

import Link from 'next/link';

import { parseBookingKey, useMyBookings } from '@/lib/my-bookings';

import RentalBookingDetails from './rental-booking-details';
import TourGuideBookingDetails from './tour-guide-booking-details';

// Loads the signed-in traveller's bookings and shows the one addressed by the URL (guide-<id> or rental-<id>).
export default function MyBookingDetails({ bookingKey }: { bookingKey: string }) {
  const { state, setGuide, setRental } = useMyBookings();
  const target = parseBookingKey(bookingKey);

  if (state.status === 'loading') {
    return (
      <div className="max-w-[1120px] space-y-4" aria-busy="true">
        <div className="h-10 w-48 animate-pulse rounded-xl bg-white/70" />
        <div className="h-64 animate-pulse rounded-[1.5rem] bg-white/70" />
        <span className="sr-only">Loading booking…</span>
      </div>
    );
  }

  if (state.status === 'signed-out') {
    return (
      <Message>
        Sign in as a traveller to see this booking.{' '}
        <Link
          href={`/auth/login?next=${encodeURIComponent(`/customer/profile/bookings/${bookingKey}`)}`}
          className="font-bold text-[#0d4abe] underline"
        >
          Sign in
        </Link>
      </Message>
    );
  }

  if (state.status === 'error') return <Message alert>{state.message}</Message>;

  const guideBooking = target?.kind === 'guide' ? state.guide.find((booking) => booking.id === target.id) : undefined;
  const rentalBooking = target?.kind === 'rental' ? state.rental.find((booking) => booking.id === target.id) : undefined;

  if (guideBooking) return <TourGuideBookingDetails booking={guideBooking} onChange={setGuide} />;
  if (rentalBooking) return <RentalBookingDetails booking={rentalBooking} onChange={setRental} />;

  return <Message>This booking was not found in your account.</Message>;
}

function Message({ children, alert = false }: { children: React.ReactNode; alert?: boolean }) {
  return (
    <div className="max-w-[1120px]">
      <Link href="/customer/profile/bookings" className="text-sm font-semibold text-[#0d4abe] hover:underline">
        ← Back to bookings
      </Link>
      <div
        role={alert ? 'alert' : undefined}
        className={`mt-6 rounded-[1.5rem] border px-6 py-10 text-center text-sm ${alert ? 'border-[#f3c8c4] bg-[#fdecea] font-semibold text-[#b3261e]' : 'border-[#dde6f4] bg-white text-[#434654]'}`}
      >
        {children}
      </div>
    </div>
  );
}
