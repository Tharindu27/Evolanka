import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import TripPlannerEntry from '@/components/trip-plan/trip-planner-entry';

export default async function TripPlanPage({ searchParams }: { searchParams: Promise<{ edit?: string; resume?: string; from?: string }> }) {
  const { edit, resume, from } = await searchParams;
  const fromWishlist = !edit && from === 'wishlist';

  return (
    <div className="bg-[#f9f9ff] text-[#001a43]">
      <Navbar />

      <main className="mx-auto max-w-[1100px] px-6 pb-24 pt-32 md:px-12">
        <TripPlannerEntry
          key={edit ?? (resume ? 'resume' : fromWishlist ? 'wishlist' : 'new')}
          editId={edit}
          resume={resume === '1'}
          fromWishlist={fromWishlist}
        />
      </main>

      <Footer />
    </div>
  );
}
