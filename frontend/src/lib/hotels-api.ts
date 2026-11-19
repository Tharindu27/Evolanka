import { api, getToken } from './api';
import type { PropertyCategory } from './hotel-setup';

export type HotelStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';

export type HotelBedInput = {
  type: string;
  count: number;
};

export type HotelPaxRateInput = {
  adults: number;
  prices: Record<string, string | number>;
};

export type HotelRoomDraftInput = {
  roomType: string;
  name: string;
  beds: HotelBedInput[];
  sizeSqm?: number;
  bathrooms: number;
  quantity: number;
  rates: HotelPaxRateInput[];
};

export type HotelApplicationInput = {
  category: PropertyCategory;
  propertyType?: string;
  name: string;
  isChain: boolean;
  starRating?: number;
  description?: string;
  highlights?: string[];
  province: string;
  district: string;
  city: string;
  addressLine1: string;
  addressLine2?: string;
  postalCode?: string;
  latitude?: number;
  longitude?: number;
  checkInTime: string;
  checkOutTime: string;
  refundPolicyId: string;
  availableAmenities: Record<string, string[]>;
  ownerFirstName: string;
  ownerLastName: string;
  ownerNationality?: string;
  ownerPhone: string;
  ownerEmail?: string;
  ownerLanguage?: string;
  ownerAddress1?: string;
  ownerAddress2?: string;
  ownerProvince?: string;
  ownerCity?: string;
  ownerPostalCode?: string;
  ownerCountry?: string;
  bankTransfer: boolean;
  accountHolder?: string;
  bankName?: string;
  branchName?: string;
  accountNumber?: string;
  swiftCode?: string;
  photoTags?: string[];
  rooms?: HotelRoomDraftInput[];
};

export type MyHotelSummary = {
  hotelId: number;
  reference: string;
  name: string;
  category: PropertyCategory;
  propertyType: string | null;
  starRating: number | null;
  status: HotelStatus;
  rejectionReason: string | null;
  location: string;
  district: string;
  coverImage: string | null;
  roomCount: number;
  totalUnits: number;
  rating: number;
  reviewCount: number;
  submittedAt: string;
};

export type SubmittedHotelResponse = {
  hotelId: number;
  reference: string;
  name: string;
  status: HotelStatus;
  submittedAt: string;
};

const authHeaders = () => ({
  Authorization: `Bearer ${getToken('provider')}`,
});

export async function submitHotelApplication(
  input: HotelApplicationInput,
  photos: File[],
): Promise<SubmittedHotelResponse> {
  const body = new FormData();
  body.append('data', JSON.stringify(input));
  photos.forEach((file) => body.append('photos', file));

  const { data } = await api.post<SubmittedHotelResponse>('/hotels/application', body, {
    headers: {
      ...authHeaders(),
      'Content-Type': 'multipart/form-data',
    },
  });
  return data;
}

export async function fetchMyHotels(): Promise<MyHotelSummary[]> {
  const { data } = await api.get<MyHotelSummary[]>('/hotels/me', {
    headers: authHeaders(),
  });
  return data;
}

export async function fetchMyHotel(hotelId: number) {
  const { data } = await api.get(`/hotels/me/${hotelId}`, {
    headers: authHeaders(),
  });
  return data;
}

export async function fetchPublicHotels(params?: {
  district?: string;
  category?: string;
  search?: string;
}) {
  const { data } = await api.get('/public/hotels', { params });
  return data;
}

export async function fetchPublicHotel(hotelId: number) {
  const { data } = await api.get(`/public/hotels/${hotelId}`);
  return data;
}

