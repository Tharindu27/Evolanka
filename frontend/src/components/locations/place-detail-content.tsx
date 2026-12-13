'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { provinces } from '@/data/location-data/location-taxonomy';
import WishlistButton from '@/components/common/wishlist-button';
import AddToItineraryButton from '@/components/trip-plan/add-to-itinerary-button';
import type { Place } from '@/lib/places';

type PlaceDetailContentProps = {
  place: Place;
  backHref?: string;
};

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const TIP_TYPES = ['Safety', 'Etiquette', 'Wildlife', 'Custom Guide Advice'];

// Plain numbers are rupee amounts; anything else was typed with its own currency.
const formatPrice = (value: string | null) =>
  value && /^[\d,]+$/.test(value) ? `LKR ${Number(value.replace(/,/g, '')).toLocaleString('en-US')}` : value;

// Contributions store opening details as "Mon, Tue · 06:00 AM - 06:00 PM" (or "Open all days · …").
function parseOpening(value: string | null) {
  const result = { days: [] as string[], allDays: false, hours: '', other: [] as string[] };
  if (!value) return result;
  for (const part of value.split(' · ').map((item) => item.trim()).filter(Boolean)) {
    if (part === 'Open all days') {
      result.allDays = true;
      result.days = [...WEEK];
    } else if (/\d{1,2}:\d{2}\s*(AM|PM)?\s*-\s*\d{1,2}:\d{2}/i.test(part)) {
      result.hours = part;
    } else {
      const days = part.split(',').map((day) => day.trim());
      if (days.every((day) => WEEK.includes(day))) result.days = days;
      else result.other.push(part);
    }
  }
  return result;
}

// Tips are stored as "Safety: Wear sturdy shoes…".
function parseTip(value: string) {
  const type = TIP_TYPES.find((item) => value.startsWith(`${item}: `));
  return type ? { type, text: value.slice(type.length + 2) } : { type: 'Tip', text: value };
}

const tipIcons: Record<string, string> = {
  Safety: 'health_and_safety',
  Etiquette: 'diversity_3',
  Wildlife: 'pets',
  'Custom Guide Advice': 'tips_and_updates',
  Tip: 'lightbulb',
};

const tipTones: Record<string, { card: string; icon: string; label: string }> = {
  Safety: { card: 'border-rose-100 border-l-rose-400 bg-rose-50/50', icon: 'bg-rose-100 text-rose-600', label: 'text-rose-600' },
  Etiquette: { card: 'border-violet-100 border-l-violet-400 bg-violet-50/50', icon: 'bg-violet-100 text-violet-600', label: 'text-violet-600' },
  Wildlife: { card: 'border-emerald-100 border-l-emerald-400 bg-emerald-50/50', icon: 'bg-emerald-100 text-emerald-700', label: 'text-emerald-700' },
  'Custom Guide Advice': { card: 'border-sky-100 border-l-sky-400 bg-sky-50/50', icon: 'bg-sky-100 text-sky-700', label: 'text-sky-700' },
  Tip: { card: 'border-amber-100 border-l-amber-400 bg-amber-50/50', icon: 'bg-amber-100 text-amber-700', label: 'text-amber-700' },
};

function Icon({ name, className = '' }: { name: string; className?: string }) {
  return (
    <span className={`material-symbols-outlined ${className}`} aria-hidden="true">
      {name}
    </span>
  );
}

