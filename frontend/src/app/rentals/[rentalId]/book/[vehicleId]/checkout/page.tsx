import type { Metadata } from 'next';
import { RentalCheckoutPage } from '@/components/checkout/checkout-pages';
import type { SearchParams } from '@/lib/checkout-params';

export const metadata: Metadata = { title: 'Rental checkout | EVOLANKA' };

export default function RentalCheckoutDetailsRoute(props: { params: Promise<{ rentalId: string; vehicleId: string }>; searchParams: Promise<SearchParams> }) {
  return <RentalCheckoutPage step="details" {...props} />;
}
