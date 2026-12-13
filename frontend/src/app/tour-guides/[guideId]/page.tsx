import Footer from '@/components/common/footer';
import WishlistButton from '@/components/common/wishlist-button';
import GuideBookingCard from '@/components/guides/guide-booking-card';
import Navbar from '@/components/common/navbar';
import { provinces } from '@/data/location-data/location-taxonomy';
import { fetchPublicGuideReviews, fetchPublicTourGuide } from '@/lib/guides-api';
import axios from 'axios';
import Link from 'next/link';
import { notFound } from 'next/navigation';

const regionFallbackImage = '/images/landing-page/sigiriya.png';

// Regions are district names, so each card shows the photo of the province that district belongs to.
function regionImage(region: string) {
  const needle = region.trim().toLowerCase();
  const province = provinces.find((item) => item.districts.some((district) => district.toLowerCase() === needle));
  return province?.image ?? regionFallbackImage;
}

async function loadGuide(guideId: string) {
  if (!/^\d+$/.test(guideId)) return null;
  try {
    return await fetchPublicTourGuide(guideId);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

export default async function TourGuideProfilePage({ params }: PageProps<'/tour-guides/[guideId]'>) {
  const { guideId } = await params;
  const guide = await loadGuide(guideId);

  if (!guide) {
    notFound();
  }

  const reviews = guide.reviews > 0 ? await fetchPublicGuideReviews(guide.id).catch(() => []) : [];
  const specialities = Array.from(new Set([...guide.expertise, ...guide.skills]));
  const vehicle = guide.vehicle;
  const vehicleName = vehicle ? [vehicle.model, vehicle.type].filter(Boolean).join(' · ') || 'Guide vehicle' : '';
  const vehicleFeatures = vehicle
    ? [
        vehicle.capacity ? `${vehicle.capacity} Comfort Seats` : null,
        vehicle.driverIncluded ? 'Driver included' : null,
        vehicle.fuelIncluded ? 'Fuel included' : null,
        vehicle.available ? null : 'Currently unavailable',
      ].filter((item): item is string => Boolean(item))
    : [];

  return (
    <div className="min-h-screen bg-[#f8fbff] text-[#001a43]">
      <Navbar />
      <main className="mx-auto max-w-[1240px] px-4 pb-24 pt-28 sm:px-6 md:px-8">
        <section className="guide-profile-hero">
          <div className="guide-profile-hero-image" />
          <div className="guide-profile-hero-overlay" />
          <div className="relative flex min-h-[inherit] flex-col justify-between gap-10 p-6 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link href="/tour-guides" className="btn-back">
                <span aria-hidden="true" className="mr-2">←</span> Back to guides
              </Link>
              <WishlistButton kind="tour-guide" id={guide.id} name={guide.name} variant="pill" />
            </div>
            <div className="flex flex-col items-start gap-6 md:flex-row md:items-end md:gap-10">
              <div
                className="guide-profile-avatar flex items-center justify-center bg-[#edf3ff] text-6xl font-black text-[#40506f]"
                style={guide.photoUrl ? { backgroundImage: `url("${guide.photoUrl}")` } : undefined}
                role="img"
                aria-label={guide.name}
              >
                {guide.photoUrl ? null : guide.name.charAt(0).toUpperCase()}
              </div>
              <div className="pb-1 text-white">
                {guide.guideLevels[0] ? (
                  <span className="inline-flex rounded-full bg-white/15 px-3 py-1.5 text-xs font-bold uppercase tracking-wide backdrop-blur">{guide.guideLevels[0]}</span>
                ) : null}
                <h1 className="mt-3 text-4xl font-black leading-tight tracking-tight sm:text-5xl">{guide.name}</h1>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-semibold">
                  {guide.headline ? (
                    <>
                      <span className="text-[#dbe6ff]">{guide.headline}</span>
                      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#c9a227]" />
                    </>
                  ) : null}
                  <span className="text-[#f2d675]">{guide.reviews > 0 ? `★ ${guide.rating.toFixed(1)} (${guide.reviews} reviews)` : 'New guide'}</span>
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#c9a227]" />
                  <span className="text-[#dbe6ff]">{guide.location}</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <div className="mt-10 grid grid-cols-1 gap-10 lg:grid-cols-12">
          <div className="space-y-10 lg:col-span-8">
            <section className="guide-panel">
              <h2 className="guide-section-title">Professional profile</h2>
              <div className="mt-4 space-y-4 leading-relaxed text-[#59637a]">
                {guide.bio ? guide.bio.split(/\n{2,}/).map((paragraph) => <p key={paragraph}>{paragraph}</p>) : <p>This guide hasn&apos;t added a bio yet.</p>}
              </div>
              <dl className="mt-7 grid gap-5 border-t border-[#e4e9f3] pt-6 sm:grid-cols-3">
                <div>
                  <dt className="guide-label">Based in</dt>
                  <dd className="mt-1 font-bold text-[#001a43]">{guide.district}</dd>
                </div>
                <div>
                  <dt className="guide-label">Experience</dt>
                  <dd className="mt-1 font-bold text-[#001a43]">{guide.yearsExperience} {guide.yearsExperience === 1 ? 'year' : 'years'} of experience</dd>
                </div>
                <div>
                  <dt className="guide-label">Guest rating</dt>
                  <dd className="mt-1 font-bold text-[#001a43]">{guide.reviews > 0 ? `★ ${guide.rating.toFixed(1)} · ${guide.reviews} reviews` : 'No reviews yet'}</dd>
                </div>
              </dl>
              <div className="mt-7 grid gap-6 md:grid-cols-2">
                <div>
                  <h3 className="guide-label mb-3">Languages</h3>
                  <div className="flex flex-wrap gap-2">
                    {guide.languages.map((language) => (
                      <span key={language} className="guide-chip">{language}</span>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="guide-label mb-3">Specialities</h3>
                  <div className="flex flex-wrap gap-2">
                    {specialities.map((item) => (
                      <span key={item} className="guide-chip guide-chip-gold">{item}</span>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {guide.regions.length > 0 ? (
              <section>
                <h2 className="guide-section-title mb-5">Specialised regions</h2>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  {guide.regions.map((region) => (
                    <div key={region} className="guide-region-card">
                      <div className="guide-region-image" style={{ backgroundImage: `url("${regionImage(region)}")` }} />
                      <span className="guide-region-name">{region}</span>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {vehicle ? (
              <section className="guide-panel-muted">
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                  <h2 className="guide-section-title">Premium transport</h2>
                  <span className="rounded-full bg-[#e6f6ee] px-3 py-1 text-xs font-bold uppercase tracking-widest text-[#006844]">Included</span>
                </div>
                <h3 className="text-lg font-extrabold text-[#001a43]">{vehicleName}</h3>
                {vehicle.details ? <p className="mt-1 text-sm font-semibold text-[#59637a]">{vehicle.details}</p> : null}
                {vehicleFeatures.length > 0 ? (
                  <ul className="mt-5 grid gap-3 sm:grid-cols-2">
                    {vehicleFeatures.map((feature) => (
                      <li key={feature} className="flex items-center gap-3 rounded-xl border border-[#dce3f1] bg-white px-4 py-3 text-sm font-bold text-[#001a43]">
                        <span aria-hidden="true" className="text-[#b08d1f]">✓</span>
                        {feature}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </section>
            ) : null}

            {reviews.length > 0 ? (
              <section>
                <h2 className="guide-section-title mb-5">Traveler reviews</h2>
                <div className="space-y-4">
                  {reviews.map((review) => (
                    <article key={review.id} className="guide-panel-muted">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-sm font-extrabold text-[#001a43]">{review.traveler} · {review.country}</strong>
                        <span className="text-sm font-bold text-[#b08d1f]" aria-label={`${review.rating} out of 5`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</span>
                      </div>
                      <p className="mt-2 text-sm font-semibold leading-relaxed text-[#59637a]">“{review.comment}”</p>
                      {review.reply ? (
                        <p className="mt-3 border-l-4 border-[#d6dcef] pl-3 text-sm font-semibold text-[#001a43]">
                          <span className="block text-xs font-extrabold uppercase tracking-widest text-[#78839a]">Reply from {guide.name.split(' ')[0]}</span>
                          {review.reply}
                        </p>
                      ) : null}
                    </article>
                  ))}
                </div>
              </section>
            ) : null}
          </div>

          <aside className="lg:col-span-4">
            <GuideBookingCard
              guideId={guide.id}
              guideName={guide.name}
              pricePerDay={guide.pricePerDay}
              availability={guide.availability}
              advanceBookingDays={guide.advanceBookingDays}
            />
          </aside>
        </div>
      </main>
      <Footer />
    </div>
  );
}
