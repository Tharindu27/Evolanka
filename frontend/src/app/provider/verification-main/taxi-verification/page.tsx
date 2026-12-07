import type { Metadata } from 'next';
import TaxiForm from '@/components/provider/taxi/taxi-form';

export const metadata: Metadata = {
  title: 'Add a Taxi | EVOLANKA',
  description: 'Add a vehicle to your EVOLANKA taxi service.',
};

// ?taxi=<id> opens a saved taxi for editing; without it, the form adds a new one.
export default async function TaxiRegistrationPage({ searchParams }: PageProps<'/provider/verification-main/taxi-verification'>) {
  const { taxi } = await searchParams;
  return <TaxiForm taxiId={typeof taxi === 'string' ? taxi : undefined} />;
}
