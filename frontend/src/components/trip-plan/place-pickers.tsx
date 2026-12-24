'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import { categories } from '@/data/location-data/location-taxonomy';
import { getErrorMessage } from '@/lib/api';
import type { Place } from '@/lib/places';
import {
  fetchTownRoute,
  formatDrive,
  MAX_ROUTE_TOWNS,
  MAX_TRIP_PLACES,
  type StartPoint,
  type Town,
  type TownRoute,
} from '@/lib/trip-planner-api';

import { inputClass } from './point-pickers';

const TownRouteMap = dynamic(() => import('./town-route-map'), {
  ssr: false,
  loading: () => <div className="h-[460px] animate-pulse rounded-2xl bg-[#eef3ff] sm:h-[540px]" />,
});

const PAGE = 9;

export const areaOf = (place: Place) => [...new Set([place.city, place.district].filter(Boolean))].join(' · ') || 'Sri Lanka';

type PickerProps = {
  places: Place[];
  selected: number[];
  onToggle: (id: number) => void;
};

export function AddButton({ place, selected, onToggle }: { place: Place } & PickerProps) {
  const isSelected = selected.includes(Number(place.id));
  const full = selected.length >= MAX_TRIP_PLACES;
  return (
    <button
      type="button"
      onClick={() => onToggle(Number(place.id))}
      disabled={!isSelected && full}
      aria-pressed={isSelected}
      aria-label={`${isSelected ? 'Remove' : 'Add'} ${place.name}`}
      className={[
        'rounded-full px-3.5 py-1.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50',
        isSelected ? 'bg-[#e8f5ee] text-[#0b6b3a] hover:bg-[#fff1f1] hover:text-[#c4161c]' : 'bg-[#001a43] text-white hover:bg-[#0b2a5c]',
      ].join(' ')}
    >
      {isSelected ? '✓ Added' : '+ Add'}
    </button>
  );
}

export function PlaceTile({ place, meta, ...picker }: { place: Place; meta?: string } & PickerProps) {
  const isSelected = picker.selected.includes(Number(place.id));
  return (
    <article
      className={[
        'overflow-hidden rounded-2xl border bg-white transition',
        isSelected ? 'border-[#0b6b3a] ring-1 ring-[#0b6b3a]' : 'border-[#dfe8f4] hover:shadow-[0_14px_34px_rgba(0,26,67,0.1)]',
      ].join(' ')}
    >
      <Link href={`/locations/place/${place.id}`} className="block w-full" aria-label={`View ${place.name}`}>
        <img src={place.image} alt="" className="h-32 w-full object-cover" />
      </Link>
      <div className="px-3.5 pb-3.5 pt-3">
        <p className="truncate text-sm font-black text-[#001a43]">{place.name}</p>
        <p className="truncate text-xs text-[#6d7280]">{meta ?? areaOf(place)}</p>
        <div className="mt-3 flex items-center justify-between gap-2">
          <Link
            href={`/locations/place/${place.id}`}
            className="rounded-full border border-[#dfe7f5] px-3.5 py-1.5 text-xs font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
          >
            View
          </Link>
          <AddButton place={place} {...picker} />
        </div>
      </div>
    </article>
  );
}

