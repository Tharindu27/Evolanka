'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { RentalProvider, RentalVehicle } from '@/data/rentals';
import { formatTripDate, rentalTripQuery, type RentalTrip } from '@/lib/checkout-params';
import { formatLkr, getPriceQuote } from '@/lib/rental-pricing';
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
  type TravelerDetails,
} from './checkout-ui';

const PAY_LATER_TITLE = 'Pay at pickup';
const PAY_LATER_TEXT = 'Pay the rental company when you collect the vehicle.';

export default function RentalCheckout({
  step,
  provider,
  vehicle,
  trip,
}: {
  step: CheckoutStep;
  provider: RentalProvider;
  vehicle: RentalVehicle;
  trip: RentalTrip;
}) {
  const router = useRouter();
  const { user, ready } = useAuthUser('tourist');
  const [stored, setStored] = useState<ReturnType<typeof loadCheckout> | null>(null);

  const quote = getPriceQuote(vehicle, trip.days);
  const orderKey = `rental-${provider.id}-${vehicle.id}-${trip.pickup}-${trip.returnDate}`;
  const query = rentalTripQuery(trip);
  const base = `/rentals/${provider.id}/book/${vehicle.id}`;

  useEffect(() => {
    // Read the saved checkout after mounting, so the server and first client render match.
    const timer = setTimeout(() => setStored(loadCheckout(orderKey)), 0);
    return () => clearTimeout(timer);
  }, [orderKey]);

  // The payment step needs the renter details from the previous step.
  useEffect(() => {
    if (!stored) return;
    if (step === 'payment' && !isTravelerDetailsValid(stored.details)) router.replace(`${base}/checkout?${query}`);
    // The summary page follows a completed payment step.
    if (step === 'confirmed' && (!isTravelerDetailsValid(stored.details) || !stored.method)) router.replace(`${base}/checkout?${query}`);
  }, [step, stored, router, base, query]);

  const tripRows = [
    { label: 'Pickup', value: formatTripDate(trip.pickup) },
    { label: 'Return', value: formatTripDate(trip.returnDate) },
    { label: 'Rental period', value: `${trip.days} ${trip.days === 1 ? 'day' : 'days'}` },
  ];

  const summary = (
    <OrderSummary
      image={vehicle.image}
      imageFallback={vehicle.name.charAt(0)}
      kicker={provider.name}
      title={vehicle.name}
      subtitle={`${vehicle.seats} seats · ${vehicle.transmission} · ${vehicle.fuel}`}
      details={tripRows}
      lines={quote.breakdown.map((line) => ({ label: `${line.count} × ${line.label}`, value: formatLkr(line.count * line.rate) }))}
      totalLabel="Rental total"
      total={formatLkr(quote.total)}
      footnote={
        <>
          {vehicle.refundableDeposit ? (
            <p className="mb-1.5 font-semibold text-[#001a43]">Refundable security deposit: {formatLkr(vehicle.refundableDeposit)}, paid at pickup.</p>
          ) : null}
          Uses the lowest mix of 30-day, 7-day and daily rates. Fuel, tolls and insurance excess are not included.
        </>
      }
    />
  );

  if (step === 'confirmed') {
    // Wait for the saved checkout; the effect above sends incomplete visits back to the start.
    if (!stored || !stored.method || !isTravelerDetailsValid(stored.details)) {
      return <div className="mx-auto max-w-[1200px] px-4 pb-24 pt-36 text-center text-sm text-slate-500">Loading your booking…</div>;
    }
    return (
      <CheckoutShell
        step="confirmed"
        eyebrow="Booking summary"
        title="Your rental is ready to go!"
        description={`Here is everything for your ${vehicle.name} rental with ${provider.name}.`}
        backHref={`/rentals/${provider.id}`}
        backLabel={`Back to ${provider.name}`}
      >
        <ConfirmationCard
          title="Booking details received"
          text={`Bring your driving licence and ID when you collect the ${vehicle.name}.`}
          rows={[
            { label: 'Vehicle', value: vehicle.name },
            { label: 'Rental company', value: provider.name },
            ...tripRows,
            { label: 'Rental total', value: formatLkr(quote.total) },
            ...(vehicle.refundableDeposit ? [{ label: 'Deposit at pickup', value: formatLkr(vehicle.refundableDeposit) }] : []),
            { label: 'Payment', value: stored ? paymentMethodText(stored.method, PAY_LATER_TITLE) : '…' },
          ]}
          notice="Test mode: no payment was taken, and online booking with this rental company is not connected to EVOLANKA yet, so your request has not been sent to them. Please contact the provider to reserve the vehicle."
          actions={
            <>
              <Link href={`/rentals/${provider.id}`} className={primaryButtonClass}>
                <span className="material-symbols-outlined text-[18px]" aria-hidden="true">directions_car</span>
                Back to {provider.name}
              </Link>
              <Link href="/rentals" className={secondaryButtonClass}>Browse more rentals</Link>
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
      title={isPayment ? 'Payment' : 'Renter details'}
      description={isPayment ? 'Choose how you would like to pay for your rental.' : 'Tell us who is renting and where you would like to collect the vehicle.'}
      backHref={isPayment ? `${base}/checkout?${query}` : base}
      backLabel={isPayment ? 'Back to renter details' : 'Change dates'}
      summary={summary}
    >
      {children}
    </CheckoutShell>
  );

  if (!ready || !stored) {
    return shell(<div className="rounded-[22px] border border-[#e6ebf4] bg-white p-10 text-center text-sm text-slate-500">Loading checkout…</div>);
  }

  if (isPayment) {
    if (!isTravelerDetailsValid(stored.details)) return shell(null);
    return shell(
      <PaymentMethodForm
        amount={formatLkr(quote.total)}
        payLaterTitle={PAY_LATER_TITLE}
        payLaterText={PAY_LATER_TEXT}
        onPay={async (method) => {
          saveCheckout(orderKey, { method });
          router.replace(`${base}/confirmed?${query}`);
        }}
      />,
    );
  }

  const selfDrive = vehicle.driverOptions.includes('self-drive');
  const initial: TravelerDetails = stored.details ?? {
    fullName: user?.name ?? '',
    email: user?.email ?? '',
    phone: '',
    country: '',
    notes: '',
    extra: {},
  };

  return shell(
    <TravelerDetailsForm
      initial={initial}
      extraFields={[
        {
          name: 'pickupLocation',
          label: vehicle.deliveryOptions.includes('home') ? 'Pickup or delivery address' : 'Pickup location',
          placeholder: 'e.g. Bandaranaike International Airport',
          required: true,
          minLength: 3,
          maxLength: 120,
        },
        ...(selfDrive
          ? [
              {
                name: 'licence',
                label: 'Driving licence number',
                placeholder: 'International or Sri Lankan licence',
                required: true,
                maxLength: 20,
                pattern: /^[A-Za-z0-9][A-Za-z0-9 -]{3,18}[A-Za-z0-9]$/,
                patternMessage: 'Use 5–20 letters and numbers, exactly as shown on your licence.',
              },
            ]
          : []),
      ]}
      notesLabel="Notes for the rental company"
      notesPlaceholder="Flight number, child seat, preferred pickup time…"
      submitLabel="Continue to payment"
      onSubmit={(details) => {
        saveCheckout(orderKey, { details });
        router.push(`${base}/payment?${query}`);
      }}
    />,
  );
}
