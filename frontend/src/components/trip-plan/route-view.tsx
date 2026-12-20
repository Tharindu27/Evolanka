'use client';

import dynamic from 'next/dynamic';
import Link from 'next/link';

import {
  dateOfDay,
  formatClock,
  formatDrive,
  type HotelChoices,
  type PlanCluster,
  type PlanDay,
  type PlanHotel,
  type PlanItem,
  type PlanLeg,
  type TripPlan,
} from '@/lib/trip-planner-api';

import { CLUSTER_COLORS } from './plan-map';

const PlanMap = dynamic(() => import('./plan-map'), {
  ssr: false,
  loading: () => <div className="h-[380px] animate-pulse rounded-[1.5rem] bg-[#eef3ff] sm:h-[460px]" />,
});

type RouteViewProps = {
  plan: TripPlan;
  startDate?: string | null;
  hotelChoices: HotelChoices;
  // Omitted on a saved itinerary, which shows only the chosen stays and cannot be edited.
  onChooseHotel?: (clusterIndex: number, hotelId: string | null) => void;
  onRemovePlace?: (placeId: number) => void;
  onAddPlace?: (placeId: number) => void;
  // Places left out for now to preview the trip without them; they stay in the trip, shaded.
  skipped?: SkippedPlace[];
  onSkipPlace?: (placeId: number) => void;
  onRestorePlace?: (placeId: number) => void;
  onRestoreAll?: () => void;
  busy?: boolean;
};

export type SkippedPlace = { id: number; name: string; image: string | null; lat: number; lng: number };

// A skipped place is shown in the area whose centre is nearest to it.
const nearestCluster = (place: SkippedPlace, clusters: PlanCluster[]) =>
  clusters.reduce((best, cluster) => {
    const gap = (target: PlanCluster) =>
      (target.center.lat - place.lat) ** 2 + ((target.center.lng - place.lng) * Math.cos((place.lat * Math.PI) / 180)) ** 2;
    return gap(cluster) < gap(best) ? cluster : best;
  }).index;

const fallbackImage = '/images/landing-page/sigiriya.png';
const plural = (count: number, word: string) => `${count} ${word}${count === 1 ? '' : 's'}`;

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-[#dfe8f4] bg-white px-4 py-3">
      <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">{label}</p>
      <p className="mt-1 text-xl font-black tracking-[-0.03em] text-[#001a43]">{value}</p>
      {note ? <p className="text-[0.68rem] text-[#6d7280]">{note}</p> : null}
    </div>
  );
}

