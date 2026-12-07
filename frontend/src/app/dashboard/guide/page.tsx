import type { Metadata } from 'next';
import GuideDashboardLoader from '../../../components/dashboards/guide-dashboard-loader';

export const metadata: Metadata = {
  title: 'Guide Provider Dashboard | EVOLANKA',
  description: 'Manage your EVOLANKA tour guide profile.',
};

// ?guide=<id> chooses which of the provider's tour guide profiles to manage.
export default async function GuideProviderDashboardPage({ searchParams }: PageProps<'/dashboard/guide'>) {
  const { guide } = await searchParams;
  const tourGuideId = typeof guide === 'string' && /^\d+$/.test(guide) ? Number(guide) : undefined;
  // Keyed so switching profiles starts from a clean dashboard instead of showing the previous one's data.
  return <GuideDashboardLoader key={tourGuideId ?? 'first'} tourGuideId={tourGuideId} />;
}
