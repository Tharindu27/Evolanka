import MyBookingDetails from '@/components/customer/booking/my-booking-details';
import Sidebar from '@/components/customer/common/sidebar';
import { navigationItems } from '@/data/customer-account-data';

type BookingDetailsPageProps = {
  params: Promise<{ bookingId: string }>;
};

export default async function BookingDetailsPage({ params }: BookingDetailsPageProps) {
  const { bookingId } = await params;

  return (
    <div className="brand-backdrop h-screen overflow-hidden bg-[#f2f5fa] text-[#001a43]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <div className="relative mx-auto flex h-full max-w-[1600px]">
        <Sidebar items={navigationItems} />

        <main className="flex-1 overflow-y-auto bg-[#f3f5fa] px-8 py-8 lg:px-10">
          <MyBookingDetails bookingKey={bookingId} />
        </main>
      </div>
    </div>
  );
}
