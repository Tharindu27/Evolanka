import axios from 'axios';
import { api } from './api';
import { buildLocationFormData, type ApiLocation, type LocationInput } from './locations-api';

export type AdminRoleCode = 'SUPER_ADMIN' | 'CONTENT_MODERATOR' | 'SUPPORT_AGENT' | 'FINANCE_MANAGER';

export type AdminAccount = {
  id: number;
  name: string;
  email: string;
  role: AdminRoleCode;
  // True for the built-in first-run account, which is retired once a Super Admin is added.
  isDefaultAccount: boolean;
};

export const adminRoleLabels: Record<AdminRoleCode, string> = {
  SUPER_ADMIN: 'Super Admin',
  CONTENT_MODERATOR: 'Content Moderator',
  SUPPORT_AGENT: 'Support Agent',
  FINANCE_MANAGER: 'Finance Manager',
};

export const adminRoleCodes = Object.keys(adminRoleLabels) as AdminRoleCode[];

const TOKEN_KEY = 'evolanka-token-admin';
const NOTICE_KEY = 'evolanka-admin-login-notice';
export const ADMIN_SESSION_EXPIRED_EVENT = 'evolanka-admin-session-expired';
const LOGIN_PATH = '/admin/auth/login';

// The admin token lives in sessionStorage so it is dropped when the browser tab is closed.
export const getAdminToken = () =>
  typeof window === 'undefined' ? null : sessionStorage.getItem(TOKEN_KEY);

export const clearAdminSession = () => {
  sessionStorage.removeItem(TOKEN_KEY);
};

// A one-off message shown on the sign-in page (for example after the default account is retired).
export const setAdminLoginNotice = (message: string) => sessionStorage.setItem(NOTICE_KEY, message);

export const takeAdminLoginNotice = () => {
  const message = sessionStorage.getItem(NOTICE_KEY);
  sessionStorage.removeItem(NOTICE_KEY);
  return message ?? '';
};

export const adminApi = axios.create({
  baseURL: api.defaults.baseURL,
  headers: { 'Content-Type': 'application/json' },
});

adminApi.interceptors.request.use((config) => {
  const token = getAdminToken();
  if (token) config.headers.set('Authorization', `Bearer ${token}`);
  return config;
});

adminApi.interceptors.response.use(undefined, (error: unknown) => {
  if (
    axios.isAxiosError(error) &&
    error.response?.status === 401 &&
    error.config?.url !== LOGIN_PATH &&
    getAdminToken()
  ) {
    clearAdminSession();
    window.dispatchEvent(new Event(ADMIN_SESSION_EXPIRED_EVENT));
  }
  return Promise.reject(error);
});

export const adminLogin = async (input: { email: string; password: string }) => {
  const { data } = await adminApi.post<{ token: string; admin: AdminAccount }>(LOGIN_PATH, input);
  sessionStorage.setItem(TOKEN_KEY, data.token);
  return data.admin;
};

// Always the same answer, whether or not the email belongs to an admin.
export const requestAdminPasswordReset = async (email: string) =>
  (await adminApi.post<{ message: string }>('/admin/auth/forgot-password', { email })).data;

export const resetAdminPassword = async (input: { token: string; password: string }) =>
  (await adminApi.post<{ message: string }>('/admin/auth/reset-password', input)).data;

export const fetchCurrentAdmin = async () => (await adminApi.get<AdminAccount>('/admin/auth/me')).data;

export const changeAdminPassword = async (input: { currentPassword: string; newPassword: string }) =>
  (await adminApi.patch<{ message: string }>('/admin/auth/password', input)).data;

export const fetchAdmins = async () => (await adminApi.get<AdminAccount[]>('/admin/admins')).data;

export const createAdmin = async (input: { email: string; role: AdminRoleCode }) =>
  (await adminApi.post<{ admin: AdminAccount; defaultAccountRetired: boolean }>('/admin/admins', input)).data;

export const updateAdminRole = async (id: number, role: AdminRoleCode) =>
  (await adminApi.patch<AdminAccount>(`/admin/admins/${id}/role`, { role })).data;

export const removeAdmin = async (id: number) => (await adminApi.delete<{ message: string }>(`/admin/admins/${id}`)).data;

export type LocationDecision = { location: ApiLocation; emailSent: boolean | null; recipientEmail: string | null };

export const fetchAdminLocations = async () => (await adminApi.get<ApiLocation[]>('/admin/locations')).data;

