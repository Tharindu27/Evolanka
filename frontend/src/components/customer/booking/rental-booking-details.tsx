"use client";

import Link from 'next/link';

import { cancelMyRentalBooking, reviewRentalBooking, type TouristRentalBooking } from '@/lib/rentals-api';
import { formatLkr } from '@/lib/rental-pricing';
import { canCancel, formatDateKey, formatDateTime, parseBookingNotes, rentalAmount, statusMeta, toneStyles } from '@/lib/my-bookings';

import { CancelBookingButton, ContactLine, ReviewForm, ReviewSummary } from './booking-actions';
import { BookingDetailsHeader, Field, pluralize, Section } from './booking-details-ui';

const categoryLabels: Record<TouristRentalBooking['vehicle']['category'], string> = {
  car: 'Car',
  suv: 'SUV',
  van: 'Van',
  motorbike: 'Motorbike',
};

type Props = {
  booking: TouristRentalBooking;
  onChange: (bookings: TouristRentalBooking[]) => void;
};

export default function RentalBookingDetails({ booking, onChange }: Props) {
  const { provider, vehicle } = booking;
  const notes = parseBookingNotes(booking.notes);
  const status = statusMeta[booking.status];
  const contactShared = Boolean(provider.phone || provider.email);
  const whatsapp = provider.whatsapp ?? provider.phone;

  return (
    <div className="max-w-[1120px]">
      <BookingDetailsHeader
        statusLabel={status.label}
        statusClass={toneStyles[status.tone]}
        reference={booking.reference}
        bookedOn={formatDateTime(booking.createdAt)}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <Section title="Vehicle">
            <div className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <h3 className="text-xl font-black tracking-[-0.04em] text-[#001a43]">{vehicle.name}</h3>
                <p className="mt-1 text-sm text-[#566277]">{categoryLabels[vehicle.category] ?? vehicle.category}</p>
              </div>
              <Field label="Seats">{pluralize(vehicle.seats, 'seat')}</Field>
              <Field label="Transmission">{vehicle.transmission}</Field>
              <Field label="Fuel">{vehicle.fuel}</Field>
              <Field label="Plate number">{vehicle.plate ?? 'Shared once confirmed'}</Field>
              <Field label="Daily rate">{formatLkr(vehicle.dailyRate)}</Field>
            </div>
          </Section>

          <Section title="Rental company">
            <h3 className="text-lg font-black tracking-[-0.03em] text-[#001a43]">{provider.name}</h3>
            <p className="mt-1 text-sm text-[#566277]">{provider.location}</p>
            <div className="mt-4 grid gap-2">
              {provider.address ? <ContactLine kind="address" value={provider.address} /> : null}
              {provider.phone ? <ContactLine kind="phone" value={provider.phone} /> : null}
              {provider.whatsapp ? <ContactLine kind="whatsapp" value={provider.whatsapp} /> : null}
              {provider.email ? <ContactLine kind="email" value={provider.email} /> : null}
              {!contactShared ? (
                <p className="text-sm text-[#6d7280]">
                  {booking.status === 'PENDING' ? "The company's contact details are shared once they confirm your booking." : 'Contact details are not shared for this booking.'}
                </p>
              ) : null}
            </div>
          </Section>

          <Section title="Rental period">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Pickup date">{formatDateKey(booking.startDate)}</Field>
              <Field label="Return date">{formatDateKey(booking.endDate)}</Field>
              <Field label="Duration">{pluralize(booking.days, 'day')}</Field>
              <Field label="Pickup location">{booking.pickupLocation ?? notes.meetingPoint ?? 'To be agreed with the company'}</Field>
            </div>
          </Section>

          <Section title="Pricing & payment">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Total amount">
                <span className="text-xl font-black tracking-[-0.03em]">{rentalAmount(booking.totalAmount)}</span>
              </Field>
              <Field label="Payment method">{notes.payment ?? 'Not specified'}</Field>
            </div>
          </Section>

          <Section title="Notes">
            <span className="whitespace-pre-wrap text-[0.98rem] font-medium text-[#001a43]">{notes.note ?? 'None'}</span>
          </Section>

          {booking.review ? (
            <Section title="Your review">
              <ReviewSummary rating={booking.review.rating} comment={booking.review.comment} />
            </Section>
          ) : booking.status === 'COMPLETED' ? (
            <Section title="Rate your rental">
              <ReviewForm subject={provider.name} onSubmit={async (input) => onChange(await reviewRentalBooking(booking.id, input))} />
            </Section>
          ) : null}
        </div>

        <aside className="h-fit space-y-3 rounded-[1.5rem] border border-[#dde6f4] bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] lg:sticky lg:top-6">
          <h2 className="brand-page-title text-lg font-black tracking-[-0.03em]">Quick actions</h2>

          {provider.phone ? (
            <a
              href={`tel:${provider.phone.replace(/[^\d+]/g, '')}`}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition"
            >
              Call company
            </a>
          ) : null}
          {whatsapp ? (
            <a
              href={`https://wa.me/${whatsapp.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dbe3f0] bg-[#eef3ff] px-4 py-2.5 text-sm font-semibold text-[#003d9b] transition hover:bg-[#e1eaff]"
            >
              Message on WhatsApp
            </a>
          ) : null}
          <Link
            href={`/rentals/${provider.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dbe3f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
          >
            View rental company
          </Link>

          {canCancel(booking.status) ? (
            <div className="border-t border-[#e6ecf7] pt-4">
              <CancelBookingButton onCancel={async () => onChange(await cancelMyRentalBooking(booking.id))} />
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
