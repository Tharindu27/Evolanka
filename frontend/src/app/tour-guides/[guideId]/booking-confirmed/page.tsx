import type { Metadata } from 'next';
import { GuideCheckoutPage } from '@/components/checkout/checkout-pages';
import type { SearchParams } from '@/lib/checkout-params';

export const metadata: Metadata = { title: 'Booking requested | EVOLANKA' };

export default function GuideBookingConfirmedRoute(props: { params: Promise<{ guideId: string }>; searchParams: Promise<SearchParams> }) {
  return <GuideCheckoutPage step="confirmed" {...props} />;
}
