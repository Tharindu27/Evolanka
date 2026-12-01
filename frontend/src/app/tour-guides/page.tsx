import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import GuidesContent from '@/components/guides/guides-content';

export const metadata = {
  title: 'Tour Guides in Sri Lanka | EVOLANKA',
  description: 'Find vetted local tour guides across Sri Lanka and filter by language, speciality, price and availability.',
};

export default function TourGuidesPage() {
  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#f8fbff] text-[#001a43]">
      <Navbar />

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pb-20 pt-28 sm:px-6 md:px-12">
        <GuidesContent />
      </main>

      <Footer />
    </div>
  );
}
