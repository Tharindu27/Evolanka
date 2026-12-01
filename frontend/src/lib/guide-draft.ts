'use client';

import { useCallback, useSyncExternalStore, type Dispatch, type SetStateAction } from 'react';

import { AUTH_CHANGE_EVENT, getStoredUser } from '@/lib/api';
import type { GuideApplication } from '@/lib/guides-api';

export const GUIDE_WIZARD_BASE = '/provider/verification-main/guide-verification';

// Everything the wizard collects. Numbers are kept as text so partly typed values survive a refresh.
export type GuideDraft = {
  guideTypes: string[];
  accountTypes: string[];
  expertise: string[];
  fullName: string;
  idNumber: string;
  dateOfBirth: string;
  nationality: string;
  address: string;
  mobile: string;
  email: string;
  district: string;
  sltdaRegistered: boolean;
  licenseNumber: string;
  guideNo: string;
  issuingAuthority: string;
  tbRegNo: string;
  yearsExperience: string;
  guideLevels: string[];
  languages: string[];
  skillOptions: string[] | null;
  skills: string[];
  tourTypeOptions: string[] | null;
  tourTypes: string[];
  regions: string[];
  customToursAvailable: boolean;
  availability: string[];
  advanceBookingDays: string;
  cancellationPolicy: string;
  providesVehicle: boolean;
  vehicleType: string;
  vehicleCapacity: string;
  driverIncluded: boolean;
  fuelIncluded: boolean;
  emergencyName: string;
  emergencyPhone: string;
  emergencyRelationship: string;
  bankName: string;
  bankBranch: string;
  accountHolder: string;
  accountNumber: string;
  accountType: string;
  agreements: string[];
};

export const EMPTY_GUIDE_DRAFT: GuideDraft = {
  guideTypes: [],
  accountTypes: [],
  expertise: [],
  fullName: '',
  idNumber: '',
  dateOfBirth: '',
  nationality: '',
  address: '',
  mobile: '',
  email: '',
  district: '',
  sltdaRegistered: false,
  licenseNumber: '',
  guideNo: '',
  issuingAuthority: '',
  tbRegNo: '',
  yearsExperience: '',
  guideLevels: [],
  languages: [],
  // null until the guide edits the list, which then starts from the page's defaults.
  skillOptions: null,
  skills: [],
  tourTypeOptions: null,
  tourTypes: [],
  regions: [],
  customToursAvailable: false,
  availability: [],
  advanceBookingDays: '',
  cancellationPolicy: '',
  providesVehicle: false,
  vehicleType: '',
  vehicleCapacity: '',
  driverIncluded: false,
  fuelIncluded: false,
  emergencyName: '',
  emergencyPhone: '',
  emergencyRelationship: '',
  bankName: '',
  bankBranch: '',
  accountHolder: '',
  accountNumber: '',
  accountType: '',
  agreements: [],
};

export const GUIDE_AGREEMENT_IDS = ['safety', 'conduct', 'terms', 'accuracy'];

// The draft lives in this browser only, per signed-in provider, until the application is submitted.
const draftKey = () => `evolanka-guide-draft-${getStoredUser('provider')?.id ?? 'guest'}`;
const listeners = new Set<() => void>();
let cache: { key: string; raw: string | null; value: GuideDraft } = { key: '', raw: null, value: EMPTY_GUIDE_DRAFT };

const readDraft = (): GuideDraft => {
  const key = draftKey();
  const raw = localStorage.getItem(key);
  if (cache.key === key && cache.raw === raw) return cache.value;

  let value = EMPTY_GUIDE_DRAFT;
  try {
    if (raw) value = { ...EMPTY_GUIDE_DRAFT, ...(JSON.parse(raw) as Partial<GuideDraft>) };
  } catch {
    value = EMPTY_GUIDE_DRAFT;
  }
  cache = { key, raw, value };
  return value;
};

const notify = () => listeners.forEach((listener) => listener());

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  window.addEventListener(AUTH_CHANGE_EVENT, listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
    window.removeEventListener(AUTH_CHANGE_EVENT, listener);
  };
};

export const clearGuideDraft = () => {
  localStorage.removeItem(draftKey());
  notify();
};

export function useGuideDraft() {
  const draft = useSyncExternalStore(subscribe, readDraft, () => EMPTY_GUIDE_DRAFT);
  const update = useCallback((patch: Partial<GuideDraft>) => {
    localStorage.setItem(draftKey(), JSON.stringify({ ...readDraft(), ...patch }));
    notify();
  }, []);
  return [draft, update] as const;
}

// Works like useState for one answer, but the value is saved in the draft.
export function useDraftField<K extends keyof GuideDraft>(key: K): [GuideDraft[K], Dispatch<SetStateAction<GuideDraft[K]>>] {
  const [draft, update] = useGuideDraft();
  const set = useCallback<Dispatch<SetStateAction<GuideDraft[K]>>>(
    (next) => {
      const current = readDraft()[key];
      update({ [key]: typeof next === 'function' ? (next as (value: GuideDraft[K]) => GuideDraft[K])(current) : next } as Partial<GuideDraft>);
    },
    [key, update],
  );
  return [draft[key], set];
}

const blank = (value: string) => value.trim().length === 0;
const wholeNumber = (value: string) => /^\d+$/.test(value.trim());
const phone = (value: string) => /^[+\d][\d\s-]{6,19}$/.test(value.trim());

export type GuideStep = { id: string; label: string; check: (draft: GuideDraft) => string | null };

