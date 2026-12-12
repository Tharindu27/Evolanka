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

export type HotelOverviewBooking = {
  bookingId: number;
  reference: string;
  guestName: string;
  guestEmail: string;
  roomName: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'DECLINED' | 'CANCELLED';
  totalAmount: number;
  paymentStatus: 'PAID' | 'PARTIAL' | 'PAY_AT_PROPERTY';
};

export type HotelOverviewRoomOccupancy = {
  roomId: number;
  name: string;
  roomType: string;
  total: number;
  occupied: number;
  percentage: number;
  status: 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
};

export type HotelOverviewReview = {
  reviewId: number;
  rating: number;
  title: string | null;
  comment: string;
  guestName: string;
  guestCountry: string;
  roomName: string;
  createdAt: string;
  replied: boolean;
};

export type HotelOverviewResponse = {
  hotel: {
    hotelId: number;
    reference: string;
    name: string;
    status: HotelStatus;
    category: string;
    propertyType: string | null;
    location: string;
    district: string;
    ownerName: string;
    roomTypesCount: number;
    totalUnits: number;
  };
  kpis: {
    occupancyPercent: number;
    occupiedUnits: number;
    totalUnits: number;
    activeBookings: number;
    todayCheckIns: number;
    monthlyNetRevenueLkr: number;
    averageRating: number;
    reviewCount: number;
  };
  recentBookings: HotelOverviewBooking[];
  roomOccupancy: HotelOverviewRoomOccupancy[];
  latestReview: HotelOverviewReview | null;
  payout: {
    estimatedNetPayoutLkr: number;
    commissionRatePercent: number;
    bankName: string | null;
    accountNumberMasked: string | null;
    nextDisbursementDate: string;
  };
};

export async function fetchHotelOverview(hotelId: number): Promise<HotelOverviewResponse> {
  const { data } = await api.get<HotelOverviewResponse>(`/hotels/me/${hotelId}/overview`, {
    headers: authHeaders(),
  });
  return data;
}

export async function updateHotelBookingStatus(
  hotelId: number,
  bookingId: number,
  payload:
    | 'CONFIRMED'
    | 'CHECKED_IN'
    | 'COMPLETED'
    | 'DECLINED'
    | 'CANCELLED'
    | {
        status?: 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'DECLINED' | 'CANCELLED';
        paymentStatus?: 'PAID' | 'PARTIAL' | 'PAY_AT_PROPERTY';
      },
) {
  const body = typeof payload === 'string' ? { status: payload } : payload;
  const { data } = await api.patch(
    `/hotels/me/${hotelId}/bookings/${bookingId}/status`,
    body,
    { headers: authHeaders() },
  );
  return data;
}

export type HotelBookingDetailRecord = {
  bookingId: number;
  reference: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  guestCountry: string;
  roomId: number;
  roomName: string;
  roomType: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  adults: number;
  children: number;
  mealPlan: string;
  nightlyRate: number;
  baseTotal: number;
  serviceCharge: number;
  tax: number;
  totalAmount: number;
  status: 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'DECLINED' | 'CANCELLED';
  paymentStatus: 'PAID' | 'PARTIAL' | 'PAY_AT_PROPERTY';
  specialRequests: string | null;
  createdAt: string;
};

export type HotelBookingsResponse = {
  hotelId: number;
  hotelName: string;
  bookings: HotelBookingDetailRecord[];
};

export async function fetchHotelBookings(
  hotelId: number,
  params?: { status?: string; search?: string },
): Promise<HotelBookingsResponse> {
  const { data } = await api.get<HotelBookingsResponse>(`/hotels/me/${hotelId}/bookings`, {
    headers: authHeaders(),
    params,
  });
  return data;
}

export type HotelRoomStatus = 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';

export type HotelRoomRecord = {
  roomId: number;
  hotelId: number;
  roomType: string;
  name: string;
  beds: HotelBedInput[];
  sizeSqm: number | null;
  bathrooms: number;
  quantity: number;
  maxGuests: number;
  floor: number | null;
  amenities: string[];
  rates: HotelPaxRateInput[];
  photos: { id?: string; name?: string; url: string }[];
  status: HotelRoomStatus;
  createdAt: string;
  updatedAt: string;
};

export type HotelRoomsListResponse = {
  hotelId: number;
  hotelName: string;
  fallbackImage: string | null;
  rooms: HotelRoomRecord[];
};

export type UpsertHotelRoomPayload = {
  roomType: string;
  name: string;
  beds?: HotelBedInput[];
  sizeSqm?: number;
  bathrooms?: number;
  quantity?: number;
  maxGuests?: number;
  floor?: number;
  amenities?: string[];
  rates?: HotelPaxRateInput[];
  status?: HotelRoomStatus;
};

export async function fetchHotelRooms(hotelId: number): Promise<HotelRoomsListResponse> {
  const { data } = await api.get<HotelRoomsListResponse>(`/hotels/me/${hotelId}/rooms`, {
    headers: authHeaders(),
  });
  return data;
}

