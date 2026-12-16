import { redirect } from 'next/navigation';

// The provider home lives at /provider/main-page/home; send the bare path there instead of a 404.
export default function ProviderMainPage() {
  redirect('/provider/main-page/home');
}
