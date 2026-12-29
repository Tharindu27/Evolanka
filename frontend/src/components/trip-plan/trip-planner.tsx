'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import RouteView from '@/components/trip-plan/route-view';
import { getErrorMessage, getToken } from '@/lib/api';
import type { Place } from '@/lib/places';
import {
  clearDraft,
  clearWorkingTrip,
  createItinerary,
  fetchItinerary,
  fetchTowns,
  MAX_TRIP_DAYS,
  MAX_TRIP_PLACES,
  optimizeTrip,
  readDraft,
  readWorkingTrip,
  saveDraft,
  updateItinerary,
  writeWorkingTrip,
  type CountMode,
  type EndMode,
  type HotelChoices,
  type StartPoint,
  type Town,
  type TripInput,
  type TripPlan,
} from '@/lib/trip-planner-api';
import { usePlaces } from '@/lib/use-places';
import { fetchWishlist } from '@/lib/wishlist-api';

import { CategoryPicker, ChosenPlaces, TownRoutePicker } from './place-pickers';
import { EndPicker, labelClass, inputClass, StartPicker } from './point-pickers';
import { RegionSuggester } from './region-suggester';

type Initial = {
  name: string;
  days: number;
  startDate: string;
  start: StartPoint | null;
  endMode: EndMode;
  end: StartPoint | null;
  countMode: CountMode;
  locationIds: number[];
  skipped?: number[];
  hotelChoices: HotelChoices;
  timing?: 'exact' | 'flexible';
  editId?: number;
  plan?: TripPlan;
  // Set when the trip starts from the traveler's wishlist: how many locations were saved there.
  wishlistCount?: number;
};

const cardClass = 'rounded-[1.5rem] border border-[#dfe8f4] bg-white shadow-[0_18px_50px_rgba(0,26,67,0.06)]';

// Local YYYY-MM-DD, so the earliest pickable date is today where the traveler is.
const today = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

const endDateOf = (start: string, days: number) => {
  const date = new Date(`${start}T00:00:00`);
  date.setDate(date.getDate() + days - 1);
  return date.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' });
};

const samePoint = (a: StartPoint | null | undefined, b: StartPoint | null | undefined) =>
  Boolean(a && b && a.name === b.name && a.lat === b.lat && a.lng === b.lng);

// Saved trips keep the end point itself; the form works with "same as start", "other" or "none".
const endModeOf = (start: StartPoint | null, end: StartPoint | null | undefined): EndMode =>
  !end ? 'none' : samePoint(start, end) ? 'same' : 'other';