export async function createHotelRoom(
  hotelId: number,
  payload: UpsertHotelRoomPayload,
): Promise<HotelRoomRecord> {
  const { data } = await api.post<HotelRoomRecord>(`/hotels/me/${hotelId}/rooms`, payload, {
    headers: authHeaders(),
  });
  return data;
}

export async function updateHotelRoom(
  hotelId: number,
  roomId: number,
  payload: Partial<UpsertHotelRoomPayload>,
): Promise<HotelRoomRecord> {
  const { data } = await api.patch<HotelRoomRecord>(
    `/hotels/me/${hotelId}/rooms/${roomId}`,
    payload,
    { headers: authHeaders() },
  );
  return data;
}

export async function updateHotelRoomStatus(
  hotelId: number,
  roomId: number,
  status: HotelRoomStatus,
): Promise<HotelRoomRecord> {
  const { data } = await api.patch<HotelRoomRecord>(
    `/hotels/me/${hotelId}/rooms/${roomId}/status`,
    { status },
    { headers: authHeaders() },
  );
  return data;
}

export async function deleteHotelRoom(hotelId: number, roomId: number) {
  const { data } = await api.delete<{ deleted: boolean; roomId: number }>(
    `/hotels/me/${hotelId}/rooms/${roomId}`,
    { headers: authHeaders() },
  );
  return data;
}

export type HotelFacilityStatus = 'ACTIVE' | 'MAINTENANCE';

