import type { Metadata } from 'next';
import GuideDashboardLoader from '../../../components/dashboards/guide-dashboard-loader';

export const metadata: Metadata = {
  title: 'Guide Provider Dashboard | EVOLANKA',
  description: 'Manage your EVOLANKA tour guide profile.',
};

export default function GuideProviderDashboardPage() {
  return <GuideDashboardLoader />;
}
