import { api, getToken } from '@/lib/api';

export type RentalStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type RentalDocumentType = 'logo' | 'registration';

export type RentalDocument = {
  type: RentalDocumentType;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  url: string | null;
};

// The signed-in provider's own rental service profile; bank account number and NIC/BR arrive masked.
export type MyRentalService = {
  rentalId: number;
  reference: string;
  status: RentalStatus;
  rejectionReason: string | null;
  submittedAt: string;
  fullName: string;
  nicOrBr: string | null;
  email: string;
  mobile: string;
  whatsapp: string | null;
  companyName: string;
  directorDetails: string | null;
  companyAddress: string | null;
  address: string;
  province: string;
  district: string;
  city: string;
  emergencyName: string | null;
  emergencyPhone: string | null;
  bankName: string | null;
  bankBranch: string | null;
  accountHolder: string | null;
  accountNumber: string | null;
  sltdaRegNumber: string | null;
  logoUrl: string | null;
  documents: RentalDocument[];
};

// The form fields collected on the rental/transport partner registration page.
export type RentalApplication = {
  fullName: string;
  nicOrBr?: string;
  email: string;
  mobile: string;
  whatsapp?: string;
  companyName: string;
  directorDetails?: string;
  companyAddress?: string;
  address: string;
  province: string;
  district: string;
  city: string;
  emergencyName?: string;
  emergencyPhone?: string;
  bankName?: string;
  bankBranch?: string;
  accountHolder?: string;
  accountNumber?: string;
  sltdaRegNumber?: string;
};

export type PublicRentalService = {
  id: number;
  companyName: string;
  description: string;
  location: string;
  province: string;
  district: string;
  city: string;
  logoUrl: string | null;
  sltdaRegistered: boolean;
  submittedAt: string;
  rating: number;
  reviews: number;
};

const authHeaders = () => ({ Authorization: `Bearer ${getToken('provider')}` });

export const fetchMyRentalService = async () => (await api.get<MyRentalService>('/rentals/me', { headers: authHeaders() })).data;

// Resolves to null when the signed-in provider has not registered a rental service yet.
export const findMyRentalService = async () => {
  try {
    return await fetchMyRentalService();
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) return null;
    throw error;
  }
};