export type HotelFacilityRecord = {
  facilityId: number;
  hotelId: number;
  name: string;
  category: string;
  location: string | null;
  status: HotelFacilityStatus;
  description: string | null;
  hours: string | null;
  metricLabel: string | null;
  metricValue: string | null;
  occupancyPercent: number;
  maintenanceNotice: string | null;
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type HotelFacilitiesResponse = {
  hotelId: number;
  hotelName: string;
  fallbackImage: string | null;
  checkInTime: string;
  checkOutTime: string;
  refundPolicyId: string;
  availableAmenities: Record<string, string[]>;
  facilities: HotelFacilityRecord[];
};

export type UpsertHotelFacilityPayload = {
  name: string;
  category: string;
  location?: string;
  status?: HotelFacilityStatus;
  description?: string;
  hours?: string;
  metricLabel?: string;
  metricValue?: string;
  occupancyPercent?: number;
  maintenanceNotice?: string;
  imageUrl?: string;
};

export async function fetchHotelFacilities(hotelId: number): Promise<HotelFacilitiesResponse> {
  const { data } = await api.get<HotelFacilitiesResponse>(`/hotels/me/${hotelId}/facilities`, {
    headers: authHeaders(),
  });
  return data;
}

export async function createHotelFacility(
  hotelId: number,
  payload: UpsertHotelFacilityPayload,
): Promise<HotelFacilityRecord> {
  const { data } = await api.post<HotelFacilityRecord>(
    `/hotels/me/${hotelId}/facilities`,
    payload,
    { headers: authHeaders() },
  );
  return data;
}

export async function updateHotelFacility(
  hotelId: number,
  facilityId: number,
  payload: Partial<UpsertHotelFacilityPayload>,
): Promise<HotelFacilityRecord> {
  const { data } = await api.patch<HotelFacilityRecord>(
    `/hotels/me/${hotelId}/facilities/${facilityId}`,
    payload,
    { headers: authHeaders() },
  );
  return data;
}

export async function deleteHotelFacility(hotelId: number, facilityId: number) {
  const { data } = await api.delete<{ deleted: boolean; facilityId: number }>(
    `/hotels/me/${hotelId}/facilities/${facilityId}`,
    { headers: authHeaders() },
  );
  return data;
}

export async function updateHotelAmenitiesPolicy(
  hotelId: number,
  payload: {
    checkInTime?: string;
    checkOutTime?: string;
    refundPolicyId?: string;
    availableAmenities?: Record<string, string[]>;
  },
) {
  const { data } = await api.patch(`/hotels/me/${hotelId}/amenities-policy`, payload, {
    headers: authHeaders(),
  });
  return data;
}

export type HotelPackageStatus = 'ACTIVE' | 'SEASONAL' | 'DRAFT';

export type HotelPackageRecord = {
  packageId: number;
  hotelId: number;
  name: string;
  duration: string;
  priceLkr: number;
  priceUnit: string;
  description: string | null;
  demandBadge: string | null;
  isBestSeller: boolean;
  status: HotelPackageStatus;
  availableCount: string | null;
  tags: string[];
  imageUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type HotelPackagesResponse = {
  hotelId: number;
  hotelName: string;
  fallbackImage: string | null;
  packages: HotelPackageRecord[];
};

export type UpsertHotelPackagePayload = {
  name: string;
  duration: string;
  priceLkr: number;
  priceUnit?: string;
  description?: string;
  demandBadge?: string;
  isBestSeller?: boolean;
  status?: HotelPackageStatus;
  availableCount?: string;
  tags?: string[];
  imageUrl?: string;
};

export async function fetchHotelPackages(hotelId: number): Promise<HotelPackagesResponse> {
  const { data } = await api.get<HotelPackagesResponse>(`/hotels/me/${hotelId}/packages`, {
    headers: authHeaders(),
  });
  return data;
}

export async function createHotelPackage(
  hotelId: number,
  payload: UpsertHotelPackagePayload,
): Promise<HotelPackageRecord> {
  const { data } = await api.post<HotelPackageRecord>(
    `/hotels/me/${hotelId}/packages`,
    payload,
    { headers: authHeaders() },
  );
  return data;
}

export async function updateHotelPackage(
  hotelId: number,
  packageId: number,
  payload: Partial<UpsertHotelPackagePayload>,
): Promise<HotelPackageRecord> {
  const { data } = await api.patch<HotelPackageRecord>(
    `/hotels/me/${hotelId}/packages/${packageId}`,
    payload,
    { headers: authHeaders() },
  );
  return data;
}

export async function deleteHotelPackage(hotelId: number, packageId: number) {
  const { data } = await api.delete<{ deleted: boolean; packageId: number }>(
    `/hotels/me/${hotelId}/packages/${packageId}`,
    { headers: authHeaders() },
  );
  return data;
}

export type HotelReviewRecord = {
  reviewId: number;
  bookingId: number;
  rating: number;
  title: string | null;
  comment: string;
  categoryScores: Record<string, number> | null;
  guestName: string;
  guestCountry: string;
  roomName: string;
  stayDate: string;
  reply: string | null;
  repliedAt: string | null;
  createdAt: string;
};

export type HotelReviewsResponse = {
  hotelId: number;
  hotelName: string;
  summary: {
    averageRating: number;
    totalReviews: number;
    repliedCount: number;
    needsReplyCount: number;
    starDistribution: { star: number; count: number; percentage: number }[];
    categoryAverages: Record<string, number>;
  };
  reviews: HotelReviewRecord[];
};

export async function fetchHotelReviews(hotelId: number): Promise<HotelReviewsResponse> {
  const { data } = await api.get<HotelReviewsResponse>(`/hotels/me/${hotelId}/reviews`, {
    headers: authHeaders(),
  });
  return data;
}

export async function replyToHotelReview(hotelId: number, reviewId: number, reply: string) {
  const { data } = await api.patch(
    `/hotels/me/${hotelId}/reviews/${reviewId}/reply`,
    { reply },
    { headers: authHeaders() },
  );
  return data;
}

export type HotelFinancialsResponse = {
  hotelId: number;
  hotelName: string;
  summary: {
    grossRevenueLkr: number;
    commissionRatePercent: number;
    platformCommissionLkr: number;
    netRevenueLkr: number;
    paidNetLkr: number;
    pendingNetLkr: number;
    billableBookingsCount: number;
  };
  bankAccount: {
    bankTransfer: boolean;
    bankName: string | null;
    branchName: string | null;
    accountHolder: string | null;
    accountNumberMasked: string | null;
    swiftCode: string | null;
  };
  monthlyBreakdown: { month: string; grossLkr: number; netLkr: number; bookings: number }[];
  transactions: {
    bookingId: number;
    reference: string;
    guestName: string;
    roomName: string;
    checkIn: string;
    checkOut: string;
    grossAmountLkr: number;
    commissionLkr: number;
    netPayoutLkr: number;
    status: string;
    paymentStatus: 'PAID' | 'PARTIAL' | 'PAY_AT_PROPERTY';
    createdAt: string;
  }[];
};

export async function fetchHotelFinancials(hotelId: number): Promise<HotelFinancialsResponse> {
  const { data } = await api.get<HotelFinancialsResponse>(`/hotels/me/${hotelId}/financials`, {
    headers: authHeaders(),
  });
  return data;
}

export async function updateHotelSettings(hotelId: number, payload: Record<string, unknown>) {
  const { data } = await api.patch(`/hotels/me/${hotelId}/settings`, payload, {
    headers: authHeaders(),
  });
  return data;
}

export type CreateTouristHotelBookingPayload = {
  hotelId: number;
  roomId: number;
  checkIn: string;
  checkOut: string;
  adults: number;
  children?: number;
  mealPlan: string;
  guestName: string;
  guestEmail: string;
  guestPhone: string;
  specialRequests?: string;
  paymentStatus?: 'PAID' | 'PARTIAL' | 'PAY_AT_PROPERTY';
};

export async function createTouristHotelBooking(payload: CreateTouristHotelBookingPayload) {
  const { data } = await api.post('/hotel-bookings', payload, {
    headers: { Authorization: `Bearer ${getToken('tourist')}` },
  });
  return data;
}

export async function fetchTouristHotelBookings() {
  const { data } = await api.get('/hotel-bookings/mine', {
    headers: { Authorization: `Bearer ${getToken('tourist')}` },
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

