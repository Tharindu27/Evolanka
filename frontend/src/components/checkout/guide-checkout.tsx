'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import { getErrorMessage } from '@/lib/api';
import { addDaysToKey, formatTripDate, guideTripQuery, type GuideTrip } from '@/lib/checkout-params';
import { bookTourGuide, fetchMyGuideBookings, type TouristGuideBooking } from '@/lib/guides-api';
import { useAuthUser } from '@/lib/use-auth-user';
import {
  CheckoutShell,
  ConfirmationCard,
  OrderSummary,
  PaymentMethodForm,
  TravelerDetailsForm,
  isTravelerDetailsValid,
  loadCheckout,
  paymentMethodText,
  primaryButtonClass,
  saveCheckout,
  secondaryButtonClass,
  type CheckoutStep,
  type PaymentMethod,
  type TravelerDetails,
} from './checkout-ui';

export type CheckoutGuide = {
  id: number;
  name: string;
  photoUrl: string | null;
  location: string;
  headline: string | null;
  pricePerDay: number | null;
};

const PAY_LATER_TITLE = 'Pay on the tour day';
const PAY_LATER_TEXT = 'Pay your guide directly when the tour starts. Your request is sent now.';

const formatUsd = (amount: number) => `$${amount.toLocaleString('en-US')}`;

// Everything the guide needs from the checkout travels in the booking notes (the API keeps 500 characters).
function bookingNotes(details: TravelerDetails, method: PaymentMethod) {
  return [
    `Contact: ${details.fullName}, ${details.phone}, ${details.email} (${details.country})`,
    details.extra.meetingPoint ? `Meeting point: ${details.extra.meetingPoint}` : '',
    `Payment: ${paymentMethodText(method, PAY_LATER_TITLE)}`,
    details.notes ? `Notes: ${details.notes}` : '',
  ]
    .filter(Boolean)
    .join('\n')
    .slice(0, 500);
}

