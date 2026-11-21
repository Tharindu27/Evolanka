import OverviewClient from "@/components/dashboards/hotel-owner/OverviewClient";

interface OverviewPageProps {
  params: Promise<{ hotelId: string }>;
}

export default async function HotelOwnerOverviewPage({ params }: OverviewPageProps) {
  const { hotelId } = await params;

  return <OverviewClient hotelId={hotelId} />;
}
