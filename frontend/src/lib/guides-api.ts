import { api, getToken } from '@/lib/api';

export type GuideStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type GuideDocumentType = 'photo' | 'id' | 'license';

export type GuideDocument = {
  type: GuideDocumentType;
  name: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
  url: string | null;
};

// The signed-in guide's own profile; the ID and bank account numbers arrive masked.
export type MyTourGuide = {
  tourGuideId: number;
  reference: string;
  status: GuideStatus;
  rejectionReason: string | null;
  submittedAt: string;
  // "individual-guide" or "company-agency".
  guideTypes: string[];
  fullName: string;
  email: string;
  mobile: string;
  district: string;
  location: string;
  photoUrl: string | null;
  headline: string | null;
  bio: string | null;
  primaryRegion: string | null;
  expertise: string[];
  languages: string[];
  skills: string[];
  tourTypes: string[];
  regions: string[];
  guideLevels: string[];
  yearsExperience: number;
  customToursAvailable: boolean;
  availability: string[];
  advanceBookingDays: number;
  cancellationPolicy: string;
  pricePerDay: number | null;
  providesVehicle: boolean;
  vehicleAvailable: boolean;
  vehicleType: string | null;
  vehicleModel: string | null;
  vehicleDetails: string | null;
  vehicleCapacity: number | null;
  driverIncluded: boolean;
  fuelIncluded: boolean;
  documents: GuideDocument[];
};

export type MyTourGuideUpdate = Partial<{
  fullName: string;
  headline: string;
  bio: string;
  primaryRegion: string;
  expertise: string[];
  languages: string[];
  pricePerDay: number;
  vehicleAvailable: boolean;
  vehicleModel: string;
  vehicleDetails: string;
  vehicleCapacity: number;
}>;

// The answers collected by the 12-step wizard, ready to send as the application.
export type GuideApplication = {
  guideTypes: string[];
  accountTypes: string[];
  expertise: string[];
  fullName: string;
  idNumber: string;
  dateOfBirth?: string;
  nationality?: string;
  address?: string;
  mobile: string;
  email: string;
  district: string;
  sltdaRegistered: boolean;
  licenseNumber?: string;
  guideNo?: string;
  issuingAuthority?: string;
  tbRegNo?: string;
  yearsExperience: number;
  guideLevels: string[];
  languages: string[];
  skills: string[];
  tourTypes: string[];
  regions: string[];
  customToursAvailable: boolean;
  availability: string[];
  advanceBookingDays: number;
  cancellationPolicy: string;
  providesVehicle: boolean;
  vehicleType?: string;
  vehicleCapacity?: number;
  driverIncluded: boolean;
  fuelIncluded: boolean;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelationship?: string;
  bankName: string;
  bankBranch: string;
  accountHolder: string;
  accountNumber: string;
  accountType: string;
  agreementsAccepted: boolean;
};

export type PublicTourGuide = {
  id: number;
  name: string;
  headline: string | null;
  bio: string | null;
  location: string;
  district: string;
  photoUrl: string | null;
  expertise: string[];
  languages: string[];
  skills: string[];
  tourTypes: string[];
  regions: string[];
  yearsExperience: number;
  guideLevels: string[];
  customToursAvailable: boolean;
  availability: string[];
  advanceBookingDays: number;
  cancellationPolicy: string;
  pricePerDay: number | null;
  vehicle: {
    available: boolean;
    type: string | null;
    model: string | null;
    details: string | null;
    capacity: number | null;
    driverIncluded: boolean;
    fuelIncluded: boolean;
  } | null;
  rating: number;
  reviews: number;
};

const authHeaders = () => ({ Authorization: `Bearer ${getToken('provider')}` });

// Every tour guide profile the signed-in provider has registered, oldest first; empty when they have none yet.
export const fetchMyTourGuides = async () =>
  (await api.get<MyTourGuide[]>('/tour-guides/me', { headers: authHeaders() })).data;

