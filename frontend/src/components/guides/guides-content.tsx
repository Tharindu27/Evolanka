'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

import WishlistButton from '@/components/common/wishlist-button';
import { fetchPublicTourGuides, type PublicTourGuide } from '@/lib/guides-api';

const ALL_GUIDES = 'All Guides';
const ALL_DISTRICTS = 'All Sri Lanka';
const MAX_TAGS = 4;
const PRICE_MIN = 0;
const PRICE_MAX = 300;
const DAY_MS = 24 * 60 * 60 * 1000;

const baseCategories = ['National Guide', 'Chauffeur Guide', 'Site / Area Guide', 'Adventure & Trekking Guide'];
const popularDistricts = ['Galle', 'Kandy', 'Colombo', 'Ella', 'Yala'];

type SortKey = 'recommended' | 'price-asc' | 'price-desc' | 'experience' | 'rating';

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
const specialities = (guide: PublicTourGuide) => unique([...guide.expertise, ...guide.skills]);
const toDate = (value: string) => new Date(`${value}T00:00:00`);

// "Weekdays" and "Weekends" restrict days of the week; "Seasonal" and empty availability are treated as open.
function isAvailableOn(guide: PublicTourGuide, date: Date) {
  const modes = guide.availability.map((item) => item.toLowerCase());
  if (modes.length === 0 || modes.some((mode) => mode.includes('season') || mode.includes('any') || mode.includes('flex'))) return true;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  return weekend ? modes.some((mode) => mode.includes('weekend')) : modes.some((mode) => mode.includes('weekday'));
}

function isAvailableForTrip(guide: PublicTourGuide, start: string, end: string) {
  if (!start && !end) return true;
  const first = toDate(start || end);
  const last = toDate(end || start);
  if (last < first) return false;

  const earliest = new Date();
  earliest.setHours(0, 0, 0, 0);
  earliest.setTime(earliest.getTime() + guide.advanceBookingDays * DAY_MS);
  if (first < earliest) return false;

  const days = Math.min(Math.round((last.getTime() - first.getTime()) / DAY_MS), 60);
  for (let offset = 0; offset <= days; offset += 1) {
    if (!isAvailableOn(guide, new Date(first.getTime() + offset * DAY_MS))) return false;
  }
  return true;
}

function ratingLabel(guide: PublicTourGuide) {
  return guide.reviews > 0 ? `${guide.reviews} ${guide.reviews === 1 ? 'review' : 'reviews'}` : 'No reviews yet';
}

