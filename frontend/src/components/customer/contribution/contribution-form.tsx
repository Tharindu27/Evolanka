'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type CSSProperties, type DragEvent, type ReactNode } from 'react';

import { categories, provinces } from '@/data/location-data/location-taxonomy';
import { maxGalleryPhotos, weekDays } from '@/data/customer-contribution-data';
import dynamic from 'next/dynamic';

import { getErrorMessage, type AuthRole } from '@/lib/api';
import { submitLocation, updateLocation, type ApiLocation, type LocationInput } from '@/lib/locations-api';

// Leaflet needs the browser, so the map is only loaded on the client.
const LocationPickerMap = dynamic(() => import('@/components/customer/contribution/location-picker-map'), {
  ssr: false,
  loading: () => <div className="min-h-[280px] animate-pulse rounded-2xl border border-[var(--cf-border,#dfe7f5)] bg-[var(--cf-accent-soft,#eef3ff)]" />,
});

// A new photo carries its file; a photo already saved on the server carries its id.
type Photo = { id: string; name: string; url: string; file?: File; photoId?: number };
type Tip = { id: string; type: string; text: string };
type Errors = Partial<
  Record<
    | 'name'
    | 'provinceId'
    | 'district'
    | 'city'
    | 'categories'
    | 'summary'
    | 'highlights'
    | 'days'
    | 'coverPhoto'
    | 'coordinates'
    | 'hours'
    | 'season'
    | 'prices'
    | 'localAdults'
    | 'localChildren'
    | 'foreignAdults'
    | 'foreignChildren'
    | 'ticketNote'
    | 'tips',
    string
  >
>;

type PriceKey = 'localAdults' | 'localChildren' | 'foreignAdults' | 'foreignChildren';

