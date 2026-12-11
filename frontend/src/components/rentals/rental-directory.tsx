'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { rentalProviders, rentalProvinces, type RentalFleetIcon, type RentalProvider } from '@/data/rentals';
import { fetchPublicRentals } from '@/lib/rentals-api';

const PAGE_SIZE = 6;
const ALL_PROVINCES = 'All Provinces';
const ALL_DISTRICTS = 'All Districts';
const ALL_VEHICLES = 'all';

const popularDistricts = ['Colombo', 'Kandy', 'Galle', 'Ella', 'Jaffna'];

const vehicleTypes: { key: RentalFleetIcon | typeof ALL_VEHICLES; label: string }[] = [
  { key: ALL_VEHICLES, label: 'All Vehicles' },
  { key: 'car', label: 'Cars' },
  { key: 'suv', label: 'SUVs & 4x4s' },
  { key: 'scooter', label: 'Scooters & Bikes' },
  { key: 'van', label: 'Vans' },
  { key: 'bus', label: 'Buses' },
  { key: 'electric', label: 'Electric' },
];

type SortKey = 'recommended' | 'rating' | 'fleet' | 'name';

// The directory shows a registered rental's real logo (or none yet) alongside static sample providers,
// which always have a bundled image — so only the directory's display type allows a null image.
type DirectoryProvider = Omit<RentalProvider, 'image'> & { image: string | null };

// Converts a live registered rental service into the directory's display shape; it has no fleet
// inventory yet, so "View Fleet" is disabled until a real per-vehicle catalog exists.
const toRentalProvider = (rental: Awaited<ReturnType<typeof fetchPublicRentals>>[number]): DirectoryProvider => ({
  id: `registered-${rental.id}`,
  name: rental.companyName,
  province: rental.province,
  district: rental.district,
  location: `${rental.province} Province, ${rental.city}`,
  rating: rental.rating,
  description: rental.description,
  image: rental.logoUrl,
  badge: { label: 'New on EVOLANKA', tone: 'new' },
  fleet: [],
  actionLabel: 'View Rates',
  profileAvailable: false,
});

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));

// "12 Sedans" → 12, "30+ Cars" → 30.
const fleetSize = (provider: DirectoryProvider) =>
  provider.fleet.reduce((total, item) => total + (Number.parseInt(item.label, 10) || 0), 0);

// A fleet entry counts only when it actually has vehicles ("0 Scooters" does not).
const hasVehicleType = (provider: DirectoryProvider, type: RentalFleetIcon) =>
  provider.fleet.some((item) => item.icon === type && Number.parseInt(item.label, 10) !== 0);

export function VehicleIcon({ icon }: { icon: RentalFleetIcon }) {
  const vehicleShapes: Record<RentalFleetIcon, ReactNode> = {
    car: (
      <>
        <path d="m4 14 1.8-5.1A2 2 0 0 1 7.7 7.5h8.6a2 2 0 0 1 1.9 1.4L20 14v4h-2v-2H6v2H4z" />
        <path d="M4.5 13.5h15M7 11h.01M17 11h.01" />
      </>
    ),
    suv: (
      <>
        <path d="m3.5 14 1.8-5.5A2 2 0 0 1 7.2 7h9.3a2 2 0 0 1 1.9 1.4l2.1 5.6v4h-2v-2H5.5v2h-2z" />
        <path d="M4 13.5h16M7 10h10M7 11h.01M17 11h.01" />
      </>
    ),
    scooter: (
      <>
        <circle cx="7" cy="17" r="2" />
        <circle cx="18" cy="17" r="2" />
        <path d="M9 17h5l2-6h3l1.5 4M14 17l-2-7H9m5 0h3m-8 0H7" />
      </>
    ),
    van: (
      <>
        <path d="M3 8h13a2 2 0 0 1 2 2v6H3zM18 11h2l2 3v2h-4z" />
        <path d="M6 16h.01M17 16h.01M4 11h12" />
      </>
    ),
    bus: (
      <>
        <path d="M5 5h14a2 2 0 0 1 2 2v10H3V7a2 2 0 0 1 2-2z" />
        <path d="M4 10h16M6 7.5h.01M10 7.5h.01M14 7.5h.01M18 7.5h.01M6 17v2m12-2v2" />
      </>
    ),
    electric: (
      <>
        <path d="m4 14 1.8-5.1A2 2 0 0 1 7.7 7.5h8.6a2 2 0 0 1 1.9 1.4L20 14v4h-2v-2H6v2H4z" />
        <path d="M4.5 13.5h15M13 8.5l-2 3h2l-2 3" />
      </>
    ),
  };

  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="rental-fleet-icon" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.7">
      {vehicleShapes[icon]}
    </svg>
  );
}

function FilterSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="space-y-2.5 border-b border-[#dce3f1] pb-4 last:border-0">
      <span className="block text-xs font-semibold uppercase tracking-wider text-[#001a43]">{title}</span>
      {children}
    </div>
  );
}

function CheckList({ options, selected, onToggle }: { options: string[]; selected: string[]; onToggle: (value: string) => void }) {
  return (
    <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
      {options.map((option) => {
        const checked = selected.includes(option);
        return (
          <label key={option} className="flex cursor-pointer select-none items-center gap-2.5 text-slate-600 transition hover:text-slate-900">
            <input type="checkbox" checked={checked} onChange={() => onToggle(option)} className="h-4 w-4 rounded border-slate-300 accent-[#001a43]" />
            <span className={`text-xs ${checked ? 'font-semibold text-[#001a43]' : 'font-normal'}`}>{option}</span>
          </label>
        );
      })}
    </div>
  );
}

const selectClass =
  'w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#001a43]';

function RentalCard({ provider }: { provider: DirectoryProvider }) {
  const size = fleetSize(provider);

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#dce3f1] bg-white shadow-xs transition-all duration-300 hover:border-[#b8c9ea] hover:shadow-lg">
      <div className="relative h-56 w-full overflow-hidden bg-slate-100">
        {provider.image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={provider.image} alt={`${provider.name} rental fleet`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-[#edf3ff] text-6xl font-black text-[#40506f]">{provider.name.charAt(0).toUpperCase()}</div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

        {provider.badge && (
          <div className="absolute right-3 top-3 rounded-full border border-white/20 bg-[#001a43]/90 px-3 py-1 shadow-xs backdrop-blur-md">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-white">{provider.badge.label}</span>
          </div>
        )}

        <div className="absolute bottom-3 left-4 flex items-center gap-1.5 text-xs font-normal text-white drop-shadow">
          <span className="material-symbols-outlined text-[16px] text-[#ffd977]">location_on</span>
          <span>{provider.location}</span>
        </div>
      </div>

      <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
        <div>
          <div className="mb-1.5 flex items-start justify-between gap-2">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">{provider.district} · Vehicle rental</span>
              <h3 className="text-base font-bold leading-snug text-[#001a43] transition group-hover:text-[#003d9b] sm:text-lg">{provider.name}</h3>
            </div>
            <div className="flex shrink-0 items-center gap-1 rounded-lg border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-xs font-bold text-[#735600]">
              {provider.rating > 0 ? (
                <>
                  <span className="material-symbols-outlined text-[15px] text-[#c9a227]" style={{ fontVariationSettings: "'FILL' 1" }}>
                    star
                  </span>
                  <span>{provider.rating.toFixed(1)}</span>
                </>
              ) : (
                <span>New</span>
              )}
            </div>
          </div>

          {provider.description && <p className="mt-2 line-clamp-2 text-xs font-normal leading-relaxed text-slate-500">{provider.description}</p>}

          {provider.fleet.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5" aria-label={`${provider.name} fleet`}>
              {provider.fleet.map((item) => (
                <li
                  key={item.label}
                  className="flex items-center gap-1.5 rounded-md border border-[#e2e8f0] bg-[#f4f7fc] px-2.5 py-0.5 text-[11px] font-medium text-slate-600 [&_svg]:h-4 [&_svg]:w-4"
                >
                  <VehicleIcon icon={item.icon} />
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex items-end justify-between border-t border-[#dce3f1] pt-3.5">
          <div>
            <span className="block text-[11px] font-normal text-slate-500">Fleet size</span>
            <span className="text-lg font-bold text-[#001a43]">{size > 0 ? `${size}+ vehicles` : 'Coming soon'}</span>
            <span className="block text-[10px] font-medium text-emerald-700">{provider.profileAvailable ? 'Online booking available' : 'Contact provider for rates'}</span>
          </div>

          {provider.profileAvailable ? (
            <Link
              href={`/rentals/${provider.id}`}
              className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#003d9b] hover:shadow-md"
            >
              <span>View Fleet</span>
              <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
            </Link>
          ) : (
            <button
              type="button"
              disabled
              title="Provider fleet details are coming soon"
              aria-describedby="rental-booking-note"
              className="cursor-not-allowed rounded-xl bg-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-500"
            >
              {provider.actionLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function RentalDirectory() {
  const [liveProviders, setLiveProviders] = useState<DirectoryProvider[]>([]);
  const [search, setSearch] = useState('');
  const [province, setProvince] = useState(ALL_PROVINCES);
  const [district, setDistrict] = useState(ALL_DISTRICTS);
  const [vehicleType, setVehicleType] = useState<RentalFleetIcon | typeof ALL_VEHICLES>(ALL_VEHICLES);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [selectedBadges, setSelectedBadges] = useState<string[]>([]);
  const [bookableOnly, setBookableOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('recommended');
  const [page, setPage] = useState(1);

  useEffect(() => {
    let active = true;
    fetchPublicRentals()
      .then((rentals) => {
        if (active) setLiveProviders(rentals.map(toRentalProvider));
      })
      .catch(() => {
        // The directory simply shows the sample providers when live registrations can't be loaded.
      });
    return () => {
      active = false;
    };
  }, []);

  const allProviders = useMemo<DirectoryProvider[]>(() => [...liveProviders, ...rentalProviders], [liveProviders]);

  const provinceOptions = useMemo(
    () => unique([...rentalProvinces, ...allProviders.map((provider) => provider.province)]),
    [allProviders],
  );

  const districtOptions = useMemo(() => {
    const inProvince = province === ALL_PROVINCES ? allProviders : allProviders.filter((provider) => provider.province === province);
    return [ALL_DISTRICTS, ...unique(inProvince.map((provider) => provider.district)).sort()];
  }, [province, allProviders]);

  const badgeOptions = useMemo(() => unique(allProviders.map((provider) => provider.badge?.label ?? '')).sort(), [allProviders]);

  // Every filter change starts again from the first page of results.
  const update =
    <T,>(setter: (value: T) => void) =>
    (value: T) => {
      setter(value);
      setPage(1);
    };

  const toggleBadge = (value: string) => {
    setSelectedBadges((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));
    setPage(1);
  };

  const chooseProvince = (value: string) => {
    setProvince(value);
    setDistrict(ALL_DISTRICTS);
    setPage(1);
  };

  // The popular-location chips pick a district and the province it belongs to.
  const chooseDistrict = (value: string) => {
    const match = allProviders.find((provider) => provider.district === value);
    setProvince(value === ALL_DISTRICTS || !match ? ALL_PROVINCES : match.province);
    setDistrict(value);
    setPage(1);
  };

  const filteredProviders = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = allProviders.filter((provider) => {
      const haystack = [provider.name, provider.location, provider.district, provider.description, ...provider.fleet.map((item) => item.label)]
        .join(' ')
        .toLowerCase();

      return (
        haystack.includes(query) &&
        (province === ALL_PROVINCES || provider.province === province) &&
        (district === ALL_DISTRICTS || provider.district === district) &&
        (vehicleType === ALL_VEHICLES || hasVehicleType(provider, vehicleType)) &&
        (minRating === null || provider.rating >= minRating) &&
        (selectedBadges.length === 0 || selectedBadges.includes(provider.badge?.label ?? '')) &&
        (!bookableOnly || provider.profileAvailable === true)
      );
    });

    switch (sortBy) {
      case 'rating':
        return [...matches].sort((a, b) => b.rating - a.rating);
      case 'fleet':
        return [...matches].sort((a, b) => fleetSize(b) - fleetSize(a));
      case 'name':
        return [...matches].sort((a, b) => a.name.localeCompare(b.name));
      default:
        return matches;
    }
  }, [allProviders, search, province, district, vehicleType, minRating, selectedBadges, bookableOnly, sortBy]);

  const totalPages = Math.ceil(filteredProviders.length / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(totalPages, 1));
  const pageProviders = filteredProviders.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  const hasActiveFilters =
    search !== '' ||
    province !== ALL_PROVINCES ||
    district !== ALL_DISTRICTS ||
    vehicleType !== ALL_VEHICLES ||
    minRating !== null ||
    selectedBadges.length > 0 ||
    bookableOnly;

  const clearAllFilters = () => {
    setSearch('');
    setProvince(ALL_PROVINCES);
    setDistrict(ALL_DISTRICTS);
    setVehicleType(ALL_VEHICLES);
    setMinRating(null);
    setSelectedBadges([]);
    setBookableOnly(false);
    setPage(1);
  };

  const vehicleLabel = vehicleTypes.find((type) => type.key === vehicleType)?.label;
  const chip = 'inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800';

  return (
    <div className="animate-in fade-in space-y-10 duration-300">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-[#001534] via-[#001a43] to-[#022d6f] p-8 text-white shadow-xl sm:p-12 md:p-14">
        <div className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://images.unsplash.com/photo-1494976388531-d1058494cdd8?auto=format&fit=crop&w=1800&q=80"
            alt="Car on an open road"
            className="h-full w-full object-cover opacity-30 saturate-120"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#001534]/95 via-[#001a43]/80 to-transparent" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#c9a227]/15 blur-3xl" />
        </div>
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffe28c] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ffe28c]" />
            Explore Sri Lanka, your way
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">Find your perfect ride.</h1>
          <p className="max-w-xl text-sm font-normal leading-relaxed text-white/85 sm:text-base">
            Reliable rental fleets for every journey, from premium SUVs in the hill country to scooters along the coast.
          </p>
        </div>
      </section>

      <section className="relative z-20 mx-auto -mt-6 max-w-5xl px-2 sm:-mt-12 sm:px-4">
        <div className="flex flex-col items-stretch gap-3 rounded-3xl border border-[#dce3f1] bg-white p-4 shadow-[0_20px_50px_rgba(0,26,67,0.10)] sm:p-5 md:flex-row md:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3 border-b border-[#dce3f1] px-3.5 py-2 md:border-b-0 md:border-r">
            <span className="material-symbols-outlined shrink-0 text-[22px] text-[#001a43]">search</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-500">Search rentals</span>
              <input
                type="text"
                placeholder="Provider name, town, or vehicle"
                value={search}
                onChange={(event) => update(setSearch)(event.target.value)}
                className="border-none bg-transparent p-0 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            {search && (
              <button type="button" onClick={() => update(setSearch)('')} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Clear search">
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 px-3.5 py-2">
            <span className="material-symbols-outlined shrink-0 text-[22px] text-[#001a43]">map</span>
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Province</span>
              <select
                aria-label="Province"
                value={province}
                onChange={(event) => chooseProvince(event.target.value)}
                className="cursor-pointer border-none bg-transparent p-0 text-sm font-normal text-slate-900 focus:outline-none"
              >
                {provinceOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            onClick={clearAllFilters}
            className="flex shrink-0 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-[#001a43] px-8 py-3.5 text-xs font-semibold text-white shadow-md transition hover:bg-[#003d9b] hover:shadow-lg sm:text-sm"
          >
            <span className="material-symbols-outlined text-[18px]">restart_alt</span>
            <span>Reset</span>
          </button>
        </div>

        <div className="no-scrollbar mt-3 flex items-center gap-2 overflow-x-auto px-3">
          <span className="whitespace-nowrap text-[11px] font-medium text-slate-500">Popular in Sri Lanka:</span>
          {[ALL_DISTRICTS, ...popularDistricts].map((name) => (
            <button
              key={name}
              type="button"
              onClick={() => chooseDistrict(name)}
              className={`cursor-pointer whitespace-nowrap rounded-full border px-3 py-1 text-xs transition ${
                district === name
                  ? 'border-[#001a43] bg-[#001a43]/10 font-semibold text-[#001a43]'
                  : 'border-slate-200 bg-white/80 font-normal text-slate-600 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              {name === ALL_DISTRICTS ? 'All Sri Lanka' : name}
            </button>
          ))}
        </div>
      </section>

      <section className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-2 text-xs">
        {vehicleTypes.map((type) => (
          <button
            key={type.key}
            type="button"
            onClick={() => update(setVehicleType)(type.key)}
            className={`flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-medium transition [&_svg]:h-4 [&_svg]:w-4 [&_svg]:text-current ${
              vehicleType === type.key ? 'bg-[#001a43] font-semibold text-white shadow-xs' : 'border border-[#dce3f1] bg-white text-slate-600 hover:text-[#001a43]'
            }`}
          >
            {type.key !== ALL_VEHICLES && <VehicleIcon icon={type.key} />}
            {type.label}
          </button>
        ))}
      </section>

      <section className="flex flex-col items-start gap-8 md:flex-row">
        <aside className="w-full shrink-0 space-y-5 rounded-2xl border border-[#dce3f1] bg-white p-5 shadow-xs md:sticky md:top-28 md:w-72">
          <div className="flex items-center justify-between border-b border-[#dce3f1] pb-3">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-[20px] text-[#001a43]">tune</span>
              <h2 className="text-sm font-bold tracking-wide text-[#001a43]">Filters</h2>
            </div>
            {hasActiveFilters && (
              <button type="button" onClick={clearAllFilters} className="cursor-pointer text-xs font-semibold text-[#b08d1f] hover:text-[#8c6f13] hover:underline">
                Clear all
              </button>
            )}
          </div>

          <FilterSection title="Location">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-500">Province</span>
              <select value={province} onChange={(event) => chooseProvince(event.target.value)} className={selectClass}>
                {provinceOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-500">District</span>
              <select value={district} onChange={(event) => update(setDistrict)(event.target.value)} className={selectClass}>
                {districtOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
          </FilterSection>

          <FilterSection title="Guest rating">
            <div className="flex items-center gap-2">
              {[4.5, 4, 3].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => update(setMinRating)(minRating === star ? null : star)}
                  className={`flex cursor-pointer items-center gap-1 rounded-xl border px-3 py-1.5 text-xs transition ${
                    minRating === star ? 'border-[#001a43] bg-[#001a43] font-semibold text-white' : 'border-slate-200 bg-slate-50 font-medium text-slate-700 hover:border-slate-300'
                  }`}
                >
                  <span>{star}+</span>
                  <span className="material-symbols-outlined text-[14px] text-amber-400" style={{ fontVariationSettings: "'FILL' 1" }}>
                    star
                  </span>
                </button>
              ))}
            </div>
          </FilterSection>

          <FilterSection title="Vehicle type">
            <div className="space-y-2">
              {vehicleTypes.map((type) => (
                <label key={type.key} className="flex cursor-pointer select-none items-center gap-2.5 text-slate-600 transition hover:text-slate-900">
                  <input
                    type="radio"
                    name="vehicle-type"
                    checked={vehicleType === type.key}
                    onChange={() => update(setVehicleType)(type.key)}
                    className="h-4 w-4 border-slate-300 accent-[#001a43]"
                  />
                  <span className={`text-xs ${vehicleType === type.key ? 'font-semibold text-[#001a43]' : 'font-normal'}`}>{type.label}</span>
                </label>
              ))}
            </div>
          </FilterSection>

          <FilterSection title="Provider type">
            {badgeOptions.length > 0 ? <CheckList options={badgeOptions} selected={selectedBadges} onToggle={toggleBadge} /> : <p className="text-xs text-slate-400">No providers yet.</p>}
          </FilterSection>

          <FilterSection title="Booking">
            <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-slate-600">
              <input type="checkbox" checked={bookableOnly} onChange={() => update(setBookableOnly)(!bookableOnly)} className="h-4 w-4 rounded border-slate-300 accent-[#001a43]" />
              Online booking available
            </label>
          </FilterSection>
        </aside>

        <div className="w-full flex-1 space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#dce3f1] bg-white px-5 py-3 shadow-xs sm:flex-row sm:items-center">
            <div className="text-xs font-medium text-slate-600" aria-live="polite">
              Showing <strong className="font-bold text-[#001a43]">{filteredProviders.length}</strong> rental {filteredProviders.length === 1 ? 'provider' : 'providers'} in Sri Lanka
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-normal text-slate-500">Sort by:</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortKey)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#001a43]"
              >
                <option value="recommended">Recommended</option>
                <option value="rating">Highest Guest Rating</option>
                <option value="fleet">Largest Fleet</option>
                <option value="name">Name: A to Z</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[11px] font-medium text-slate-500">Active:</span>
              {vehicleType !== ALL_VEHICLES && (
                <span className={chip}>
                  {vehicleLabel}
                  <button type="button" onClick={() => update(setVehicleType)(ALL_VEHICLES)} className="cursor-pointer hover:text-red-500" aria-label="Remove vehicle type">×</button>
                </span>
              )}
              {province !== ALL_PROVINCES && (
                <span className={chip}>
                  {province} Province
                  <button type="button" onClick={() => chooseProvince(ALL_PROVINCES)} className="cursor-pointer hover:text-red-500" aria-label="Remove province">×</button>
                </span>
              )}
              {district !== ALL_DISTRICTS && (
                <span className={chip}>
                  {district}
                  <button type="button" onClick={() => update(setDistrict)(ALL_DISTRICTS)} className="cursor-pointer hover:text-red-500" aria-label="Remove district">×</button>
                </span>
              )}
              {minRating !== null && (
                <span className={chip}>
                  {minRating}+ stars
                  <button type="button" onClick={() => update(setMinRating)(null)} className="cursor-pointer hover:text-red-500" aria-label="Remove rating">×</button>
                </span>
              )}
              {selectedBadges.map((badge) => (
                <span key={badge} className={chip}>
                  {badge}
                  <button type="button" onClick={() => toggleBadge(badge)} className="cursor-pointer hover:text-red-500" aria-label={`Remove ${badge}`}>×</button>
                </span>
              ))}
              {bookableOnly && (
                <span className={chip}>
                  Online booking
                  <button type="button" onClick={() => update(setBookableOnly)(false)} className="cursor-pointer hover:text-red-500" aria-label="Remove online booking">×</button>
                </span>
              )}
              <button type="button" onClick={clearAllFilters} className="ml-1 cursor-pointer text-xs font-semibold text-[#b08d1f] hover:underline">
                Reset all
              </button>
            </div>
          )}

          {pageProviders.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-[#dce3f1] bg-white p-12 text-center text-slate-600">
              <span className="material-symbols-outlined text-4xl text-slate-400">directions_car</span>
              <h3 className="text-base font-bold text-[#001a43]">No rental providers found</h3>
              <p className="mx-auto max-w-sm text-xs font-normal text-slate-500">No providers match all your selected filters. Try another location or clear some filters.</p>
              <button type="button" onClick={clearAllFilters} className="mt-2 cursor-pointer rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#003d9b]">
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {pageProviders.map((provider) => (
                <RentalCard key={provider.id} provider={provider} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <nav className="flex items-center justify-center gap-2 pt-4" aria-label="Rental providers pages">
              <button
                type="button"
                onClick={() => setPage(currentPage - 1)}
                disabled={currentPage === 1}
                aria-label="Previous page"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#dce3f1] bg-white text-[#001a43] transition hover:border-[#001a43] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_left</span>
              </button>
              {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNumber) => (
                <button
                  key={pageNumber}
                  type="button"
                  onClick={() => setPage(pageNumber)}
                  aria-current={currentPage === pageNumber ? 'page' : undefined}
                  className={`h-9 w-9 cursor-pointer rounded-xl text-xs font-semibold transition ${
                    currentPage === pageNumber ? 'bg-[#001a43] text-white shadow-xs' : 'border border-[#dce3f1] bg-white text-slate-600 hover:text-[#001a43]'
                  }`}
                >
                  {pageNumber}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPage(currentPage + 1)}
                disabled={currentPage === totalPages}
                aria-label="Next page"
                className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-xl border border-[#dce3f1] bg-white text-[#001a43] transition hover:border-[#001a43] disabled:cursor-not-allowed disabled:opacity-40"
              >
                <span className="material-symbols-outlined text-[18px]">chevron_right</span>
              </button>
            </nav>
          )}

          <p id="rental-booking-note" className="text-center text-[11px] font-normal text-slate-500">
            Online booking and vehicle-level rates are not available for every provider yet. Confirm current vehicle details and availability directly with each provider.
          </p>
        </div>
      </section>
    </div>
  );
}