function FilterSection({ title, children }: { title: string; children: React.ReactNode }) {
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

export default function GuidesContent() {
  const [guides, setGuides] = useState<PublicTourGuide[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [search, setSearch] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [district, setDistrict] = useState(ALL_DISTRICTS);
  const [category, setCategory] = useState(ALL_GUIDES);
  const [maxPrice, setMaxPrice] = useState(PRICE_MAX);
  const [minRating, setMinRating] = useState<number | null>(null);
  const [selectedLanguages, setSelectedLanguages] = useState<string[]>([]);
  const [selectedSpecialities, setSelectedSpecialities] = useState<string[]>([]);
  const [customOnly, setCustomOnly] = useState(false);
  const [vehicleOnly, setVehicleOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>('recommended');

  useEffect(() => {
    let active = true;
    fetchPublicTourGuides()
      .then((data) => {
        if (!active) return;
        setGuides(data);
        setStatus('ready');
      })
      .catch(() => active && setStatus('error'));
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => [ALL_GUIDES, ...unique([...baseCategories, ...guides.flatMap((guide) => guide.guideLevels)])], [guides]);
  const languageOptions = useMemo(() => unique(guides.flatMap((guide) => guide.languages)).sort(), [guides]);
  const specialityOptions = useMemo(() => unique(guides.flatMap((guide) => guide.expertise)).sort(), [guides]);

  const toggle = (setter: React.Dispatch<React.SetStateAction<string[]>>) => (value: string) =>
    setter((current) => (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]));

  const filteredGuides = useMemo(() => {
    const query = search.trim().toLowerCase();
    const matches = guides.filter((guide) => {
      const haystack = [guide.name, guide.headline ?? '', guide.location, guide.district, ...guide.regions, ...guide.guideLevels, ...specialities(guide), ...guide.languages]
        .join(' ')
        .toLowerCase();
      const place = [guide.location, guide.district, ...guide.regions].join(' ').toLowerCase();

      return (
        haystack.includes(query) &&
        (district === ALL_DISTRICTS || place.includes(district.toLowerCase())) &&
        (category === ALL_GUIDES || guide.guideLevels.includes(category)) &&
        (guide.pricePerDay === null || guide.pricePerDay <= maxPrice) &&
        (minRating === null || guide.rating >= minRating) &&
        selectedLanguages.every((language) => guide.languages.includes(language)) &&
        selectedSpecialities.every((item) => guide.expertise.includes(item)) &&
        (!customOnly || guide.customToursAvailable) &&
        (!vehicleOnly || guide.vehicle !== null) &&
        isAvailableForTrip(guide, startDate, endDate)
      );
    });

    const price = (guide: PublicTourGuide) => guide.pricePerDay ?? Number.POSITIVE_INFINITY;
    switch (sortBy) {
      case 'price-asc':
        return [...matches].sort((a, b) => price(a) - price(b));
      case 'price-desc':
        return [...matches].sort((a, b) => (b.pricePerDay ?? -1) - (a.pricePerDay ?? -1));
      case 'experience':
        return [...matches].sort((a, b) => b.yearsExperience - a.yearsExperience);
      case 'rating':
        return [...matches].sort((a, b) => b.rating - a.rating || b.reviews - a.reviews);
      default:
        return matches;
    }
  }, [guides, search, district, category, maxPrice, minRating, selectedLanguages, selectedSpecialities, customOnly, vehicleOnly, startDate, endDate, sortBy]);

  const hasActiveFilters =
    search !== '' ||
    startDate !== '' ||
    endDate !== '' ||
    district !== ALL_DISTRICTS ||
    category !== ALL_GUIDES ||
    maxPrice !== PRICE_MAX ||
    minRating !== null ||
    selectedLanguages.length > 0 ||
    selectedSpecialities.length > 0 ||
    customOnly ||
    vehicleOnly;

  const clearAllFilters = () => {
    setSearch('');
    setStartDate('');
    setEndDate('');
    setDistrict(ALL_DISTRICTS);
    setCategory(ALL_GUIDES);
    setMaxPrice(PRICE_MAX);
    setMinRating(null);
    setSelectedLanguages([]);
    setSelectedSpecialities([]);
    setCustomOnly(false);
    setVehicleOnly(false);
  };

  const chip = 'inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-800';

  return (
    <div className="animate-in fade-in space-y-10 duration-300">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-r from-[#001534] via-[#001a43] to-[#022d6f] p-8 text-white shadow-xl sm:p-12 md:p-14">
        <div className="absolute inset-0 z-0">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://images.unsplash.com/photo-1546708973-b339540b5162?auto=format&fit=crop&w=1800&q=80"
            alt="Sri Lanka scenic hill country landscape"
            className="h-full w-full object-cover opacity-30 saturate-120"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#001534]/95 via-[#001a43]/80 to-transparent" />
          <div className="pointer-events-none absolute -right-20 -top-20 h-80 w-80 rounded-full bg-[#c9a227]/15 blur-3xl" />
        </div>
        <div className="relative z-10 max-w-2xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-[0.2em] text-[#ffe28c] backdrop-blur-md">
            <span className="h-1.5 w-1.5 rounded-full bg-[#ffe28c]" />
            Explore With Confidence
          </div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-5xl">Find your local expert.</h1>
          <p className="max-w-xl text-sm font-normal leading-relaxed text-white/85 sm:text-base">
            Discover Sri Lanka through the insight of vetted local guides, from ancient cities and wild coastlines to the hill country.
          </p>
        </div>
      </section>

      <section className="relative z-20 mx-auto -mt-6 max-w-5xl px-2 sm:-mt-12 sm:px-4">
        <div className="flex flex-col items-stretch gap-3 rounded-3xl border border-[#dce3f1] bg-white p-4 shadow-[0_20px_50px_rgba(0,26,67,0.10)] sm:p-5 md:flex-row md:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3 border-b border-[#dce3f1] px-3.5 py-2 md:border-b-0 md:border-r">
            <span className="material-symbols-outlined shrink-0 text-[22px] text-[#001a43]">search</span>
            <div className="flex min-w-0 flex-1 flex-col">
              <span className="whitespace-nowrap text-[11px] font-semibold uppercase tracking-wider text-slate-500">Search guides</span>
              <input
                type="text"
                placeholder="Name, destination, or interest"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                className="border-none bg-transparent p-0 text-sm font-normal text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
            {search && (
              <button type="button" onClick={() => setSearch('')} className="p-1 text-slate-400 hover:text-slate-600" aria-label="Clear search">
                <span className="material-symbols-outlined text-sm">close</span>
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-3 border-b border-[#dce3f1] px-3.5 py-2 md:border-b-0 md:border-r">
            <span className="material-symbols-outlined shrink-0 text-[22px] text-[#001a43]">calendar_month</span>
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Start date</span>
              <input
                type="date"
                aria-label="Trip start date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="border-none bg-transparent p-0 text-sm font-normal text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3 px-3.5 py-2">
            <span className="material-symbols-outlined shrink-0 text-[22px] text-[#001a43]">event_available</span>
            <div className="flex flex-col">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">End date</span>
              <input
                type="date"
                aria-label="Trip end date"
                min={startDate || undefined}
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="border-none bg-transparent p-0 text-sm font-normal text-slate-900 focus:outline-none"
              />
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
              onClick={() => setDistrict(name)}
              className={`cursor-pointer whitespace-nowrap rounded-full border px-3 py-1 text-xs transition ${
                district === name
                  ? 'border-[#001a43] bg-[#001a43]/10 font-semibold text-[#001a43]'
                  : 'border-slate-200 bg-white/80 font-normal text-slate-600 hover:border-slate-400 hover:text-slate-900'
              }`}
            >
              {name}
            </button>
          ))}
        </div>
      </section>

      <section className="no-scrollbar flex items-center gap-2.5 overflow-x-auto pb-2 text-xs">
        {categories.map((name) => (
          <button
            key={name}
            type="button"
            onClick={() => setCategory(name)}
            className={`cursor-pointer whitespace-nowrap rounded-full px-5 py-2.5 text-xs font-medium transition ${
              category === name ? 'bg-[#001a43] font-semibold text-white shadow-xs' : 'border border-[#dce3f1] bg-white text-slate-600 hover:text-[#001a43]'
            }`}
          >
            {name}
          </button>
        ))}
      </section>

      <section className="flex flex-col items-start gap-8 md:flex-row">
        <aside className="sticky top-28 w-full shrink-0 space-y-5 rounded-2xl border border-[#dce3f1] bg-white p-5 shadow-xs md:w-72">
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

          <FilterSection title="Price per day">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-slate-500">Up to ${maxPrice}{maxPrice === PRICE_MAX ? '+' : ''}</span>
            </div>
            <input type="range" min={PRICE_MIN} max={PRICE_MAX} step={5} value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} className="w-full cursor-pointer accent-[#001a43]" />
            <div className="flex items-center justify-between text-[11px] font-normal text-slate-500">
              <span>${PRICE_MIN}</span>
              <span>${PRICE_MAX}+</span>
            </div>
          </FilterSection>

          <FilterSection title="Guest rating">
            <div className="flex items-center gap-2">
              {[5, 4, 3].map((star) => (
                <button
                  key={star}
                  type="button"
                  onClick={() => setMinRating((current) => (current === star ? null : star))}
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

          <FilterSection title="Language">
            {languageOptions.length > 0 ? <CheckList options={languageOptions} selected={selectedLanguages} onToggle={toggle(setSelectedLanguages)} /> : <p className="text-xs text-slate-400">No guides yet.</p>}
          </FilterSection>

          <FilterSection title="Specialization">
            {specialityOptions.length > 0 ? <CheckList options={specialityOptions} selected={selectedSpecialities} onToggle={toggle(setSelectedSpecialities)} /> : <p className="text-xs text-slate-400">No guides yet.</p>}
          </FilterSection>

          <FilterSection title="Tour options">
            <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-slate-600">
              <input type="checkbox" checked={customOnly} onChange={() => setCustomOnly((value) => !value)} className="h-4 w-4 rounded border-slate-300 accent-[#001a43]" />
              Custom tours available
            </label>
            <label className="flex cursor-pointer select-none items-center gap-2.5 text-xs text-slate-600">
              <input type="checkbox" checked={vehicleOnly} onChange={() => setVehicleOnly((value) => !value)} className="h-4 w-4 rounded border-slate-300 accent-[#001a43]" />
              Vehicle provided
            </label>
          </FilterSection>
        </aside>

        <div className="w-full flex-1 space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-[#dce3f1] bg-white px-5 py-3 shadow-xs sm:flex-row sm:items-center">
            <div className="text-xs font-medium text-slate-600">
              {status === 'loading' ? (
                'Loading guides…'
              ) : (
                <>
                  Showing <strong className="font-bold text-[#001a43]">{filteredGuides.length}</strong> verified {filteredGuides.length === 1 ? 'guide' : 'guides'} in Sri Lanka
                </>
              )}
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className="font-normal text-slate-500">Sort by:</span>
              <select
                value={sortBy}
                onChange={(event) => setSortBy(event.target.value as SortKey)}
                className="cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-[#001a43]"
              >
                <option value="recommended">Recommended Guides</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="experience">Most Experienced</option>
                <option value="rating">Highest Guest Rating</option>
              </select>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-[11px] font-medium text-slate-500">Active:</span>
              {category !== ALL_GUIDES && (
                <span className={chip}>
                  {category}
                  <button type="button" onClick={() => setCategory(ALL_GUIDES)} className="cursor-pointer hover:text-red-500" aria-label={`Remove ${category}`}>×</button>
                </span>
              )}
              {district !== ALL_DISTRICTS && (
                <span className={chip}>
                  Location: {district}
                  <button type="button" onClick={() => setDistrict(ALL_DISTRICTS)} className="cursor-pointer hover:text-red-500" aria-label="Remove location">×</button>
                </span>
              )}
              {(startDate || endDate) && (
                <span className={chip}>
                  {startDate || '…'} → {endDate || '…'}
                  <button type="button" onClick={() => { setStartDate(''); setEndDate(''); }} className="cursor-pointer hover:text-red-500" aria-label="Remove dates">×</button>
                </span>
              )}
              {minRating !== null && (
                <span className={chip}>
                  {minRating}+ stars
                  <button type="button" onClick={() => setMinRating(null)} className="cursor-pointer hover:text-red-500" aria-label="Remove rating">×</button>
                </span>
              )}
              {[...selectedLanguages.map((value) => ({ value, remove: () => toggle(setSelectedLanguages)(value) })), ...selectedSpecialities.map((value) => ({ value, remove: () => toggle(setSelectedSpecialities)(value) }))].map((item) => (
                <span key={item.value} className={chip}>
                  {item.value}
                  <button type="button" onClick={item.remove} className="cursor-pointer hover:text-red-500" aria-label={`Remove ${item.value}`}>×</button>
                </span>
              ))}
              <button type="button" onClick={clearAllFilters} className="ml-1 cursor-pointer text-xs font-semibold text-[#b08d1f] hover:underline">
                Reset all
              </button>
            </div>
          )}

          {status === 'loading' ? (
            <div className="rounded-2xl border border-[#dce3f1] bg-white p-12 text-center text-xs text-slate-500">Loading guides…</div>
          ) : status === 'error' ? (
            <div className="space-y-3 rounded-2xl border border-[#dce3f1] bg-white p-12 text-center text-slate-600">
              <span className="material-symbols-outlined text-4xl text-slate-400">cloud_off</span>
              <h3 className="text-base font-bold text-[#001a43]">We couldn&apos;t load the guides</h3>
              <p className="mx-auto max-w-sm text-xs font-normal text-slate-500">Please check your connection and try again.</p>
              <button type="button" onClick={() => window.location.reload()} className="mt-2 cursor-pointer rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#003d9b]">
                Retry
              </button>
            </div>
          ) : filteredGuides.length === 0 ? (
            <div className="space-y-3 rounded-2xl border border-[#dce3f1] bg-white p-12 text-center text-slate-600">
              <span className="material-symbols-outlined text-4xl text-slate-400">person_search</span>
              <h3 className="text-base font-bold text-[#001a43]">No guides found</h3>
              <p className="mx-auto max-w-sm text-xs font-normal text-slate-500">No guides match all your selected filters. Try other dates or clear some filters.</p>
              <button type="button" onClick={clearAllFilters} className="mt-2 cursor-pointer rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-semibold text-white transition hover:bg-[#003d9b]">
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              {filteredGuides.map((guide) => {
                const tags = unique([...guide.languages, ...specialities(guide)]);
                return (
                  <div key={guide.id} className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-[#dce3f1] bg-white shadow-xs transition-all duration-300 hover:border-[#b8c9ea] hover:shadow-lg">
                    <div className="relative h-60 w-full overflow-hidden bg-slate-100">
                      {guide.photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={guide.photoUrl} alt={guide.name} className="h-full w-full object-cover object-top transition-transform duration-700 group-hover:scale-105" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#edf3ff] text-6xl font-black text-[#40506f]">{guide.name.charAt(0).toUpperCase()}</div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

                      <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
                        <WishlistButton kind="tour-guide" id={guide.id} name={guide.name} />
                        {guide.guideLevels[0] && (
                          <div className="rounded-full border border-white/20 bg-[#001a43]/90 px-3 py-1 shadow-xs backdrop-blur-md">
                            <span className="text-[10px] font-semibold uppercase tracking-wider text-white">{guide.guideLevels[0]}</span>
                          </div>
                        )}
                      </div>

                      <div className="absolute bottom-3 left-4 flex items-center gap-1.5 text-xs font-normal text-white drop-shadow">
                        <span className="material-symbols-outlined text-[16px] text-[#ffd977]">location_on</span>
                        <span>{guide.location}</span>
                      </div>
                    </div>

                    <div className="flex flex-1 flex-col justify-between space-y-4 p-5">
                      <div>
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <div>
                            <span className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                              {guide.headline || `${guide.yearsExperience} ${guide.yearsExperience === 1 ? 'year' : 'years'} experience`}
                            </span>
                            <h3 className="text-base font-bold leading-snug text-[#001a43] transition group-hover:text-[#003d9b] sm:text-lg">{guide.name}</h3>
                          </div>
                          <div className="flex shrink-0 flex-col items-end">
                            <div className="flex items-center gap-1 rounded-lg border border-amber-200/60 bg-amber-50 px-2 py-0.5 text-xs font-bold text-[#735600]">
                              {guide.reviews > 0 ? (
                                <>
                                  <span className="material-symbols-outlined text-[15px] text-[#c9a227]" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
                                  <span>{guide.rating.toFixed(1)}</span>
                                </>
                              ) : (
                                <span>New</span>
                              )}
                            </div>
                            <span className="mt-0.5 text-[11px] font-normal text-slate-500">{ratingLabel(guide)}</span>
                          </div>
                        </div>

                        {guide.bio && <p className="mt-2 line-clamp-2 text-xs font-normal leading-relaxed text-slate-500">{guide.bio}</p>}

                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {tags.slice(0, MAX_TAGS).map((tag) => (
                            <span key={tag} className="rounded-md border border-[#e2e8f0] bg-[#f4f7fc] px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                              {tag}
                            </span>
                          ))}
                          {tags.length > MAX_TAGS && <span className="px-1.5 py-0.5 text-[11px] font-medium text-slate-500">+{tags.length - MAX_TAGS} more</span>}
                        </div>
                      </div>

                      <div className="flex items-end justify-between border-t border-[#dce3f1] pt-3.5">
                        <div>
                          <span className="block text-[11px] font-normal text-slate-500">Starting from</span>
                          {guide.pricePerDay === null ? (
                            <span className="text-sm font-bold text-[#001a43]">Price on request</span>
                          ) : (
                            <div className="flex items-baseline gap-1">
                              <span className="text-lg font-bold text-[#001a43]">${guide.pricePerDay}</span>
                              <span className="text-[11px] font-normal text-slate-500">/ day</span>
                            </div>
                          )}
                          <span className="block text-[10px] font-medium text-emerald-700">
                            {guide.vehicle ? 'Vehicle available' : `${guide.yearsExperience} yrs experience`}
                          </span>
                        </div>

                        <Link
                          href={`/tour-guides/${guide.id}`}
                          className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#003d9b] hover:shadow-md"
                        >
                          <span>View Profile</span>
                          <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
