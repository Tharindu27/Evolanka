'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import RouteView from '@/components/trip-plan/route-view';
import { getErrorMessage, getToken } from '@/lib/api';
import type { Place } from '@/lib/places';
import {
  clearDraft,
  createItinerary,
  fetchItinerary,
  fetchTowns,
  MAX_TRIP_DAYS,
  MAX_TRIP_PLACES,
  optimizeTrip,
  readDraft,
  readWorkingTrip,
  saveDraft,
  clearWorkingTrip,
  writeWorkingTrip,
  updateItinerary,
  type HotelChoices,
  type StartPoint,
  type Town,
  type TripInput,
  type TripPlan,
} from '@/lib/trip-planner-api';
import { usePlaces } from '@/lib/use-places';

type Initial = Omit<TripInput, 'start' | 'days'> & {
  days: number;
  start: StartPoint | null;
  timing?: 'exact' | 'flexible';
  editId?: number;
  plan?: TripPlan;
};

const cardClass = 'rounded-[1.5rem] border border-[#dfe8f4] bg-white shadow-[0_18px_50px_rgba(0,26,67,0.06)]';
const inputClass =
  'w-full rounded-xl border border-[#dfe7f5] bg-[#f3f6fc] px-4 py-3 text-sm text-[#001a43] outline-none transition placeholder:text-[#9aa3b5] focus:border-[#001a43]/30 focus:bg-white focus:ring-4 focus:ring-[#001a43]/5';
const labelClass = 'mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.06em] text-[#4e5568]';
const PAGE = 9;
const GPS_NAME = 'My current location';

// Local YYYY-MM-DD, so the earliest pickable date is today where the traveler is.
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const endDateOf = (start: string, days: number) => {
  const date = new Date(`${start}T00:00:00`);
  date.setDate(date.getDate() + days - 1);
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
};

// Sri Lanka's bounding box; a GPS fix outside it cannot start a route here.
const inSriLanka = ({ lat, lng }: { lat: number; lng: number }) => lat > 5.5 && lat < 10.2 && lng > 79.3 && lng < 82.2;

const blank: Initial = {
  name: '',
  days: 5,
  startDate: '',
  start: null,
  locationIds: [],
  hotelChoices: {},
};