// Registers another tour guide profile; with tourGuideId, resubmits that one instead.
export const submitTourGuideApplication = async (
  application: GuideApplication,
  files: Partial<Record<GuideDocumentType, File>>,
  tourGuideId?: number,
) => {
  const body = new FormData();
  body.append('data', JSON.stringify(application));
  for (const [type, file] of Object.entries(files)) if (file) body.append(type, file);
  return (
    await api.post<MyTourGuide>('/tour-guides/application', body, {
      params: tourGuideId ? { tourGuideId } : undefined,
      headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const updateMyTourGuide = async (tourGuideId: number, input: MyTourGuideUpdate) =>
  (await api.patch<MyTourGuide>(`/tour-guides/me/${tourGuideId}`, input, { headers: authHeaders() })).data;

export const uploadTourGuideDocument = async (tourGuideId: number, type: GuideDocumentType, file: File) => {
  const body = new FormData();
  body.append('file', file);
  return (
    await api.post<MyTourGuide>(`/tour-guides/me/${tourGuideId}/documents/${type}`, body, {
      headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const fetchPublicTourGuides = async () => (await api.get<PublicTourGuide[]>('/public/tour-guides')).data;

export const fetchPublicTourGuide = async (id: string) => (await api.get<PublicTourGuide>(`/public/tour-guides/${id}`)).data;

export type GuideBookingStatus = 'PENDING' | 'CONFIRMED' | 'DECLINED' | 'CANCELLED' | 'COMPLETED';

export type GuideBookingInput = { guideId: number; startDate: string; days: number; guests: number; notes?: string };

export type TouristGuideBooking = {
  id: number;
  reference: string;
  status: GuideBookingStatus;
  startDate: string;
  endDate: string;
  days: number;
  guests: number;
  totalAmount: number | null;
  notes: string | null;
  createdAt: string;
  guide: {
    id: number;
    name: string;
    location: string;
    photoUrl: string | null;
    languages: string[];
    yearsExperience: number;
    pricePerDay: number | null;
    cancellationPolicy: string;
    vehicle: { type: string | null; model: string | null; capacity: number | null; driverIncluded: boolean; fuelIncluded: boolean } | null;
    // Shared once the guide accepts the booking.
    phone: string | null;
    email: string | null;
  };
  // With an agency, the team guide who leads the tour; the phone is shared once the booking is accepted.
  assignedGuide: { name: string; languages: string[]; phone: string | null } | null;
  review: { rating: number; comment: string } | null;
};

export type GuideBooking = {
  id: number;
  reference: string;
  status: GuideBookingStatus;
  startDate: string;
  endDate: string;
  days: number;
  guests: number;
  totalAmount: number | null;
  notes: string | null;
  createdAt: string;
  location: string;
  traveler: { name: string; country: string; email: string | null; phone: string | null };
  assignedGuide: { id: number; name: string } | null;
  review: { rating: number; comment: string } | null;
};

export type AgencyGuideStatus = 'ACTIVE' | 'INACTIVE';

export type AgencyGuide = {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  licenseNumber: string | null;
  languages: string[];
  yearsExperience: number;
  status: AgencyGuideStatus;
  createdAt: string;
};

export type AgencyGuideInput = {
  fullName: string;
  phone: string;
  email?: string;
  licenseNumber?: string;
  languages: string[];
  yearsExperience: number;
};

export const AGENCY_GUIDE_TYPE = 'company-agency';
export const isAgencyProfile = (guide: { guideTypes?: string[] }) => Boolean(guide.guideTypes?.includes(AGENCY_GUIDE_TYPE));

export type GuideReviewItem = {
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

export type GuideActivity = {
  bookings: GuideBooking[];
  blockedDates: string[];
  reviews: GuideReviewItem[];
  rating: { average: number; count: number };
  earnings: {
    thisMonth: number;
    lastMonth: number;
    changePercent: number | null;
    completedTours: number;
    paidTotal: number;
    upcomingTotal: number;
    monthly: { month: string; total: number }[];
  };
  isAgency: boolean;
  // Empty for individual guides.
  team: AgencyGuide[];
};

export type PublicGuideReview = {
  id: number;
  rating: number;
  comment: string;
  reply: string | null;
  createdAt: string;
  traveler: string;
  country: string;
};

export const fetchGuideUnavailableDates = async (guideId: number) =>
  (await api.get<{ dates: string[] }>(`/public/tour-guides/${guideId}/unavailable-dates`)).data.dates;

export const fetchPublicGuideReviews = async (guideId: number) =>
  (await api.get<PublicGuideReview[]>(`/public/tour-guides/${guideId}/reviews`)).data;

const touristHeaders = () => ({ Authorization: `Bearer ${getToken('tourist')}` });

export const bookTourGuide = async (input: GuideBookingInput) =>
  (await api.post<TouristGuideBooking>('/guide-bookings', input, { headers: touristHeaders() })).data;

export const fetchMyGuideBookings = async () =>
  (await api.get<TouristGuideBooking[]>('/guide-bookings/mine', { headers: touristHeaders() })).data;

export const cancelMyGuideBooking = async (id: number) =>
  (await api.patch<TouristGuideBooking[]>(`/guide-bookings/${id}/cancel`, {}, { headers: touristHeaders() })).data;

export const reviewGuideBooking = async (id: number, input: { rating: number; comment: string }) =>
  (await api.post<TouristGuideBooking[]>(`/guide-bookings/${id}/review`, input, { headers: touristHeaders() })).data;

export const fetchGuideActivity = async (tourGuideId: number) =>
  (await api.get<GuideActivity>(`/tour-guides/me/${tourGuideId}/activity`, { headers: authHeaders() })).data;

export const setGuideBookingStatus = async (
  tourGuideId: number,
  id: number,
  status: 'CONFIRMED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED',
) =>
  (await api.patch<GuideActivity>(`/tour-guides/me/${tourGuideId}/bookings/${id}/status`, { status }, { headers: authHeaders() })).data;

export const addAgencyGuide = async (tourGuideId: number, input: AgencyGuideInput) =>
  (await api.post<GuideActivity>(`/tour-guides/me/${tourGuideId}/team`, input, { headers: authHeaders() })).data;

export const updateAgencyGuide = async (tourGuideId: number, memberId: number, input: Partial<AgencyGuideInput> & { status?: AgencyGuideStatus }) =>
  (await api.patch<GuideActivity>(`/tour-guides/me/${tourGuideId}/team/${memberId}`, input, { headers: authHeaders() })).data;

export const removeAgencyGuide = async (tourGuideId: number, memberId: number) =>
  (await api.delete<GuideActivity>(`/tour-guides/me/${tourGuideId}/team/${memberId}`, { headers: authHeaders() })).data;

export const assignAgencyGuide = async (tourGuideId: number, bookingId: number, agencyGuideId: number | null) =>
  (await api.patch<GuideActivity>(`/tour-guides/me/${tourGuideId}/bookings/${bookingId}/assign`, { agencyGuideId }, { headers: authHeaders() })).data;

export const updateGuideBlockedDates = async (tourGuideId: number, input: { block?: string[]; unblock?: string[] }) =>
  (await api.put<GuideActivity>(`/tour-guides/me/${tourGuideId}/blocked-dates`, input, { headers: authHeaders() })).data;

export const replyToGuideReview = async (tourGuideId: number, id: number, reply: string) =>
  (await api.patch<GuideActivity>(`/tour-guides/me/${tourGuideId}/reviews/${id}/reply`, { reply }, { headers: authHeaders() })).data;

// A guide with no stated working days, or a seasonal one, takes bookings on any day.
export const guideWorksOn = (availability: string[], date: Date) => {
  if (availability.length === 0 || availability.includes('Seasonal')) return true;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  return availability.includes(weekend ? 'Weekends' : 'Weekdays');
};
