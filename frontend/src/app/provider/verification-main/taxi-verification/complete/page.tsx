import type { Metadata } from 'next';
import TaxiRegistrationComplete from '@/components/provider/taxi/taxi-registration-complete';

export const metadata: Metadata = {
  title: 'Taxi Registration Submitted | EVOLANKA',
  description: 'Your EVOLANKA taxi registration has been submitted for review.',
};

// ?taxi=<id> names the taxi that was just registered.
export default async function TaxiRegistrationCompletePage({
  searchParams,
}: PageProps<'/provider/verification-main/taxi-verification/complete'>) {
  const { taxi } = await searchParams;
  return <TaxiRegistrationComplete taxiId={typeof taxi === 'string' ? taxi : undefined} />;
}
