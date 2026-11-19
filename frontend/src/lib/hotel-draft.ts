import type { HotelApplicationInput } from './hotels-api';

const DRAFT_KEY = 'evolanka-hotel-wizard-draft';

export type HotelWizardDraft = Partial<HotelApplicationInput>;

export type StagedHotelPhoto = {
  id: number;
  file: File;
  label: string;
  size: number;
  tag: string;
};

// In-memory store for File objects across client-side wizard steps.
let stagedPhotos: StagedHotelPhoto[] = [];

export function getHotelDraft(): HotelWizardDraft {
  if (typeof window === 'undefined') return {};
  try {
    const raw = sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as HotelWizardDraft) : {};
  } catch {
    return {};
  }
}

export function saveHotelDraft(patch: HotelWizardDraft): HotelWizardDraft {
  const next = { ...getHotelDraft(), ...patch };
  if (typeof window !== 'undefined') {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify(next));
  }
  return next;
}

export function clearHotelDraft() {
  if (typeof window !== 'undefined') {
    sessionStorage.removeItem(DRAFT_KEY);
  }
  stagedPhotos = [];
}

export function getStagedHotelPhotos(): StagedHotelPhoto[] {
  return stagedPhotos;
}

export function setStagedHotelPhotos(photos: StagedHotelPhoto[]) {
  stagedPhotos = photos;
}

