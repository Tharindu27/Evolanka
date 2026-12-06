'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';

import { provinces } from '@/data/location-data/location-taxonomy';
import { sriLankaPlaces, type PlaceKind } from '@/data/location-data/sri-lanka-places';
import { fetchPlaces } from '@/lib/places';

type Option = { name: string; district: string; kind: PlaceKind | 'listed'; province: string; key: string };

const MAX_RESULTS = 8;

const kindIcon: Record<Option['kind'], string> = {
  city: 'location_city',
  town: 'home_pin',
  beach: 'beach_access',
  heritage: 'account_balance',
  nature: 'landscape',
  religious: 'temple_buddhist',
  wildlife: 'pets',
  listed: 'verified',
};

const kindLabel: Record<Option['kind'], string> = {
  city: 'City',
  town: 'Town',
  beach: 'Beach',
  heritage: 'Heritage',
  nature: 'Nature',
  religious: 'Religious site',
  wildlife: 'Wildlife',
  listed: 'On EVOLANKA',
};

const provinceOf = (district: string) =>
  provinces.find((item) => item.districts.some((name) => name.toLowerCase() === district.toLowerCase()))?.name ?? '';

// What gets saved in the post, e.g. "Ella, Badulla" or "Kandy, Sri Lanka".
export const formatPlace = (option: Pick<Option, 'name' | 'district'>) =>
  `${option.name}, ${option.district && option.district.toLowerCase() !== option.name.toLowerCase() ? option.district : 'Sri Lanka'}`;

const normalise = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const baseOptions: Option[] = sriLankaPlaces.map((place) => ({
  ...place,
  province: provinceOf(place.district),
  key: `${place.name}|${place.district}`,
}));

// Lower is better: exact name, then names starting with the text, then a word starting with it, then anywhere.
function score(option: Option, query: string) {
  const name = normalise(option.name);
  if (name === query) return 0;
  if (name.startsWith(query)) return 1;
  if (name.split(' ').some((word) => word.startsWith(query))) return 2;
  if (name.includes(query)) return 3;
  const district = normalise(option.district);
  if (district.startsWith(query)) return 4;
  if (normalise(option.province).startsWith(query)) return 5;
  return -1;
}

function Highlight({ text, query }: { text: string; query: string }) {
  const index = query ? text.toLowerCase().indexOf(query.toLowerCase()) : -1;
  if (index < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, index)}
      <mark className="rounded bg-[#ffe9a8] px-0.5 text-inherit">{text.slice(index, index + query.length)}</mark>
      {text.slice(index + query.length)}
    </>
  );
}

// A text field with a dropdown of places across Sri Lanka that narrows as you type.
// Approved EVOLANKA locations are included and shown first; any other text can still be typed freely.
export default function SriLankaLocationPicker({
  value,
  onChange,
  placeholder = 'Search a city, town or place in Sri Lanka',
  className = '',
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const listId = useId();
  const wrapperRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [listed, setListed] = useState<Option[]>([]);

  // Approved locations from the backend; the static list still works if this fails.
  useEffect(() => {
    let alive = true;
    fetchPlaces()
      .then((places) => {
        if (!alive) return;
        setListed(
          places.map((place) => ({
            name: place.name,
            district: place.district || place.city,
            kind: 'listed' as const,
            province: provinceOf(place.district),
            key: `listed-${place.id}`,
          })),
        );
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  const options = useMemo(() => {
    const seen = new Set(listed.map((item) => normalise(item.name)));
    return [...listed, ...baseOptions.filter((item) => !seen.has(normalise(item.name)))];
  }, [listed]);

  const query = normalise(value);
  const results = useMemo(() => {
    if (!query) {
      // Before typing: EVOLANKA locations first, then the main cities.
      return [...options.filter((item) => item.kind === 'listed'), ...options.filter((item) => item.kind === 'city')].slice(0, MAX_RESULTS);
    }
    return options
      .map((option) => ({ option, rank: score(option, query) }))
      .filter((item) => item.rank >= 0)
      .sort((a, b) => a.rank - b.rank || (a.option.kind === 'listed' ? -1 : 0) - (b.option.kind === 'listed' ? -1 : 0) || a.option.name.localeCompare(b.option.name))
      .slice(0, MAX_RESULTS)
      .map((item) => item.option);
  }, [options, query]);

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const choose = (option: Option) => {
    onChange(formatPlace(option));
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, results.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && results[active]) {
      event.preventDefault();
      choose(results[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && results.length > 0;
  const typed = value.trim();

  return (
    <div ref={wrapperRef} className="relative">
      <span className="material-symbols-outlined pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[20px] text-[#6d7280]" aria-hidden="true">
        location_on
      </span>
      <input
        type="text"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList ? `${listId}-${active}` : undefined}
        autoComplete="off"
        maxLength={120}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder={placeholder}
        className={`${className} pl-10 ${typed ? 'pr-9' : ''}`}
      />
      {typed ? (
        <button
          type="button"
          onClick={() => {
            onChange('');
            setActive(0);
            setOpen(true);
          }}
          aria-label="Clear location"
          className="absolute right-2.5 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full text-[#6d7280] transition hover:bg-[#eef3ff] hover:text-[#001a43]"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden="true">close</span>
        </button>
      ) : null}

      {open ? (
        <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-2xl border border-[#dfe7f5] bg-white shadow-[0_18px_40px_rgba(0,26,67,0.16)]">
          {showList ? (
            <ul id={listId} ref={listRef} role="listbox" className="max-h-72 overflow-y-auto py-1.5">
              {!query ? (
                <li className="px-4 pb-1 pt-1.5 text-[10px] font-bold uppercase tracking-[0.12em] text-[#8a93a6]" role="presentation">
                  Popular places
                </li>
              ) : null}
              {results.map((option, index) => (
                <li
                  key={option.key}
                  id={`${listId}-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onPointerDown={(event) => event.preventDefault()}
                  onClick={() => choose(option)}
                  onMouseEnter={() => setActive(index)}
                  className={`flex cursor-pointer items-center gap-3 px-3 py-2 ${index === active ? 'bg-[#eef3ff]' : ''}`}
                >
                  <span
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      option.kind === 'listed' ? 'bg-[#fff4d1] text-[#8c6f13]' : 'bg-[#f1f4fa] text-[#001a43]'
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{kindIcon[option.kind]}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-[#001a43]">
                      <Highlight text={option.name} query={typed} />
                    </span>
                    <span className="block truncate text-[11px] text-[#6d7280]">
                      {[option.district && `${option.district} District`, option.province].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  <span className={`shrink-0 text-[10px] font-semibold ${option.kind === 'listed' ? 'text-[#8c6f13]' : 'text-[#8a93a6]'}`}>{kindLabel[option.kind]}</span>
                </li>
              ))}
            </ul>
          ) : null}
          {query && results.length === 0 ? (
            <p className="px-4 py-3 text-xs text-[#6d7280]">
              No matching place found. <span className="font-semibold text-[#001a43]">&ldquo;{typed}&rdquo;</span> will be used as typed.
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
