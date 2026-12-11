import { notFound, redirect } from 'next/navigation';

import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import { rentalProviders, rentalVehiclesByProvider } from '@/data/rentals';
import { loadPublicGuide, parseGuideTrip, parseReference, parseRentalTrip, type SearchParams } from '@/lib/checkout-params';
import type { CheckoutStep } from './checkout-ui';
import GuideCheckout from './guide-checkout';
import RentalCheckout from './rental-checkout';

// Server-side entry points for the checkout routes: they check the URL, load the guide or
// vehicle being booked, and render the requested checkout step.

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f6f8fc] text-[#001a43]">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}

export async function GuideCheckoutPage({
  step,
  params,
  searchParams,
}: {
  step: CheckoutStep;
  params: Promise<{ guideId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { guideId } = await params;
  const query = await searchParams;
  const trip = parseGuideTrip(query);
  if (!trip) redirect(`/tour-guides/${guideId}`);

  const guide = await loadPublicGuide(guideId);
  if (!guide) notFound();

  // The confirmation page only makes sense for a booking that was just created.
  const reference = parseReference(query) ?? undefined;
  if (step === 'confirmed' && !reference) redirect(`/tour-guides/${guideId}`);

  return (
    <Frame>
      <GuideCheckout
        step={step}
        trip={trip}
        reference={reference}
        guide={{
          id: guide.id,
          name: guide.name,
          photoUrl: guide.photoUrl,
          location: guide.location,
          headline: guide.headline,
          pricePerDay: guide.pricePerDay,
        }}
      />
    </Frame>
  );
}

export async function RentalCheckoutPage({
  step,
  params,
  searchParams,
}: {
  step: CheckoutStep;
  params: Promise<{ rentalId: string; vehicleId: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { rentalId, vehicleId } = await params;
  const provider = rentalProviders.find((item) => item.id === rentalId);
  const vehicle = rentalVehiclesByProvider[rentalId]?.find((item) => item.id === vehicleId);
  if (!provider || !vehicle) notFound();

  const trip = parseRentalTrip(await searchParams);
  if (!trip) redirect(`/rentals/${rentalId}/book/${vehicleId}`);

  return (
    <Frame>
      <RentalCheckout step={step} provider={provider} vehicle={vehicle} trip={trip} />
    </Frame>
  );
}