// Limits shared with the backend (LocationInputDto).
const LIMITS = { name: 150, city: 100, summaryMin: 80, summary: 5000, highlight: 150, highlights: 20, ticketNote: 500, tip: 550, tips: 20, price: 7 };
const PRICE_PATTERN = /^\d{1,7}$/;
const COORDINATE_PATTERN = /^-?\d{1,3}(\.\d+)?$/;
const PLACE_NAME_PATTERN = /^[\p{L}][\p{L}\p{M}\s.'’()-]*$/u;
// Saved prices may contain commas ("1,000"); the form keeps digits only.
const digitsOnly = (value: string) => value.replace(/\D/g, '').slice(0, LIMITS.price);

const tipTypes = ['Safety', 'Etiquette', 'Wildlife', 'Custom Guide Advice'];

// In the admin dashboard the form takes the dashboard's own colours (light and dark mode).
// Contributor pages set none of these, so every colour falls back to the brand value written next to it.
const adminTheme = {
  '--cf-card': 'var(--color-surface-container-low)',
  '--cf-input': 'var(--color-surface)',
  '--cf-soft': 'var(--color-surface-container)',
  '--cf-accent-soft': 'var(--color-surface-container-high)',
  '--cf-border': 'var(--color-outline-variant)',
  '--cf-dashed': 'var(--color-outline-variant)',
  '--cf-text': 'var(--color-on-surface)',
  '--cf-muted': 'var(--color-on-surface-variant)',
  '--cf-subtle': 'var(--color-on-surface-variant)',
  '--cf-strong': 'var(--color-on-surface-variant)',
  '--cf-body': 'var(--color-on-surface-variant)',
  '--cf-faint': 'var(--color-on-surface-variant)',
  '--cf-accent': 'var(--color-primary)',
  '--cf-primary': '#315b96',
} as CSSProperties;

const OTHER_SEASON = 'Other';
const seasonOptions = [
  'Year-round',
  'December to April (Dry Season – South & West Coast)',
  'May to September (Dry Season – East Coast & North)',
  'January to April',
  'June to September',
  'October to January (Inter-monsoon)',
  'Weekends & Public Holidays',
];

// Every half hour of the day, as "HH:MM" (24h) values shown in 12h form.
const timeOptions = Array.from({ length: 48 }, (_, index) => {
  const hours = Math.floor(index / 2);
  const minutes = index % 2 === 0 ? '00' : '30';
  return `${String(hours).padStart(2, '0')}:${minutes}`;
});

const to12h = (value: string) => {
  const [h, m] = value.split(':').map(Number);
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};

const to24h = (value: string) => {
  const match = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(value.trim());
  if (!match) return '';
  const h = Number(match[1]) % 12 + (match[3].toUpperCase() === 'PM' ? 12 : 0);
  const time = `${String(h).padStart(2, '0')}:${match[2]}`;
  return timeOptions.includes(time) ? time : '';
};

// Reads back what the form stored in openingDays: "Mon, Tue · 06:00 AM - 06:00 PM" or "Open all days · …".
const parseOpening = (value: string | null) => {
  const result = { days: [] as string[], open: '', close: '' };
  if (!value) return result;
  for (const part of value.split(' · ')) {
    const hours = /^(.+?)\s*-\s*(.+)$/.exec(part);
    if (hours && to24h(hours[1]) && to24h(hours[2])) {
      result.open = to24h(hours[1]);
      result.close = to24h(hours[2]);
    } else if (part === 'Open all days') {
      result.days = [...weekDays];
    } else {
      result.days = part.split(',').map((day) => day.trim()).filter((day) => (weekDays as readonly string[]).includes(day));
    }
  }
  return result;
};

const parseTip = (value: string): Tip => {
  const type = tipTypes.find((item) => value.startsWith(`${item}: `));
  return { id: newId(), type: type ?? tipTypes[tipTypes.length - 1], text: type ? value.slice(type.length + 2) : value };
};

const savedPhoto = (photo: ApiLocation['photos'][number]): Photo => ({ id: `saved-${photo.id}`, name: `Photo ${photo.id}`, url: photo.url, photoId: photo.id });
const maxPhotoBytes = 10 * 1024 * 1024;
const acceptedTypes = ['image/png', 'image/jpeg', 'image/webp'];

const inputClass =
  'w-full rounded-xl border border-[var(--cf-border,#dfe7f5)] bg-[var(--cf-input,#fff)] px-4 py-2.5 text-sm text-[var(--cf-text,#001a43)] outline-none transition placeholder:text-[var(--cf-faint,#9aa3b5)] focus:border-[var(--cf-accent,#0d4abe)]/40 focus:ring-4 focus:ring-[var(--cf-accent,#0d4abe)]/10 disabled:cursor-not-allowed disabled:bg-[var(--cf-soft,#f3f6fc)] disabled:text-[var(--cf-faint,#9aa3b5)]';
const outlineButton =
  'rounded-lg border border-[var(--cf-border,#dfe7f5)] bg-[var(--cf-card,#fff)] px-4 py-2 text-xs font-bold text-[var(--cf-text,#001a43)] transition hover:bg-[var(--cf-soft,#f4f8ff)]';
const softButton = 'rounded-lg bg-[var(--cf-accent-soft,#eef3ff)] px-4 py-2 text-xs font-bold text-[var(--cf-accent,#0d4abe)] transition hover:bg-[var(--cf-accent-soft,#e1eaff)]';

const iconProps = {
  viewBox: '0 0 24 24',
  className: 'h-5 w-5 stroke-[var(--cf-text,#001a43)]',
  fill: 'none',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
};

function SectionCard({ step, icon, title, subtitle, children }: { step: number; icon: ReactNode; title: string; subtitle: string; children: ReactNode }) {
  return (
    <section className="rounded-[22px] border border-[var(--cf-border,#dfe4f2)] bg-[var(--cf-card,#fff)] p-6 shadow-[0_18px_45px_rgba(0,26,67,0.06)]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--cf-accent-soft,#eef3ff)] text-[var(--cf-accent,#0d4abe)]">{icon}</div>
        <div>
          <h2 className="text-[1.02rem] font-black tracking-[-0.02em] text-[var(--cf-text,#001a43)]">
            {step}. {title}
          </h2>
          <p className="mt-0.5 text-sm text-[var(--cf-subtle,#6d7280)]">{subtitle}</p>
        </div>
      </div>
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Field({ label, required, error, children }: { label: string; required?: boolean; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">
        {label}
        {required ? ' *' : ''}
      </span>
      {children}
      {error ? <FieldError message={error} /> : null}
    </label>
  );
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <span data-field-error role="alert" className="mt-1 block text-xs font-medium text-[#c4161c]">
      {message}
    </span>
  );
}

function newId() {
  return Math.random().toString(36).slice(2, 10);
}

export default function ContributionForm({
  contributionsHref = '/customer/profile/contributions',
  role = 'tourist',
  existing,
  onAdminPublish,
}: {
  contributionsHref?: string;
  role?: AuthRole;
  // When given, the form edits this saved draft (or rejected location) instead of creating a new one.
  existing?: ApiLocation;
  // Admin mode: the same form, but the location is published straight away through this callback (no drafts, no review).
  onAdminPublish?: (input: LocationInput, cover: File | null, gallery: File[]) => Promise<void>;
}) {
  const isAdmin = Boolean(onAdminPublish);
  const [initial] = useState(() => {
    const opening = parseOpening(existing?.openingDays ?? null);
    const bestTime = existing?.bestTime?.trim() ?? '';
    const savedCover = existing?.photos.find((photo) => photo.isCover);
    return {
      provinceId: provinces.find((item) => item.name === existing?.province)?.id ?? '',
      categoryIds: categories.filter((item) => existing?.categories.includes(item.name)).map((item) => item.id),
      opening,
      season: !bestTime ? '' : seasonOptions.includes(bestTime) ? bestTime : OTHER_SEASON,
      customSeason: bestTime && !seasonOptions.includes(bestTime) ? bestTime : '',
      cover: savedCover ? savedPhoto(savedCover) : null,
      gallery: (existing?.photos ?? []).filter((photo) => !photo.isCover).map(savedPhoto),
    };
  });

  const [name, setName] = useState(existing?.name ?? '');
  const [provinceId, setProvinceId] = useState(initial.provinceId);
  const [district, setDistrict] = useState(existing?.district ?? '');
  const [city, setCity] = useState(existing?.nearestTown ?? '');
  const [categoryIds, setCategoryIds] = useState<string[]>(initial.categoryIds);

  const [summary, setSummary] = useState(existing?.description ?? '');
  const [highlights, setHighlights] = useState<string[]>(existing?.highlights ?? []);
  const [highlightInput, setHighlightInput] = useState('');

  const [days, setDays] = useState<string[]>(initial.opening.days);
  const [openTime, setOpenTime] = useState(initial.opening.open);
  const [closeTime, setCloseTime] = useState(initial.opening.close);
  const [season, setSeason] = useState(initial.season);
  const [customSeason, setCustomSeason] = useState(initial.customSeason);

  const [freeEntry, setFreeEntry] = useState(existing?.freeEntry ?? false);
  const [prices, setPrices] = useState<Record<PriceKey, string>>({
    localAdults: digitsOnly(existing?.localAdultPrice ?? ''),
    localChildren: digitsOnly(existing?.localChildPrice ?? ''),
    foreignAdults: digitsOnly(existing?.foreignAdultPrice ?? ''),
    foreignChildren: digitsOnly(existing?.foreignChildPrice ?? ''),
  });
  const [ticketNote, setTicketNote] = useState(existing?.ticketNote ?? '');

  const [lat, setLat] = useState(existing?.latitude != null ? String(existing.latitude) : '');
  const [lng, setLng] = useState(existing?.longitude != null ? String(existing.longitude) : '');
  const [locating, setLocating] = useState(false);
  const [locateError, setLocateError] = useState('');

  const [tips, setTips] = useState<Tip[]>(() => (existing?.travelTips ?? []).map(parseTip));
  const [composerOpen, setComposerOpen] = useState(!existing?.travelTips.length);
  const [tipType, setTipType] = useState(tipTypes[0]);
  const [tipDraft, setTipDraft] = useState('');

  const [cover, setCover] = useState<Photo | null>(initial.cover);
  const [gallery, setGallery] = useState<Photo[]>(initial.gallery);
  const [dragging, setDragging] = useState(false);
  const [photoError, setPhotoError] = useState('');

  const [errors, setErrors] = useState<Errors>({});
  const [submitted, setSubmitted] = useState<'draft' | 'review' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const topRef = useRef<HTMLDivElement>(null);
  const urlsRef = useRef<string[]>([]);

  useEffect(() => {
    const urls = urlsRef;
    return () => urls.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  const province = provinces.find((item) => item.id === provinceId);
  const latNum = Number(lat);
  const lngNum = Number(lng);
  const hasCoordinates = COORDINATE_PATTERN.test(lat.trim()) && COORDINATE_PATTERN.test(lng.trim()) && Number.isFinite(latNum) && Number.isFinite(lngNum);
  const insideSriLanka = hasCoordinates && latNum >= 5.8 && latNum <= 9.95 && lngNum >= 79.4 && lngNum <= 82.0;

  const quality = useMemo(() => {
    const checks: [boolean, number][] = [
      [name.trim().length > 2, 10],
      [Boolean(provinceId && district), 10],
      [city.trim().length > 1, 5],
      [categoryIds.length > 0, 10],
      [summary.trim().length >= 80, 20],
      [highlights.length > 0, 10],
      [insideSriLanka, 10],
      [Boolean(cover), 15],
      [tips.length > 0, 5],
      [gallery.length > 0, 5],
    ];
    return checks.reduce((total, [passed, weight]) => total + (passed ? weight : 0), 0);
  }, [name, provinceId, district, city, categoryIds, summary, highlights, insideSriLanka, cover, tips, gallery]);

  const toggle = (list: string[], value: string) => (list.includes(value) ? list.filter((item) => item !== value) : [...list, value]);

  const addHighlight = () => {
    const value = highlightInput.trim().replace(/\s+/g, ' ');
    if (!value) return;
    if (highlights.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setErrors((current) => ({ ...current, highlights: 'This highlight is already added.' }));
      return;
    }
    if (highlights.length >= LIMITS.highlights) {
      setErrors((current) => ({ ...current, highlights: `You can add up to ${LIMITS.highlights} highlights.` }));
      return;
    }
    setErrors((current) => ({ ...current, highlights: undefined }));
    setHighlights((current) => [...current, value]);
    setHighlightInput('');
  };

  const saveTip = () => {
    const text = tipDraft.trim().replace(/\s+/g, ' ');
    if (text.length < 10) {
      setErrors((current) => ({ ...current, tips: 'A tip needs at least 10 characters.' }));
      return;
    }
    if (tips.length >= LIMITS.tips) {
      setErrors((current) => ({ ...current, tips: `You can add up to ${LIMITS.tips} tips.` }));
      return;
    }
    setErrors((current) => ({ ...current, tips: undefined }));
    setTips((current) => [...current, { id: newId(), type: tipType, text }]);
    setTipDraft('');
    setComposerOpen(false);
  };

  const readPhotos = (files: FileList | File[]) => {
    const accepted: Photo[] = [];
    let message = '';

    Array.from(files).forEach((file) => {
      if (!acceptedTypes.includes(file.type)) {
        message = 'Only PNG, JPG or WebP images are accepted.';
        return;
      }
      if (file.size > maxPhotoBytes) {
        message = 'Each image must be 10MB or smaller.';
        return;
      }
      const url = URL.createObjectURL(file);
      urlsRef.current.push(url);
      accepted.push({ id: newId(), name: file.name, url, file });
    });

    setPhotoError(message);
    return accepted;
  };

  const handleCover = (files: FileList | File[] | null) => {
    if (!files || files.length === 0) return;
    const [photo] = readPhotos([Array.from(files)[0]]);
    if (photo) setCover(photo);
  };

  const handleGallery = (event: ChangeEvent<HTMLInputElement>) => {
    if (!event.target.files) return;
    const room = maxGalleryPhotos - gallery.length;
    const photos = readPhotos(Array.from(event.target.files).slice(0, room));
    setGallery((current) => [...current, ...photos]);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    handleCover(event.dataTransfer.files);
  };

  const locate = () => {
    if (!navigator.geolocation) {
      setLocateError('Geolocation is not supported by this browser.');
      return;
    }
    setLocating(true);
    setLocateError('');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude.toFixed(6));
        setLng(position.coords.longitude.toFixed(6));
        setLocating(false);
      },
      () => {
        setLocateError('Unable to read your location. Click on the map to place the pin instead.');
        setLocating(false);
      },
    );
  };

  const validate = (kind: 'draft' | 'review') => {
    const next: Errors = {};
    const review = kind === 'review';
    const trimmedName = name.trim();
    const trimmedCity = city.trim();
    const trimmedSummary = summary.trim();

    // Name: always needed, even for a draft.
    if (!trimmedName) next.name = 'Location name is required.';
    else if (trimmedName.length < 3) next.name = 'Location name must be at least 3 characters.';
    else if (trimmedName.length > LIMITS.name) next.name = `Location name must be ${LIMITS.name} characters or fewer.`;
    else if (!/\p{L}/u.test(trimmedName)) next.name = 'Location name must contain letters.';

    if (trimmedCity) {
      if (trimmedCity.length < 2) next.city = 'City / town must be at least 2 characters.';
      else if (trimmedCity.length > LIMITS.city) next.city = `City / town must be ${LIMITS.city} characters or fewer.`;
      else if (!PLACE_NAME_PATTERN.test(trimmedCity)) next.city = 'Use letters only for the city / town (no numbers or symbols).';
    }
    if (trimmedSummary.length > LIMITS.summary) next.summary = `Keep the overview under ${LIMITS.summary} characters.`;

    if (review) {
      if (!provinceId) next.provinceId = 'Select a province.';
      if (!district) next.district = 'Select a district.';
      if (!trimmedCity) next.city = 'Enter the nearest city or town.';
      if (categoryIds.length === 0) next.categories = 'Select at least one category.';
      if (trimmedSummary.length < LIMITS.summaryMin)
        next.summary = `Write at least ${LIMITS.summaryMin} characters about this destination (${trimmedSummary.length}/${LIMITS.summaryMin}).`;
      if (!cover) next.coverPhoto = 'Upload a primary cover photo.';
    }

    // Opening days and hours
    if (Boolean(openTime) !== Boolean(closeTime)) next.hours = 'Select both an opening and a closing time.';
    else if (openTime && closeTime && openTime >= closeTime) next.hours = 'Closing time must be later than the opening time.';
    if (openTime && closeTime && days.length === 0) next.days = 'Select the days this place is open.';
    if (season === OTHER_SEASON && !customSeason.trim()) next.season = 'Describe the seasonal window, or pick one from the list.';

    // Ticket prices: whole numbers in LKR only.
    if (!freeEntry) {
      (Object.keys(prices) as PriceKey[]).forEach((key) => {
        const value = prices[key].trim();
        if (value && !PRICE_PATTERN.test(value)) next[key] = 'Enter numbers only (LKR, no decimals).';
        else if (value && Number(value) <= 0) next[key] = 'Price must be more than 0. Tick Free Entry if there is no charge.';
      });
      if (review && Object.values(prices).every((value) => !value.trim()))
        next.prices = 'Add at least one ticket price, or tick Free Entry.';
      const local = Number(prices.localAdults) || 0;
      const localChild = Number(prices.localChildren) || 0;
      const foreign = Number(prices.foreignAdults) || 0;
      const foreignChild = Number(prices.foreignChildren) || 0;
      if (!next.localChildren && local && localChild > local) next.localChildren = 'Child price should not be higher than the adult price.';
      if (!next.foreignChildren && foreign && foreignChild > foreign) next.foreignChildren = 'Child price should not be higher than the adult price.';
    }
    if (ticketNote.trim().length > LIMITS.ticketNote) next.ticketNote = `Keep the note under ${LIMITS.ticketNote} characters.`;

    // Coordinates: optional for a draft, but must be valid when typed; required for review.
    const typedCoordinates = lat.trim() !== '' || lng.trim() !== '';
    if (typedCoordinates && !hasCoordinates) next.coordinates = 'Latitude and longitude must both be decimal numbers, e.g. 7.9568.';
    else if (hasCoordinates && !insideSriLanka) next.coordinates = 'These coordinates are outside Sri Lanka. Pick the spot on the map.';
    else if (review && !hasCoordinates) next.coordinates = 'Pick the location on the map, or enter its latitude and longitude.';

    setErrors(next);
    const valid = Object.keys(next).length === 0;
    if (!valid) {
      // Bring the first problem into view once the messages have rendered.
      requestAnimationFrame(() =>
        document.querySelector('[data-field-error]')?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      );
    }
    return valid;
  };

  const submit = async (kind: 'draft' | 'review') => {
    setSubmitError('');
    if (!validate(kind)) {
      setSubmitted(null);
      return;
    }

    const hours = openTime && closeTime ? `${to12h(openTime)} - ${to12h(closeTime)}` : '';
    const bestTime = season === OTHER_SEASON ? customSeason.trim() : season;
    const input: LocationInput = {
      name: name.trim(),
      province: province?.name,
      district: district || undefined,
      nearestTown: city.trim() || undefined,
      categories: categories.filter((item) => categoryIds.includes(item.id)).map((item) => item.name),
      description: summary.trim() || undefined,
      highlights,
      bestTime: bestTime || undefined,
      openingDays: [days.length === weekDays.length ? 'Open all days' : days.join(', '), hours].filter(Boolean).join(' · ') || undefined,
      freeEntry,
      localAdultPrice: prices.localAdults.trim() || undefined,
      localChildPrice: prices.localChildren.trim() || undefined,
      foreignAdultPrice: prices.foreignAdults.trim() || undefined,
      foreignChildPrice: prices.foreignChildren.trim() || undefined,
      ticketNote: ticketNote.trim() || undefined,
      latitude: hasCoordinates ? latNum : undefined,
      longitude: hasCoordinates ? lngNum : undefined,
      travelTips: tips.map((tip) => `${tip.type}: ${tip.text}`),
      draft: kind === 'draft',
    };

    const newCover = cover?.file ?? null;
    const newGallery = gallery.flatMap((photo) => (photo.file ? [photo.file] : []));

    setSubmitting(true);
    try {
      if (onAdminPublish) {
        const { draft: _draft, ...published } = input;
        void _draft;
        await onAdminPublish(published, newCover, newGallery);
      } else if (existing) {
        const keepPhotoIds = [cover, ...gallery].flatMap((photo) => (photo?.photoId ? [photo.photoId] : []));
        await updateLocation(role, existing.id, { ...input, keepPhotoIds }, newCover, newGallery);
      } else {
        await submitLocation(role, input, newCover, newGallery);
      }
      setSubmitted(kind);
    } catch (error) {
      setSubmitted(null);
      setSubmitError(getErrorMessage(error));
    } finally {
      setSubmitting(false);
      topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // Ticket fields accept digits only: anything else typed or pasted is dropped.
  const priceInput = (key: PriceKey, placeholder: string) => (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[var(--cf-subtle,#6d7280)]">Rs.</span>
      <input
        type="text"
        inputMode="numeric"
        pattern="[0-9]*"
        autoComplete="off"
        value={prices[key]}
        onChange={(event) => {
          setPrices((current) => ({ ...current, [key]: digitsOnly(event.target.value) }));
          setErrors((current) => ({ ...current, [key]: undefined, prices: undefined }));
        }}
        disabled={freeEntry}
        placeholder={placeholder}
        aria-invalid={Boolean(errors[key])}
        className={`${inputClass} pl-10 tabular-nums`}
      />
    </div>
  );

  const photoCount = gallery.length;

  return (
    <div ref={topRef} className="scroll-mt-28" style={isAdmin ? adminTheme : undefined}>
      {isAdmin ? null : (
      <>
      <Link
        href={contributionsHref}
        className="inline-flex items-center gap-2 text-sm font-semibold text-[var(--cf-muted,#4e5568)] transition hover:text-[var(--cf-text,#001a43)]"
      >
        <svg {...iconProps} className="h-4 w-4 stroke-[var(--cf-text,#001a43)]">
          <path d="m15 6-6 6 6 6" />
        </svg>
        Back to My Contributions
      </Link>

      <div className="mt-5 flex flex-wrap items-start justify-between gap-5">
        <div className="max-w-[640px]">
            <span className="rounded-md bg-[#b08d1f] px-2.5 py-1 text-[0.65rem] font-bold text-[#ffffff]">
              Admin Review &amp; Verification Required
            </span>
          <h1 className="brand-page-title mt-3 text-4xl font-black tracking-[-0.05em]">
            {existing ? `Edit ${existing.status === 'REJECTED' ? 'Contribution' : 'Draft'}: ${existing.name}` : 'Contribute to EVOLANKA: Post a New Destination'}
          </h1>
          <p className="brand-page-subtitle mt-2 text-base">
            {existing
              ? 'Everything you saved is filled in below. Update what you need, then save it again as a draft or submit it for review.'
              : 'Share a hidden gem or iconic landmark in Sri Lanka with fellow explorers worldwide. Submissions are reviewed and verified by the EVOLANKA editorial team before going live.'}
          </p>
        </div>
      </div>
      </>
      )}

      {existing?.status === 'REJECTED' && !submitted ? (
        <div className="mt-6 rounded-2xl border border-[#f1b8bb] bg-[#fff1f1] px-5 py-4 text-sm font-medium text-[#c4161c]">
          {existing.rejectionReason ? `Not approved: ${existing.rejectionReason}` : 'This location was not approved.'} Fix the details and submit it again.
        </div>
      ) : null}

      {submitted ? (
        <div
          role="status"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#bfe5cf] bg-[#effaf3] px-5 py-4 text-sm font-medium text-[#0b6b3a]"
        >
          <span>
            {isAdmin
              ? 'Location published. It is now live for visitors.'
              : submitted === 'draft'
                ? 'Draft saved. It stays in My Contributions until you submit it.'
                : 'Submitted for review. Our editorial team will respond within 24-48 hours.'}
          </span>
          <Link href={contributionsHref} className="font-bold underline underline-offset-4">
            {isAdmin ? 'Back to locations' : 'Go to My Contributions'}
          </Link>
        </div>
      ) : null}

      {submitError ? (
        <div role="alert" className="mt-6 rounded-2xl border border-[#f1b8bb] bg-[#fff1f1] px-5 py-4 text-sm font-medium text-[#c4161c]">
          {submitError}
        </div>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void submit('review');
        }}
        className="mt-7 space-y-6"
      >
        <SectionCard
          step={1}
          title="Basic Location Information"
          subtitle="Official identity and regional categorization across the island."
          icon={
            <svg {...iconProps}>
              <path d="M12 21s7-5.6 7-11a7 7 0 0 0-14 0c0 5.4 7 11 7 11Z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          }
        >
          <div className="space-y-4">
            <Field label="Location Name" required error={errors.name}>
              <input value={name} onChange={(event) => setName(event.target.value)} maxLength={LIMITS.name} placeholder="e.g. Pidurangala Rock Sanctuary" className={inputClass} />
            </Field>

            <div className="grid gap-4 md:grid-cols-3">
              <Field label="Province" required error={errors.provinceId}>
                <select
                  value={provinceId}
                  onChange={(event) => {
                    setProvinceId(event.target.value);
                    setDistrict('');
                  }}
                  className={inputClass}
                >
                  <option value="">Select province</option>
                  {provinces.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="District" required error={errors.district}>
                <select value={district} onChange={(event) => setDistrict(event.target.value)} disabled={!province} className={inputClass}>
                  <option value="">{province ? 'Select district' : 'Select a province first'}</option>
                  {province?.districts.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Nearest City / Town" required error={errors.city}>
                <input value={city} onChange={(event) => setCity(event.target.value)} maxLength={LIMITS.city} placeholder="e.g. Sigiriya" className={inputClass} />
              </Field>
            </div>

            <div>
              <span className="mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">
                Category &amp; Themes *{' '}<span className="font-medium normal-case tracking-normal text-[var(--cf-subtle,#6d7280)]">(Select all that apply)</span>
              </span>
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => {
                  const active = categoryIds.includes(category.id);
                  return (
                    <button
                      key={category.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setCategoryIds((current) => toggle(current, category.id))}
                      className={[
                        'rounded-full border px-4 py-2 text-sm font-semibold transition-all',
                        active
                          ? 'border-[var(--cf-primary,#001a43)] bg-[var(--cf-primary,#001a43)] text-white shadow-[0_8px_20px_rgba(13,74,190,0.25)]'
                          : 'border-[var(--cf-border,#dfe7f5)] bg-[var(--cf-card,#fff)] text-[var(--cf-strong,#3d4455)] hover:text-[var(--cf-text,#001a43)]',
                      ].join(' ')}
                    >
                      {category.name}
                    </button>
                  );
                })}
              </div>
              <FieldError message={errors.categories} />
            </div>
          </div>
        </SectionCard>

        <SectionCard
          step={2}
          title="Description & Rich Content"
          subtitle="Provide comprehensive visitor narratives, hours, and ticket guidelines."
          icon={
            <svg {...iconProps}>
              <path d="M7 3h7l5 5v13H7V3Z" />
              <path d="M14 3v5h5M10 13h6M10 17h6" />
            </svg>
          }
        >
          <div className="space-y-5">
            <Field label="Quick Overview & Narrative Summary" required error={errors.summary}>
              <textarea
                value={summary}
                onChange={(event) => setSummary(event.target.value)}
                rows={5}
                maxLength={LIMITS.summary}
                placeholder="Describe what makes this destination special, its history, and what visitors can expect."
                className={`${inputClass} resize-y`}
              />
              <span
                className={`mt-1 block text-right text-[0.68rem] font-semibold ${summary.trim().length >= LIMITS.summaryMin ? 'text-[#0b6b3a]' : 'text-[var(--cf-subtle,#6d7280)]'}`}
              >
                {summary.trim().length} / {LIMITS.summaryMin} minimum characters
              </span>
            </Field>

            <div>
              <span className="mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">Key Highlights &amp; Attractions</span>
              {highlights.length > 0 ? (
                <div className="mb-2 flex flex-wrap gap-2">
                  {highlights.map((item) => (
                    <span key={item} className="flex items-center gap-1.5 rounded-full bg-[var(--cf-accent-soft,#eef3ff)] px-3 py-1.5 text-xs font-semibold text-[var(--cf-accent,#0d4abe)]">
                      {item}
                      <button
                        type="button"
                        aria-label={`Remove ${item}`}
                        onClick={() => setHighlights((current) => current.filter((value) => value !== item))}
                        className="text-[var(--cf-accent,#0d4abe)]/70 transition hover:text-[#c4161c]"
                      >
                        &times;
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              <div className="flex gap-2">
                <input
                  value={highlightInput}
                  onChange={(event) => setHighlightInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault();
                      addHighlight();
                    }
                  }}
                  maxLength={LIMITS.highlight}
                  placeholder="Type highlight and click Add (e.g. Rare endemic bird sightings)"
                  className={inputClass}
                />
                <button type="button" onClick={addHighlight} className={`bg-[var(--cf-primary,#001a43)] text-white rounded-lg px-4 py-2 font-bold hover:bg-[#0b3a9a]`}>
                  Add Highlight
                </button>
              </div>
              <FieldError message={errors.highlights} />
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <div className="rounded-2xl border border-[var(--cf-border,#e3eaf6)] bg-[var(--cf-soft,#f8fbff)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-black text-[var(--cf-text,#001a43)]">
                    <svg {...iconProps} className="h-4 w-4 stroke-[var(--cf-text,#001a43)]">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 7v5l3 2" />
                    </svg>
                    Best Time to Visit
                  </h3>
                  <button
                    type="button"
                    onClick={() => setDays(days.length === weekDays.length ? [] : [...weekDays])}
                    className="text-xs font-bold text-[var(--cf-text,#001a43)] hover:underline"
                  >
                    {days.length === weekDays.length ? 'Clear All' : 'Select All'}
                  </button>
                </div>

                <p className="mt-4 text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">Open Days / Weekly Schedule</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {weekDays.map((day) => {
                    const active = days.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setDays((current) => toggle(current, day))}
                        className={[
                          'h-9 w-11 rounded-lg border text-xs font-bold transition',
                          active ? 'border-[var(--cf-primary,#001a43)] bg-[var(--cf-primary,#001a43)] text-white' : 'border-[var(--cf-border,#dfe7f5)] bg-[var(--cf-card,#fff)] text-[var(--cf-strong,#3d4455)] hover:text-[var(--cf-text,#001a43)]',
                        ].join(' ')}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
                <label className="mt-3 flex items-center gap-2 text-xs font-medium text-[var(--cf-muted,#4e5568)]">
                  <input
                    type="checkbox"
                    checked={days.length === weekDays.length}
                    onChange={(event) => setDays(event.target.checked ? [...weekDays] : [])}
                    className="h-4 w-4 accent-[var(--cf-accent,#0d4abe)]"
                  />
                  Open All Days (Year-round access)
                </label>
                <FieldError message={errors.days} />

                <div className="mt-4 space-y-3">
                  <div>
                    <span className="mb-1.5 block text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">Recommended Hours</span>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block">
                        <span className="mb-1 block text-[0.68rem] font-semibold text-[var(--cf-subtle,#6d7280)]">Opens at</span>
                        <select aria-label="Opening time" value={openTime} onChange={(event) => setOpenTime(event.target.value)} className={inputClass}>
                          <option value="">Select time</option>
                          {timeOptions.map((time) => (
                            <option key={time} value={time}>
                              {to12h(time)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block text-[0.68rem] font-semibold text-[var(--cf-subtle,#6d7280)]">Closes at</span>
                        <select aria-label="Closing time" value={closeTime} onChange={(event) => setCloseTime(event.target.value)} className={inputClass}>
                          <option value="">Select time</option>
                          {timeOptions.map((time) => (
                            <option key={time} value={time}>
                              {to12h(time)}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>
                    <FieldError message={errors.hours} />
                  </div>
                  <Field label="Ideal Seasonal Window" error={season === OTHER_SEASON ? undefined : errors.season}>
                    <select value={season} onChange={(event) => setSeason(event.target.value)} className={inputClass}>
                      <option value="">Select a season</option>
                      {seasonOptions.map((option) => (
                        <option key={option} value={option}>
                          {option}
                        </option>
                      ))}
                      <option value={OTHER_SEASON}>Other (enter your own)</option>
                    </select>
                  </Field>
                  {season === OTHER_SEASON ? (
                    <Field label="Custom Seasonal Window" required error={errors.season}>
                      <input
                        value={customSeason}
                        onChange={(event) => setCustomSeason(event.target.value)}
                        maxLength={300}
                        placeholder="e.g. July to August (Esala Perahera festival)"
                        className={inputClass}
                      />
                    </Field>
                  ) : null}
                </div>
              </div>

              <div className="rounded-2xl border border-[var(--cf-border,#e3eaf6)] bg-[var(--cf-soft,#f8fbff)] p-5">
                <div className="flex items-center justify-between gap-3">
                  <h3 className="flex items-center gap-2 text-sm font-black text-[var(--cf-text,#001a43)]">
                    <svg {...iconProps} className="h-4 w-4 stroke-[var(--cf-text,#001a43)]">
                      <path d="M3 9a2 2 0 0 0 0 6v3h18v-3a2 2 0 0 1 0-6V6H3v3Z" />
                      <path d="M14 6v12" strokeDasharray="2 2" />
                    </svg>
                    Ticket &amp; Entry Pricing
                  </h3>
                  <label className="flex items-center gap-2 text-xs font-medium text-[var(--cf-muted,#4e5568)]">
                    <input type="checkbox" checked={freeEntry} onChange={(event) => {
                        setFreeEntry(event.target.checked);
                        setErrors((current) => ({ ...current, prices: undefined, localAdults: undefined, localChildren: undefined, foreignAdults: undefined, foreignChildren: undefined }));
                      }} className="h-4 w-4 accent-[var(--cf-accent,#0d4abe)]" />
                    Free Entry
                  </label>
                </div>

                <p className="mt-1 text-[0.68rem] text-[var(--cf-subtle,#6d7280)]">Whole numbers in Sri Lankan Rupees (LKR) only. Leave a field empty if it does not apply.</p>

                <p className="mt-4 text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">Local Visitors</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <Field label="Local Adults (LKR)" error={errors.localAdults}>
                    {priceInput('localAdults', '100')}
                  </Field>
                  <Field label="Local Children (LKR)" error={errors.localChildren}>
                    {priceInput('localChildren', '50')}
                  </Field>
                </div>

                <p className="mt-4 text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">Foreign Visitors</p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  <Field label="Foreign Adults (LKR)" error={errors.foreignAdults}>
                    {priceInput('foreignAdults', '1000')}
                  </Field>
                  <Field label="Foreign Children (LKR)" error={errors.foreignChildren}>
                    {priceInput('foreignChildren', '500')}
                  </Field>
                </div>
                <FieldError message={errors.prices} />

                <div className="mt-4">
                  <Field label="Note" error={errors.ticketNote}>
                    <input value={ticketNote} onChange={(event) => setTicketNote(event.target.value)} maxLength={LIMITS.ticketNote} placeholder="e.g. Temple donation ticket collected at monastery base" className={inputClass} />
                  </Field>
                </div>
              </div>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          step={3}
          title="Interactive Map & Coordinates"
          subtitle="Pin the exact peak, trailhead, or landmark coordinate in Sri Lanka."
          icon={
            <svg {...iconProps}>
              <path d="m9 4-6 2v14l6-2 6 2 6-2V4l-6 2-6-2Z" />
              <path d="M9 4v14M15 6v14" />
            </svg>
          }
        >
          <div className="grid gap-5 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--cf-border,#e3eaf6)] bg-[var(--cf-soft,#f8fbff)] px-4 py-3">
                <p className="text-xs font-medium text-[var(--cf-muted,#4e5568)]">
                  Click the exact spot on the map (or drag the pin). The latitude and longitude fill in automatically.
                </p>
                <button type="button" onClick={locate} disabled={locating} className="shrink-0 rounded-lg bg-[var(--cf-primary,#001a43)] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#00296b] disabled:opacity-60">
                  {locating ? 'Locating...' : 'Use My Current Location'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="Latitude" error={errors.coordinates}>
                  <input inputMode="decimal" value={lat} onChange={(event) => setLat(event.target.value.replace(/[^\d.-]/g, ''))} placeholder="7.9658" className={inputClass} />
                </Field>
                <Field label="Longitude">
                  <input inputMode="decimal" value={lng} onChange={(event) => setLng(event.target.value.replace(/[^\d.-]/g, ''))} placeholder="80.7619" className={inputClass} />
                </Field>
              </div>

              {locateError ? <p className="text-xs font-medium text-[#c4161c]">{locateError}</p> : null}

              {hasCoordinates ? (
                insideSriLanka ? (
                  <div className="flex items-start gap-3 rounded-xl border border-[#bfe5cf] bg-[#effaf3] px-4 py-3">
                    <svg {...iconProps} className="mt-0.5 h-4 w-4 shrink-0 stroke-[var(--cf-text,#001a43)]">
                      <circle cx="12" cy="12" r="9" />
                      <path d="m8.5 12.2 2.4 2.4 4.6-4.9" />
                    </svg>
                    <div>
                      <p className="text-sm font-black text-[#0b6b3a]">Accurate Geolocation Verified</p>
                      <p className="text-xs text-[var(--cf-muted,#4e5568)]">Coordinates fall within Sri Lanka&apos;s mapped boundaries.</p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-3 rounded-xl border border-[#f3c66b] bg-[#fff6e5] px-4 py-3">
                    <svg {...iconProps} className="mt-0.5 h-4 w-4 shrink-0 stroke-[var(--cf-text,#001a43)]">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 8v5M12 16.5v.01" />
                    </svg>
                    <p className="text-xs font-medium text-[#8a5a00]">These coordinates are outside Sri Lanka. Please double-check them.</p>
                  </div>
                )
              ) : null}
            </div>

            <LocationPickerMap
              lat={hasCoordinates ? latNum : null}
              lng={hasCoordinates ? lngNum : null}
              label={district && province ? `${district} District, Sri Lanka` : 'Sri Lanka'}
              onPick={(pickedLat, pickedLng) => {
                setLat(String(pickedLat));
                setLng(String(pickedLng));
                setLocateError('');
              }}
            />
          </div>
        </SectionCard>

        <SectionCard
          step={4}
          title="Travel Tips & Essential Advice"
          subtitle="Equip travelers with safety, footwear, temple etiquette, and wildlife notes."
          icon={
            <svg {...iconProps}>
              <path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1 2V16h5.2v-.2c0-.8.4-1.5 1-2A6 6 0 0 0 12 3Z" />
            </svg>
          }
        >
          {tips.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-3">
              {tips.map((tip) => (
                <div key={tip.id} className="rounded-2xl border border-[var(--cf-border,#e3eaf6)] bg-[var(--cf-soft,#f8fbff)] p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-md bg-[var(--cf-accent-soft,#eef3ff)] px-2 py-1 text-[0.68rem] font-semibold text-[var(--cf-accent,#0d4abe)]">{tip.type}</span>
                    <button
                      type="button"
                      aria-label="Remove tip"
                      onClick={() => setTips((current) => current.filter((item) => item.id !== tip.id))}
                      className="text-sm text-[var(--cf-subtle,#6d7280)] transition hover:text-[#c4161c]"
                    >
                      &times;
                    </button>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--cf-body,#566277)]">{tip.text}</p>
                </div>
              ))}
            </div>
          ) : null}

          {composerOpen ? (
            <div className={['rounded-2xl border border-dashed border-[var(--cf-dashed,#c4d2f1)] bg-[var(--cf-soft,#f8fbff)] p-5', tips.length > 0 ? 'mt-4' : ''].join(' ')}>
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-black text-[var(--cf-text,#001a43)]">Add New Travel Advisory or Etiquette Tip</h3>
                <select value={tipType} onChange={(event) => setTipType(event.target.value)} className={`${inputClass} w-auto py-1.5 text-xs`}>
                  {tipTypes.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mt-3">
                <Field label="Tip Description">
                  <textarea
                    value={tipDraft}
                    onChange={(event) => setTipDraft(event.target.value)}
                    rows={3}
                    maxLength={LIMITS.tip}
                    placeholder="Provide clear, actionable guidance for incoming travelers visiting this spot..."
                    className={`${inputClass} resize-y`}
                  />
                </Field>
              </div>
              <FieldError message={errors.tips} />
              <div className="mt-3 flex justify-end gap-2">
                <button type="button" onClick={() => setTipDraft('')} className={outlineButton}>
                  Clear
                </button>
                <button type="button" onClick={saveTip} disabled={!tipDraft.trim()} className="btn-primary  text-[var(--cf-text,#001a43)] border-radius-3xl rounded-lg px-4 py-2 text-xs font-bold ">
                  Save Tip Card
                </button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => setComposerOpen(true)} className={`${outlineButton} mt-4`}>
              + Add Travel Tip
            </button>
          )}
        </SectionCard>

        <SectionCard
          step={5}
          title="Media & Photography"
          subtitle="Upload high-resolution photography capturing true atmospheric splendor."
          icon={
            <svg {...iconProps}>
              <rect x="3" y="5" width="18" height="14" rx="2" />
              <circle cx="9" cy="10" r="1.6" />
              <path d="m21 16-5-5-8 8" />
            </svg>
          }
        >
          <p className="text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">
            Primary Cover Photo <span className="font-medium normal-case tracking-normal text-[var(--cf-subtle,#6d7280)]">(Landscape 16:9 recommended, min. 1920x1080)</span>
          </p>

          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={onDrop}
            className={[
              'mt-2 flex min-h-[220px] flex-col items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed text-center transition',
              dragging ? 'border-[var(--cf-accent,#0d4abe)] bg-[var(--cf-accent-soft,#eef3ff)]' : 'border-[var(--cf-dashed,#c4d2f1)] bg-[var(--cf-soft,#f8fbff)]',
            ].join(' ')}
          >
            {cover ? (
              <div className="relative h-full w-full">
                <img src={cover.url} alt="Cover preview" className="h-[260px] w-full object-cover" />
                <button
                  type="button"
                  onClick={() => setCover(null)}
                  className="absolute right-3 top-3 rounded-md bg-white/95 px-3 py-1.5 text-xs font-bold text-[#c4161c] shadow-sm transition hover:bg-white"
                >
                  Remove
                </button>
              </div>
            ) : (
              <div className="px-6 py-8">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--cf-accent-soft,#eef3ff)] text-[var(--cf-accent,#0d4abe)]">
                  <svg {...iconProps} className="h-6 w-6 stroke-[var(--cf-text,#001a43)]">
                    <path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" />
                  </svg>
                </div>
                <p className="mt-3 text-base font-black text-[var(--cf-text,#001a43)]">Drag and drop here landscape image here</p>
                <p className="mt-1 text-xs text-[var(--cf-subtle,#6d7280)]">PNG, JPG or WebP up to 10MB. Editorial color-grading accepted.</p>
                <label className="btn-primary mt-4 inline-flex cursor-pointer rounded-lg px-5 py-2 text-xs font-bold transition">
                  Browse Files
                  <input
                    type="file"
                    accept={acceptedTypes.join(',')}
                    className="sr-only"
                    onChange={(event) => {
                      handleCover(event.target.files);
                      event.target.value = '';
                    }}
                  />
                </label>
              </div>
            )}
          </div>
          <FieldError message={errors.coverPhoto} />
          {photoError ? <p className="mt-1 text-xs font-medium text-[#c4161c]">{photoError}</p> : null}

          <div className="mt-6 flex items-center justify-between gap-3">
            <p className="text-[0.72rem] font-bold uppercase tracking-[0.04em] text-[var(--cf-muted,#4e5568)]">
              Photo Gallery Preview ({photoCount} of {maxGalleryPhotos} Uploaded)
            </p>
            <span className="text-xs text-[var(--cf-subtle,#6d7280)]">Remove a photo to make room</span>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {gallery.map((photo) => (
              <div key={photo.id} className="group relative h-28 overflow-hidden rounded-xl border border-[var(--cf-border,#e3eaf6)]">
                <img src={photo.url} alt={photo.name} className="h-full w-full object-cover" />
                <button
                  type="button"
                  aria-label={`Remove ${photo.name}`}
                  onClick={() => setGallery((current) => current.filter((item) => item.id !== photo.id))}
                  className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-white/95 text-sm font-bold text-[#c4161c] shadow-sm"
                >
                  &times;
                </button>
              </div>
            ))}

            {photoCount < maxGalleryPhotos ? (
              <label className="flex h-28 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-[var(--cf-dashed,#c4d2f1)] bg-[var(--cf-soft,#f8fbff)] text-center transition hover:bg-[var(--cf-accent-soft,#eef3ff)]">
                <span className="text-sm font-bold text-[var(--cf-text,#001a43)]">Add more photos</span>
                <span className="text-[0.68rem] text-[var(--cf-subtle,#6d7280)]">Up to {maxGalleryPhotos - photoCount} more</span>
                <input type="file" accept={acceptedTypes.join(',')} multiple className="sr-only" onChange={handleGallery} />
              </label>
            ) : null}
          </div>
        </SectionCard>

        <section className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[var(--cf-border,#dfe4f2)] bg-[var(--cf-card,#fff)] p-6 shadow-[0_18px_45px_rgba(0,26,67,0.06)]">
          <div className="flex max-w-[620px] items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#effaf3] text-[#0f9d58]">
              <svg {...iconProps}>
                <path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z" />
                <path d="m8.8 12 2.2 2.2 4.2-4.4" />
              </svg>
            </div>
            <div>
              <h2 className="text-[1.02rem] font-black tracking-[-0.02em] text-[var(--cf-text,#001a43)]">
                {isAdmin ? 'Publish as EVOLANKA Admin' : 'EVOLANKA Community Integrity Guarantee'}
              </h2>
              <p className="mt-0.5 text-sm text-[var(--cf-subtle,#6d7280)]">
                {isAdmin ? 'Locations added by admins skip the review queue and go live for visitors as soon as you publish.' : null}
                {isAdmin ? null : <>Your submission will be carefully reviewed by EVOLANKA Administrators to ensure authentic info, coordinates, and high-quality photography.
                Once approved, you will receive editorial credits and badge points.</>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {isAdmin ? null : (
              <button type="button" onClick={() => void submit('draft')} disabled={submitting || submitted !== null} className={`${outlineButton} px-5 py-3 text-sm disabled:opacity-60`}>
                Save Draft
              </button>
            )}
            <button
              type="submit"
              disabled={submitting || submitted !== null}
              className="btn-primary rounded-xl px-5 py-3 text-sm font-semibold shadow-[0_12px_25px_rgba(13,74,190,0.28)] transition disabled:opacity-60"
            >
              {isAdmin ? (submitting ? 'Publishing…' : 'Add and Publish Location') : submitting ? 'Submitting…' : 'Submit for Review'}
            </button>
          </div>
        </section>
      </form>
    </div>
  );
}
