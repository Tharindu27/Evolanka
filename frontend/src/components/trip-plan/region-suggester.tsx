'use client';

import { useState } from 'react';

import { categories } from '@/data/location-data/location-taxonomy';
import type { Place } from '@/lib/places';
import { formatDrive, MAX_TRIP_PLACES, optimizeTrip, type StartPoint } from '@/lib/trip-planner-api';
import { isMustSee, REGIONS, regionOf, suggestPlaces, type Suggestion } from '@/lib/trip-suggest';

import { PlaceTile } from './place-pickers';
import { labelClass } from './point-pickers';

const PAGE = 6;

type Props = {
  places: Place[];
  selected: number[];
  onToggle: (id: number) => void;
  onReplace: (ids: number[]) => void;
  start: StartPoint | null;
  end: StartPoint | null;
  days: number;
  startDate: string;
  // No fixed dates: the days still guide how many places we suggest, but the traveler sets them in step 1.
  flexible: boolean;
};

type Result = Suggestion & { trimmed: string[]; checked: boolean };

const chipClass = (on: boolean) =>
  [
    'rounded-full border px-3.5 py-1.5 text-xs font-semibold transition',
    on ? 'border-[#001a43] bg-[#001a43] text-white' : 'border-[#dfe7f5] bg-white text-[#4e5568] hover:text-[#001a43]',
  ].join(' ');

