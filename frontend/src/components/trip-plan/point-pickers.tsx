'use client';

import { useState } from 'react';

import type { EndMode, StartPoint, Town } from '@/lib/trip-planner-api';

export const inputClass =
  'w-full rounded-xl border border-[#dfe7f5] bg-[#f3f6fc] px-4 py-3 text-sm text-[#001a43] outline-none transition placeholder:text-[#9aa3b5] focus:border-[#001a43]/30 focus:bg-white focus:ring-4 focus:ring-[#001a43]/5';
export const labelClass = 'mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.06em] text-[#4e5568]';

export const GPS_NAME = 'My current location';

// Sri Lanka's bounding box; a GPS fix outside it cannot start a route here.
const inSriLanka = ({ lat, lng }: { lat: number; lng: number }) => lat > 5.5 && lat < 10.2 && lng > 79.3 && lng < 82.2;

type Option = { id: string; icon: string; title: string; note: string; onClick: () => void };

function OptionCards({ options, active, label }: { options: Option[]; active: string | null; label: string }) {
  return (
    <div
      className={`grid gap-3 ${options.length > 3 ? 'sm:grid-cols-2 lg:grid-cols-4' : 'md:grid-cols-3'}`}
      role="radiogroup"
      aria-label={label}
    >
      {options.map((option) => {
        const selected = active === option.id;
        return (
          <button
            key={option.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={option.onClick}
            className={[
              'flex items-center gap-3 rounded-2xl border px-4 py-3.5 text-left transition',
              selected ? 'border-[#001a43] bg-[#f3f6fc] ring-1 ring-[#001a43]' : 'border-[#dfe7f5] bg-white hover:bg-[#f8fafd]',
            ].join(' ')}
          >
            <span
              className={[
                'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg',
                selected ? 'bg-[#001a43] text-white' : 'bg-[#eef3fb] text-[#001a43]',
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
  );
}

function TownSearch({
  id,
  label,
  towns,
  value,
  onPick,
}: {
  id: string;
  label: string;
  towns: Town[];
  value: StartPoint | null;
  onPick: (town: Town) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const places = towns.filter((town) => town.kind !== 'airport').sort((a, b) => a.name.localeCompare(b.name));
  const needle = query.trim().toLowerCase();
  const matches = needle ? places.filter((town) => `${town.name} ${town.district}`.toLowerCase().includes(needle)) : places;

  return (
    <div className="relative mt-4">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <input
        id={id}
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
                  onClick={() => {
                    onPick(town);
                    setQuery('');
                    setOpen(false);
                  }}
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
  );
}

function Chosen({ tone, text, point }: { tone: 'green' | 'navy'; text: string; point: StartPoint }) {
  return (
    <div className="mt-4 flex items-center gap-3 rounded-2xl border border-[#dfe8f4] bg-[#f8fafd] px-5 py-3.5">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${tone === 'green' ? 'bg-[#0b6b3a]' : 'bg-[#001a43]'}`} aria-hidden="true" />
      <div>
        <p className="text-sm font-black text-[#001a43]">{text}</p>
        <p className="text-xs text-[#6d7280]">
          {point.lat.toFixed(4)}° N, {point.lng.toFixed(4)}° E
        </p>
      </div>
    </div>
  );
}

export function StartPicker({
  towns,
  value,
  onChange,
}: {
  towns: Town[];
  value: StartPoint | null;
  onChange: (start: StartPoint | null) => void;
}) {
  const airport = towns.find((town) => town.id === 'bia');
  const [mode, setMode] = useState<'airport' | 'gps' | 'other' | null>(() => {
    if (!value) return null;
    if (value.name === airport?.name) return 'airport';
    return value.name === GPS_NAME ? 'gps' : 'other';
  });
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const pick = (town: Town) => onChange({ name: town.name, lat: town.lat, lng: town.lng });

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

  const options: Option[] = [
    {
      id: 'airport',
      icon: '✈',
      title: 'Airport',
      note: 'Bandaranaike International (BIA), Katunayake',
      onClick: () => {
        setMode('airport');
        setGpsError('');
        if (airport) pick(airport);
      },
    },
    {
      id: 'gps',
      icon: '◎',
      title: 'Use my current location',
      note: locating ? 'Finding you…' : 'Start from where you are now',
      onClick: useLocation,
    },
    {
      id: 'other',
      icon: '⌕',
      title: 'Other',
      note: 'Search any town in Sri Lanka',
      onClick: () => {
        setMode('other');
        setGpsError('');
        onChange(null);
      },
    },
  ];

  return (
    <div>
      <OptionCards options={options} active={mode} label="Journey start" />
      {mode === 'other' ? <TownSearch id="start-town" label="Starting town" towns={towns} value={value} onPick={pick} /> : null}
      {gpsError ? <p className="mt-3 text-xs font-semibold text-[#c4161c]">{gpsError}</p> : null}
      {value ? <Chosen tone="green" text={`Starting from ${value.name}`} point={value} /> : null}
    </div>
  );
}

export function EndPicker({
  towns,
  start,
  mode,
  value,
  onChange,
}: {
  towns: Town[];
  start: StartPoint | null;
  mode: EndMode;
  value: StartPoint | null;
  onChange: (mode: EndMode, end: StartPoint | null) => void;
}) {
  const airport = towns.find((town) => town.id === 'bia');
  const [choice, setChoice] = useState<'same' | 'airport' | 'other' | 'none'>(() => {
    if (mode !== 'other') return mode;
    return value?.name === airport?.name ? 'airport' : 'other';
  });

  const options: Option[] = [
    {
      id: 'same',
      icon: '↺',
      title: 'Back to the start',
      note: start ? `Return to ${start.name}` : 'Return to where you begin',
      onClick: () => {
        setChoice('same');
        onChange('same', null);
      },
    },
    {
      id: 'airport',
      icon: '✈',
      title: 'Airport',
      note: 'Fly out from BIA, Katunayake',
      onClick: () => {
        setChoice('airport');
        if (airport) onChange('other', { name: airport.name, lat: airport.lat, lng: airport.lng });
      },
    },
    {
      id: 'other',
      icon: '⌕',
      title: 'Another town',
      note: 'Finish somewhere else',
      onClick: () => {
        setChoice('other');
        onChange('other', null);
      },
    },
    {
      id: 'none',
      icon: '⚑',
      title: 'No return',
      note: 'The trip ends at the last place',
      onClick: () => {
        setChoice('none');
        onChange('none', null);
      },
    },
  ];

  const shown = mode === 'same' ? start : mode === 'other' ? value : null;
  return (
    <div>
      <OptionCards options={options} active={choice} label="Journey end" />
      {choice === 'other' ? (
        <TownSearch
          id="end-town"
          label="Ending town"
          towns={towns}
          value={value}
          onPick={(town) => onChange('other', { name: town.name, lat: town.lat, lng: town.lng })}
        />
      ) : null}
      {shown ? <Chosen tone="navy" text={`Ending at ${shown.name}`} point={shown} /> : null}
      {mode === 'none' ? (
        <p className="mt-4 rounded-xl bg-[#f3f6fc] px-4 py-3 text-sm text-[#566277]">
          The plan stops after the last place, with no drive back.
        </p>
      ) : null}
    </div>
  );
}
