import type { Metadata } from 'next';
import { RentalCheckoutPage } from '@/components/checkout/checkout-pages';
import type { SearchParams } from '@/lib/checkout-params';

export const metadata: Metadata = { title: 'Rental booking summary | EVOLANKA' };

export default function RentalConfirmedRoute(props: { params: Promise<{ rentalId: string; vehicleId: string }>; searchParams: Promise<SearchParams> }) {
  return <RentalCheckoutPage step="confirmed" {...props} />;
}
