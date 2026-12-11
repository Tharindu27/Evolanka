import axios from 'axios';

import { fetchPublicTourGuide } from '@/lib/guides-api';
import { getRentalDays, isDateKey } from '@/lib/rental-pricing';

// Reads and checks the booking choices the checkout pages carry in their URL.

export type SearchParams = Record<string, string | string[] | undefined>;

export type GuideTrip = { start: string; days: number; guests: number };
export type RentalTrip = { pickup: string; returnDate: string; days: number };

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value);

function intBetween(value: string | undefined, min: number, max: number) {
  if (!value || !/^\d+$/.test(value)) return null;
  const number = Number(value);
  return number >= min && number <= max ? number : null;
}

export const MAX_DAYS_AHEAD = 365;
export const MAX_RENTAL_DAYS = 90;

// Today in Sri Lanka, as YYYY-MM-DD, so the server judges dates the way travelers see them.
export function todayKey(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// A real calendar date (rejects e.g. 2026-02-31) that is not in the past and not too far ahead.
export function isBookableDate(key: string, today = todayKey()) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  const real = date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  return real && key >= today && key <= addDaysToKey(today, MAX_DAYS_AHEAD);
}

export function parseGuideTrip(params: SearchParams): GuideTrip | null {
  const start = first(params.start);
  const days = intBetween(first(params.days), 1, 7);
  const guests = intBetween(first(params.guests), 1, 10);
  return isDateKey(start) && isBookableDate(start) && days && guests ? { start, days, guests } : null;
}

// Booking references are short codes such as 'TG-2026-0001'.
export function parseReference(params: SearchParams) {
  const ref = first(params.ref);
  return ref && /^[A-Za-z0-9-]{4,40}$/.test(ref) ? ref : null;
}

export const guideTripQuery = (trip: GuideTrip) => `start=${trip.start}&days=${trip.days}&guests=${trip.guests}`;

export function parseRentalTrip(params: SearchParams): RentalTrip | null {
  const pickup = first(params.pickup);
  const returnDate = first(params.return);
  if (!isDateKey(pickup) || !isDateKey(returnDate) || !isBookableDate(pickup) || !isBookableDate(returnDate, pickup)) return null;
  const days = getRentalDays(pickup, returnDate);
  return days > 0 && days <= MAX_RENTAL_DAYS ? { pickup, returnDate, days } : null;
}

export const rentalTripQuery = (trip: RentalTrip) => `pickup=${trip.pickup}&return=${trip.returnDate}`;

export async function loadPublicGuide(guideId: string) {
  if (!/^\d+$/.test(guideId)) return null;
  try {
    return await fetchPublicTourGuide(guideId);
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) return null;
    throw error;
  }
}

const dateFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

export function formatTripDate(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return dateFormat.format(new Date(year, month - 1, day));
}

export function addDaysToKey(key: string, days: number) {
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