function SectionTitle({ icon, eyebrow, title }: { icon: string; eyebrow: string; title: string }) {
  return (
    <div className="mb-5 flex items-center gap-3">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-linear-to-br from-[#fff4d1] to-[#fde7a6] text-[#8c6f13] shadow-sm">
        <Icon name={icon} className="text-[22px]" />
      </span>
      <div>
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[#b08d1f]">{eyebrow}</span>
        <h2 className="text-xl font-bold leading-tight text-[#001a43] sm:text-2xl">{title}</h2>
      </div>
    </div>
  );
}

export default function PlaceDetailContent({ place, backHref = '/locations' }: PlaceDetailContentProps) {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const photos = [place.image, ...place.gallery].filter((image, index, list) => list.indexOf(image) === index);
  const province = provinces.find((item) => item.id === place.provinceId);
  const opening = parseOpening(place.openingDays);
  const tips = place.travelTips.map(parseTip);
  const locationLine = [place.city, place.district && `${place.district} District`, province?.name].filter(Boolean).join(', ');

  const { coordinates } = place;
  const mapSrc = coordinates
    ? `https://www.openstreetmap.org/export/embed.html?bbox=${[coordinates.lng - 0.025, coordinates.lat - 0.02, coordinates.lng + 0.025, coordinates.lat + 0.02].join('%2C')}&layer=mapnik&marker=${coordinates.lat}%2C${coordinates.lng}`
    : null;
  const directionsHref = coordinates
    ? `https://www.google.com/maps/dir/?api=1&destination=${coordinates.lat},${coordinates.lng}`
    : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place.name}, ${place.mapLabel}, Sri Lanka`)}`;

  const pricingRows = [
    { label: 'Local adults', value: formatPrice(place.prices.localAdults) },
    { label: 'Local children', value: formatPrice(place.prices.localChildren) },
    { label: 'Foreign adults', value: formatPrice(place.prices.foreignAdults) },
    { label: 'Foreign children', value: formatPrice(place.prices.foreignChildren) },
  ].filter((row) => row.value);

  const close = useCallback(() => setLightboxIndex(null), []);
  const step = useCallback(
    (delta: number) => setLightboxIndex((index) => (index === null ? index : (index + delta + photos.length) % photos.length)),
    [photos.length],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close();
      if (event.key === 'ArrowLeft') step(-1);
      if (event.key === 'ArrowRight') step(1);
    };
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [lightboxIndex, close, step]);

  // Mosaic as on the hotel pages: one large photo and a 2x2 grid. With fewer than five photos the
  // place's own photos fill the empty tiles (never pictures of somewhere else).
  const side =
    photos.length > 1
      ? Array.from({ length: 4 }, (_, index) => {
          const photoIndex = photos.length >= 5 ? index + 1 : 1 + (index % (photos.length - 1));
          return { url: photos[photoIndex], photoIndex };
        })
      : [];

  return (
    <div className="space-y-6">
      {/* ── Back + breadcrumb ── */}
      <nav className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500" aria-label="Breadcrumb">
        <Link
          href={backHref}
          className="mr-2 inline-flex items-center gap-1 rounded-full border border-[#dce3f1] bg-white px-3 py-1.5 font-semibold text-[#001a43] shadow-xs transition hover:bg-[#eef3ff]"
        >
          <Icon name="arrow_back" className="text-base" />
          Back
        </Link>
        <Link href="/locations" className="hover:text-[#001a43]">
          Locations
        </Link>
        {province ? (
          <>
            <Icon name="chevron_right" className="text-sm text-slate-300" />
            <Link href={`/locations/province/${province.id}`} className="hover:text-[#001a43]">
              {province.name}
            </Link>
          </>
        ) : null}
        <Icon name="chevron_right" className="text-sm text-slate-300" />
        <span className="text-[#001a43]">{place.name}</span>
      </nav>

      {/* ── Header ── */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {place.categories.map((category) => (
            <Link
              key={category.id}
              href={`/locations/category/${category.id}`}
              className="rounded-full border border-[#c9a227]/30 bg-amber-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#8c6f13] transition hover:bg-amber-100"
            >
              {category.name}
            </Link>
          ))}
          {place.freeEntry ? (
            <span className="rounded-full bg-emerald-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-emerald-700">Free entry</span>
          ) : null}
        </div>
        <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#001a43] sm:text-4xl lg:text-5xl">{place.name}</h1>
        {locationLine ? (
          <p className="flex items-center gap-1.5 text-xs font-normal text-slate-600 sm:text-sm">
            <Icon name="location_on" className="text-base text-[#001a43]" />
            {locationLine}
          </p>
        ) : null}
        <div className="flex flex-wrap items-start gap-3 pt-2">
          <AddToItineraryButton placeId={place.id} routable={Boolean(place.coordinates)} />
          <WishlistButton kind="location" id={Number(place.id)} name={place.name} variant="pill" />
        </div>
      </header>

      {/* ── Photo mosaic ── */}
      <section className="relative overflow-hidden rounded-3xl border border-[#dce3f1] shadow-lg">
        <div className={`grid h-[300px] gap-2 sm:h-[400px] md:h-[460px] ${side.length > 0 ? 'grid-cols-1 md:grid-cols-4' : 'grid-cols-1'}`}>
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className={`group relative h-full overflow-hidden bg-slate-100 ${side.length > 0 ? 'md:col-span-2' : ''}`}
            aria-label="Open photo 1"
          >
            <img src={photos[0]} alt={place.name} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-[1.03]" />
            <span className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-transparent" />
          </button>

          {side.length > 0 ? (
            <div className="hidden h-full grid-cols-2 grid-rows-2 gap-2 md:col-span-2 md:grid">
              {side.map(({ url, photoIndex }, index) => (
                <button
                  key={index}
                  type="button"
                  onClick={() => setLightboxIndex(index === 3 ? 0 : photoIndex)}
                  className="group relative h-full overflow-hidden bg-slate-100"
                  aria-label={index === 3 ? 'Show all photos' : `Open photo ${photoIndex + 1}`}
                >
                  <img src={url} alt={`${place.name} photo ${photoIndex + 1}`} className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
                  <span className="absolute inset-0 bg-black/10 transition-colors group-hover:bg-transparent" />
                  {index === 3 ? (
                    <span className="absolute inset-0 flex items-center justify-center bg-black/35 p-2 transition group-hover:bg-black/45">
                      <span className="flex items-center gap-1.5 rounded-xl bg-white/90 px-4 py-2 text-xs font-semibold text-[#001a43] shadow-md backdrop-blur-md transition hover:bg-white">
                        <Icon name="photo_library" className="text-base" />
                        Show all photos
                      </span>
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {photos.length > 1 ? (
          <button
            type="button"
            onClick={() => setLightboxIndex(0)}
            className="absolute bottom-4 right-4 flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-[#001a43] shadow-md backdrop-blur-md md:hidden"
          >
            <Icon name="photo_library" className="text-base" />
            View all photos ({photos.length})
          </button>
        ) : null}
      </section>

      {/* ── Lightbox ── */}
      {lightboxIndex !== null ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${place.name} photos`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          onClick={(event) => event.target === event.currentTarget && close()}
        >
          <button type="button" onClick={close} className="absolute right-6 top-6 z-10 rounded-full bg-white/10 p-2.5 text-white transition hover:bg-white/20" aria-label="Close gallery">
            <Icon name="close" className="text-2xl" />
          </button>
          {photos.length > 1 ? (
            <>
              <button type="button" onClick={() => step(-1)} className="absolute left-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20" aria-label="Previous photo">
                <Icon name="chevron_left" className="text-2xl" />
              </button>
              <button type="button" onClick={() => step(1)} className="absolute right-4 top-1/2 z-10 -translate-y-1/2 rounded-full bg-white/10 p-3 text-white transition hover:bg-white/20" aria-label="Next photo">
                <Icon name="chevron_right" className="text-2xl" />
              </button>
            </>
          ) : null}
          <div className="flex max-h-[85vh] max-w-5xl flex-col items-center">
            <img src={photos[lightboxIndex]} alt={`${place.name} photo ${lightboxIndex + 1}`} className="max-h-[75vh] w-auto rounded-2xl object-contain shadow-2xl" />
            <p className="mt-3 text-xs font-medium text-white/80">
              Photo {lightboxIndex + 1} of {photos.length}
            </p>
          </div>
        </div>
      ) : null}

      {/* ── Left: map + visit details · Right: about, highlights, tips ── */}
      <div className="grid grid-cols-1 items-start gap-8 pt-2 lg:grid-cols-12">
        {/* ── Left column ── */}
        <aside className="order-2 space-y-6 lg:sticky lg:top-28 lg:order-1 lg:col-span-4">
          {/* Map */}
          <section className="overflow-hidden rounded-3xl border border-[#dce3f1] bg-white shadow-[0_10px_30px_-12px_rgba(0,26,67,0.18)]">
            <div className="relative h-56 overflow-hidden bg-[#eef3ff]">
              {mapSrc ? (
                <>
                  {/* The embed's own credit bar is cropped off; the credit is shown below instead. */}
                  <iframe title={`${place.name} map`} src={mapSrc} className="absolute inset-x-0 top-0 h-[calc(100%+48px)] w-full border-0" loading="lazy" />
                  <span className="pointer-events-none absolute bottom-0 inset-x-0 h-16 bg-linear-to-t from-white/70 to-transparent" />
                  <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#001a43] shadow-md backdrop-blur">
                    <Icon name="explore" className="text-sm text-[#b08d1f]" />
                    On the map
                  </span>
                  <a
                    href="https://www.openstreetmap.org/copyright"
                    target="_blank"
                    rel="noreferrer"
                    className="absolute bottom-1.5 right-2 rounded bg-white/85 px-1.5 py-0.5 text-[9px] text-slate-500 hover:text-slate-700"
                  >
                    © OpenStreetMap
                  </a>
                </>
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-1 text-sm text-slate-500">
                  <Icon name="map" className="text-3xl text-slate-400" />
                  Exact pin not available
                </div>
              )}
            </div>

            <div className="space-y-4 p-5">
              <div className="flex items-start gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-2xl bg-[#001a43] text-white shadow-md">
                  <Icon name="location_on" className="text-xl" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold capitalize text-[#001a43]">{place.mapLabel}</p>
                  {coordinates ? (
                    <p className="text-[11px] font-medium tabular-nums text-slate-500">
                      {coordinates.lat.toFixed(4)}° N, {coordinates.lng.toFixed(4)}° E
                    </p>
                  ) : (
                    <p className="text-[11px] text-slate-500">Sri Lanka</p>
                  )}
                </div>
              </div>
              <a
                href={directionsHref}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-1.5 rounded-2xl bg-linear-to-r from-[#c9a227] to-[#e0b843] px-4 py-2.5 text-xs font-bold text-[#001a43] shadow-[0_8px_20px_-8px_rgba(201,162,39,0.8)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_24px_-8px_rgba(201,162,39,0.9)]"
              >
                <Icon name="directions" className="text-base" />
                Get Directions
              </a>
            </div>
          </section>

          {/* Opening & tickets */}
          <section className="overflow-hidden rounded-3xl border border-[#dce3f1] bg-white shadow-[0_10px_30px_-12px_rgba(0,26,67,0.18)]">
            <div className="relative overflow-hidden bg-linear-to-br from-[#001a43] via-[#0a2a5c] to-[#16407f] px-6 py-5 text-white">
              <Icon name="event_available" className="pointer-events-none absolute -right-3 -top-3 text-[96px] text-white/[0.07]" />
              <span className="pointer-events-none absolute -bottom-10 -left-6 size-28 rounded-full bg-[#c9a227]/20 blur-2xl" />
              <p className="relative text-[11px] font-semibold uppercase tracking-wider text-[#ffd977]">Plan your visit</p>
              <p className="relative mt-0.5 text-lg font-bold">Opening &amp; Tickets</p>
            </div>

            <div className="space-y-5 p-6">
              {/* Days */}
              <div>
                <div className="mb-2.5 flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    <Icon name="calendar_month" className="text-base text-[#001a43]" />
                    Open days
                  </p>
                  {opening.allDays || opening.days.length === 7 ? (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      <span className="relative flex size-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex size-1.5 rounded-full bg-emerald-500" />
                      </span>
                      Every day
                    </span>
                  ) : null}
                </div>
                {opening.days.length > 0 ? (
                  <div className="grid grid-cols-7 gap-1.5">
                    {WEEK.map((day) => {
                      const open = opening.days.includes(day);
                      return (
                        <span
                          key={day}
                          title={open ? `Open on ${day}` : `Closed on ${day}`}
                          className={`flex flex-col items-center rounded-xl py-2 text-[10px] font-bold ${
                            open ? 'bg-[#001a43] text-white shadow-sm' : 'bg-slate-100 text-slate-400'
                          }`}
                        >
                          {day}
                          <span className={`mt-1 size-1 rounded-full ${open ? 'bg-[#ffd977]' : 'bg-slate-300'}`} />
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-slate-500">{opening.other.join(' · ') || 'Not shared yet'}</p>
                )}
              </div>

              {/* Hours + season */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-3 rounded-2xl border border-sky-100 bg-sky-50/60 p-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-sky-700 shadow-sm">
                    <Icon name="schedule" className="text-xl" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-sky-700/80">Opening hours</p>
                    <p className="text-sm font-bold text-[#001a43]">{opening.hours || 'Not shared yet'}</p>
                  </div>
                </div>
                <div className="flex items-center gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-amber-600 shadow-sm">
                    <Icon name="wb_sunny" className="text-xl" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-amber-700/80">Best season</p>
                    <p className="text-sm font-bold text-[#001a43]">{place.bestTime || 'Any time of year'}</p>
                  </div>
                </div>
              </div>

              {/* Tickets */}
              <div className="border-t border-dashed border-slate-200 pt-5">
                <p className="mb-3 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  <Icon name="confirmation_number" className="text-base text-[#001a43]" />
                  Entry tickets
                </p>
                {place.freeEntry ? (
                  <div className="relative flex items-center gap-3 overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-teal-600 p-4 text-white shadow-[0_10px_24px_-10px_rgba(16,185,129,0.8)]">
                    <Icon name="local_activity" className="pointer-events-none absolute -right-2 -bottom-3 text-[72px] text-white/15" />
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
                      <Icon name="check_circle" className="text-xl" />
                    </span>
                    <div className="relative">
                      <p className="text-sm font-bold">Free entry for everyone</p>
                      <p className="text-[11px] text-white/85">No ticket needed — just walk in</p>
                    </div>
                  </div>
                ) : pricingRows.length > 0 ? (
                  <dl className="overflow-hidden rounded-2xl border border-slate-100">
                    {pricingRows.map((row, index) => (
                      <div key={row.label} className={`flex items-center justify-between gap-3 px-4 py-2.5 ${index % 2 ? 'bg-white' : 'bg-[#f8fbff]'}`}>
                        <dt className="flex items-center gap-2 text-xs font-medium text-slate-600">
                          <Icon name={row.label.startsWith('Local') ? 'home_pin' : 'flight'} className="text-sm text-slate-400" />
                          {row.label}
                        </dt>
                        <dd className="text-right text-xs font-bold text-[#001a43]">{row.value}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <p className="text-sm text-slate-500">Ticket prices have not been shared yet.</p>
                )}
                {place.ticketNote ? (
                  <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-slate-50 p-3 text-xs leading-relaxed text-slate-600">
                    <Icon name="info" className="text-sm text-slate-400" />
                    {place.ticketNote}
                  </p>
                ) : null}
              </div>
            </div>
          </section>
        </aside>

        {/* ── Right column ── */}
        <div className="order-1 space-y-6 lg:order-2 lg:col-span-8">
          {place.overview ? (
            <section className="relative overflow-hidden rounded-3xl border border-[#dce3f1] bg-white p-6 shadow-[0_10px_30px_-12px_rgba(0,26,67,0.12)] sm:p-8">
              <span className="pointer-events-none absolute -right-16 -top-16 size-48 rounded-full bg-linear-to-br from-[#fff4d1] to-transparent" />
              <div className="relative">
                <SectionTitle icon="auto_stories" eyebrow="Overview" title="About This Place" />
                <p className="whitespace-pre-line border-l-4 border-[#c9a227] pl-4 text-sm font-normal leading-7 text-slate-700 sm:text-[15px]">
                  {place.overview}
                </p>

                <div className="mt-6 grid grid-cols-1 gap-3 border-t border-slate-100 pt-6 sm:grid-cols-3">
                  {[
                    { icon: 'location_city', label: 'Located in', value: place.district ? `${place.district} District` : province?.name || place.mapLabel },
                    { icon: 'wb_sunny', label: 'Best time', value: place.bestTime || 'Any time of year' },
                    { icon: 'confirmation_number', label: 'Entry', value: place.freeEntry ? 'Free' : pricingRows[0]?.value ? `From ${pricingRows[0].value}` : 'Ticketed' },
                  ].map((fact) => (
                    <div key={fact.label} className="flex items-center gap-3 rounded-2xl bg-[#f8fbff] p-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#eef3ff] text-[#001a43]">
                        <Icon name={fact.icon} className="text-lg" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{fact.label}</p>
                        <p className="truncate text-xs font-bold text-[#001a43] sm:text-sm">{fact.value}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          ) : null}

          {place.highlights.length > 0 ? (
            <section className="rounded-3xl border border-[#dce3f1] bg-white p-6 shadow-[0_10px_30px_-12px_rgba(0,26,67,0.12)] sm:p-8">
              <SectionTitle icon="star" eyebrow="Highlights" title="What Not to Miss" />
              <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {place.highlights.map((highlight, index) => (
                  <li
                    key={highlight}
                    className="group flex items-start gap-3 rounded-2xl border border-slate-100 bg-linear-to-br from-white to-[#f8fbff] p-4 transition hover:-translate-y-0.5 hover:border-[#c9a227]/40 hover:shadow-md"
                  >
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-linear-to-br from-[#c9a227] to-[#e0b843] text-xs font-extrabold text-[#001a43] shadow-sm">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className="pt-1 text-sm font-medium leading-relaxed text-slate-800">{highlight}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {tips.length > 0 ? (
            <section className="rounded-3xl border border-[#dce3f1] bg-white p-6 shadow-[0_10px_30px_-12px_rgba(0,26,67,0.12)] sm:p-8">
              <SectionTitle icon="tips_and_updates" eyebrow="Before you go" title="Travel Tips" />
              <div className={`grid gap-3 ${tips.length > 1 ? 'sm:grid-cols-2' : ''}`}>
                {tips.map((tip, index) => {
                  const tone = tipTones[tip.type] ?? tipTones.Tip;
                  return (
                    <article key={`${tip.text}-${index}`} className={`flex items-start gap-3 rounded-2xl border border-l-4 p-4 ${tone.card}`}>
                      <span className={`flex size-10 shrink-0 items-center justify-center rounded-xl ${tone.icon}`}>
                        <Icon name={tipIcons[tip.type] ?? 'lightbulb'} className="text-xl" />
                      </span>
                      <div className="min-w-0">
                        <p className={`text-[11px] font-semibold uppercase tracking-wider ${tone.label}`}>{tip.type}</p>
                        <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{tip.text}</p>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </div>
  );
}
