'use client';

import { useSyncExternalStore } from 'react';

// Taxi service has no backend yet, so a provider's taxis are kept in this browser's storage until it does.
// Only the details and the names of the chosen documents are kept; the files themselves are not stored.
// When the taxi API exists, replace submitTaxiRegistration with a multipart POST of the input and files.
export type TaxiType = 'Bicycle' | 'Car' | 'Van' | 'SUV' | 'Tuk';
export type TaxiStatus = 'PENDING' | 'ACTIVE' | 'REJECTED';

export const TAXI_TYPES: TaxiType[] = ['Bicycle', 'Car', 'Van', 'SUV', 'Tuk'];
export const REGISTER_TAXI_HREF = '/provider/verification-main/taxi-verification';
export const TAXI_COMPLETE_HREF = '/provider/verification-main/taxi-verification/complete';

export const TAXI_DOCUMENTS = {
  profilePhoto: 'Driver profile photo',
  nicFront: 'NIC – front',
  nicBack: 'NIC – back',
  licenseFront: 'Driving licence – front',
  licenseBack: 'Driving licence – back',
  revenueLicense: 'Revenue licence',
  registration: 'Vehicle registration (CR book)',
  ownerConsent: "Owner's permission letter",
  insurance: 'Insurance certificate',
  vehicleFront: 'Vehicle photo – front',
  vehicleBack: 'Vehicle photo – back / side',
  passbook: 'Bank passbook or statement',
} as const;
export type TaxiDocumentKey = keyof typeof TAXI_DOCUMENTS;
export type TaxiDocument = { name: string; size: number; mimeType: string };

export type ProviderTaxiInput = {
  // Personal
  fullName: string;
  phone: string;
  address: string;
  nicNumber: string;
  // Driving licence
  licenseNumber: string;
  licenseExpiry: string;
  // Vehicle
  type: TaxiType;
  name: string;
  plate: string;
  seats: number;
  baseLocation: string;
  ownedByDriver: boolean;
  ownerName: string;
  ownerNic: string;
  revenueLicenseExpiry: string;
  insuranceProvider: string;
  insuranceExpiry: string;
  hiringCover: boolean;
  // Bank
  bankName: string;
  bankBranch: string;
  accountHolder: string;
  accountNumber: string;
};

export type ProviderTaxi = ProviderTaxiInput & {
  id: string;
  // Application reference shown to the provider, e.g. EVO-TX-2026-48213.
  reference: string;
  status: TaxiStatus;
  documents: Partial<Record<TaxiDocumentKey, TaxiDocument>>;
  createdAt: string;
};

const STORAGE_KEY = 'evolanka.provider.taxis';
const CHANGE_EVENT = 'evolanka:provider-taxis';
const EMPTY: ProviderTaxi[] = [];

// Types used before the list was simplified, mapped onto the current ones.
const LEGACY_TYPES: Record<string, TaxiType> = { Hatchback: 'Car', Sedan: 'Car', 'Tuk-tuk': 'Tuk' };

const blankInput: ProviderTaxiInput = {
  fullName: '',
  phone: '',
  address: '',
  nicNumber: '',
  licenseNumber: '',
  licenseExpiry: '',
  type: 'Car',
  name: '',
  plate: '',
  seats: 4,
  baseLocation: '',
  ownedByDriver: true,
  ownerName: '',
  ownerNic: '',
  revenueLicenseExpiry: '',
  insuranceProvider: '',
  insuranceExpiry: '',
  hiringCover: false,
  bankName: '',
  bankBranch: '',
  accountHolder: '',
  accountNumber: '',
};

// Fills fields that taxis saved by an earlier version of the form do not have.
function normalize(saved: Record<string, unknown>): ProviderTaxi {
  const taxi = { ...blankInput, status: 'PENDING', documents: {}, reference: '', ...saved } as ProviderTaxi & { driverName?: string; driverPhone?: string };
  return {
    ...taxi,
    type: LEGACY_TYPES[taxi.type] ?? taxi.type,
    fullName: taxi.fullName || taxi.driverName || '',
    phone: taxi.phone || taxi.driverPhone || '',
  };
}

let cachedRaw: string | null = null;
let cachedTaxis: ProviderTaxi[] = EMPTY;

// Same raw value, same array: useSyncExternalStore needs a stable snapshot.
function readTaxis(): ProviderTaxi[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedTaxis;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedTaxis = Array.isArray(parsed) ? parsed.map((item) => normalize(item as Record<string, unknown>)) : EMPTY;
  } catch {
    cachedTaxis = EMPTY;
  }
  return cachedTaxis;
}

function writeTaxis(taxis: ProviderTaxi[]) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(taxis));
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

// The provider's saved taxis, oldest first; null until read in the browser.
export function useProviderTaxis(): ProviderTaxi[] | null {
  return useSyncExternalStore(subscribe, readTaxis, () => null);
}

// Registers a taxi, or updates one when id is given. A file left out keeps the document already on record.
export function submitTaxiRegistration(
  input: ProviderTaxiInput,
  files: Partial<Record<TaxiDocumentKey, File>>,
  id?: string,
): ProviderTaxi {
  const taxis = readTaxis();
  const existing = id ? taxis.find((taxi) => taxi.id === id) : undefined;
  const documents = { ...(existing?.documents ?? {}) };
  for (const [key, file] of Object.entries(files) as [TaxiDocumentKey, File | undefined][]) {
    if (file) documents[key] = { name: file.name, size: file.size, mimeType: file.type };
  }
  if (input.ownedByDriver) delete documents.ownerConsent;

  const taxi: ProviderTaxi = existing
    ? { ...existing, ...input, documents }
    : {
        ...input,
        documents,
        id: crypto.randomUUID(),
        reference: `EVO-TX-${new Date().getFullYear()}-${String(Math.floor(Math.random() * 100000)).padStart(5, '0')}`,
        status: 'PENDING',
        createdAt: new Date().toISOString(),
      };
  writeTaxis(existing ? taxis.map((item) => (item.id === taxi.id ? taxi : item)) : [...taxis, taxi]);
  return taxi;
}

export function removeProviderTaxi(id: string) {
  writeTaxis(readTaxis().filter((taxi) => taxi.id !== id));
}