function Step({ n, title, note, children }: { n: number; title: string; note?: string; children: React.ReactNode }) {
  return (
    <section className={`${cardClass} p-6 sm:p-7`}>
      <div className="flex items-start gap-4">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#001a43] text-sm font-black text-white">{n}</span>
        <div>
          <h2 className="text-xl font-black tracking-[-0.03em] text-[#001a43]">{title}</h2>
          {note ? <p className="mt-0.5 text-sm text-[#6d7280]">{note}</p> : null}
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function StartPicker({
  towns,
  value,
  onChange,
}: {
  towns: Town[];
  value: StartPoint | null;
  onChange: (start: StartPoint | null) => void;
}) {
  const airport = towns.find((town) => town.id === 'bia');
  const places = towns.filter((town) => town.kind !== 'airport').sort((a, b) => a.name.localeCompare(b.name));

  const [mode, setMode] = useState<'airport' | 'gps' | 'other' | null>(() => {
    if (!value) return null;
    if (value.name === airport?.name) return 'airport';
    return value.name === GPS_NAME ? 'gps' : 'other';
  });
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const needle = query.trim().toLowerCase();
  const matches = needle ? places.filter((town) => `${town.name} ${town.district}`.toLowerCase().includes(needle)) : places;

  const pick = (town: Town) => {
    onChange({ name: town.name, lat: town.lat, lng: town.lng });
    setQuery('');
    setOpen(false);
  };

  const chooseAirport = () => {
    setMode('airport');
    setGpsError('');
    if (airport) pick(airport);
  };

  const chooseOther = () => {
    setMode('other');
    setGpsError('');
    onChange(null);
    setOpen(true);
  };

  const useLocation = () => {
    setMode('gps');
    onChange(null);
    if (!navigator.geolocation) {
      setGpsError('Location is not available in this browser. Choose the airport or another town.');
      return;
    }
    setLocating(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        const point = { lat: coords.latitude, lng: coords.longitude };
        if (!inSriLanka(point)) {
          setGpsError('You seem to be outside Sri Lanka. Choose the airport or another town instead.');
          return;
        }
        onChange({ name: GPS_NAME, lat: Number(point.lat.toFixed(5)), lng: Number(point.lng.toFixed(5)) });
      },
      () => {
        setLocating(false);
        setGpsError('Could not get your location. Allow location access, or choose the airport or another town.');
      },
      { timeout: 10_000 },
    );
  };

  const options = [
    { id: 'airport', icon: '✈', title: 'Airport', note: 'Bandaranaike International (BIA), Katunayake', onClick: chooseAirport },
    {
      id: 'gps',
      icon: '◎',
      title: 'Use my current location',
      note: locating ? 'Finding you…' : 'Start from where you are now',
      onClick: useLocation,
    },
    { id: 'other', icon: '⌕', title: 'Other', note: 'Search any town in Sri Lanka', onClick: chooseOther },
  ] as const;

  return (
    <div>
      <div className="grid gap-3 md:grid-cols-3" role="radiogroup" aria-label="Journey start">
        {options.map((option) => {
          const active = mode === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={option.onClick}
              className={[
                'flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition',
                active ? 'border-[#001a43] bg-[#f3f6fc] ring-1 ring-[#001a43]' : 'border-[#dfe7f5] bg-white hover:bg-[#f8fafd]',
              ].join(' ')}
            >
              <span
                className={[
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg',
                  active ? 'bg-[#001a43] text-white' : 'bg-[#eef3fb] text-[#001a43]',
                ].join(' ')}
                aria-hidden="true"
              >
                {option.icon}
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-bold text-[#001a43]">{option.title}</span>
                <span className="block text-xs text-[#6d7280]">{option.note}</span>
              </span>
            </button>
          );
        })}
      </div>

      {mode === 'other' ? (
        <div className="relative mt-4">
          <label htmlFor="start-town" className={labelClass}>
            Starting town
          </label>
          <input
            id="start-town"
            value={open ? query : (value?.name ?? query)}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            placeholder="Search a town, e.g. Kandy, Ella, Jaffna"
            autoComplete="off"
            className={inputClass}
          />
          {open ? (
            <ul className="absolute inset-x-0 top-full z-20 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-[#dfe8f4] bg-white p-1.5 shadow-[0_20px_50px_rgba(0,26,67,0.14)]">
              {matches.length ? (
                matches.map((town) => (
                  <li key={town.id}>
                    <button
                      type="button"
                      // Before the input's blur closes the list.
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => pick(town)}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition hover:bg-[#f4f8ff]"
                    >
                      <span className="font-semibold text-[#001a43]">{town.name}</span>
                      <span className="text-xs text-[#6d7280]">{town.district} District</span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="px-3 py-4 text-center text-sm text-[#6d7280]">No town matches “{query.trim()}”.</li>
              )}
            </ul>
          ) : null}
        </div>
      ) : null}

      {gpsError ? <p className="mt-3 text-xs font-semibold text-[#c4161c]">{gpsError}</p> : null}

      {value ? (
        <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#dfe8f4] bg-[#f8fafd] px-5 py-3.5">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[#0b6b3a]" aria-hidden="true" />
          <div>
            <p className="text-sm font-black text-[#001a43]">Starting from {value.name}</p>
            <p className="text-xs text-[#6d7280]">
              {value.lat.toFixed(4)}° N, {value.lng.toFixed(4)}° E
            </p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const areaOf = (place: Place) => [...new Set([place.city, place.district].filter(Boolean))].join(' · ') || 'Sri Lanka';

function PlacePicker({ places, selected, onToggle }: { places: Place[]; selected: number[]; onToggle: (id: number) => void }) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  const routable = places.filter((place) => place.coordinates);
  const needle = query.trim().toLowerCase();
  // Nothing is listed until the traveler searches.
  const results = routable.filter((place) => {
    if (!needle) return false;
    return [place.name, place.city, place.district, ...place.categories.map((item) => item.name)].join(' ').toLowerCase().includes(needle);
  });
  const chosen = selected.flatMap((id) => routable.filter((place) => Number(place.id) === id));
  const full = selected.length >= MAX_TRIP_PLACES;

  const addButton = (place: Place) => {
    const isSelected = selected.includes(Number(place.id));
    return (
      <button
        type="button"
        onClick={() => onToggle(Number(place.id))}
        disabled={!isSelected && full}
        aria-pressed={isSelected}
        className={[
          'rounded-full px-3.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
          isSelected ? 'bg-[#e8f5ee] text-[#0b6b3a]' : 'bg-[#001a43] text-white hover:bg-[#0b2a5c]',
        ].join(' ')}
      >
        {isSelected ? '✓ Added' : '+ Add'}
      </button>
    );
  };

  return (
    <div>
      <div className="relative">
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9aa3b5]"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
          aria-hidden="true"
        >
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setShown(PAGE);
          }}
          placeholder="Search places by name, town or type, e.g. Sigiriya, beach, Kandy"
          aria-label="Search places"
          className={`${inputClass} pl-11`}
        />
      </div>

      {needle ? (
        <p className="mt-4 text-xs text-[#6d7280]">
          {results.length} place{results.length === 1 ? '' : 's'} found for “{query.trim()}”
        </p>
      ) : (
        <p className="mt-3 text-xs text-[#6d7280]">Type a place, town or type of trip to see matching places.</p>
      )}

      {!needle ? null : results.length === 0 ? (
        <p className="mt-3 rounded-2xl bg-[#f3f6fc] px-4 py-8 text-center text-sm text-[#6d7280]">No places match your search.</p>
      ) : (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {results.slice(0, shown).map((place) => {
            const isSelected = selected.includes(Number(place.id));
            return (
              <article
                key={place.id}
                className={[
                  'overflow-hidden rounded-2xl border bg-white transition',
                  isSelected ? 'border-[#0b6b3a] ring-1 ring-[#0b6b3a]' : 'border-[#dfe8f4] hover:shadow-[0_14px_34px_rgba(0,26,67,0.1)]',
                ].join(' ')}
              >
                <Link href={`/locations/place/${place.id}`} className="block w-full text-left" aria-label={`View ${place.name}`}>
                  <img src={place.image} alt="" className="h-32 w-full object-cover" />
                </Link>
                <div className="px-3.5 pb-3.5 pt-3">
                  <p className="truncate text-sm font-black text-[#001a43]">{place.name}</p>
                  <p className="truncate text-xs text-[#6d7280]">
                    {areaOf(place)}
                    {place.categories[0] ? ` · ${place.categories[0].name}` : ''}
                  </p>
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <Link
                      href={`/locations/place/${place.id}`}
                      className="rounded-full border border-[#dfe7f5] px-3.5 py-1.5 text-xs font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
                    >
                      View
                    </Link>
                    {addButton(place)}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {results.length > shown ? (
        <div className="mt-4 text-center">
          <button
            type="button"
            onClick={() => setShown((count) => count + PAGE)}
            className="rounded-full border border-[#dfe7f5] bg-white px-5 py-2 text-xs font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
          >
            Show more places ({results.length - shown})
          </button>
        </div>
      ) : null}

      <div className="mt-7 rounded-2xl border border-[#dfe8f4] bg-[#f8fafd] p-5">
        <div className="flex items-baseline justify-between gap-3">
          <h3 className="text-base font-black tracking-[-0.02em] text-[#001a43]">Your places ({chosen.length})</h3>
          <p className="text-xs text-[#6d7280]">In the order you added them. The route sorts them for you.</p>
        </div>

        {chosen.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-[#c9d5ea] bg-white px-4 py-6 text-center text-sm text-[#6d7280]">
            No places added yet. Search above and tap <span className="font-semibold text-[#001a43]">+ Add</span>.
          </p>
        ) : (
          <ol className="mt-3 space-y-2.5">
            {chosen.map((place, index) => (
              <li key={place.id} className="flex items-center gap-3 rounded-xl border border-[#e6ecf5] bg-white p-2.5">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#001a43] text-xs font-black text-white">
                  {index + 1}
                </span>
                <Link href={`/locations/place/${place.id}`} className="shrink-0" aria-label={`View ${place.name}`}>
                  <img src={place.image} alt="" className="h-12 w-12 rounded-lg object-cover" />
                </Link>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-[#001a43]">{place.name}</p>
                  <p className="truncate text-xs text-[#6d7280]">{areaOf(place)}</p>
                </div>
                <Link
                  href={`/locations/place/${place.id}`}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#0d4abe] hover:bg-[#eef3fb]"
                >
                  View
                </Link>
                <button
                  type="button"
                  onClick={() => onToggle(Number(place.id))}
                  aria-label={`Remove ${place.name}`}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#c4161c] hover:bg-[#fff1f1]"
                >
                  Remove
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
    </div>
  );
}

function PlannerForm({ places, towns, initial }: { places: Place[]; towns: Town[]; initial: Initial }) {
  const router = useRouter();
  const known = new Set(places.map((place) => Number(place.id)));

  const [name, setName] = useState(initial.name);
  const [days, setDays] = useState(initial.days);
  const [timing, setTiming] = useState<'exact' | 'flexible'>(initial.timing ?? (initial.startDate ? 'exact' : 'flexible'));
  const [startDate, setStartDate] = useState(initial.startDate ?? '');
  const tripDate = timing === 'exact' ? startDate : '';
  const [start, setStart] = useState<StartPoint | null>(initial.start);
  const [selected, setSelected] = useState<number[]>(() => initial.locationIds.filter((id) => known.has(id)));
  const [hotelChoices, setHotelChoices] = useState<HotelChoices>(initial.hotelChoices);
  const [plan, setPlan] = useState<TripPlan | null>(initial.plan ?? null);
  const [view, setView] = useState<'plan' | 'route'>(initial.plan ? 'route' : 'plan');
  const [busy, setBusy] = useState<'optimize' | 'save' | null>(null);
  const [error, setError] = useState('');

  // Kept so the plan survives a visit to a place page and back.
  useEffect(() => {
    writeWorkingTrip({ name, timing, days, startDate, start, locationIds: selected, hotelChoices, editId: initial.editId });
  }, [name, timing, days, startDate, start, selected, hotelChoices, initial.editId]);

  const hasProgress = Boolean(name.trim() || start || selected.length);
  const startOver = () => {
    if (!window.confirm('Clear this plan and start again?')) return;
    setName('');
    setTiming('flexible');
    setDays(5);
    setStartDate('');
    setStart(null);
    setSelected([]);
    setHotelChoices({});
    setPlan(null);
    setError('');
  };

  const missing = [
    name.trim().length < 2 ? 'a trip name' : null,
    timing === 'exact' && !startDate ? 'a start date' : null,
    start ? null : 'a starting point',
    selected.length ? null : 'at least one place',
  ].filter(Boolean);

  const toggle = (id: number) =>
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));

  const tripDays = timing === 'exact' ? days : undefined;

  const input = (): TripInput => ({
    name: name.trim(),
    days: tripDays,
    startDate: tripDate,
    start: start!,
    locationIds: selected,
    hotelChoices,
  });

  const optimize = async () => {
    if (missing.length) return;
    setBusy('optimize');
    setError('');
    try {
      const next = await optimizeTrip({
        start: start!,
        locationIds: selected,
        days: tripDays,
      });
      // Keep a stay only if the same cluster still offers it.
      setHotelChoices((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([index, hotelId]) => next.clusters[Number(index)]?.hotels.some((hotel) => hotel.id === hotelId)),
        ),
      );
      setPlan(next);
      setView('route');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (caught) {
      setError(getErrorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const save = async () => {
    if (!getToken('tourist')) {
      saveDraft({ ...input(), editId: initial.editId });
      router.push(`/auth/login?next=${encodeURIComponent('/trip-plan?resume=1')}`);
      return;
    }
    setBusy('save');
    setError('');
    try {
      const saved = initial.editId ? await updateItinerary(initial.editId, input()) : await createItinerary(input());
      clearDraft();
      clearWorkingTrip();
      router.push(`/customer/profile/itinerary/${saved.id}`);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setBusy(null);
    }
  };

  const chooseHotel = (clusterIndex: number, hotelId: string | null) =>
    setHotelChoices((current) => {
      const next = { ...current };
      if (hotelId) next[clusterIndex] = hotelId;
      else delete next[clusterIndex];
      return next;
    });

  const daysField = (
    <div>
      <p className={labelClass}>Number of days</p>
      <div className="flex items-center rounded-xl border border-[#dfe7f5] bg-[#f3f6fc]">
        <button
          type="button"
          aria-label="Fewer days"
          onClick={() => setDays((value) => Math.max(1, value - 1))}
          className="h-[46px] w-11 text-lg font-bold text-[#001a43] disabled:opacity-40"
          disabled={days <= 1}
        >
          −
        </button>
        <input
          aria-label="Number of days"
          type="number"
          min={1}
          max={MAX_TRIP_DAYS}
          value={days}
          onChange={(event) => setDays(Math.min(MAX_TRIP_DAYS, Math.max(1, Number(event.target.value) || 1)))}
          className="w-12 bg-transparent text-center text-base font-black text-[#001a43] outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        <button
          type="button"
          aria-label="More days"
          onClick={() => setDays((value) => Math.min(MAX_TRIP_DAYS, value + 1))}
          className="h-[46px] w-11 text-lg font-bold text-[#001a43] disabled:opacity-40"
          disabled={days >= MAX_TRIP_DAYS}
        >
          +
        </button>
      </div>
    </div>
  );

  const errorBox = error ? (
    <p className="mt-4 rounded-xl border border-[#f5c2c4] bg-[#fff1f1] px-4 py-3 text-sm font-semibold text-[#b3141a]">{error}</p>
  ) : null;

  if (view === 'route' && plan) {
    const saveButton = (
      <button
        type="button"
        onClick={save}
        disabled={busy !== null}
        className="btn-primary inline-flex items-center justify-center gap-2 rounded-full px-7 py-3 text-sm font-bold text-white shadow-[0_18px_42px_rgba(0,26,67,0.2)] transition hover:text-white disabled:opacity-60"
      >
        {busy === 'save' ? 'Saving…' : initial.editId ? 'Save changes' : 'Save itinerary'}
      </button>
    );

    return (
      <div>
        <span className="inline-flex rounded-full border border-[#dfe8f4] bg-white px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.16em] text-[#a28116]">
          Optimized route
        </span>
        <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-4xl font-black tracking-[-0.06em] text-[#001a43] md:text-5xl">{name.trim()}</h1>
            <p className="mt-3 max-w-xl text-base text-[#48566d]">
              The shortest order through your places, grouped into clusters you can explore from one base.
            </p>
          </div>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setView('plan')}
              className="rounded-full border border-[#dfe7f5] bg-white px-5 py-3 text-sm font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
            >
              Back to edit
            </button>
            {saveButton}
          </div>
        </div>
        {errorBox}

        <div className="mt-8">
          <RouteView plan={plan} startDate={tripDate} hotelChoices={hotelChoices} onChooseHotel={chooseHotel} />
        </div>

        <div className="mt-6 flex flex-col items-center gap-3 border-t border-[#dfe8f4] pt-8">
          {saveButton}
          <p className="text-xs text-[#6d7280]">
            {getToken('tourist')
              ? 'Saved to My Itinerary in your EVOLANKA account.'
              : 'You will be asked to sign in first. Your plan is kept.'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="pb-28">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-4xl font-black tracking-[-0.06em] text-[#001a43] md:text-5xl">
          {initial.editId ? 'Edit Your Itinerary' : 'Plan Your Sri Lanka Trip'}
        </h1>
        {hasProgress && !initial.editId ? (
          <button
            type="button"
            onClick={startOver}
            className="mt-2 rounded-full border border-[#dfe7f5] bg-white px-4 py-2 text-xs font-semibold text-[#4e5568] transition hover:text-[#c4161c]"
          >
            Start over
          </button>
        ) : null}
      </div>
      <p className="mt-3 text-base text-[#48566d]">
        Pick the places you want to see in any order. We build the shortest route, the clusters to stay in and the stays nearby.
      </p>

      <div className="mt-8 space-y-6">
        <Step n={1} title="Trip details">
          <div>
            <label htmlFor="trip-name" className={labelClass}>
              Itinerary name
            </label>
            <input
              id="trip-name"
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              placeholder="e.g. Southern Coast Escape"
              className={inputClass}
            />
          </div>

          <div className="mt-5">
            <p className={labelClass}>Trip dates</p>
            <div className="inline-flex rounded-full border border-[#dfe7f5] bg-[#f3f6fc] p-1" role="radiogroup" aria-label="Trip dates">
              {(
                [
                  ['exact', 'Exact dates'],
                  ['flexible', 'Flexible'],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={timing === value}
                  onClick={() => setTiming(value)}
                  className={[
                    'rounded-full px-5 py-2 text-sm font-semibold transition',
                    timing === value ? 'bg-[#001a43] text-white shadow-sm' : 'text-[#4e5568] hover:text-[#001a43]',
                  ].join(' ')}
                >
                  {label}
                </button>
              ))}
            </div>

            {timing === 'exact' ? (
              <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_auto_1fr] md:max-w-3xl">
                <div>
                  <label htmlFor="start-date" className={labelClass}>
                    Start date
                  </label>
                  <input
                    id="start-date"
                    type="date"
                    min={today()}
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                    className={inputClass}
                  />
                </div>
                {daysField}
                <div>
                  <p className={labelClass}>End date</p>
                  <p className="flex h-[46px] items-center rounded-xl border border-dashed border-[#dfe7f5] px-4 text-sm font-semibold text-[#001a43]">
                    {startDate ? endDateOf(startDate, days) : <span className="font-normal text-[#9aa3b5]">Pick a start date</span>}
                  </p>
                </div>
              </div>
            ) : (
              <p className="mt-4 rounded-xl bg-[#f3f6fc] px-4 py-3 text-sm text-[#566277]">
                No fixed dates. We work out how many days your places need and lay the plan out as Day 1, Day 2 and so on.
              </p>
            )}
          </div>
        </Step>

        <Step n={2} title="Where does your journey start?" note="Your arrival airport, the town you are in, or your live location.">
          <StartPicker towns={towns} value={start} onChange={setStart} />
        </Step>

        <Step n={3} title="Places you want to visit" note="Select as many as you like, in any order. The route is worked out for you.">
          <PlacePicker places={places} selected={selected} onToggle={toggle} />
        </Step>
      </div>

      {errorBox}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dfe8f4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-6 py-3.5 md:px-12">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-[#6d7280]">
              <span className="font-bold text-[#001a43]">
                {selected.length} place{selected.length === 1 ? '' : 's'}
              </span>{' '}
              · {tripDays ? `${tripDays} day${tripDays === 1 ? '' : 's'}` : 'flexible days'}
              {start ? ` · from ${start.name}` : ''}
              {missing.length ? ` · add ${missing.join(', ')}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={optimize}
            disabled={missing.length > 0 || busy !== null}
            className="btn-primary shrink-0 rounded-full px-7 py-3 text-sm font-bold text-white shadow-[0_18px_42px_rgba(0,26,67,0.2)] transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === 'optimize' ? 'Optimizing…' : 'Optimize Route'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function TripPlanner({ editId, resume }: { editId?: string; resume?: boolean }) {
  const { places, failed } = usePlaces();
  const [setup, setSetup] = useState<{
    towns: Town[];
    initial: Initial;
  } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const draft = resume ? readDraft() : null;
    const load = async (): Promise<{ towns: Town[]; initial: Initial }> => {
      const towns = await fetchTowns();
      // Back from sign-in with an unsaved plan: show its route again, ready to save.
      if (draft) {
        const plan = await optimizeTrip({
          start: draft.start,
          locationIds: draft.locationIds,
          days: draft.days,
        });
        return { towns, initial: { ...draft, days: draft.days ?? plan.days, plan } };
      }
      // Back from a place page: carry on with the plan in progress.
      const working = readWorkingTrip();
      if (working && working.editId === (editId ? Number(editId) : undefined)) return { towns, initial: working };
      if (!editId) return { towns, initial: blank };
      if (!getToken('tourist')) throw new Error('Sign in to edit this itinerary.');
      const saved = await fetchItinerary(editId);
      return {
        towns,
        initial: {
          editId: saved.id,
          name: saved.name,
          days: saved.days,
          startDate: saved.startDate ?? '',
          start: saved.start,
          locationIds: saved.locationIds,
          hotelChoices: saved.hotelChoices,
        },
      };
    };
    load()
      .then((result) => alive && setSetup(result))
      .catch(
        (caught: unknown) =>
          alive && setError(caught instanceof Error && !('isAxiosError' in caught) ? caught.message : getErrorMessage(caught)),
      );
    return () => {
      alive = false;
    };
  }, [editId, resume]);

  if (failed || error) {
    return <p className="py-20 text-center text-sm text-[#6d7280]">{error || 'Could not load locations. Please try again shortly.'}</p>;
  }
  if (!places || !setup) return <p className="py-20 text-center text-sm text-[#6d7280]">Loading planner…</p>;
  return <PlannerForm places={places} towns={setup.towns} initial={setup.initial} />;
}
