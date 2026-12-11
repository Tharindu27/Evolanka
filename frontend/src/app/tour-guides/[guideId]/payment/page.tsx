import type { Metadata } from 'next';
import { GuideCheckoutPage } from '@/components/checkout/checkout-pages';
import type { SearchParams } from '@/lib/checkout-params';

export const metadata: Metadata = { title: 'Tour guide payment | EVOLANKA' };

export default function GuidePaymentRoute(props: { params: Promise<{ guideId: string }>; searchParams: Promise<SearchParams> }) {
  return <GuideCheckoutPage step="payment" {...props} />;
}
