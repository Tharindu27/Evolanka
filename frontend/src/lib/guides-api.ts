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

export const fetchMyTourGuide = async () => (await api.get<MyTourGuide>('/tour-guides/me', { headers: authHeaders() })).data;

// Resolves to null when the signed-in provider has not applied to become a guide yet.
export const findMyTourGuide = async () => {
  try {
    return await fetchMyTourGuide();
  } catch (error) {
    if ((error as { response?: { status?: number } }).response?.status === 404) return null;
    throw error;
  }
};

export const submitTourGuideApplication = async (
  application: GuideApplication,
  files: Partial<Record<GuideDocumentType, File>>,
) => {
  const body = new FormData();
  body.append('data', JSON.stringify(application));
  for (const [type, file] of Object.entries(files)) if (file) body.append(type, file);
  return (
    await api.post<MyTourGuide>('/tour-guides/application', body, {
      headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const updateMyTourGuide = async (input: MyTourGuideUpdate) =>
  (await api.patch<MyTourGuide>('/tour-guides/me', input, { headers: authHeaders() })).data;

export const uploadTourGuideDocument = async (type: GuideDocumentType, file: File) => {
  const body = new FormData();
  body.append('file', file);
  return (
    await api.post<MyTourGuide>(`/tour-guides/me/documents/${type}`, body, {
      headers: { ...authHeaders(), 'Content-Type': 'multipart/form-data' },
    })
  ).data;
};

export const fetchPublicTourGuides = async () => (await api.get<PublicTourGuide[]>('/public/tour-guides')).data;

export const fetchPublicTourGuide = async (id: string) => (await api.get<PublicTourGuide>(`/public/tour-guides/${id}`)).data;
