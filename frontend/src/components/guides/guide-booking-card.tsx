'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

import { AUTH_CHANGE_EVENT, getToken } from '@/lib/api';
import { fetchGuideUnavailableDates, guideWorksOn } from '@/lib/guides-api';

type GuideBookingCardProps = {
  guideId: number;
  guideName: string;
  pricePerDay: number | null;
  availability: string[];
  advanceBookingDays: number;
};

const weekdays = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const maxDays = 7;
const maxGuests = 10;

const pad = (value: number) => String(value).padStart(2, '0');
const dateKey = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
const addDays = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);

function startOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function formatDate(date: Date) {
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
}

export default function GuideBookingCard({ guideId, guideName, pricePerDay, availability, advanceBookingDays }: GuideBookingCardProps) {
  const router = useRouter();
  const firstName = guideName.split(' ')[0];
  const [today] = useState(() => startOfDay(new Date()));
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [days, setDays] = useState(1);
  const [guests, setGuests] = useState(2);
  const [unavailable, setUnavailable] = useState<Set<string>>(new Set());
  const [signedIn, setSignedIn] = useState(false);

  const earliest = addDays(today, advanceBookingDays);

  const loadUnavailable = useCallback(async () => {
    try {
      setUnavailable(new Set(await fetchGuideUnavailableDates(guideId)));
    } catch {
      // The server still rejects a clash, so the calendar can stay usable without this list.
    }
  }, [guideId]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadUnavailable();
      setSignedIn(Boolean(getToken('tourist')));
    }, 0);
    const onAuthChange = () => setSignedIn(Boolean(getToken('tourist')));
    window.addEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(AUTH_CHANGE_EVENT, onAuthChange);
    };
  }, [loadUnavailable]);

  const dayState = (date: Date) => {
    if (date < earliest) return 'closed';
    if (unavailable.has(dateKey(date))) return 'booked';
    if (!guideWorksOn(availability, date)) return 'closed';
    return 'open';
  };

  const rangeDates = selectedDate ? Array.from({ length: days }, (_, index) => addDays(selectedDate, index)) : [];
  const rangeClash = rangeDates.find((date) => dayState(date) !== 'open');
  const rangeKeys = new Set(rangeDates.map(dateKey));
  const total = pricePerDay === null ? null : pricePerDay * days;

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const leadingBlanks = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const canGoBack = year > today.getFullYear() || (year === today.getFullYear() && month > today.getMonth());

  const changeMonth = (offset: number) => setVisibleMonth(new Date(year, month + offset, 1));

  // Booking continues on the checkout pages: traveler details, then payment.
  function submit() {
    if (!selectedDate) return;
    const checkoutHref = `/tour-guides/${guideId}/checkout?start=${dateKey(selectedDate)}&days=${days}&guests=${guests}`;
    if (!signedIn) {
      router.push(`/auth/login?next=${encodeURIComponent(checkoutHref)}`);
      return;
    }
    router.push(checkoutHref);
  }

  const buttonLabel = !selectedDate
    ? 'Select a date to book'
    : rangeClash
      ? 'Some of these dates are unavailable'
      : signedIn
        ? `Book ${firstName} now`
        : 'Sign in to book';

  return (
    <>
      <div className="guide-booking-sticky">
      <div className="tour-guide-booking-card">
        <div className="mb-5 flex items-end justify-between">
          <div>
            {pricePerDay === null ? (
              <span className="text-xl font-black text-[#001a43]">Price on request</span>
            ) : (
              <>
                <span className="text-3xl font-black text-[#001a43]">${pricePerDay}</span>
                <span className="ml-1 text-sm font-semibold text-[#59637a]">/ day</span>
              </>
            )}
          </div>
          <span className="rounded-full bg-[#fff7dc] px-3 py-1 text-xs font-bold text-[#735600]">✓ Professional</span>
        </div>

        <div className="space-y-5">
          <div>
            <span className="tour-guides-filter-label">Select date</span>
            <div className="rounded-xl border border-[#d6dcef] bg-[#fbfcff] p-3">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-sm font-bold text-[#001a43]">
                  {visibleMonth.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}
                </span>
                <div className="flex gap-1">
                  <button type="button" className="guide-calendar-nav" onClick={() => changeMonth(-1)} disabled={!canGoBack} aria-label="Previous month">
                    ‹
                  </button>
                  <button type="button" className="guide-calendar-nav" onClick={() => changeMonth(1)} aria-label="Next month">
                    ›
                  </button>
                </div>
              </div>
              <div className="mb-2 grid grid-cols-7 gap-1 text-center text-xs font-bold text-[#78839a]">
                {weekdays.map((day, index) => (
                  <span key={`${day}-${index}`}>{day}</span>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1 text-center">
                {Array.from({ length: leadingBlanks }, (_, index) => (
                  <span key={`blank-${index}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, index) => {
                  const date = new Date(year, month, index + 1);
                  const state = dayState(date);
                  const isSelected = selectedDate?.getTime() === date.getTime();
                  const classes = ['tour-guide-calendar-day', state === 'booked' ? 'is-booked' : '', rangeKeys.has(dateKey(date)) && !isSelected ? 'is-in-range' : '']
                    .filter(Boolean)
                    .join(' ');

                  return (
                    <button
                      key={index}
                      type="button"
                      className={classes}
                      disabled={state !== 'open'}
                      aria-pressed={isSelected}
                      aria-label={`${formatDate(date)}${state === 'booked' ? ', already booked' : state === 'closed' ? ', not available' : ''}`}
                      title={state === 'booked' ? 'Already booked' : undefined}
                      onClick={() => {
                        setSelectedDate(date);
                      }}
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              <div className="guide-booking-legend">
                <span><i />Booked</span>
                <span>Greyed dates are outside this guide&apos;s working days</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="block">
              <span className="tour-guides-filter-label">Number of days</span>
              <select className="tour-guides-control" value={days} onChange={(event) => setDays(Number(event.target.value))}>
                {Array.from({ length: maxDays }, (_, index) => (
                  <option key={index + 1} value={index + 1}>{index + 1} {index === 0 ? 'day' : 'days'}</option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="tour-guides-filter-label">Guests</span>
              <select className="tour-guides-control" value={guests} onChange={(event) => setGuests(Number(event.target.value))}>
                {Array.from({ length: maxGuests }, (_, index) => (
                  <option key={index + 1} value={index + 1}>{index + 1} {index === 0 ? 'Guest' : 'Guests'}</option>
                ))}
              </select>
            </label>
          </div>

          {selectedDate && !rangeClash ? (
            <p className="rounded-xl bg-[#edf3ff] px-3 py-2 text-xs font-bold text-[#001a43]">
              {formatDate(selectedDate)}{days > 1 ? ` – ${formatDate(rangeDates[rangeDates.length - 1])}` : ''}
              {total !== null ? ` · Estimated total $${total}` : ' · Price agreed with the guide'}
            </p>
          ) : null}

          <button
            type="button"
            className="btn-secondary w-full rounded-xl px-6 py-3.5 text-sm font-bold shadow-[0_10px_24px_rgba(176,141,31,0.3)] transition-transform active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
            disabled={!selectedDate || Boolean(rangeClash)}
            onClick={submit}
          >
            {buttonLabel}
          </button>

          <p className="border-t border-[#e4e9f3] pt-4 text-center text-xs font-semibold text-[#78839a]">
            Free cancellation up to 48h before arrival
          </p>
        </div>
      </div>

      <div className="mt-5 flex items-center gap-4 rounded-3xl border border-white/60 bg-white/80 p-4 shadow-[0_14px_38px_rgba(0,26,67,0.08)] backdrop-blur-md">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#edf3ff] text-lg font-black text-[#001a43]">✓</div>
        <div>
          <h4 className="text-sm font-extrabold text-[#001a43]">EVOLANKA Verified</h4>
          <p className="text-xs font-semibold text-[#59637a]">Identity and license verified</p>
        </div>
      </div>
      </div>

    </>
  );
}