export default function GuideCheckout({
  step,
  guide,
  trip,
  reference,
}: {
  step: CheckoutStep;
  guide: CheckoutGuide;
  trip: GuideTrip;
  reference?: string;
}) {
  const router = useRouter();
  const { user, ready } = useAuthUser('tourist');
  const [stored, setStored] = useState<ReturnType<typeof loadCheckout> | null>(null);
  const [booking, setBooking] = useState<TouristGuideBooking | null>(null);

  const orderKey = `guide-${guide.id}-${trip.start}-${trip.days}-${trip.guests}`;
  const query = guideTripQuery(trip);
  const base = `/tour-guides/${guide.id}`;
  const endDate = addDaysToKey(trip.start, trip.days - 1);
  const total = guide.pricePerDay === null ? null : guide.pricePerDay * trip.days;
  const totalText = total === null ? 'On request' : formatUsd(total);

  useEffect(() => {
    // Read the saved checkout after mounting, so the server and first client render match.
    const timer = setTimeout(() => setStored(loadCheckout(orderKey)), 0);
    return () => clearTimeout(timer);
  }, [orderKey]);

  // The payment step needs the traveler details from the previous step.
  useEffect(() => {
    if (step === 'payment' && stored && !isTravelerDetailsValid(stored.details)) router.replace(`${base}/checkout?${query}`);
  }, [step, stored, router, base, query]);

  useEffect(() => {
    if (step !== 'confirmed' || !reference || !user) return;
    let active = true;
    fetchMyGuideBookings()
      .then((bookings) => {
        if (active) setBooking(bookings.find((item) => item.reference === reference) ?? null);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [step, reference, user]);

  const summary = (
    <OrderSummary
      image={guide.photoUrl}
      imageFallback={guide.name.charAt(0).toUpperCase()}
      kicker="Tour guide"
      title={guide.name}
      subtitle={guide.headline || guide.location}
      details={[
        { label: 'Starts', value: formatTripDate(trip.start) },
        { label: 'Ends', value: formatTripDate(endDate) },
        { label: 'Duration', value: `${trip.days} ${trip.days === 1 ? 'day' : 'days'}` },
        { label: 'Guests', value: String(trip.guests) },
      ]}
      lines={
        guide.pricePerDay === null
          ? [{ label: 'Day rate', value: 'Agreed with the guide' }]
          : [{ label: `${formatUsd(guide.pricePerDay)} × ${trip.days} ${trip.days === 1 ? 'day' : 'days'}`, value: formatUsd(total ?? 0) }]
      }
      totalLabel="Total"
      total={totalText}
      footnote="Free cancellation up to 48 hours before the tour. Your dates are held while the guide confirms your request."
    />
  );

  const loginHref = `/auth/login?next=${encodeURIComponent(`${base}/checkout?${query}`)}`;

  if (step === 'confirmed') {
    const method = stored?.method;
    return (
      <CheckoutShell
        step="confirmed"
        eyebrow="Booking requested"
        title="You're all set!"
        description={`${guide.name.split(' ')[0]} has been notified and will confirm your request shortly.`}
        backHref={base}
        backLabel={`Back to ${guide.name}`}
      >
        <ConfirmationCard
          title="Booking request sent"
          text="Your dates are held for you while the guide confirms. You will see the status update in your bookings."
          reference={reference}
          rows={[
            { label: 'Guide', value: guide.name },
            { label: 'Dates', value: `${formatTripDate(trip.start)}${trip.days > 1 ? ` – ${formatTripDate(endDate)}` : ''}` },
            { label: 'Guests', value: String(trip.guests) },
            { label: 'Total', value: booking?.totalAmount != null ? formatUsd(booking.totalAmount) : totalText },
            { label: 'Payment', value: stored ? paymentMethodText(method, PAY_LATER_TITLE) : '…' },
            { label: 'Status', value: 'Waiting for guide confirmation' },
          ]}
          notice="Test mode: no payment was taken. Once online payments are enabled, card payments will be charged here when the guide accepts your booking."
          actions={
            <>
              <Link href="/customer/profile/bookings" className={primaryButtonClass}>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">event_note</span>
                View my bookings
              </Link>
              <Link href="/tour-guides" className={secondaryButtonClass}>Browse more guides</Link>
            </>
          }
        />
      </CheckoutShell>
    );
  }

  const isPayment = step === 'payment';
  const shell = (children: React.ReactNode) => (
    <CheckoutShell
      step={step}
      eyebrow="Secure checkout"
      title={isPayment ? 'Payment' : 'Confirm your booking'}
      description={
        isPayment
          ? 'Choose how you would like to pay for your tour.'
          : `Tell ${guide.name.split(' ')[0]} who is travelling and anything they should know before the tour.`
      }
      backHref={isPayment ? `${base}/checkout?${query}` : base}
      backLabel={isPayment ? 'Back to your details' : `Back to ${guide.name}`}
      summary={summary}
    >
      {children}
    </CheckoutShell>
  );

  if (!ready || !stored) {
    return shell(<div className="rounded-[22px] border border-[#e6ebf4] bg-white p-10 text-center text-sm text-slate-500">Loading checkout…</div>);
  }

  if (!user) {
    return shell(
      <div className="rounded-[22px] border border-[#e6ebf4] bg-white p-8 text-center shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
        <span className="material-symbols-outlined text-4xl text-[#003d9b]" aria-hidden="true">account_circle</span>
        <h2 className="mt-3 text-lg font-extrabold text-[#001a43]">Sign in to continue</h2>
        <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">Bookings are linked to your traveler account so you can follow the guide&apos;s response.</p>
        <Link href={loginHref} className={`${primaryButtonClass} mt-5`}>Sign in to book</Link>
      </div>,
    );
  }

  if (isPayment) {
    const details = stored.details;
    if (!isTravelerDetailsValid(details)) return shell(null);
    return shell(
      <PaymentMethodForm
        amount={total === null ? null : formatUsd(total)}
        payLaterTitle={PAY_LATER_TITLE}
        payLaterText={PAY_LATER_TEXT}
        onPay={async (method) => {
          saveCheckout(orderKey, { method });
          try {
            const created = await bookTourGuide({
              guideId: guide.id,
              startDate: trip.start,
              days: trip.days,
              guests: trip.guests,
              notes: bookingNotes(details, method),
            });
            router.replace(`${base}/booking-confirmed?${query}&ref=${encodeURIComponent(created.reference)}`);
          } catch (error) {
            throw new Error(getErrorMessage(error));
          }
        }}
      />,
    );
  }

  const initial: TravelerDetails = stored.details ?? {
    fullName: user.name,
    email: user.email,
    phone: '',
    country: '',
    notes: '',
    extra: {},
  };

  return shell(
    <TravelerDetailsForm
      initial={initial}
      extraFields={[{ name: 'meetingPoint', label: 'Meeting point / hotel', placeholder: 'e.g. Cinnamon Grand, Colombo', minLength: 3, maxLength: 120 }]}
      notesLabel="Message for your guide"
      notesPlaceholder="Interests, mobility needs, places you would love to see…"
      submitLabel="Continue to payment"
      onSubmit={(details) => {
        saveCheckout(orderKey, { details });
        router.push(`${base}/payment?${query}`);
      }}
    />,
  );
}
