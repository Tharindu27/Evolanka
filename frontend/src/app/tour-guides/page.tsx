'use client';

import Footer from '@/components/common/footer';
import Navbar from '@/components/common/navbar';
import { fetchPublicTourGuides, type PublicTourGuide } from '@/lib/guides-api';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

const ALL_TYPES = 'All Types';
const ANY_SPECIALITY = 'Any Speciality';
const ANY_LANGUAGE = 'Any Language';
const ALL_DISTRICTS = 'All Districts';

const baseGuideTypes = ['National Guide', 'Chauffeur Guide', 'Site / Area Guide', 'Adventure & Trekking Guide'];
const baseSpecializations = ['Culture', 'Wildlife', 'Adventure', 'Food', 'History'];
const baseLanguages = ['English', 'German', 'French', 'Sinhala', 'Mandarin'];
const baseDistricts = ['Colombo', 'Kandy', 'Galle', 'Matara', 'Anuradhapura', 'Badulla'];

const unique = (values: string[]) => Array.from(new Set(values.filter(Boolean)));
const MAX_TAGS = 6;
const specialities = (guide: PublicTourGuide) => unique([...guide.expertise, ...guide.skills]);

function matchesGuide(guide: PublicTourGuide, query: string, guideType: string, specialization: string, language: string, district: string) {
  const searchableGuide = [
    guide.name,
    guide.headline ?? '',
    guide.location,
    guide.district,
    ...guide.guideLevels,
    ...guide.regions,
    ...specialities(guide),
    ...guide.languages,
  ]
    .join(' ')
    .toLowerCase();

  const wanted = specialization.toLowerCase();

  return (
    searchableGuide.includes(query.trim().toLowerCase()) &&
    (guideType === ALL_TYPES || guide.guideLevels.includes(guideType)) &&
    (specialization === ANY_SPECIALITY || specialities(guide).some((item) => item.toLowerCase().includes(wanted))) &&
    (language === ANY_LANGUAGE || guide.languages.includes(language)) &&
    (district === ALL_DISTRICTS || guide.district === district)
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}) {
  return (
    <label className="block">
      <span className="tour-guides-filter-label">{label}</span>
      <select className="tour-guides-control" value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </label>
  );
}

