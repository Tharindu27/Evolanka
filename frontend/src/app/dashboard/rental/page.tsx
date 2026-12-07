import type { Metadata } from 'next';
import RentalProviderDashboard from '@/components/dashboards/rental-provider-dashboard';

export const metadata: Metadata = {
  title: 'Rental Provider Dashboard | EVOLANKA',
  description: 'Preview rental fleet, operations, financials, and safety tools for EVOLANKA providers.',
};

// ?rental=<id> chooses which of the provider's rental services to manage.
export default async function RentalProviderDashboardPage({ searchParams }: PageProps<'/dashboard/rental'>) {
  const { rental } = await searchParams;
  const rentalId = typeof rental === 'string' && /^\d+$/.test(rental) ? Number(rental) : undefined;
  // Keyed so switching services starts from a clean dashboard instead of showing the previous one's data.
  return <RentalProviderDashboard key={rentalId ?? 'first'} rentalId={rentalId} />;
}