// One entry per wizard page, in order; check returns what is missing, or null when the step is complete.
export const GUIDE_STEPS: GuideStep[] = [
  {
    id: 'guide-type',
    label: 'Guide Type',
    check: (d) => (d.guideTypes.length === 0 || d.accountTypes.length === 0 ? 'Select a guide type and an account type' : null),
  },
  {
    id: 'guide-profile',
    label: 'Profile',
    check: (d) => (d.fullName.trim().length < 2 || d.idNumber.trim().length < 5 ? 'Enter your full name and NIC / passport number' : null),
  },
  {
    id: 'guide-contact',
    label: 'Contact',
    check: (d) =>
      !phone(d.mobile) || !/^\S+@\S+\.\S+$/.test(d.email.trim()) || blank(d.district)
        ? 'Enter a valid mobile number, email and district'
        : null,
  },
  {
    id: 'guide-registration',
    label: 'Registration',
    check: (d) => (d.sltdaRegistered && blank(d.licenseNumber) ? 'Enter your SLTDA license number' : null),
  },
  {
    id: 'guide-qualification',
    label: 'Qualifications',
    check: (d) =>
      !wholeNumber(d.yearsExperience) || d.languages.length === 0 ? 'Enter your years of experience and pick at least one language' : null,
  },
  {
    id: 'guide-services',
    label: 'Services',
    check: (d) => (d.tourTypes.length === 0 || d.regions.length === 0 ? 'Pick at least one tour type and one region' : null),
  },
  {
    id: 'guide-pricing',
    label: 'Pricing',
    check: (d) =>
      d.availability.length === 0 || !wholeNumber(d.advanceBookingDays) || blank(d.cancellationPolicy)
        ? 'Choose your availability, advance booking days and cancellation policy'
        : null,
  },
  {
    id: 'guide-vehicle',
    label: 'Vehicle',
    check: (d) =>
      d.providesVehicle && (blank(d.vehicleType) || !wholeNumber(d.vehicleCapacity)) ? 'Choose your vehicle type and passenger capacity' : null,
  },
  {
    id: 'emergency-conatct',
    label: 'Emergency contact',
    check: (d) => (d.emergencyName.trim().length < 2 || !phone(d.emergencyPhone) ? 'Enter an emergency contact name and valid phone number' : null),
  },
  {
    id: 'guide-bank-details',
    label: 'Bank Details',
    check: (d) =>
      blank(d.bankName) || blank(d.bankBranch) || blank(d.accountHolder) || !/^\d{6,20}$/.test(d.accountNumber.trim()) || blank(d.accountType)
        ? 'Complete your bank details (account number must be 6 to 20 digits)'
        : null,
  },
  {
    id: 'agreement',
    label: 'Agreement',
    check: (d) => (GUIDE_AGREEMENT_IDS.every((id) => d.agreements.includes(id)) ? null : 'Accept all of the agreements'),
  },
];

export const guideStepHref = (id: string) => `${GUIDE_WIZARD_BASE}/${id}`;

export const isGuideStepComplete = (id: string, draft: GuideDraft) =>
  GUIDE_STEPS.find((step) => step.id === id)?.check(draft) === null;

// The first incomplete step, so a submit can send the guide back to fix it.
export const firstIncompleteGuideStep = (draft: GuideDraft) => {
  for (const step of GUIDE_STEPS) {
    const message = step.check(draft);
    if (message) return { step, message };
  }
  return null;
};

const optional = (value: string) => value.trim() || undefined;

// The wizard shows a fixed +94 prefix, so a number typed without a country code is a Sri Lankan one.
const withCountryCode = (value: string) => (value.trim().startsWith('+') ? value.trim() : `+94 ${value.trim().replace(/^0/, '')}`);

export const toGuideApplication = (draft: GuideDraft): GuideApplication => ({
  guideTypes: draft.guideTypes,
  accountTypes: draft.accountTypes,
  expertise: draft.expertise,
  fullName: draft.fullName.trim(),
  idNumber: draft.idNumber.trim(),
  dateOfBirth: optional(draft.dateOfBirth),
  nationality: optional(draft.nationality),
  address: optional(draft.address),
  mobile: withCountryCode(draft.mobile),
  email: draft.email.trim(),
  district: draft.district.trim(),
  sltdaRegistered: draft.sltdaRegistered,
  licenseNumber: optional(draft.licenseNumber),
  guideNo: optional(draft.guideNo),
  issuingAuthority: optional(draft.issuingAuthority),
  tbRegNo: optional(draft.tbRegNo),
  yearsExperience: Number(draft.yearsExperience),
  guideLevels: draft.guideLevels,
  languages: draft.languages,
  skills: draft.skills,
  tourTypes: draft.tourTypes,
  regions: draft.regions,
  customToursAvailable: draft.customToursAvailable,
  availability: draft.availability,
  advanceBookingDays: Number(draft.advanceBookingDays),
  cancellationPolicy: draft.cancellationPolicy,
  providesVehicle: draft.providesVehicle,
  vehicleType: draft.providesVehicle ? optional(draft.vehicleType) : undefined,
  vehicleCapacity: draft.providesVehicle && wholeNumber(draft.vehicleCapacity) ? Number(draft.vehicleCapacity) : undefined,
  driverIncluded: draft.providesVehicle && draft.driverIncluded,
  fuelIncluded: draft.providesVehicle && draft.fuelIncluded,
  emergencyName: draft.emergencyName.trim(),
  emergencyPhone: draft.emergencyPhone.trim(),
  emergencyRelationship: optional(draft.emergencyRelationship),
  bankName: draft.bankName.trim(),
  bankBranch: draft.bankBranch.trim(),
  accountHolder: draft.accountHolder.trim(),
  accountNumber: draft.accountNumber.trim(),
  accountType: draft.accountType,
  agreementsAccepted: GUIDE_AGREEMENT_IDS.every((id) => draft.agreements.includes(id)),
});
