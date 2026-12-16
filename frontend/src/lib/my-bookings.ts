"use client";

import axios from 'axios';
import { useCallback, useEffect, useState } from 'react';

import { getToken } from '@/lib/api';
import { fetchMyGuideBookings, type GuideBookingStatus, type TouristGuideBooking } from '@/lib/guides-api';
import { fetchMyRentalBookings, type TouristRentalBooking } from '@/lib/rentals-api';
import { formatLkr } from '@/lib/rental-pricing';

// The signed-in traveller's own tour guide and vehicle bookings, as stored in the database.

export type BookingStatus = GuideBookingStatus;
export type BookingGroup = 'Upcoming' | 'Past' | 'Cancelled';
export type BookingTone = 'blue' | 'amber' | 'green' | 'red';

export type MyBookingsState =
  | { status: 'loading' }
  | { status: 'signed-out' }
  | { status: 'error'; message: string }
  | { status: 'ready'; guide: TouristGuideBooking[]; rental: TouristRentalBooking[] };

export function useMyBookings() {
  const [state, setState] = useState<MyBookingsState>({ status: 'loading' });

  const load = useCallback(async () => {
    if (!getToken('tourist')) {
      setState({ status: 'signed-out' });
      return;
    }
    try {
      const [guide, rental] = await Promise.all([fetchMyGuideBookings(), fetchMyRentalBookings()]);
      setState({ status: 'ready', guide, rental });
    } catch (error) {
      if (axios.isAxiosError(error) && error.response?.status === 401) {
        setState({ status: 'signed-out' });
        return;
      }
      setState({ status: 'error', message: errorMessage(error, 'Could not load your bookings. Please try again.') });
    }
  }, []);

  useEffect(() => {
    // Loading starts after mount: the token lives in localStorage.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const setGuide = useCallback((guide: TouristGuideBooking[]) => {
    setState((current) => (current.status === 'ready' ? { ...current, guide } : current));
  }, []);

  const setRental = useCallback((rental: TouristRentalBooking[]) => {
    setState((current) => (current.status === 'ready' ? { ...current, rental } : current));
  }, []);

  return { state, reload: load, setGuide, setRental };
}

export function errorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError(error)) {
    const message = (error.response?.data as { message?: string | string[] } | undefined)?.message;
    if (Array.isArray(message)) return message[0] ?? fallback;
    if (message) return message;
    if (!error.response) return 'Cannot reach the server. Please check your connection and try again.';
  }
  return fallback;
}

// Today's date in Sri Lanka, as YYYY-MM-DD, to compare with booking dates.
export function todayKey() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo' }).format(new Date());
}

export function bookingGroup(status: BookingStatus, endDate: string, today = todayKey()): BookingGroup {
  if (status === 'CANCELLED' || status === 'DECLINED') return 'Cancelled';
  if (status === 'COMPLETED' || endDate < today) return 'Past';
  return 'Upcoming';
}

export const statusMeta: Record<BookingStatus, { label: string; tone: BookingTone }> = {
  PENDING: { label: 'Awaiting confirmation', tone: 'amber' },
  CONFIRMED: { label: 'Confirmed', tone: 'blue' },
  COMPLETED: { label: 'Completed', tone: 'green' },
  DECLINED: { label: 'Declined', tone: 'red' },
  CANCELLED: { label: 'Cancelled', tone: 'red' },
};

export const toneStyles: Record<BookingTone, string> = {
  blue: 'bg-[#ebf3ff] text-[#0b4fc5]',
  amber: 'bg-[#fff5dd] text-[#a56a00]',
  green: 'bg-[#e6f4ea] text-[#0f9d58]',
  red: 'bg-[#fdecea] text-[#d93025]',
};

export const canCancel = (status: BookingStatus) => status === 'PENDING' || status === 'CONFIRMED';

const dateFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

export function formatDateKey(key: string) {
  const date = new Date(`${key}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? key : dateFormat.format(date);
}

export function formatDateRange(start: string, end: string) {
  return start === end ? formatDateKey(start) : `${formatDateKey(start)} – ${formatDateKey(end)}`;
}

export function formatDateTime(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(date);
}

// Guide rates are set in US dollars, rental rates in rupees.
export const formatUsd = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(amount);

export const guideAmount = (amount: number | null) => (amount === null ? 'Price on request' : formatUsd(amount));
export const rentalAmount = (amount: number | null) => (amount === null ? 'Price on request' : formatLkr(amount));

// The checkout stores contact, meeting point and payment choice in the notes as "Label: value" lines.
export function parseBookingNotes(notes: string | null) {
  const fields: Record<string, string> = {};
  const rest: string[] = [];
  for (const line of (notes ?? '').split('\n')) {
    const match = /^(Contact|Meeting point|Pickup location|Payment|Licence|Notes):\s*(.*)$/i.exec(line.trim());
    if (match) fields[match[1].toLowerCase()] = match[2].trim();
    else if (line.trim()) rest.push(line.trim());
  }
  const note = [fields.notes, ...rest].filter(Boolean).join('\n');
  return {
    contact: fields.contact ?? null,
    meetingPoint: fields['meeting point'] ?? fields['pickup location'] ?? null,
    payment: fields.payment ?? null,
    note: note || null,
  };
}

// Detail pages are addressed as guide-<id> or rental-<id>.
export function parseBookingKey(key: string): { kind: 'guide' | 'rental'; id: number } | null {
  const match = /^(guide|rental)-(\d{1,9})$/.exec(key);
  return match ? { kind: match[1] as 'guide' | 'rental', id: Number(match[2]) } : null;
}
