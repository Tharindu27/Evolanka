'use client';

import Link from 'next/link';

import {
  dateOfDay,
  dayLabel,
  formatDrive,
  type HotelChoices,
  type PlanCluster,
  type PlanHotel,
  type PlanLeg,
  type TripPlan,
} from '@/lib/trip-planner-api';

type RouteViewProps = {
  plan: TripPlan;
  startDate?: string | null;
  hotelChoices: HotelChoices;
  // Omitted on a saved itinerary, which shows only the chosen stays.
  onChooseHotel?: (clusterIndex: number, hotelId: string | null) => void;
};

const fallbackImage = '/images/landing-page/sigiriya.png';

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#dfe8f4] bg-white px-4 py-3">
      <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">{label}</p>
      <p className="mt-1 text-xl font-black tracking-[-0.03em] text-[#001a43]">{value}</p>
    </div>
  );
}

function RailDot({ tone = 'navy', children }: { tone?: 'navy' | 'gold' | 'soft'; children: React.ReactNode }) {
  const tones = {
    navy: 'bg-[#001a43] text-white',
    gold: 'bg-[#f3c64a] text-[#001a43]',
    soft: 'bg-white text-[#001a43] border border-[#c9d5ea]',
  };
  return (
    <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-black ${tones[tone]}`}>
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

function CarIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M5 16V11l2-5h10l2 5v5M5 16h14M5 16v2M19 16v2M7.5 13h.01M16.5 13h.01" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Leg({ leg }: { leg: PlanLeg }) {
  return (
    <div className="flex gap-4">
      <RailDot tone="soft">
        <CarIcon />
      </RailDot>
      <div className="min-w-0 flex-1 pb-8 pt-1">
        <p className="text-sm font-bold text-[#001a43]">
          {leg.from} <span className="text-[#a28116]">→</span> {leg.to}
        </p>
        <p className="mt-0.5 text-xs text-[#6d7280]">
          about {Math.round(leg.distanceKm)} km · {formatDrive(leg.driveMinutes)} drive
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
        ) : (
          <p className="mt-2 text-xs text-[#6d7280]">A short hop with no major towns in between.</p>
        )}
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
  onSelect,
}: {
  hotel: PlanHotel;
  selected: boolean;
  onSelect?: () => void;
}) {
  return (
    <article
      className={[
        'flex flex-col overflow-hidden rounded-2xl border bg-white transition',
        selected ? 'border-[#001a43] shadow-[0_16px_40px_rgba(0,26,67,0.14)] ring-2 ring-[#001a43]' : 'border-[#dfe8f4]',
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

function Stays({
  cluster,
  chosenId,
  onChoose,
}: {
  cluster: PlanCluster;
  chosenId?: string;
  onChoose?: (hotelId: string | null) => void;
}) {
  const nights = `${cluster.nights} night${cluster.nights === 1 ? '' : 's'}`;

  if (!onChoose) {
    const chosen = cluster.hotels.find((hotel) => hotel.id === chosenId);
    return (
      <div className="mt-5 border-t border-[#eef2f8] pt-4">
        <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#a28116]">Stay · {nights}</p>
        {chosen ? (
          <div className="mt-3 max-w-xs">
            <HotelCard hotel={chosen} selected />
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
          <p className="text-xs text-[#6d7280]">Pick one, or decide later</p>
        )}
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {cluster.hotels.map((hotel) => (
          <HotelCard
            key={hotel.id}
            hotel={hotel}
            selected={hotel.id === chosenId}
            onSelect={() => onChoose(hotel.id === chosenId ? null : hotel.id)}
          />
        ))}
      </div>
    </div>
  );
}

function ClusterCard({
  cluster,
  startDate,
  chosenId,
  onChoose,
}: {
  cluster: PlanCluster;
  startDate?: string | null;
  chosenId?: string;
  onChoose?: (hotelId: string | null) => void;
}) {
  const from = dateOfDay(startDate, cluster.dayFrom);
  const to = dateOfDay(startDate, cluster.dayTo);

  return (
    <div className="flex gap-4">
      <RailDot tone="gold">{cluster.index + 1}</RailDot>
      <section className="min-w-0 flex-1 pb-8">
        <div className="rounded-[1.5rem] border border-[#dfe8f4] bg-white p-5 shadow-[0_18px_50px_rgba(0,26,67,0.06)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-[0.66rem] font-bold uppercase tracking-[0.14em] text-[#a28116]">
                Cluster {cluster.index + 1} · {dayLabel(cluster.dayFrom, cluster.dayTo)}
                {from ? ` · ${from === to ? from : `${from} – ${to}`}` : ''}
              </p>
              <h3 className="mt-1 text-2xl font-black tracking-[-0.04em] text-[#001a43]">{cluster.name}</h3>
              <p className="text-xs text-[#6d7280]">
                {cluster.district} District · {cluster.stops.length} place{cluster.stops.length === 1 ? '' : 's'} · about{' '}
                {Math.round(cluster.hours)} h of sightseeing and driving
              </p>
            </div>
            <span
              className={[
                'rounded-full px-3 py-1 text-[0.68rem] font-bold uppercase tracking-[0.08em]',
                cluster.nights ? 'bg-[#eaf1ff] text-[#0b4fb3]' : 'bg-[#f1f3f7] text-[#566277]',
              ].join(' ')}
            >
              {cluster.nights ? `${cluster.nights} night${cluster.nights === 1 ? '' : 's'} here` : 'Last day, no overnight'}
            </span>
          </div>

          <ol className="mt-4 grid gap-3 sm:grid-cols-2">
            {cluster.stops.map((stop, index) => (
              <li key={stop.id}>
                <Link
                  href={`/locations/place/${stop.id}`}
                  className="flex items-center gap-3 rounded-xl border border-[#eef2f8] bg-[#f8fafd] p-2.5 transition hover:border-[#c9d5ea] hover:bg-white"
                >
                  <span className="relative shrink-0">
                    <img src={stop.image ?? fallbackImage} alt="" className="h-14 w-14 rounded-lg object-cover" />
                    <span className="absolute -left-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-[#001a43] text-[0.6rem] font-black text-white">
                      {index + 1}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-bold text-[#001a43]">{stop.name}</span>
                    <span className="block truncate text-xs text-[#6d7280]">
                      {[stop.district, stop.categories[0]].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ol>

          {cluster.nights > 0 ? <Stays cluster={cluster} chosenId={chosenId} onChoose={onChoose} /> : null}
        </div>
      </section>
    </div>
  );
}

export default function RouteView({ plan, startDate, hotelChoices, onChooseHotel }: RouteViewProps) {
  const placeCount = plan.clusters.reduce((sum, cluster) => sum + cluster.stops.length, 0);
  const nights = plan.clusters.reduce((sum, cluster) => sum + cluster.nights, 0);
  const chosen = plan.clusters.filter((cluster) => cluster.nights && hotelChoices[cluster.index]).length;
  const overnight = plan.clusters.filter((cluster) => cluster.nights).length;

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
        <Stat label="Days" value={`${plan.days}`} />
        <Stat label="Places" value={`${placeCount}`} />
        <Stat label="Clusters" value={`${plan.clusters.length}`} />
        <Stat label="Distance" value={`~${Math.round(plan.totalKm)} km`} />
        <Stat label="Driving" value={formatDrive(plan.driveMinutes)} />
      </div>

      {plan.warnings.length ? (
        <ul className="mt-4 space-y-1 rounded-2xl border border-[#f3dc9a] bg-[#fff8e6] px-5 py-3 text-sm text-[#7a5b00]">
          {plan.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}

      {overnight ? (
        <p className="mt-4 text-xs text-[#6d7280]">
          {nights} night{nights === 1 ? '' : 's'} across {overnight} cluster{overnight === 1 ? '' : 's'} · stays chosen for {chosen} of{' '}
          {overnight}
        </p>
      ) : null}

      <div className="relative mt-8">
        <span className="absolute bottom-6 left-5 top-5 w-px -translate-x-1/2 border-l-2 border-dashed border-[#c9d5ea]" aria-hidden="true" />

        <div className="flex gap-4 pb-8">
          <RailDot>
            <PinIcon />
          </RailDot>
          <div className="pt-1">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Journey starts</p>
            <p className="text-lg font-black tracking-[-0.03em] text-[#001a43]">{plan.start.name}</p>
          </div>
        </div>

        {plan.clusters.map((cluster) => (
          <div key={cluster.index}>
            <Leg leg={plan.legs[cluster.index]} />
            <ClusterCard
              cluster={cluster}
              startDate={startDate}
              chosenId={hotelChoices[cluster.index]}
              onChoose={onChooseHotel ? (hotelId) => onChooseHotel(cluster.index, hotelId) : undefined}
            />
          </div>
        ))}

        <div className="flex gap-4">
          <RailDot>✓</RailDot>
          <div className="pt-1">
            <p className="text-[0.66rem] font-bold uppercase tracking-[0.12em] text-[#6d7280]">Trip ends</p>
            <p className="text-lg font-black tracking-[-0.03em] text-[#001a43]">
              Day {plan.days}
              {dateOfDay(startDate, plan.days) ? ` · ${dateOfDay(startDate, plan.days)}` : ''} in {plan.clusters.at(-1)?.name}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