const blank: Initial = {
  name: '',
  days: 5,
  startDate: '',
  start: null,
  endMode: 'same',
  end: null,
  countMode: 'travel',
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

function PlannerForm({ places, towns, initial }: { places: Place[]; towns: Town[]; initial: Initial }) {
  const router = useRouter();
  const known = new Set(places.map((place) => Number(place.id)));

  const [name, setName] = useState(initial.name);
  const [days, setDays] = useState(initial.days);
  const [timing, setTiming] = useState<'exact' | 'flexible'>(initial.timing ?? (initial.startDate ? 'exact' : 'flexible'));
  const [startDate, setStartDate] = useState(initial.startDate ?? '');
  const tripDate = timing === 'exact' ? startDate : '';
  // Every day counts, from departure to return.
  const countMode: CountMode = 'travel';
  const [start, setStart] = useState<StartPoint | null>(initial.start);
  const [endMode, setEndMode] = useState<EndMode>(initial.endMode);
  const [endPoint, setEndPoint] = useState<StartPoint | null>(initial.end);
  const end = endMode === 'same' ? start : endMode === 'other' ? endPoint : null;
  // A wishlist can hold places without a map position yet; the planner cannot route to those.
  const mapped = new Set(places.filter((place) => place.coordinates).map((place) => Number(place.id)));
  const [selected, setSelected] = useState<number[]>(() =>
    initial.locationIds.filter((id) => known.has(id) && (initial.wishlistCount === undefined || mapped.has(id))).slice(0, MAX_TRIP_PLACES),
  );
  // Places left out for now to see the trip without them. They stay in the list and can come back.
  const [skipped, setSkipped] = useState<number[]>(() => (initial.skipped ?? []).filter((id) => known.has(id)));
  const active = selected.filter((id) => !skipped.includes(id));
  const [method, setMethod] = useState<'suggest' | 'category' | 'map'>(initial.locationIds.length ? 'category' : 'suggest');
  const [routeTowns, setRouteTowns] = useState<string[]>([]);
  const [hotelChoices, setHotelChoices] = useState<HotelChoices>(initial.hotelChoices);
  const [plan, setPlan] = useState<TripPlan | null>(initial.plan ?? null);
  const [view, setView] = useState<'plan' | 'route'>(initial.plan ? 'route' : 'plan');
  const [busy, setBusy] = useState<'optimize' | 'save' | null>(null);
  const [error, setError] = useState('');

  // Kept so the plan survives a visit to a place page and back.
  useEffect(() => {
    writeWorkingTrip({
      name,
      timing,
      days,
      startDate,
      start,
      endMode,
      end: endPoint,
      countMode,
      locationIds: selected,
      skipped,
      hotelChoices,
      editId: initial.editId,
    });
  }, [name, timing, days, startDate, start, endMode, endPoint, countMode, selected, skipped, hotelChoices, initial.editId]);

  const hasProgress = Boolean(name.trim() || start || selected.length);
  const startOver = () => {
    if (!window.confirm('Clear this plan and start again?')) return;
    setName('');
    setTiming('flexible');
    setDays(5);
    setStartDate('');
    setStart(null);
    setEndMode('same');
    setEndPoint(null);
    setSelected([]);
    setSkipped([]);
    setRouteTowns([]);
    setHotelChoices({});
    setPlan(null);
    setError('');
  };

  const missing = [
    name.trim().length < 2 ? 'a trip name' : null,
    timing === 'exact' && !startDate ? 'a start date' : null,
    start ? null : 'a starting point',
    endMode === 'other' && !endPoint ? 'an end point' : null,
    active.length ? null : selected.length ? 'at least one place that is not skipped' : 'at least one place',
  ].filter(Boolean);

  const toggle = (id: number) => {
    setSelected((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
    setSkipped((current) => current.filter((item) => item !== id));
  };
  const addMany = (ids: number[]) =>
    setSelected((current) =>
      [...current, ...ids.filter((id) => !current.includes(id))].slice(0, Math.max(current.length, MAX_TRIP_PLACES)),
    );

  const tripDays = timing === 'exact' ? days : undefined;

  const input = (locationIds = active): TripInput => ({
    name: name.trim(),
    days: tripDays,
    startDate: tripDate,
    start: start!,
    end,
    countMode,
    locationIds,
    hotelChoices,
  });

  // The hotels the plan should sleep at: the ones the traveler chose, plus (when keepStays) the
  // stays of the current plan, so skipping or removing a place never moves the hotel.
  const stayIdsFor = (choices: HotelChoices, keepStays: boolean, except?: number) => {
    const chosen = Object.values(choices);
    const current =
      keepStays && plan ? plan.clusters.filter((cluster) => cluster.index !== except).map((cluster) => cluster.stayHotelId) : [];
    return [...new Set([...chosen, ...current].filter((id): id is string => !!id))];
  };

  const runOptimize = async (locationIds: number[], options: { choices?: HotelChoices; keepStays?: boolean; except?: number } = {}) => {
    const choices = options.choices ?? hotelChoices;
    setBusy('optimize');
    setError('');
    try {
      const next = await optimizeTrip({ ...input(locationIds), stayIds: stayIdsFor(choices, options.keepStays ?? true, options.except) });
      // A choice stays with whichever area now sleeps at that hotel.
      const chosen = new Set(Object.values(choices));
      setHotelChoices(
        Object.fromEntries(
          next.clusters
            .filter((cluster) => cluster.stayHotelId && chosen.has(cluster.stayHotelId))
            .map((cluster) => [cluster.index, cluster.stayHotelId!]),
        ),
      );
      setPlan(next);
      return true;
    } catch (caught) {
      setError(getErrorMessage(caught));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const optimize = async () => {
    if (missing.length) return;
    if (await runOptimize(active, { keepStays: false })) {
      setView('route');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Editing the places from the route view re-plans straight away.
  const changePlaces = async (next: number[]) => {
    const nextSkipped = skipped.filter((id) => next.includes(id));
    const planned = next.filter((id) => !nextSkipped.includes(id));
    if (!planned.length) return;
    const previous = { selected, skipped };
    setSelected(next);
    setSkipped(nextSkipped);
    if (!(await runOptimize(planned))) {
      setSelected(previous.selected);
      setSkipped(previous.skipped);
    }
  };

  // Skipping only changes what is planned: the place stays in the trip, shaded, ready to come back.
  const changeSkipped = async (nextSkipped: number[]) => {
    const planned = selected.filter((id) => !nextSkipped.includes(id));
    if (!planned.length) return;
    const previous = skipped;
    setSkipped(nextSkipped);
    if (!(await runOptimize(planned))) setSkipped(previous);
  };

  const skippedPlaces = skipped.flatMap((id) => {
    const place = places.find((entry) => Number(entry.id) === id);
    return place?.coordinates ? [{ id, name: place.name, image: place.image, lat: place.coordinates.lat, lng: place.coordinates.lng }] : [];
  });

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
      // A new trip opens with a short feedback question; an edited one does not.
      router.push(`/customer/profile/itinerary/${saved.id}${initial.editId ? '' : '?saved=1'}`);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setBusy(null);
    }
  };

  // Choosing a hotel makes it the area's stay, so the plan is measured again from it.
  const chooseHotel = (clusterIndex: number, hotelId: string | null) => {
    const next = { ...hotelChoices };
    if (hotelId) next[clusterIndex] = hotelId;
    else delete next[clusterIndex];
    void runOptimize(active, { choices: next, except: clusterIndex });
  };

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
              The shortest order through your places, grouped into areas you explore from one stay, with every day timed around opening
              hours. Remove a place or add one nearby and the plan updates.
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

        <div
          className={`relative mt-8 transition ${busy === 'optimize' ? 'pointer-events-none opacity-60' : ''}`}
          aria-busy={busy === 'optimize'}
        >
          {busy === 'optimize' ? (
            <p className="sticky top-24 z-20 mx-auto mb-4 w-fit rounded-full bg-[#001a43] px-5 py-2 text-sm font-bold text-white shadow-lg">
              Updating your route…
            </p>
          ) : null}
          <RouteView
            plan={plan}
            startDate={tripDate}
            hotelChoices={hotelChoices}
            onChooseHotel={chooseHotel}
            onRemovePlace={(id) => changePlaces(selected.filter((item) => item !== id))}
            onAddPlace={(id) => (selected.length < MAX_TRIP_PLACES ? changePlaces([...selected, id]) : undefined)}
            skipped={skippedPlaces}
            onSkipPlace={(id) => changeSkipped([...skipped, id])}
            onRestorePlace={(id) => changeSkipped(skipped.filter((item) => item !== id))}
            onRestoreAll={() => changeSkipped([])}
            busy={busy !== null}
          />
        </div>

        <div className="mt-6 flex flex-col items-center gap-3 border-t border-[#dfe8f4] pt-8">
          {saveButton}
          {skipped.length ? (
            <p className="text-xs font-semibold text-[#7a5b00]">
              {skipped.length === 1 ? '1 skipped place is' : `${skipped.length} skipped places are`} not saved with this trip. Use Show
              again to keep {skipped.length === 1 ? 'it' : 'them'}.
            </p>
          ) : null}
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
        Pick the places you want to see in any order. We build the shortest route by road, the areas to stay in, a timed plan for every day
        and the stays nearby.
      </p>

      {initial.wishlistCount !== undefined ? (
        <WishlistNotice saved={initial.wishlistCount} added={initial.locationIds.filter((id) => mapped.has(id)).length} />
      ) : null}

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
                  <p className="flex min-h-[46px] items-center rounded-xl border border-dashed border-[#dfe7f5] px-4 text-sm font-semibold text-[#001a43]">
                    {startDate ? (
                      <span>{endDateOf(startDate, days)}</span>
                    ) : (
                      <span className="font-normal text-[#9aa3b5]">Pick a start date</span>
                    )}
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

        <Step n={2} title="Where does your journey start and end?" note="Your arrival airport, the town you are in, or your live location.">
          <StartPicker towns={towns} value={start} onChange={setStart} />
          <div className="mt-6 border-t border-[#eef2f8] pt-5">
            <p className={labelClass}>Where does it end?</p>
            <EndPicker
              towns={towns}
              start={start}
              mode={endMode}
              value={endPoint}
              onChange={(mode, point) => {
                setEndMode(mode);
                setEndPoint(point);
              }}
            />
          </div>
        </Step>

        <Step
          n={3}
          title="Places you want to visit"
          note="Let us suggest places for the regions and days you pick, choose by category, or pick towns on the map."
        >
          <div
            className="inline-flex flex-wrap rounded-full border border-[#dfe7f5] bg-[#f3f6fc] p-1"
            role="tablist"
            aria-label="How to pick places"
          >
            {(
              [
                ['suggest', 'Suggest for me'],
                ['category', 'By category'],
                ['map', 'Along a route on the map'],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                role="tab"
                aria-selected={method === value}
                onClick={() => setMethod(value)}
                className={[
                  'rounded-full px-5 py-2 text-sm font-semibold transition',
                  method === value ? 'bg-[#001a43] text-white shadow-sm' : 'text-[#4e5568] hover:text-[#001a43]',
                ].join(' ')}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="mt-5">
            {method === 'suggest' ? (
              <RegionSuggester
                places={places}
                selected={selected}
                onToggle={toggle}
                onReplace={(ids) => {
                  setSelected(ids);
                  setSkipped([]);
                }}
                start={start}
                end={end}
                days={days}
                startDate={tripDate}
                flexible={timing === 'flexible'}
              />
            ) : method === 'category' ? (
              <CategoryPicker places={places} selected={selected} onToggle={toggle} />
            ) : (
              <TownRoutePicker
                places={places}
                selected={selected}
                onToggle={toggle}
                onAddMany={addMany}
                towns={towns}
                start={start}
                end={end}
                picked={routeTowns}
                onPickedChange={setRouteTowns}
              />
            )}
          </div>

          <ChosenPlaces
            places={places}
            selected={selected}
            onToggle={toggle}
            skipped={skipped}
            onToggleSkip={(id) =>
              setSkipped((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))
            }
          />
        </Step>
      </div>

      {errorBox}

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#dfe8f4] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-6 py-3.5 md:px-12">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-[#6d7280]">
              <span className="font-bold text-[#001a43]">
                {active.length} place{active.length === 1 ? '' : 's'}
              </span>
              {skipped.length ? ` (${skipped.length} skipped)` : ''} ·{' '}
              {tripDays ? `${tripDays} day${tripDays === 1 ? '' : 's'}` : 'flexible days'}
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

function WishlistNotice({ saved, added }: { saved: number; added: number }) {
  const shown = Math.min(added, MAX_TRIP_PLACES);
  const missing = saved - added;
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#d9e4f7] bg-[#f3f7ff] px-5 py-4 text-sm text-[#33415c]">
      <p>
        {saved === 0 ? (
          'Your wishlist has no locations yet. Tap the heart on a place to save it, or pick places below.'
        ) : (
          <>
            <span className="font-bold text-[#001a43]">
              {shown} favorite {shown === 1 ? 'place' : 'places'} from your wishlist
            </span>{' '}
            {shown === 1 ? 'is' : 'are'} in this trip. Add or remove places below, then optimize.
            {missing > 0
              ? ` ${missing} saved ${missing === 1 ? 'place has' : 'places have'} no map position yet and could not be added.`
              : ''}
            {added > MAX_TRIP_PLACES ? ` A trip holds up to ${MAX_TRIP_PLACES} places.` : ''}
          </>
        )}
      </p>
      <Link href="/customer/profile/wishlist" className="text-xs font-bold text-[#0d4abe] hover:underline">
        Back to wishlist
      </Link>
    </div>
  );
}

export default function TripPlanner({ editId, resume, fromWishlist }: { editId?: string; resume?: boolean; fromWishlist?: boolean }) {
  const { places, failed } = usePlaces();
  const [setup, setSetup] = useState<{ towns: Town[]; initial: Initial } | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    const draft = resume ? readDraft() : null;
    const load = async (): Promise<{ towns: Town[]; initial: Initial }> => {
      const towns = await fetchTowns();
      // Back from sign-in with an unsaved plan: show its route again, ready to save.
      if (draft) {
        const countMode = 'travel' as const;
        const plan = await optimizeTrip({ ...draft, countMode });
        return {
          towns,
          initial: {
            ...draft,
            startDate: draft.startDate ?? '',
            days: draft.days ?? plan.days,
            timing: draft.days ? 'exact' : 'flexible',
            countMode,
            endMode: endModeOf(draft.start, draft.end),
            end: draft.end ?? null,
            plan,
          },
        };
      }
      // From the wishlist: a new trip with the saved locations already picked.
      if (fromWishlist) {
        if (!getToken('tourist')) throw new Error('Sign in to plan a trip from your wishlist.');
        const saved = (await fetchWishlist()).filter((item) => item.kind === 'location').map((item) => item.id);
        clearWorkingTrip();
        return { towns, initial: { ...blank, name: 'My favorite itinerary', locationIds: saved, wishlistCount: saved.length } };
      }
      // Back from a place page: carry on with the plan in progress.
      const working = readWorkingTrip();
      if (working && working.editId === (editId ? Number(editId) : undefined))
        return {
          towns,
          initial: {
            ...working,
            endMode: working.endMode ?? 'same',
            end: working.end ?? null,
            countMode: working.countMode ?? 'travel',
          },
        };
      if (!editId) return { towns, initial: blank };
      if (!getToken('tourist')) throw new Error('Sign in to edit this itinerary.');
      const saved = await fetchItinerary(editId);
      const endMode = endModeOf(saved.start, saved.end);
      return {
        towns,
        initial: {
          editId: saved.id,
          name: saved.name,
          days: saved.days,
          startDate: saved.startDate ?? '',
          start: saved.start,
          endMode,
          end: endMode === 'other' ? saved.end : null,
          countMode: saved.countMode ?? 'travel',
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
  }, [editId, resume, fromWishlist]);

  if (failed || error) {
    return <p className="py-20 text-center text-sm text-[#6d7280]">{error || 'Could not load locations. Please try again shortly.'}</p>;
  }
  if (!places || !setup) return <p className="py-20 text-center text-sm text-[#6d7280]">Loading planner…</p>;
  return <PlannerForm places={places} towns={setup.towns} initial={setup.initial} />;
}
