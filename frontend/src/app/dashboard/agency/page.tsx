import type { Metadata } from 'next';
import AgencyDashboardLoader from '../../../components/dashboards/agency/agency-dashboard-loader';

export const metadata: Metadata = {
  title: 'Agency Dashboard | EVOLANKA',
  description: 'Manage your EVOLANKA tour guide agency, its team and bookings.',
};

// ?agency=<id> chooses which of the provider's agency profiles to manage.
export default async function AgencyDashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { agency } = await searchParams;
  const tourGuideId = typeof agency === 'string' && /^\d{1,9}$/.test(agency) ? Number(agency) : undefined;
  return <AgencyDashboardLoader key={tourGuideId ?? 'first'} tourGuideId={tourGuideId} />;
}
