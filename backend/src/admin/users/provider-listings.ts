import type { PrismaService } from '../../prisma/prisma.service';

export type ListingCategory = 'HOTEL' | 'TOUR_GUIDE' | 'RENTAL' | 'TAXI';

// One row in the admin's provider listings table, whatever the kind of service.
export type ProviderListing = {
  id: string;
  category: ListingCategory;
  title: string;
  location: string | null;
  price: string | null;
  status: string;
  createdAt: string;
  coverImage: string | null;
  // Category-specific facts shown in the details view, e.g. { "Rooms": "12", "Star rating": "4" }.
  details: Record<string, string>;
};

// Returns the provider's listings of one category, or null while that category has no tables on this branch.
type ListingSource = (prisma: PrismaService, providerId: number) => Promise<ProviderListing[] | null>;

const notConnected: ListingSource = () => Promise.resolve(null);

// Reviewable listings share the admin listings statuses; shown here in the same words as the listings page.
const statusLabel = (status: string) => status.charAt(0) + status.slice(1).toLowerCase();

const tourGuideListings: ListingSource = async (prisma, providerId) => {
  const guides = await prisma.tourGuide.findMany({
    where: { providerId },
    include: { documents: { where: { type: 'photo' } } },
    orderBy: { submittedAt: 'desc' },
  });
  return guides.map((guide) => ({
    id: `TOUR_GUIDE-${guide.tourGuideId}`,
    category: 'TOUR_GUIDE',
    title: guide.fullName,
    location: guide.primaryRegion ?? guide.district,
    price: guide.pricePerDay ? `LKR ${guide.pricePerDay.toLocaleString()} / day` : null,
    status: statusLabel(guide.status),
    createdAt: guide.submittedAt.toISOString(),
    // Only Cloudinary photos are public; older local files are left out rather than guessed at.
    coverImage: guide.documents[0]?.url.startsWith('https://') ? guide.documents[0].url : null,
    details: {
      Reference: guide.reference,
      Languages: guide.languages.join(', '),
      'Years of experience': String(guide.yearsExperience),
      'SLTDA registered': guide.sltdaRegistered ? 'Yes' : 'No',
    },
  }));
};

const rentalListings: ListingSource = async (prisma, providerId) => {
  const rentals = await prisma.rentalService.findMany({
    where: { providerId },
    include: { documents: { where: { type: 'logo' } }, _count: { select: { vehicles: true } } },
    orderBy: { submittedAt: 'desc' },
  });
  return rentals.map((rental) => ({
    id: `RENTAL-${rental.rentalId}`,
    category: 'RENTAL',
    title: rental.companyName,
    location: `${rental.city}, ${rental.district}`,
    price: null,
    status: statusLabel(rental.status),
    createdAt: rental.submittedAt.toISOString(),
    coverImage: rental.documents[0]?.url.startsWith('https://') ? rental.documents[0].url : null,
    details: {
      Reference: rental.reference,
      Vehicles: String(rental._count.vehicles),
      'SLTDA registration': rental.sltdaRegNumber ?? 'Not provided',
    },
  }));
};

// Hotels and taxis are filled in once their backends are merged.
export const LISTING_SOURCES: Record<ListingCategory, ListingSource> = {
  HOTEL: notConnected,
  TOUR_GUIDE: tourGuideListings,
  RENTAL: rentalListings,
  TAXI: notConnected,
};

export const LISTING_CATEGORIES = Object.keys(LISTING_SOURCES) as ListingCategory[];
