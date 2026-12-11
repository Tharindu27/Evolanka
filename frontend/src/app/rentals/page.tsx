import type { Metadata } from 'next';
import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import RentalDirectory from '@/components/rentals/rental-directory';

export const metadata: Metadata = {
  title: 'Vehicle Rentals in Sri Lanka | EVOLANKA',
  description: 'Explore trusted rental fleets across Sri Lanka and find a vehicle for your next journey.',
};

export default function RentalsPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fbff] text-[#001a43]">
      <Navbar />
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-20 pt-28 sm:px-6 md:px-12">
        <RentalDirectory />
      </main>
      <Footer />
    </div>
  );
}