// Method 1: pick one category at a time and choose from its places.
export function CategoryPicker({ places, selected, onToggle }: PickerProps) {
  const [active, setActive] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(PAGE);

  const routable = places.filter((place) => place.coordinates);
  const counts = new Map(
    categories.map((category) => [category.id, routable.filter((place) => place.categoryIds.includes(category.id)).length]),
  );
  const needle = query.trim().toLowerCase();
  const results = routable.filter(
    (place) =>
      active.some((id) => place.categoryIds.includes(id)) &&
      (!needle || [place.name, place.city, place.district].join(' ').toLowerCase().includes(needle)),
  );

  const toggleCategory = (id: string) => {
    // One at a time: picking another category switches to it, picking the same one again clears it.
    setActive((current) => (current.includes(id) ? [] : [id]));
    setShown(PAGE);
  };

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" role="group" aria-label="Categories">
        {categories.map((category) => {
          const on = active.includes(category.id);
          return (
            <button
              key={category.id}
              type="button"
              onClick={() => toggleCategory(category.id)}
              aria-pressed={on}
              className={[
                'group relative overflow-hidden rounded-2xl border text-left transition',
                on
                  ? 'border-[#001a43] ring-2 ring-[#001a43]'
                  : 'border-[#dfe8f4] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,26,67,0.12)]',
              ].join(' ')}
            >
              <img src={category.image} alt="" className="h-20 w-full object-cover" />
              <span className="absolute inset-0 bg-gradient-to-t from-[#001a43]/85 via-[#001a43]/30 to-transparent" aria-hidden="true" />
              <span className="absolute inset-x-0 bottom-0 p-2.5">
                <span className="block text-xs font-black leading-tight text-white">{category.name}</span>
                <span className="block text-[0.65rem] font-semibold text-white/80">{counts.get(category.id) ?? 0} places</span>
              </span>
              {on ? (
                <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[0.65rem] font-black text-[#001a43]">
                  ✓
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {active.length === 0 ? (
        <p className="mt-4 rounded-2xl bg-[#f3f6fc] px-4 py-6 text-center text-sm text-[#6d7280]">Choose a category to see its places.</p>
      ) : (
        <>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#6d7280]">
              {results.length} place{results.length === 1 ? '' : 's'} in{' '}
              {active.map((id) => categories.find((category) => category.id === id)?.name).join(', ')}
            </p>
            <input
              type="search"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setShown(PAGE);
              }}
              placeholder="Filter by name or town"
              aria-label="Filter places"
              className={`${inputClass} max-w-xs py-2`}
            />
          </div>
          {results.length === 0 ? (
            <p className="mt-3 rounded-2xl bg-[#f3f6fc] px-4 py-8 text-center text-sm text-[#6d7280]">No places match.</p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {results.slice(0, shown).map((place) => (
                <PlaceTile key={place.id} place={place} places={places} selected={selected} onToggle={onToggle} />
              ))}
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
        </>
      )}
    </div>
  );
}

// Method 2: pick towns on the map; the road through them shows the places along the way.
export function TownRoutePicker({
  places,
  selected,
  onToggle,
  onAddMany,
  towns,
  start,
  end,
  picked,
  onPickedChange,
}: PickerProps & {
  onAddMany: (ids: number[]) => void;
  towns: Town[];
  start: StartPoint | null;
  end: StartPoint | null;
  picked: string[];
  onPickedChange: (ids: string[]) => void;
}) {
  const mapTowns = useMemo(() => towns.filter((town) => town.onMap), [towns]);
  const [route, setRoute] = useState<TownRoute | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const pickedKey = picked.join(',');
  const startKey = start ? `${start.lat},${start.lng}` : '';
  const endKey = end ? `${end.lat},${end.lng}` : '';

  useEffect(() => {
    if (!picked.length) {
      const reset = setTimeout(() => setRoute(null), 0);
      return () => clearTimeout(reset);
    }
    let alive = true;
    // Wait for the traveler to stop tapping before asking for the road.
    const timer = setTimeout(() => {
      setLoading(true);
      setError('');
      fetchTownRoute({ townIds: picked, start, end })
        .then((result) => alive && setRoute(result))
        .catch((caught) => alive && setError(getErrorMessage(caught)))
        .finally(() => alive && setLoading(false));
    }, 450);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // The keys stand for the arrays and points, which are rebuilt on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pickedKey, startKey, endKey]);

  const toggleTown = (id: string) => {
    setNotice('');
    if (picked.includes(id)) onPickedChange(picked.filter((item) => item !== id));
    else if (picked.length >= MAX_ROUTE_TOWNS) setNotice(`Pick up to ${MAX_ROUTE_TOWNS} towns.`);
    else onPickedChange([...picked, id]);
  };

  const byId = new Map(places.map((place) => [Number(place.id), place]));
  const along = (route?.places ?? []).flatMap((entry) => {
    const place = byId.get(entry.id);
    return place?.coordinates ? [{ ...entry, place }] : [];
  });
  const notAdded = along.filter((entry) => !selected.includes(entry.id)).map((entry) => entry.id);
  const markers = along.map(({ place, id }) => ({
    id,
    name: place.name,
    lat: place.coordinates!.lat,
    lng: place.coordinates!.lng,
    selected: selected.includes(id),
  }));
  const chain = [start?.name, ...(route?.towns ?? []).map((town) => town.name), end?.name].filter(Boolean);

  return (
    <div>
      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <TownRouteMap
          towns={mapTowns}
          picked={picked}
          order={(route?.towns ?? []).map((town) => town.id)}
          onToggleTown={toggleTown}
          line={route?.line ?? null}
          places={markers}
          onTogglePlace={onToggle}
          start={start}
          end={end}
        />

        <div className="flex min-h-0 flex-col">
          <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Towns on your route</p>
          {picked.length === 0 ? (
            <p className="mt-2 rounded-xl border border-dashed border-[#c9d5ea] bg-white px-4 py-5 text-sm text-[#6d7280]">
              Tap the towns you want to pass through. We put them in the shortest order and draw the road.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {picked.map((id) => {
                const town = towns.find((entry) => entry.id === id);
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => toggleTown(id)}
                    aria-label={`Remove ${town?.name ?? id}`}
                    className="inline-flex items-center gap-1 rounded-full bg-[#001a43] px-3 py-1 text-xs font-bold text-white transition hover:bg-[#c4161c]"
                  >
                    {town?.name ?? id} <span aria-hidden="true">×</span>
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => onPickedChange([])}
                className="rounded-full px-3 py-1 text-xs font-semibold text-[#c4161c] hover:bg-[#fff1f1]"
              >
                Clear
              </button>
            </div>
          )}
          {notice ? <p className="mt-2 text-xs font-semibold text-[#c4161c]">{notice}</p> : null}

          {route && chain.length > 1 ? (
            <div className="mt-4 rounded-2xl border border-[#dfe8f4] bg-[#f8fafd] p-4">
              <p className="text-sm font-bold leading-relaxed text-[#001a43]">{chain.join(' → ')}</p>
              <p className="mt-1 text-xs text-[#6d7280]">
                {route.roadSource === 'estimate' ? 'about ' : ''}
                {route.km} km · {formatDrive(route.minutes)} of driving
                {route.roadSource === 'estimate' ? ' (estimated)' : ' by road'}
              </p>
            </div>
          ) : null}

          {loading ? <p className="mt-4 text-sm text-[#6d7280]">Finding the road and the places along it…</p> : null}
          {error ? <p className="mt-4 text-sm font-semibold text-[#c4161c]">{error}</p> : null}

          {route && !loading ? (
            <div className="mt-4 flex min-h-0 flex-1 flex-col">
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">
                  Places along this route ({along.length})
                </p>
                {notAdded.length ? (
                  <button type="button" onClick={() => onAddMany(notAdded)} className="text-xs font-bold text-[#0d4abe] hover:underline">
                    Add all {notAdded.length}
                  </button>
                ) : null}
              </div>
              {along.length === 0 ? (
                <p className="mt-2 rounded-xl bg-[#f3f6fc] px-4 py-5 text-sm text-[#6d7280]">
                  No listed places near this road yet. Try other towns.
                </p>
              ) : (
                <ul className="mt-2 space-y-2 overflow-y-auto pr-1 lg:max-h-[330px]">
                  {along.map(({ place, id, offRouteKm, nearTown }) => (
                    <li key={id} className="flex items-center gap-3 rounded-xl border border-[#e6ecf5] bg-white p-2">
                      <img src={place.image} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
                      <div className="min-w-0 flex-1">
                        <Link href={`/locations/place/${id}`} className="block truncate text-sm font-bold text-[#001a43] hover:underline">
                          {place.name}
                        </Link>
                        <p className="truncate text-xs text-[#6d7280]">
                          near {nearTown} · {offRouteKm < 1 ? 'on the route' : `${Math.round(offRouteKm)} km off the route`}
                        </p>
                      </div>
                      <AddButton place={place} places={places} selected={selected} onToggle={onToggle} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// The places in the trip so far, whichever way they were picked.
export function ChosenPlaces({
  places,
  selected,
  onToggle,
  skipped = [],
  onToggleSkip,
}: PickerProps & { skipped?: number[]; onToggleSkip?: (id: number) => void }) {
  const chosen = selected.flatMap((id) => places.filter((place) => Number(place.id) === id));
  return (
    <div className="mt-7 rounded-2xl border border-[#dfe8f4] bg-[#f8fafd] p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 className="text-base font-black tracking-[-0.02em] text-[#001a43]">
          Your places ({chosen.length})
          {skipped.length ? <span className="font-semibold text-[#6d7280]"> · {skipped.length} skipped</span> : null}
        </h3>
        <p className="text-xs text-[#6d7280]">
          In the order you added them. The route sorts them for you. Skipped places are left out of the plan.
        </p>
      </div>
      {chosen.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-[#c9d5ea] bg-white px-4 py-6 text-center text-sm text-[#6d7280]">
          No places added yet. Pick them by category or along a route on the map.
        </p>
      ) : (
        <ol className="mt-3 grid gap-2.5 md:grid-cols-2">
          {chosen.map((place, index) => {
            const isSkipped = skipped.includes(Number(place.id));
            return (
              <li
                key={place.id}
                className={[
                  'flex items-center gap-3 rounded-xl border bg-white p-2.5',
                  isSkipped ? 'border-dashed border-[#c9d5ea]' : 'border-[#e6ecf5]',
                ].join(' ')}
              >
                <span
                  className={[
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-black text-white',
                    isSkipped ? 'bg-[#9aa3b5]' : 'bg-[#001a43]',
                  ].join(' ')}
                >
                  {index + 1}
                </span>
                <Link href={`/locations/place/${place.id}`} className="shrink-0" aria-label={`View ${place.name}`}>
                  <img
                    src={place.image}
                    alt=""
                    className={`h-11 w-11 rounded-lg object-cover ${isSkipped ? 'opacity-40 grayscale' : ''}`}
                  />
                </Link>
                <div className={`min-w-0 flex-1 ${isSkipped ? 'opacity-60' : ''}`}>
                  <p className={`truncate text-sm font-bold ${isSkipped ? 'text-[#566277] line-through' : 'text-[#001a43]'}`}>
                    {place.name}
                  </p>
                  <p className="truncate text-xs text-[#6d7280]">{isSkipped ? 'Skipped for now' : areaOf(place)}</p>
                </div>
                {onToggleSkip ? (
                  <button
                    type="button"
                    onClick={() => onToggleSkip(Number(place.id))}
                    aria-label={`${isSkipped ? 'Include' : 'Skip'} ${place.name}`}
                    className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#4e5568] hover:bg-[#eef3fb] hover:text-[#001a43]"
                  >
                    {isSkipped ? 'Include' : 'Skip'}
                  </button>
                ) : null}
                <button
                  type="button"
                  onClick={() => onToggle(Number(place.id))}
                  aria-label={`Remove ${place.name}`}
                  className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#c4161c] hover:bg-[#fff1f1]"
                >
                  Remove
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