// Method 0: the traveler names one part of the island and the days they have; we pick the places.
export function RegionSuggester({ places, selected, onToggle, onReplace, start, end, days, startDate, flexible }: Props) {
  const [regionIds, setRegionIds] = useState<string[]>([]);
  const [interestIds, setInterestIds] = useState<string[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(PAGE);

  const routable = places.filter((place) => place.coordinates);
  const byId = new Map(routable.map((place) => [Number(place.id), place]));
  const inRegion = (id: string) => routable.filter((place) => regionOf(place) === id);

  const toggleIn = (list: string[], id: string) => (list.includes(id) ? list.filter((item) => item !== id) : [...list, id]);

  const build = async () => {
    if (selected.length && !window.confirm('Replace the places in your list with a new suggestion?')) return;
    const next = suggestPlaces({ places, regionIds, interestIds, start, end, days, limit: MAX_TRIP_PLACES });
    let ids = next.ids;
    let driveMinutes = next.driveMinutes;
    let trimmed: { id: number; name: string }[] = [];
    let checked = false;
    // The guess above is rough. Plan the real road trip once and leave out what does not fit the days.
    if (start && ids.length) {
      setBusy(true);
      try {
        const plan = await optimizeTrip({ start, end, locationIds: ids, days, countMode: 'travel', startDate });
        trimmed = plan.unscheduled.filter((entry) => ids.includes(entry.id));
        ids = ids.filter((id) => !trimmed.some((entry) => entry.id === id));
        driveMinutes = plan.driveMinutes;
        checked = true;
      } catch {
        // Keep the estimate; Optimize Route will still show what does not fit.
      } finally {
        setBusy(false);
      }
    }
    setResult({
      ...next,
      ids,
      driveMinutes,
      more: [...trimmed.map((entry) => entry.id), ...next.more],
      trimmed: trimmed.map((entry) => entry.name),
      checked,
    });
    setShown(PAGE);
    onReplace(ids);
  };

  const more = (result?.more ?? []).filter((id) => !selected.includes(id)).flatMap((id) => byId.get(id) ?? []);
  const regionName = (id: string) => REGIONS.find((region) => region.id === id)?.name ?? id;

  return (
    <div>
      <p className={labelClass}>Which part of Sri Lanka?</p>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="group" aria-label="Regions">
        {REGIONS.map((region) => {
          const list = inRegion(region.id);
          const cover = [...list].sort((a, b) => Number(isMustSee(b)) - Number(isMustSee(a)) || b.gallery.length - a.gallery.length)[0];
          const on = regionIds.includes(region.id);
          return (
            <button
              key={region.id}
              type="button"
              onClick={() => setRegionIds((current) => (current.includes(region.id) ? [] : [region.id]))}
              aria-pressed={on}
              disabled={!list.length}
              className={[
                'group relative overflow-hidden rounded-2xl border text-left transition disabled:opacity-50',
                on
                  ? 'border-[#001a43] ring-2 ring-[#001a43]'
                  : 'border-[#dfe8f4] hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(0,26,67,0.12)]',
              ].join(' ')}
            >
              {cover ? <img src={cover.image} alt="" className="h-24 w-full object-cover" /> : <div className="h-24 bg-[#eef3ff]" />}
              <span className="absolute inset-0 bg-gradient-to-t from-[#001a43]/90 via-[#001a43]/35 to-transparent" aria-hidden="true" />
              <span className="absolute inset-x-0 bottom-0 p-2.5">
                <span className="block text-xs font-black leading-tight text-white">{region.name}</span>
                <span className="block truncate text-[0.65rem] font-semibold text-white/80">
                  {list.length} places · {region.note}
                </span>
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

      <div className="mt-5">
        <div>
          <p className={labelClass}>What do you enjoy? (optional)</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Interests">
            {categories.map((category) => (
              <button
                key={category.id}
                type="button"
                aria-pressed={interestIds.includes(category.id)}
                onClick={() => setInterestIds((current) => toggleIn(current, category.id))}
                className={chipClass(interestIds.includes(category.id))}
              >
                {category.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#f3f6fc] px-4 py-3">
        <p className="text-sm text-[#566277]">
          {start ? (
            <>
              From <span className="font-semibold text-[#001a43]">{start.name}</span>
              {end ? (
                <>
                  {' '}
                  to <span className="font-semibold text-[#001a43]">{end.name}</span>
                </>
              ) : null}{' '}
              in {days} day{days === 1 ? '' : 's'}.{flexible ? ' Choose exact dates in step 1 to change the days.' : ''}
            </>
          ) : (
            'Add where you start in step 2, so the places fit your road.'
          )}
        </p>
        <button
          type="button"
          onClick={build}
          disabled={!regionIds.length || busy}
          className="btn-primary rounded-full px-6 py-2.5 text-sm font-bold text-white transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {busy ? 'Checking the roads…' : regionIds.length ? (result ? 'Suggest again' : 'Suggest places') : 'Pick a region first'}
        </button>
      </div>

      {result ? (
        <div className="mt-4 space-y-3" aria-live="polite">
          {result.ids.length ? (
            <p className="rounded-xl border border-[#cfe9da] bg-[#f1faf5] px-4 py-3 text-sm text-[#0b6b3a]">
              We picked <span className="font-bold">{result.ids.length} places</span> for {days} day{days === 1 ? '' : 's'}, with about{' '}
              {formatDrive(result.driveMinutes)} of driving{result.checked ? ' on the planned roads' : ''}. They are in your list below:
              remove any you do not want, or add more from the places nearby.
            </p>
          ) : (
            <p className="rounded-xl border border-[#f3d9a4] bg-[#fff8e8] px-4 py-3 text-sm text-[#8a5a00]">
              No places fit these choices. Try more days, another region or fewer interests.
            </p>
          )}
          {result.trimmed.length ? (
            <p className="rounded-xl border border-[#dfe8f4] bg-[#f8fafd] px-4 py-3 text-sm text-[#566277]">
              Left out so the days are not too packed: {result.trimmed.join(', ')}. Add a day, or add them back from the list below.
            </p>
          ) : null}
          {result.dropped.length ? (
            <p className="rounded-xl border border-[#f3d9a4] bg-[#fff8e8] px-4 py-3 text-sm text-[#8a5a00]">
              Not enough days to reach{' '}
              {result.dropped.map((entry) => `${regionName(entry.regionId)} (about ${entry.daysNeeded} days needed)`).join(', ')}. Add days
              or drop that region.
            </p>
          ) : null}
        </div>
      ) : null}

      {result && more.length ? (
        <div className="mt-6">
          <p className={labelClass}>More places in these regions</p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {more.slice(0, shown).map((place) => (
              <PlaceTile key={place.id} place={place} places={places} selected={selected} onToggle={onToggle} />
            ))}
          </div>
          {more.length > shown ? (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setShown((count) => count + PAGE)}
                className="rounded-full border border-[#dfe7f5] bg-white px-5 py-2 text-xs font-semibold text-[#001a43] transition hover:bg-[#f4f8ff]"
              >
                Show more places ({more.length - shown})
              </button>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