// Admin locations go live immediately; the first photo is the cover.
export const createAdminLocation = async (input: LocationInput, photos: File[]) =>
  (
    await adminApi.post<ApiLocation>('/admin/locations', buildLocationFormData(input, photos[0], photos.slice(1)), {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
  ).data;

export const approveLocation = async (id: number) =>
  (await adminApi.patch<LocationDecision>(`/admin/locations/${id}/approve`)).data;

export const rejectLocation = async (id: number, reason?: string) =>
  (await adminApi.patch<LocationDecision>(`/admin/locations/${id}/reject`, { reason })).data;

// Undoes an approval so the location goes back to Pending.
export const reviseLocation = async (id: number) =>
  (await adminApi.patch<{ location: ApiLocation }>(`/admin/locations/${id}/revise`)).data;

// ---- tourist and provider accounts --------------------------------------------

export type AccountKind = 'tourists' | 'providers';
export type AccountStatusCode = 'ACTIVE' | 'RESTRICTED' | 'BANNED';

export const accountStatusLabels: Record<AccountStatusCode, string> = {
  ACTIVE: 'Active',
  RESTRICTED: 'Restricted',
  BANNED: 'Banned',
};

export type UserAccount = {
  id: number;
  name: string;
  email: string;
  mobileNumber: string | null;
  country: string | null;
  profilePicture: string | null;
  joinedAt: string;
  status: AccountStatusCode;
  statusReason: string | null;
  statusChangedAt: string | null;
  socialSuspendedUntil: string | null;
  locationCount: number;
  postCount: number;
};

export type UserAccountDetail = UserAccount & {
  gender: string | null;
  bio: string | null;
  dateOfBirth: string | null;
  nativeLanguage: string | null;
  nic?: string | null;
  passportNumber?: string | null;
  locations: { id: number; name: string; district: string | null; status: string; submittedAt: string }[];
  posts: { id: number; caption: string; status: string; createdAt: string }[];
};

export const fetchUserAccounts = async (kind: AccountKind) => (await adminApi.get<UserAccount[]>(`/admin/users/${kind}`)).data;

export const fetchUserAccount = async (kind: AccountKind, id: number) =>
  (await adminApi.get<UserAccountDetail>(`/admin/users/${kind}/${id}`)).data;

export const setUserAccountStatus = async (kind: AccountKind, id: number, status: AccountStatusCode, reason?: string) =>
  (await adminApi.patch<{ message: string; account: UserAccount }>(`/admin/users/${kind}/${id}/status`, { status, reason })).data;

// ---- provider listings ---------------------------------------------------------

export type ListingCategory = 'HOTEL' | 'TOUR_GUIDE' | 'RENTAL' | 'TAXI';

export const listingCategoryLabels: Record<ListingCategory, string> = {
  HOTEL: 'Hotel',
  TOUR_GUIDE: 'Tour Guide',
  RENTAL: 'Rental',
  TAXI: 'Taxi',
};

export type ProviderListing = {
  id: string;
  category: ListingCategory;
  title: string;
  location: string | null;
  price: string | null;
  status: string;
  createdAt: string;
  coverImage: string | null;
  details: Record<string, string>;
};

export type ProviderListings = {
  provider: UserAccount;
  categories: { category: ListingCategory; connected: boolean; count: number }[];
  listings: ProviderListing[];
};

export const fetchProviderListings = async (providerId: number) =>
  (await adminApi.get<ProviderListings>(`/admin/users/providers/${providerId}/listings`)).data;

// ── Listing review (tour guides and rentals today; hotels and taxis once their backends exist) ──

export type ReviewableCategory = 'TOUR_GUIDE' | 'RENTAL';
export type ListingReviewStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED';
export type ListingAction = 'approve' | 'reject' | 'suspend' | 'reinstate';

export const listingReviewStatusLabels: Record<ListingReviewStatus, string> = {
  PENDING: 'Pending',
  ACTIVE: 'Active',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
};

export type AdminListing = {
  category: ReviewableCategory;
  id: number;
  reference: string;
  title: string;
  location: string;
  status: ListingReviewStatus;
  reason: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  provider: { id: number; name: string; email: string };
  contactEmail: string;
};

export type AdminListingDetail = AdminListing & {
  sections: { title: string; fields: { label: string; value: string }[] }[];
  documents: { type: string; label: string; name: string; mimeType: string; size: number; uploadedAt: string }[];
};

export const fetchAdminListings = async () => (await adminApi.get<AdminListing[]>('/admin/listings')).data;

export const fetchAdminListing = async (category: ReviewableCategory, id: number) =>
  (await adminApi.get<AdminListingDetail>(`/admin/listings/${category}/${id}`)).data;

export const decideAdminListing = async (category: ReviewableCategory, id: number, action: ListingAction, reason?: string) =>
  (
    await adminApi.patch<{ listing: AdminListingDetail; emailSent: boolean }>(`/admin/listings/${category}/${id}/status`, {
      action,
      ...(reason ? { reason } : {}),
    })
  ).data;

// Documents need the admin token, so they are fetched as a blob and opened from a local object URL.
export const fetchAdminListingDocument = async (category: ReviewableCategory, id: number, type: string) =>
  (await adminApi.get<Blob>(`/admin/listings/${category}/${id}/documents/${type}`, { responseType: 'blob' })).data;

// ---- site feedback ("would you recommend Evolanka?") ----------------------------

export type FeedbackGroup = 'all' | 'promoters' | 'passives' | 'detractors' | 'comments' | 'public';

export type SiteFeedbackItem = {
  id: number;
  score: number;
  comment: string | null;
  allowPublic: boolean;
  source: string;
  createdAt: string;
  tourist: { id: number; name: string; email: string; country: string | null };
  itinerary: { id: number; name: string; days: number } | null;
};

export type SiteFeedbackSummary = {
  total: number;
  nps: number | null;
  promoters: number;
  passives: number;
  detractors: number;
  average: number | null;
  withComment: number;
  publicOk: number;
  // Count of answers for each score 0..10.
  scores: number[];
};

export const fetchSiteFeedback = async (group: FeedbackGroup, days: number | null) =>
  (
    await adminApi.get<{ summary: SiteFeedbackSummary; items: SiteFeedbackItem[]; limited: boolean }>('/admin/feedback', {
      params: { group, ...(days ? { days } : {}) },
    })
  ).data;

export const withdrawFeedbackFromSite = async (id: number) =>
  (await adminApi.patch<{ id: number; allowPublic: boolean }>(`/admin/feedback/${id}/withdraw-public`)).data;