function RailDot({ tone = 'navy', color, children }: { tone?: 'navy' | 'gold' | 'soft'; color?: string; children: React.ReactNode }) {
  const tones = {
    navy: 'bg-[#001a43] text-white',
    gold: 'bg-[#f3c64a] text-[#001a43]',
    soft: 'bg-white text-[#001a43] border border-[#c9d5ea]',
  };
  return (
    <span
      className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-black ${color ? 'text-white' : tones[tone]}`}
      style={color ? { background: color } : undefined}
    >
      {children}
    </span>
  );
}

function PinIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7Zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5Z" />
    </svg>
  );
}

function CarIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 16V11l2-5h10l2 5v5M5 16h14M5 16v2M19 16v2M7.5 13h.01M16.5 13h.01" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const dayName = (day: PlanDay) => (day.number !== null ? `Day ${day.number}` : 'Travel day');

const dayDate = (startDate: string | null | undefined, day: PlanDay) => dateOfDay(startDate, day.index, 'long');

function Leg({ leg, travelDay, startDate }: { leg: PlanLeg; travelDay?: PlanDay; startDate?: string | null }) {
  const date = travelDay ? dayDate(startDate, travelDay) : null;
  return (
    <div className="flex gap-4">
      <RailDot tone="soft">
        <CarIcon />
      </RailDot>
      <div className="min-w-0 flex-1 pb-8 pt-1">
        {travelDay ? (
          <p className="mb-1 text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#a28116]">
            {dayName(travelDay)}
            {date ? ` · ${date}` : ''}
            {travelDay.number === null ? ' · not counted in your trip days' : ' · a day of travel'}
          </p>
        ) : null}
        <p className="text-sm font-bold text-[#001a43]">
          {leg.from} <span className="text-[#a28116]">→</span> {leg.to}
        </p>
        <p className="mt-0.5 text-xs text-[#6d7280]">
          {leg.measured ? '' : 'about '}
          {Math.round(leg.distanceKm)} km · {formatDrive(leg.driveMinutes)} drive{leg.measured ? ' by road' : ''}
        </p>
        {leg.towns.length ? (
          <div className="mt-3">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Main towns on the way</p>
            <ol className="mt-2 flex flex-wrap items-center gap-1.5">
              {leg.towns.map((town, index) => (
                <li key={town.id} className="flex items-center gap-1.5">
                  {index ? <span className="text-xs text-[#9aa3b5]">›</span> : null}
                  <span className="rounded-full border border-[#dfe8f4] bg-white px-3 py-1 text-xs font-semibold text-[#001a43]">
                    {town.name}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Stars({ count }: { count: number }) {
  return (
    <span className="text-[0.7rem] tracking-[0.1em] text-[#d4a21b]" aria-label={`${count} star`}>
      {'★'.repeat(count)}
    </span>
  );
}

function HotelCard({
  hotel,
  selected,
  suggested = false,
  onSelect,
}: {
  hotel: PlanHotel;
  selected: boolean;
  suggested?: boolean;
  onSelect?: () => void;
}) {
  return (
    <article
      className={[
        'flex flex-col overflow-hidden rounded-2xl border bg-white transition',
        selected
          ? 'border-[#001a43] shadow-[0_16px_40px_rgba(0,26,67,0.14)] ring-2 ring-[#001a43]'
          : suggested
            ? 'border-dashed border-[#a28116]'
            : 'border-[#dfe8f4]',
      ].join(' ')}
    >
      <div className="relative h-28 shrink-0">
        <img src={hotel.image} alt="" className="h-full w-full object-cover" />
        <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[0.65rem] font-bold text-[#001a43]">
          {hotel.distanceKm} km away
        </span>
        {selected ? (
          <span className="absolute right-2 top-2 rounded-full bg-[#001a43] px-2 py-0.5 text-[0.65rem] font-bold text-white">
            Your stay
          </span>
        ) : suggested ? (
          <span className="absolute right-2 top-2 rounded-full bg-[#a28116] px-2 py-0.5 text-[0.65rem] font-bold text-white">
            Planned from here
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        <Stars count={hotel.stars} />
        <h4 className="mt-0.5 text-sm font-black leading-snug text-[#001a43]">{hotel.name}</h4>
        <p className="mt-0.5 text-xs text-[#6d7280]">
          {hotel.town} · ★ {hotel.rating.toFixed(1)}
        </p>
        <p className="mt-2 line-clamp-1 text-[0.7rem] text-[#566277]">{hotel.amenities.join(' · ')}</p>
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <p className="text-xs text-[#6d7280]">
            from <span className="text-base font-black text-[#001a43]">${hotel.pricePerNight}</span>/night
          </p>
          {onSelect ? (
            <button
              type="button"
              onClick={onSelect}
              aria-pressed={selected}
              className={[
                'rounded-full px-3 py-1.5 text-xs font-bold transition',
                selected ? 'bg-[#001a43] text-white' : 'border border-[#c9d5ea] text-[#001a43] hover:bg-[#f4f8ff]',
              ].join(' ')}
            >
              {selected ? 'Selected ✓' : 'Choose'}
            </button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function Stays({ cluster, chosenId, onChoose }: { cluster: PlanCluster; chosenId?: string; onChoose?: (hotelId: string | null) => void }) {
  const nights = plural(cluster.nights, 'night');

  if (!onChoose) {
    const chosen = cluster.hotels.find((hotel) => hotel.id === (chosenId ?? cluster.stayHotelId));
    return (
      <div className="mt-5 border-t border-[#eef2f8] pt-4">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#a28116]">Stay · {nights}</p>
        {chosen ? (
          <div className="mt-3 max-w-xs">
            <HotelCard hotel={chosen} selected={chosen.id === chosenId} suggested={chosen.id !== chosenId} />
          </div>
        ) : (
          <p className="mt-2 text-sm text-[#6d7280]">No stay chosen yet. Edit the trip to pick one.</p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-5 border-t border-[#eef2f8] pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#a28116]">
          Stay {nights} near {cluster.name}
        </p>
        {chosenId ? (
          <button type="button" onClick={() => onChoose(null)} className="text-xs font-semibold text-[#c4161c] hover:underline">
            Clear choice
          </button>
        ) : (
          <p className="text-xs text-[#6d7280]">Each day starts and ends at your stay. Choose one to plan from it.</p>
        )}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cluster.hotels.map((hotel) => (
          <HotelCard
            key={hotel.id}
            hotel={hotel}
            selected={hotel.id === chosenId}
            suggested={!chosenId && hotel.id === cluster.stayHotelId}
            onSelect={() => onChoose(hotel.id === chosenId ? null : hotel.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ScheduleItem({ item }: { item: PlanItem }) {
  if (item.type === 'lunch') {
    return (
      <li className="grid grid-cols-[4.75rem_1fr] gap-3">
        <span className="pt-0.5 text-xs font-bold text-[#6d7280]">{formatClock(item.start)}</span>
        <span className="text-sm text-[#566277]">🍽 Lunch break · {formatDrive(item.end - item.start)}</span>
      </li>
    );
  }
  if (item.type === 'drive') {
    return (
      <li className="grid grid-cols-[4.75rem_1fr] gap-3">
        <span className="pt-0.5 text-xs font-bold text-[#6d7280]">{formatClock(item.depart)}</span>
        <span className="flex items-start gap-2 text-sm text-[#566277]">
          <CarIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#9aa3b5]" />
          <span>
            {item.kind === 'local' ? 'Drive to' : 'Leave'}{' '}
            <span className="font-semibold text-[#001a43]">{item.kind === 'local' ? item.to : item.from}</span>
            {item.kind === 'local' ? null : (
              <>
                {' '}
                for <span className="font-semibold text-[#001a43]">{item.to}</span>
              </>
            )}{' '}
            · {item.measured ? '' : '~'}
            {Math.round(item.km)} km · {formatDrive(item.minutes)}
          </span>
        </span>
      </li>
    );
  }
  return (
    <li className="grid grid-cols-[4.75rem_1fr] gap-3">
      <span className="pt-1 text-xs font-black text-[#001a43]">{formatClock(item.start)}</span>
      <div className="rounded-xl border border-[#e6ecf5] bg-white p-2.5">
        <div className="flex items-center gap-3">
          <img src={item.image ?? fallbackImage} alt="" className="h-11 w-11 shrink-0 rounded-lg object-cover" />
          <div className="min-w-0">
            <Link href={`/locations/place/${item.placeId}`} className="block truncate text-sm font-black text-[#001a43] hover:underline">
              {item.name}
            </Link>
            <p className="text-xs text-[#6d7280]">
              {formatClock(item.start)} – {formatClock(item.end)} · {formatDrive(item.end - item.start)} · {item.hours}
            </p>
          </div>
        </div>
        {item.note ? <p className="mt-2 rounded-lg bg-[#fff8e6] px-2.5 py-1.5 text-xs text-[#7a5b00]">{item.note}</p> : null}
      </div>
    </li>
  );
}

function DaySchedule({ day, startDate, clusters }: { day: PlanDay; startDate?: string | null; clusters: PlanCluster[] }) {
  const date = dayDate(startDate, day);
  const stayCluster = day.stayCluster !== null ? clusters[day.stayCluster] : null;
  const stayHotel = stayCluster?.hotels.find((hotel) => hotel.id === stayCluster.stayHotelId);
  return (
    <div className="rounded-2xl border border-[#eef2f8] bg-[#f8fafd] p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-sm font-black text-[#001a43]">
          {dayName(day)}
          {date ? <span className="font-semibold text-[#6d7280]"> · {date}</span> : null}
        </p>
        <p className="text-xs font-semibold text-[#a28116]">{day.title}</p>
      </div>
      {day.items.length ? (
        <ol className="mt-3 space-y-2.5">
          {day.items.map((item, index) => (
            <ScheduleItem key={index} item={item} />
          ))}
        </ol>
      ) : (
        <p className="mt-2 text-sm text-[#6d7280]">A free day to relax, or to see more of the area at your own pace.</p>
      )}
      {stayCluster ? (
        <p className="mt-3 text-xs text-[#6d7280]">Night at {stayHotel ? stayHotel.name : `your stay near ${stayCluster.name}`}.</p>
      ) : null}
    </div>
  );
}

function ClusterCard({
  cluster,
  days,
  startDate,
  chosenId,
  onChoose,
  onRemovePlace,
  onAddPlace,
  skipped,
  onSkipPlace,
  onRestorePlace,
  canRemove,
  busy,
  clusters,
}: {
  cluster: PlanCluster;
  days: PlanDay[];
  startDate?: string | null;
  chosenId?: string;
  onChoose?: (hotelId: string | null) => void;
  onRemovePlace?: (placeId: number) => void;
  onAddPlace?: (placeId: number) => void;
  skipped: SkippedPlace[];
  onSkipPlace?: (placeId: number) => void;
  onRestorePlace?: (placeId: number) => void;
  canRemove: boolean;
  busy?: boolean;
  clusters: PlanCluster[];
}) {
  const numbers = days.flatMap((day) => (day.number !== null ? [day.number] : []));
  const span = numbers.length ? (numbers[0] === numbers.at(-1) ? `Day ${numbers[0]}` : `Days ${numbers[0]}–${numbers.at(-1)}`) : '';
  const color = CLUSTER_COLORS[cluster.index % CLUSTER_COLORS.length];
  const visited = new Set(days.flatMap((day) => day.items.flatMap((item) => (item.type === 'visit' ? [item.placeId] : []))));

  return (
    <div className="flex gap-4">
      <RailDot color={color}>{cluster.index + 1}</RailDot>
      <section className="min-w-0 flex-1 pb-8">
        <div className="rounded-[1.5rem] border border-[#dfe8f4] bg-white p-5 shadow-[0_18px_50px_rgba(0,26,67,0.06)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[#a28116]">
                Area {cluster.index + 1}
                {span ? ` · ${span}` : ''}
              </p>
              <h3 className="mt-1 text-2xl font-black tracking-[-0.04em] text-[#001a43]">{cluster.name}</h3>
              <p className="text-xs text-[#6d7280]">
                {cluster.district} District · {plural(cluster.stops.length, 'place')} · about {Math.round(cluster.hours)} h of sightseeing
                and driving
              </p>
            </div>
            <span
              className={[
                'rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]',
                cluster.nights ? 'bg-[#eaf1ff] text-[#0b4fb3]' : 'bg-[#f1f3f7] text-[#566277]',
              ].join(' ')}
            >
              {cluster.nights ? `${plural(cluster.nights, 'night')} here` : 'No overnight'}
            </span>
          </div>

          <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {cluster.stops.map((stop) => (
              <li key={stop.id} className="flex items-center gap-3 rounded-xl border border-[#eef2f8] bg-[#f8fafd] p-2.5">
                <img src={stop.image ?? fallbackImage} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <Link href={`/locations/place/${stop.id}`} className="block truncate text-sm font-bold text-[#001a43] hover:underline">
                    {stop.name}
                  </Link>
                  <p className="truncate text-xs text-[#6d7280]">
                    {stop.hours} · about {formatDrive(stop.visitMinutes)}
                  </p>
                  {!visited.has(stop.id) ? <p className="text-xs font-semibold text-[#c4161c]">Not fitted into the days</p> : null}
                </div>
                {onSkipPlace || onRemovePlace ? (
                  <div className="flex shrink-0 flex-col items-end gap-0.5">
                    {onSkipPlace ? (
                      <button
                        type="button"
                        onClick={() => onSkipPlace(stop.id)}
                        disabled={busy || !canRemove}
                        title={canRemove ? 'See the trip without this place. It stays in your list.' : 'A trip needs at least one place'}
                        aria-label={`Skip ${stop.name} for now`}
                        className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#4e5568] transition hover:bg-[#eef3fb] hover:text-[#001a43] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Skip
                      </button>
                    ) : null}
                    {onRemovePlace ? (
                      <button
                        type="button"
                        onClick={() => onRemovePlace(stop.id)}
                        disabled={busy || !canRemove}
                        title={canRemove ? undefined : 'A trip needs at least one place'}
                        aria-label={`Remove ${stop.name} from the trip`}
                        className="rounded-full px-2.5 py-1 text-xs font-semibold text-[#c4161c] transition hover:bg-[#fff1f1] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Remove
                      </button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
            {skipped.map((place) => (
              <li
                key={`skipped-${place.id}`}
                className="flex items-center gap-3 rounded-xl border border-dashed border-[#c9d5ea] bg-white p-2.5"
              >
                <img
                  src={place.image ?? fallbackImage}
                  alt=""
                  className="h-12 w-12 shrink-0 rounded-lg object-cover opacity-40 grayscale"
                />
                <div className="min-w-0 flex-1 opacity-60">
                  <p className="truncate text-sm font-bold text-[#566277] line-through decoration-[#9aa3b5]">{place.name}</p>
                  <p className="text-xs text-[#6d7280]">Skipped for now · not in the plan below</p>
                </div>
                {onRestorePlace ? (
                  <button
                    type="button"
                    onClick={() => onRestorePlace(place.id)}
                    disabled={busy}
                    aria-label={`Show ${place.name} again`}
                    className="shrink-0 rounded-full bg-[#001a43] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#0b2a5c] disabled:opacity-50"
                  >
                    Show again
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          {onAddPlace && cluster.nearby.length ? (
            <div className="mt-4">
              <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Also near {cluster.name}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {cluster.nearby.map((place) => (
                  <button
                    key={place.id}
                    type="button"
                    onClick={() => onAddPlace(place.id)}
                    disabled={busy}
                    className="inline-flex items-center gap-2 rounded-full border border-[#dfe7f5] bg-white py-1 pl-1 pr-3 text-xs font-semibold text-[#001a43] transition hover:border-[#001a43] disabled:opacity-50"
                  >
                    <img src={place.image ?? fallbackImage} alt="" className="h-6 w-6 rounded-full object-cover" />+ {place.name}
                    <span className="font-normal text-[#6d7280]">{Math.round(place.km)} km</span>
                  </button>
                ))}
              </div>
            </div>
          ) : null}

          <div className="mt-5 space-y-3">
            {days.map((day) => (
              <DaySchedule key={day.index} day={day} startDate={startDate} clusters={clusters} />
            ))}
          </div>

          {cluster.nights > 0 ? <Stays cluster={cluster} chosenId={chosenId} onChoose={onChoose} /> : null}
        </div>
      </section>
    </div>
  );
}

export default function RouteView({
  plan,
  startDate,
  hotelChoices,
  onChooseHotel,
  onRemovePlace,
  onAddPlace,
  skipped = [],
  onSkipPlace,
  onRestorePlace,
  onRestoreAll,
  busy,
}: RouteViewProps) {
  const skippedIn = (clusterIndex: number) =>
    plan.clusters.length ? skipped.filter((place) => nearestCluster(place, plan.clusters) === clusterIndex) : [];
  const placeCount = plan.clusters.reduce((sum, cluster) => sum + cluster.stops.length, 0);
  const nights = plan.clusters.reduce((sum, cluster) => sum + cluster.nights, 0);
  const chosen = plan.clusters.filter((cluster) => cluster.nights && hotelChoices[cluster.index]).length;
  const overnight = plan.clusters.filter((cluster) => cluster.nights).length;
  const travelOnly = plan.totalDays - plan.days;
  const estimated = plan.roadSource !== 'road';
  const lastDay = plan.schedule.at(-1);
  const returnLeg = plan.legs.find((leg) => leg.kind === 'return');

  // Travel days that stand on their own belong to the leg that leads into a cluster (or home).
  const travelDayFor = (leg: PlanLeg) =>
    leg.ownDay
      ? plan.schedule.find((day) => day.kind === 'travel' && day.clusterIndex === leg.toCluster && day.items.length === 1)
      : undefined;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat
          label={plan.countMode === 'destination' ? 'Destination days' : 'Days'}
          value={`${plan.days}`}
          note={
            travelOnly > 0
              ? `+ ${plural(travelOnly, 'travel day')} not counted`
              : plan.countMode === 'travel'
                ? 'travel days included'
                : undefined
          }
        />
        <Stat label="Places" value={`${placeCount}`} />
        <Stat label="Areas" value={`${plan.clusters.length}`} />
        <Stat label="Distance" value={`${estimated ? '~' : ''}${Math.round(plan.totalKm)} km`} note={estimated ? 'estimated' : 'by road'} />
        <Stat label="Driving" value={formatDrive(plan.driveMinutes)} />
      </div>

      {estimated ? (
        <p className="mt-3 text-xs text-[#6d7280]">
          {plan.roadSource === 'estimate'
            ? 'Road data is not available right now, so distances and drive times are estimates.'
            : 'Some distances are estimates where road data was not available.'}
        </p>
      ) : null}

      {plan.warnings.length ? (
        <ul className="mt-4 space-y-1 rounded-2xl border border-[#f3dc9a] bg-[#fff8e6] px-5 py-3 text-sm text-[#7a5b00]">
          {plan.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      {plan.unscheduled.length && onRemovePlace ? (
        <div className="mt-4 rounded-2xl border border-[#f5c2c4] bg-[#fff6f6] px-5 py-4">
          <p className="text-sm font-black text-[#b3141a]">Places that do not fit</p>
          <ul className="mt-2 space-y-2">
            {plan.unscheduled.map((place) => (
              <li key={place.id} className="flex flex-wrap items-center justify-between gap-2 text-sm text-[#566277]">
                <span>
                  <span className="font-bold text-[#001a43]">{place.name}</span> · {place.reason}
                </span>
                <button
                  type="button"
                  onClick={() => onRemovePlace(place.id)}
                  disabled={busy}
                  className="rounded-full border border-[#f5c2c4] bg-white px-3 py-1 text-xs font-semibold text-[#c4161c] hover:bg-[#fff1f1] disabled:opacity-50"
                >
                  Remove from trip
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {skipped.length ? (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-[#c9d5ea] bg-[#f8fafd] px-5 py-3">
          <p className="text-sm text-[#566277]">
            <span className="font-bold text-[#001a43]">Previewing without {plural(skipped.length, 'place')}:</span>{' '}
            {skipped.map((place) => place.name).join(', ')}. They are still in your trip, shaded in their area.
          </p>
          {onRestoreAll ? (
            <button
              type="button"
              onClick={onRestoreAll}
              disabled={busy}
              className="rounded-full bg-[#001a43] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#0b2a5c] disabled:opacity-50"
            >
              Show all again
            </button>
          ) : null}
        </div>
      ) : null}

      {overnight ? (
        <p className="mt-4 text-xs text-[#6d7280]">
          {plural(nights, 'night')} across {plural(overnight, 'area')} · stays chosen for {chosen} of {overnight}
        </p>
      ) : null}

      <div className="mt-6">
        <PlanMap plan={plan} />
      </div>

      <div className="relative mt-8">
        <span
          className="absolute bottom-6 left-5 top-5 w-px -translate-x-1/2 border-l-2 border-dashed border-[#c9d5ea]"
          aria-hidden="true"
        />

        <div className="flex gap-4 pb-8">
          <RailDot>
            <PinIcon />
          </RailDot>
          <div className="pt-1">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Journey starts</p>
            <p className="text-lg font-black tracking-[-0.03em] text-[#001a43]">{plan.start.name}</p>
          </div>
        </div>

        {plan.clusters.map((cluster) => {
          const leg = plan.legs.find((entry) => entry.toCluster === cluster.index);
          return (
            <div key={cluster.index}>
              {leg ? <Leg leg={leg} travelDay={travelDayFor(leg)} startDate={startDate} /> : null}
              <ClusterCard
                cluster={cluster}
                days={plan.schedule.filter((day) => day.clusterIndex === cluster.index && day !== (leg ? travelDayFor(leg) : undefined))}
                startDate={startDate}
                chosenId={hotelChoices[cluster.index]}
                onChoose={onChooseHotel ? (hotelId) => onChooseHotel(cluster.index, hotelId) : undefined}
                onRemovePlace={onRemovePlace}
                onAddPlace={onAddPlace}
                skipped={skippedIn(cluster.index)}
                onSkipPlace={onSkipPlace}
                onRestorePlace={onRestorePlace}
                canRemove={placeCount > 1}
                busy={busy}
                clusters={plan.clusters}
              />
            </div>
          );
        })}

        {returnLeg ? <Leg leg={returnLeg} travelDay={returnLeg.ownDay ? lastDay : undefined} startDate={startDate} /> : null}

        <div className="flex gap-4">
          <RailDot>✓</RailDot>
          <div className="pt-1">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Trip ends</p>
            <p className="text-lg font-black tracking-[-0.03em] text-[#001a43]">
              {lastDay ? dayName(lastDay) : ''}
              {lastDay && dayDate(startDate, lastDay) ? ` · ${dayDate(startDate, lastDay)}` : ''} ·{' '}
              {plan.end?.name ?? `in ${plan.clusters.at(-1)?.name}`}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