export default function TourGuidesPage() {
  const [guides, setGuides] = useState<PublicTourGuide[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [search, setSearch] = useState('');
  const [guideType, setGuideType] = useState(ALL_TYPES);
  const [specialization, setSpecialization] = useState(ANY_SPECIALITY);
  const [language, setLanguage] = useState(ANY_LANGUAGE);
  const [district, setDistrict] = useState(ALL_DISTRICTS);
  const [visibleCount, setVisibleCount] = useState(3);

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

  const guideTypes = useMemo(() => [ALL_TYPES, ...unique([...baseGuideTypes, ...guides.flatMap((guide) => guide.guideLevels)])], [guides]);
  const specializations = useMemo(() => [ANY_SPECIALITY, ...unique([...baseSpecializations, ...guides.flatMap((guide) => guide.expertise)])], [guides]);
  const languages = useMemo(() => [ANY_LANGUAGE, ...unique([...baseLanguages, ...guides.flatMap((guide) => guide.languages)])], [guides]);
  const districts = useMemo(() => [ALL_DISTRICTS, ...unique([...baseDistricts, ...guides.map((guide) => guide.district)])], [guides]);

  const filteredGuides = useMemo(
    () => guides.filter((guide) => matchesGuide(guide, search, guideType, specialization, language, district)),
    [guides, search, guideType, specialization, language, district],
  );

  const resetFilters = () => {
    setSearch('');
    setGuideType(ALL_TYPES);
    setSpecialization(ANY_SPECIALITY);
    setLanguage(ANY_LANGUAGE);
    setDistrict(ALL_DISTRICTS);
    setVisibleCount(3);
  };

  const updateFilter = (update: () => void) => {
    update();
    setVisibleCount(3);
  };

  return (
    <div className="min-h-screen bg-[#f8fbff] text-[#001a43]">
      <Navbar />

      <main className="mx-auto max-w-[1440px] px-4 pb-24 pt-24 sm:px-6 md:px-8 lg:px-12">
        <section className="tour-guides-hero">
          <div className="tour-guides-hero-image" />
          <div className="tour-guides-hero-overlay" />
          <div className="relative z-10 max-w-2xl p-7 sm:p-10 lg:p-12">
            <span className="inline-flex rounded-full border border-white/25 bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.24em] text-[#ffe28c] backdrop-blur">
              Explore with confidence
            </span>
            <h1 className="mt-5 text-4xl font-black leading-tight text-white sm:text-5xl lg:text-6xl">Find your local expert.</h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
              Discover Sri Lanka through the insight of vetted local guides, from ancient cities and wild coastlines to the hill country.
            </p>
          </div>
        </section>

        <section className="tour-guides-filter-panel" aria-label="Find a tour guide">
          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="tour-guides-filter-label">Start date</span>
              <input className="tour-guides-control" type="date" aria-label="Trip start date" />
            </label>
            <label className="block">
              <span className="tour-guides-filter-label">End date</span>
              <input className="tour-guides-control" type="date" aria-label="Trip end date" />
            </label>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-[1.55fr_repeat(4,minmax(0,1fr))]">
            <label className="block">
              <span className="tour-guides-filter-label">Search guides</span>
              <span className="relative block">
                <svg aria-hidden="true" viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 fill-none stroke-[#657089] stroke-2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.5-3.5" />
                </svg>
                <input
                  className="tour-guides-control tour-guides-control-search"
                  type="search"
                  value={search}
                  onChange={(event) => updateFilter(() => setSearch(event.target.value))}
                  placeholder="Name, destination, or interest"
                />
              </span>
            </label>
            <FilterSelect label="Guide type" value={guideType} onChange={(value) => updateFilter(() => setGuideType(value))} options={guideTypes} />
            <FilterSelect label="Specialization" value={specialization} onChange={(value) => updateFilter(() => setSpecialization(value))} options={specializations} />
            <FilterSelect label="Language" value={language} onChange={(value) => updateFilter(() => setLanguage(value))} options={languages} />
            <FilterSelect label="District" value={district} onChange={(value) => updateFilter(() => setDistrict(value))} options={districts} />
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-[#dce3f1] pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm font-medium text-[#59637a]">
              {status === 'loading' ? 'Loading guides…' : `${filteredGuides.length} ${filteredGuides.length === 1 ? 'guide' : 'guides'} matched your search`}
            </p>
            <button type="button" className="text-sm font-bold text-[#001a43] underline decoration-[#c9a227] decoration-2 underline-offset-4 hover:text-[#c9a227]" onClick={resetFilters}>
              Clear filters
            </button>
          </div>
        </section>

        <section className="mt-14" aria-labelledby="guide-results-heading">
          <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.2em] text-[#b08d1f]">Vetted local knowledge</p>
              <h2 id="guide-results-heading" className="mt-2 text-3xl font-black tracking-tight text-[#001a43] sm:text-4xl">
                Meet your guide
              </h2>
            </div>
            <p className="text-sm text-[#59637a]">Profiles curated for memorable, responsible travel.</p>
          </div>

          {status === 'loading' ? (
            <p className="py-16 text-center text-[#59637a]">Loading guides…</p>
          ) : status === 'error' ? (
            <div className="rounded-3xl border border-dashed border-[#bdc9dd] bg-white px-6 py-16 text-center">
              <h3 className="text-xl font-black text-[#001a43]">We couldn&apos;t load the guides.</h3>
              <p className="mt-2 text-[#59637a]">Please check your connection and try again.</p>
              <button type="button" onClick={() => window.location.reload()} className="btn-primary mt-6 rounded-xl px-5 py-3 text-sm font-bold">
                Retry
              </button>
            </div>
          ) : filteredGuides.length > 0 ? (
            <>
              <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
                {filteredGuides.slice(0, visibleCount).map((guide) => (
                  <article key={guide.id} className="tour-guide-card group">
                    <div className="relative h-64 overflow-hidden">
                      {guide.photoUrl ? (
                        <div className="h-full w-full bg-cover bg-[position:50%_8%] transition-transform duration-500 group-hover:scale-105" style={{ backgroundImage: `url("${guide.photoUrl}")` }} />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-[#edf3ff] text-6xl font-black text-[#40506f]">{guide.name.charAt(0).toUpperCase()}</div>
                      )}
                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#001a43]/70 to-transparent" />
                      {guide.guideLevels[0] ? (
                        <span className="absolute left-4 top-4 rounded-full bg-[#001a43] px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-white shadow-lg">
                          {guide.guideLevels[0]}
                        </span>
                      ) : null}
                    </div>
                    <div className="p-6">
                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <h3 className="text-2xl font-black tracking-tight text-[#001a43]">{guide.name}</h3>
                          {guide.headline ? <p className="mt-1 text-sm font-semibold text-[#b08d1f]">{guide.headline}</p> : null}
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#fff7dc] px-2.5 py-1 text-sm font-bold text-[#735600]">
                          {guide.reviews > 0 ? (
                            <>
                              <span aria-hidden="true">★</span> {guide.rating.toFixed(1)}
                            </>
                          ) : (
                            'New'
                          )}
                        </span>
                      </div>
                      <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#4e5568]">
                        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4 fill-[#c9a227]">
                          <path d="M12 2a7 7 0 0 0-7 7c0 5.25 7 13 7 13s7-7.75 7-13a7 7 0 0 0-7-7Zm0 10.25A3.25 3.25 0 1 1 12 5.75a3.25 3.25 0 0 1 0 6.5Z" />
                        </svg>
                        {guide.location}
                      </p>
                      {guide.bio ? <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-[#59637a]">{guide.bio}</p> : null}
                      <div className="mt-5 flex flex-wrap gap-2">
                        {unique([...guide.languages, ...specialities(guide)]).slice(0, MAX_TAGS).map((tag) => (
                          <span key={tag} className="rounded-full bg-[#edf3ff] px-3 py-1.5 text-xs font-bold text-[#40506f]">
                            {tag}
                          </span>
                        ))}
                      </div>
                      <Link href={`/tour-guides/${guide.id}`} className="mt-6 inline-flex w-full items-center justify-center rounded-xl border border-[#001a43] px-5 py-3 text-sm font-bold text-[#001a43] transition-colors hover:bg-[#001a43] hover:text-white">
                        View profile
                      </Link>
                    </div>
                  </article>
                ))}
              </div>
              {visibleCount < filteredGuides.length ? (
                <div className="mt-10 text-center">
                  <button type="button" className="btn-primary rounded-xl px-7 py-3 text-sm font-bold shadow-[0_10px_24px_rgba(0,26,67,0.18)] transition-transform hover:-translate-y-0.5" onClick={() => setVisibleCount((count) => count + 3)}>
                    Explore more guides
                  </button>
                </div>
              ) : null}
            </>
          ) : (
            <div className="rounded-3xl border border-dashed border-[#bdc9dd] bg-white px-6 py-16 text-center shadow-[0_14px_38px_rgba(0,26,67,0.06)]">
              <h3 className="text-xl font-black text-[#001a43]">No guides found just yet.</h3>
              <p className="mt-2 text-[#59637a]">Try clearing a filter or search for another destination.</p>
              <button type="button" onClick={resetFilters} className="btn-primary mt-6 rounded-xl px-5 py-3 text-sm font-bold">
                Reset search
              </button>
            </div>
          )}
        </section>
      </main>

      <Footer />
    </div>
  );
}
