"use client";

import Link from 'next/link';

import { cancelMyGuideBooking, reviewGuideBooking, type TouristGuideBooking } from '@/lib/guides-api';
import { getInitials } from '@/lib/initials';
import { canCancel, formatDateKey, formatDateRange, formatDateTime, formatUsd, guideAmount, parseBookingNotes, statusMeta, toneStyles } from '@/lib/my-bookings';

import { CancelBookingButton, ContactLine, ReviewForm, ReviewSummary } from './booking-actions';
import { BookingDetailsHeader, Field, pluralize, Section } from './booking-details-ui';

type Props = {
  booking: TouristGuideBooking;
  onChange: (bookings: TouristGuideBooking[]) => void;
};

export default function TourGuideBookingDetails({ booking, onChange }: Props) {
  const { guide } = booking;
  const notes = parseBookingNotes(booking.notes);
  const status = statusMeta[booking.status];
  const contactShared = Boolean(guide.phone || guide.email);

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
          <Section title="Tour guide">
            <div className="flex flex-col gap-5 md:flex-row">
              <div className="grid h-[170px] w-full shrink-0 place-items-center overflow-hidden rounded-[1.15rem] border border-[#e5edf9] bg-[linear-gradient(135deg,#edf3ff,#dbe6fb)] md:w-[170px]">
                {guide.photoUrl ? (
                  <img src={guide.photoUrl} alt={guide.name} className="h-full w-full object-cover object-[50%_20%]" />
                ) : (
                  <span className="text-4xl font-black text-[#0f3d9c]/70" aria-hidden="true">
                    {getInitials(guide.name)}
                  </span>
                )}
              </div>

              <div className="min-w-0 flex-1">
                <h3 className="text-xl font-black tracking-[-0.04em] text-[#001a43]">{guide.name}</h3>
                <p className="mt-1 text-[0.92rem] text-[#3d4455]">
                  {guide.location} · {pluralize(guide.yearsExperience, 'year')} of experience
                </p>

                {guide.languages.length > 0 ? (
                  <div className="mt-4">
                    <div className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#6d7280]">Languages spoken</div>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {guide.languages.map((language) => (
                        <span key={language} className="rounded-full bg-[#edf4ff] px-3 py-1 text-xs font-bold text-[#0f3d9c]">
                          {language}
                        </span>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="mt-4 grid gap-2">
                  {guide.phone ? <ContactLine kind="phone" value={guide.phone} /> : null}
                  {guide.email ? <ContactLine kind="email" value={guide.email} /> : null}
                  {!contactShared ? (
                    <p className="text-sm text-[#6d7280]">
                      {booking.status === 'PENDING' ? "The guide's contact details are shared once they confirm your booking." : 'Contact details are not shared for this booking.'}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </Section>

          <Section title="Tour schedule">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Tour dates">{formatDateRange(booking.startDate, booking.endDate)}</Field>
              <Field label="Duration">{booking.days === 1 ? 'Day tour' : `${booking.days}-day tour`}</Field>
              <Field label="Start date">{formatDateKey(booking.startDate)}</Field>
              <Field label="Guests">{pluralize(booking.guests, 'guest')}</Field>
              <div className="sm:col-span-2">
                <Field label="Meeting point">{notes.meetingPoint ?? 'To be agreed with your guide'}</Field>
              </div>
              {booking.assignedGuide ? (
                <div className="sm:col-span-2">
                  <Field label="Your guide on the day">
                    {booking.assignedGuide.name}
                    {booking.assignedGuide.languages.length ? <span className="font-normal text-[#566277]"> · {booking.assignedGuide.languages.join(', ')}</span> : null}
                    {booking.assignedGuide.phone ? (
                      <a href={`tel:${booking.assignedGuide.phone.replace(/[^\d+]/g, '')}`} className="ml-2 text-sm text-[#0d4abe] hover:underline">
                        {booking.assignedGuide.phone}
                      </a>
                    ) : null}
                  </Field>
                </div>
              ) : null}
            </div>
          </Section>

          {guide.vehicle ? (
            <Section title="Guide's vehicle">
              <div className="grid gap-5 sm:grid-cols-3">
                <Field label="Vehicle type">{guide.vehicle.type ?? '—'}</Field>
                <Field label="Model">{guide.vehicle.model ?? '—'}</Field>
                <Field label="Seats">{guide.vehicle.capacity ? pluralize(guide.vehicle.capacity, 'seat') : '—'}</Field>
                <Field label="Driver included">{guide.vehicle.driverIncluded ? 'Yes' : 'No'}</Field>
                <Field label="Fuel included">{guide.vehicle.fuelIncluded ? 'Yes' : 'No'}</Field>
              </div>
            </Section>
          ) : null}

          <Section title="Pricing & payment">
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Total amount">
                <span className="text-xl font-black tracking-[-0.03em]">{guideAmount(booking.totalAmount)}</span>
              </Field>
              <Field label="Payment method">{notes.payment ?? 'Not specified'}</Field>
              <Field label="Daily rate">{guide.pricePerDay !== null ? `${formatUsd(guide.pricePerDay)} per day` : 'Price on request'}</Field>
            </div>
          </Section>

          <Section title="Notes & policies">
            <div className="grid gap-5">
              <Field label="Your notes">
                <span className="whitespace-pre-wrap font-medium">{notes.note ?? 'None'}</span>
              </Field>
              <Field label="Cancellation policy">{guide.cancellationPolicy}</Field>
            </div>
          </Section>

          {booking.review ? (
            <Section title="Your review">
              <ReviewSummary rating={booking.review.rating} comment={booking.review.comment} />
            </Section>
          ) : booking.status === 'COMPLETED' ? (
            <Section title="Rate your tour">
              <ReviewForm subject={guide.name} onSubmit={async (input) => onChange(await reviewGuideBooking(booking.id, input))} />
            </Section>
          ) : null}
        </div>

        <aside className="h-fit space-y-3 rounded-[1.5rem] border border-[#dde6f4] bg-white p-5 shadow-[0_18px_40px_rgba(15,23,42,0.05)] lg:sticky lg:top-6">
          <h2 className="brand-page-title text-lg font-black tracking-[-0.03em]">Quick actions</h2>

          {guide.phone ? (
            <a
              href={`tel:${guide.phone.replace(/[^\d+]/g, '')}`}
              className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition"
            >
              Call guide
            </a>
          ) : null}
          {guide.phone ? (
            <a
              href={`https://wa.me/${guide.phone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dbe3f0] bg-[#eef3ff] px-4 py-2.5 text-sm font-semibold text-[#003d9b] transition hover:bg-[#e1eaff]"
            >
              Message on WhatsApp
            </a>
          ) : null}
          <Link
            href={`/tour-guides/${guide.id}`}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#dbe3f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
          >
            View guide profile
          </Link>

          {canCancel(booking.status) ? (
            <div className="border-t border-[#e6ecf7] pt-4">
              <CancelBookingButton onCancel={async () => onChange(await cancelMyGuideBooking(booking.id))} />
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
