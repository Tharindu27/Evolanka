import { notFound } from 'next/navigation';

import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import PlaceDetailContent from '@/components/locations/place-detail-content';
import { fetchPlace } from '@/lib/places';

type PlaceDetailPageProps = {
  params: Promise<{ placeId: string }>;
  searchParams?: Promise<{ from?: string }>;
};

export default async function PlaceDetailPage({ params, searchParams }: PlaceDetailPageProps) {
  const { placeId } = await params;
  const resolvedSearchParams = searchParams ? await searchParams : {};
  const place = await fetchPlace(placeId);

  if (!place) {
    notFound();
  }

  const backHref = resolvedSearchParams.from || '/locations';

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fbff] text-[#001a43]">
      <Navbar />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-20 pt-28 sm:px-6 md:px-12">
        <PlaceDetailContent place={place} backHref={backHref} />
      </main>
      <Footer />
    </div>
  );
}
