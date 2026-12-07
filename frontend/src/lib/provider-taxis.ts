'use client';

import { useSyncExternalStore } from 'react';

// Taxi service has no backend yet, so a provider's taxis are kept in this browser's storage until it does.
export type TaxiType = 'Hatchback' | 'Sedan' | 'Van' | 'SUV' | 'Tuk-tuk';

export type ProviderTaxi = {
  id: string;
  name: string;
  type: TaxiType;
  plate: string;
  seats: number;
  perKm: number;
  baseLocation: string;
  driverName: string;
  driverPhone: string;
  createdAt: string;
};

export type ProviderTaxiInput = Omit<ProviderTaxi, 'id' | 'createdAt'>;

export const TAXI_TYPES: TaxiType[] = ['Hatchback', 'Sedan', 'Van', 'SUV', 'Tuk-tuk'];
export const REGISTER_TAXI_HREF = '/provider/verification-main/taxi-verification';

const STORAGE_KEY = 'evolanka.provider.taxis';
const CHANGE_EVENT = 'evolanka:provider-taxis';
const EMPTY: ProviderTaxi[] = [];

let cachedRaw: string | null = null;
let cachedTaxis: ProviderTaxi[] = EMPTY;

// Same raw value, same array: useSyncExternalStore needs a stable snapshot.
function readTaxis(): ProviderTaxi[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) return cachedTaxis;
  cachedRaw = raw;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    cachedTaxis = Array.isArray(parsed) ? (parsed as ProviderTaxi[]) : EMPTY;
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

export function saveProviderTaxi(input: ProviderTaxiInput, id?: string): ProviderTaxi {
  const taxis = readTaxis();
  const existing = id ? taxis.find((taxi) => taxi.id === id) : undefined;
  const taxi: ProviderTaxi = existing
    ? { ...existing, ...input }
    : { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
  writeTaxis(existing ? taxis.map((item) => (item.id === taxi.id ? taxi : item)) : [...taxis, taxi]);
  return taxi;
}

export function removeProviderTaxi(id: string) {
  writeTaxis(readTaxis().filter((taxi) => taxi.id !== id));
}
