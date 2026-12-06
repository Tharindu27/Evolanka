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

// Fill these in as each service's backend is merged (tour guides and rentals live on pramodh/backend/guide-rental).
export const LISTING_SOURCES: Record<ListingCategory, ListingSource> = {
  HOTEL: notConnected,
  TOUR_GUIDE: notConnected,
  RENTAL: notConnected,
  TAXI: notConnected,
};

export const LISTING_CATEGORIES = Object.keys(LISTING_SOURCES) as ListingCategory[];
