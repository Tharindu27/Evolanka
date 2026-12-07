import { redirect } from 'next/navigation';

// Services were merged into Listings, where each category can be viewed and added to.
export default function ProviderServicesPage() {
  redirect('/provider/profile/listings');
}
