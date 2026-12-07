// Sample properties shown in the provider's hotel listings until hotels are connected to the backend.
// Each id is also the hotel owner dashboard's [hotelId], so every property opens its own dashboard.
export type ProviderHotelListing = {
  id: string;
  name: string;
  image: string;
  location: string;
  type: 'Hotels' | 'Homes' | 'Apartment' | 'Unique Places';
  rating: number;
  reviews: number;
};

export const providerHotelListings: ProviderHotelListing[] = [
  { id: 'heritance-kandalama', name: 'Heritance Kandalama', image: '/images/landing-page/sigiriya.png', location: 'Dambulla, Central Province', type: 'Hotels', rating: 4.8, reviews: 324 },
  { id: 'fortress-villa', name: 'Fortress Villa', image: '/images/landing-page/gallefort.png', location: 'Galle, Southern Province', type: 'Homes', rating: 4.7, reviews: 198 },
  { id: 'mirissa-beach-suites', name: 'Mirissa Beach Suites', image: '/images/landing-page/mirissabeach.png', location: 'Mirissa, Southern Province', type: 'Apartment', rating: 4.6, reviews: 142 },
  { id: 'sigiriya-treehouse-retreat', name: 'Sigiriya Treehouse Retreat', image: '/images/landing-page/sigiriya.png', location: 'Sigiriya, Central Province', type: 'Unique Places', rating: 4.9, reviews: 87 },
];

export const REGISTER_HOTEL_HREF = '/provider/verification-main/hotel-verification/property-category';

export const hotelListingName = (hotelId: string) => providerHotelListings.find((hotel) => hotel.id === hotelId)?.name;