export const submitRentalApplication = async (
  application: RentalApplication,
  files: Partial<Record<RentalDocumentType, File>>,
) => {
  const body = new FormData();
  body.append('data', JSON.stringify(application));
  for (const [type, file] of Object.entries(files)) if (file) body.append(type, file);
  return (
    await api.post<MyRentalService>('/rentals/application', body, {
      headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const fetchPublicRentals = async () => (await api.get<PublicRentalService[]>('/public/rentals')).data;

export const fetchPublicRental = async (id: string) => (await api.get<PublicRentalService>(`/public/rentals/${id}`)).data;

export type VehicleCategory = 'car' | 'motorbike' | 'suv' | 'van';
export type VehicleTransmission = 'Automatic' | 'Manual';
export type VehicleStatus = 'AVAILABLE' | 'ON_RENT' | 'MAINTENANCE';

export type RentalVehicle = {
  vehicleId: number;
  rentalId: number;
  name: string;
  category: VehicleCategory;
  dailyRate: number;
  seats: number;
  transmission: VehicleTransmission;
  fuel: string;
  plate: string;
  location: string | null;
  imageUrl: string | null;
  status: VehicleStatus;
  createdAt: string;
  updatedAt: string;
};

export type VehicleInput = {
  name: string;
  category: VehicleCategory;
  dailyRate: number;
  seats: number;
  transmission: VehicleTransmission;
  fuel: string;
  plate: string;
  location?: string;
};

export type VehicleUpdate = Partial<VehicleInput> & { status?: VehicleStatus };

export const fetchMyFleet = async () => (await api.get<RentalVehicle[]>('/rentals/me/vehicles', { headers: authHeaders() })).data;

export const addFleetVehicle = async (input: VehicleInput) =>
  (await api.post<RentalVehicle[]>('/rentals/me/vehicles', input, { headers: authHeaders() })).data;

export const updateFleetVehicle = async (id: number, input: VehicleUpdate) =>
  (await api.patch<RentalVehicle[]>(`/rentals/me/vehicles/${id}`, input, { headers: authHeaders() })).data;

export const removeFleetVehicle = async (id: number) =>
  (await api.delete<RentalVehicle[]>(`/rentals/me/vehicles/${id}`, { headers: authHeaders() })).data;

export const fetchPublicFleet = async (rentalId: number) =>
  (await api.get<RentalVehicle[]>(`/public/rentals/${rentalId}/vehicles`)).data;

export type RentalBookingStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED';

export type RentalBookingInput = { vehicleId: number; startDate: string; days: number; pickupLocation?: string; notes?: string };

export type TouristRentalBooking = {
  id: number;
  reference: string;
  status: RentalBookingStatus;
  startDate: string;
  endDate: string;
  days: number;
  pickupLocation: string | null;
  totalAmount: number | null;
  notes: string | null;
  provider: { id: number; name: string; location: string };
  vehicle: { id: number; name: string; category: VehicleCategory };
  review: { rating: number; comment: string } | null;
};

export type RentalBooking = {
  id: number;
  reference: string;
  status: RentalBookingStatus;
  startDate: string;
  endDate: string;
  days: number;
  pickupLocation: string | null;
  totalAmount: number | null;
  notes: string | null;
  createdAt: string;
  vehicle: { id: number; name: string; plate: string };
  traveler: { name: string; country: string; email: string | null; phone: string | null };
  review: { rating: number; comment: string } | null;
};

export type RentalReviewItem = {
  id: number;
  rating: number;
  comment: string;
  reply: string | null;
  createdAt: string;
  traveler: string;
  reference: string;
  startDate: string;
  days: number;
};

export type RentalActivity = {
  vehicles: RentalVehicle[];
  bookings: RentalBooking[];
  reviews: RentalReviewItem[];
  rating: { average: number; count: number };
  earnings: {
    thisMonth: number;
    lastMonth: number;
    changePercent: number | null;
    completedRentals: number;
    paidTotal: number;
    upcomingTotal: number;
    monthly: { month: string; total: number }[];
  };
};

export type PublicRentalReview = {
  id: number;
  rating: number;
  comment: string;
  reply: string | null;
  createdAt: string;
  traveler: string;
  country: string;
};

export const fetchPublicRentalReviews = async (rentalId: number) =>
  (await api.get<PublicRentalReview[]>(`/public/rentals/${rentalId}/reviews`)).data;

const touristHeaders = () => ({ Authorization: `Bearer ${getToken('tourist')}` });

export const bookRentalVehicle = async (input: RentalBookingInput) =>
  (await api.post<TouristRentalBooking>('/rental-bookings', input, { headers: touristHeaders() })).data;

export const fetchMyRentalBookings = async () =>
  (await api.get<TouristRentalBooking[]>('/rental-bookings/mine', { headers: touristHeaders() })).data;

export const cancelMyRentalBooking = async (id: number) =>
  (await api.patch<TouristRentalBooking[]>(`/rental-bookings/${id}/cancel`, {}, { headers: touristHeaders() })).data;

export const reviewRentalBooking = async (id: number, input: { rating: number; comment: string }) =>
  (await api.post<TouristRentalBooking[]>(`/rental-bookings/${id}/review`, input, { headers: touristHeaders() })).data;

export const fetchRentalActivity = async () =>
  (await api.get<RentalActivity>('/rentals/me/activity', { headers: authHeaders() })).data;

export const setRentalBookingStatus = async (id: number, status: 'CONFIRMED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED') =>
  (await api.patch<RentalActivity>(`/rentals/me/bookings/${id}/status`, { status }, { headers: authHeaders() })).data;

export const replyToRentalReview = async (id: number, reply: string) =>
  (await api.patch<RentalActivity>(`/rentals/me/reviews/${id}/reply`, { reply }, { headers: authHeaders() })).data;
