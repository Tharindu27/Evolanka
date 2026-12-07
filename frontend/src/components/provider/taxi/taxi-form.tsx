'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent, type ReactNode } from 'react';

import {
  removeProviderTaxi,
  saveProviderTaxi,
  TAXI_TYPES,
  useProviderTaxis,
  type ProviderTaxi,
  type ProviderTaxiInput,
  type TaxiType,
} from '@/lib/provider-taxis';

const LISTINGS_HREF = '/provider/profile/listings/taxi-listings';
const PLATE_PATTERN = /^[A-Z]{2,3}[ -]?[A-Z]{0,3}[ -]?\d{4}$/;
const PHONE_PATTERN = /^\+?\d{9,12}$/;

const inputClass =
  'w-full rounded-xl border border-[#dce3f1] bg-white px-4 py-3 text-sm text-[#001a43] outline-none transition placeholder:text-[#8a93a8] focus:border-[#001a43] focus:ring-2 focus:ring-[#001a43]/10';
const labelClass = 'mb-2 block text-[11px] font-bold uppercase tracking-[0.2em] text-[#6c7387]';

type Draft = Record<keyof ProviderTaxiInput, string>;
type Errors = Partial<Record<keyof ProviderTaxiInput, string>>;

const emptyDraft: Draft = {
  name: '',
  type: 'Hatchback',
  plate: '',
  seats: '4',
  perKm: '',
  baseLocation: '',
  driverName: '',
  driverPhone: '',
};

const toDraft = (taxi: ProviderTaxi): Draft => ({
  name: taxi.name,
  type: taxi.type,
  plate: taxi.plate,
  seats: String(taxi.seats),
  perKm: String(taxi.perKm),
  baseLocation: taxi.baseLocation,
  driverName: taxi.driverName,
  driverPhone: taxi.driverPhone,
});

function validate(draft: Draft): Errors {
  const errors: Errors = {};
  if (draft.name.trim().length < 2) errors.name = 'Enter the vehicle make and model.';
  if (!PLATE_PATTERN.test(draft.plate.trim().toUpperCase())) errors.plate = 'Enter a Sri Lankan plate number, e.g. WP CAB-1234.';
  const seats = Number(draft.seats);
  if (!Number.isInteger(seats) || seats < 1 || seats > 15) errors.seats = 'Seats must be a whole number from 1 to 15.';
  const perKm = Number(draft.perKm);
  if (!/^\d{1,5}$/.test(draft.perKm) || perKm <= 0) errors.perKm = 'Enter the rate per km in rupees, numbers only.';
  if (draft.baseLocation.trim().length < 2) errors.baseLocation = 'Enter the city the taxi operates from.';
  if (draft.driverName.trim().length < 2) errors.driverName = "Enter the driver's name.";
  if (!PHONE_PATTERN.test(draft.driverPhone.replace(/\s/g, ''))) errors.driverPhone = 'Enter a valid phone number, e.g. 0771234567.';
  return errors;
}

function Field({ label, error, children }: { label: string; error?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className={labelClass}>
        {label} <span className="text-[#b08d1f]">*</span>
      </span>
      {children}
      {error ? <span className="mt-1.5 block text-xs font-semibold text-[#c0392b]">{error}</span> : null}
    </label>
  );
}

// Adds a taxi, or edits one when taxiId names a saved taxi.
export default function TaxiForm({ taxiId }: { taxiId?: string }) {
  const taxis = useProviderTaxis();
  const editing = taxiId && taxis ? taxis.find((taxi) => taxi.id === taxiId) : undefined;

  if (taxis === null) return <TaxiFormLayout title="Loading…" />;
  if (taxiId && !editing) {
    return (
      <TaxiFormLayout title="Taxi not found">
        <p className="mt-6 text-sm text-[#48566d]">
          This taxi is not saved in this browser.{' '}
          <Link href={LISTINGS_HREF} className="font-bold text-[#a28116] underline">
            Back to taxi listings
          </Link>
        </p>
      </TaxiFormLayout>
    );
  }
  return <TaxiFormBody key={editing?.id ?? 'new'} editing={editing} />;
}

function TaxiFormLayout({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <main className="brand-backdrop relative min-h-screen bg-[#f9f9ff] text-[#041b3c]" style={{ fontFamily: 'Inter, sans-serif' }}>
      <header className="relative z-10 border-b border-[#e3e8f4] bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-[1200px] items-center justify-between px-5 py-4 md:px-8">
          <div className="flex items-center gap-3">
            <div className="text-[1.05rem] font-black uppercase tracking-[-0.05em] text-[#001a43]">EVOLANKA</div>
            <span className="rounded-md border border-[#e6d9a8] bg-[#fbf6e4] px-2 py-1 text-[10px] font-bold uppercase tracking-[0.22em] text-[#b08d1f]">
              Partner Portal
            </span>
          </div>
          <Link
            href={LISTINGS_HREF}
            className="inline-flex items-center gap-2 rounded-full border border-[#dce3f1] bg-white px-4 py-2 text-sm font-semibold text-[#001a43] transition-colors hover:border-[#001a43]"
          >
            Back to listings
          </Link>
        </div>
      </header>
      <div className="relative z-10 mx-auto max-w-[800px] px-4 pb-12 pt-8 md:px-8">
        <h1 className="brand-page-title text-3xl font-black tracking-[-0.06em] md:text-4xl">{title}</h1>
        {children}
      </div>
    </main>
  );
}

function TaxiFormBody({ editing }: { editing?: ProviderTaxi }) {
  const router = useRouter();
  const [draft, setDraft] = useState<Draft>(editing ? toDraft(editing) : emptyDraft);
  const [errors, setErrors] = useState<Errors>({});
  const [confirmRemove, setConfirmRemove] = useState(false);

  const set = (key: keyof Draft) => (value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validate(draft);
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    saveProviderTaxi(
      {
        name: draft.name.trim(),
        type: draft.type as TaxiType,
        plate: draft.plate.trim().toUpperCase(),
        seats: Number(draft.seats),
        perKm: Number(draft.perKm),
        baseLocation: draft.baseLocation.trim(),
        driverName: draft.driverName.trim(),
        driverPhone: draft.driverPhone.replace(/\s/g, ''),
      },
      editing?.id,
    );
    router.push(LISTINGS_HREF);
  };

  const handleRemove = () => {
    if (!editing) return;
    removeProviderTaxi(editing.id);
    router.push(LISTINGS_HREF);
  };

  return (
    <TaxiFormLayout title={editing ? `Edit ${editing.name}` : 'Add a Taxi'}>
      <p className="brand-page-subtitle mt-2 text-sm md:text-base">
        {editing ? 'Update this taxi’s details.' : 'Add a vehicle to your taxi service. You can add as many taxis as you run.'}
      </p>
      <p className="mt-3 rounded-xl border border-[#e6d9a8] bg-[#fbf6e4] px-4 py-3 text-xs text-[#7a6418]">
        Taxi listings are saved in this browser for now; they will move to your EVOLANKA account once taxi bookings go live.
      </p>

      <form
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-7 rounded-[1.3rem] border border-[#e3e8f4] bg-white p-5 shadow-[0_18px_50px_rgba(0,26,67,0.08)] md:p-8"
      >
        <section>
          <h2 className="mb-5 text-lg font-bold text-[#001a43]">🚕 Vehicle</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Make & model" error={errors.name}>
              <input value={draft.name} onChange={(event) => set('name')(event.target.value)} placeholder="Toyota Aqua" maxLength={80} className={inputClass} />
            </Field>
            <Field label="Vehicle type" error={errors.type}>
              <select value={draft.type} onChange={(event) => set('type')(event.target.value)} className={inputClass}>
                {TAXI_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Plate number" error={errors.plate}>
              <input value={draft.plate} onChange={(event) => set('plate')(event.target.value.toUpperCase())} placeholder="WP CAB-1234" maxLength={14} className={inputClass} />
            </Field>
            <Field label="Passenger seats" error={errors.seats}>
              <input value={draft.seats} onChange={(event) => set('seats')(event.target.value.replace(/\D/g, ''))} inputMode="numeric" maxLength={2} className={inputClass} />
            </Field>
            <Field label="Rate per km (LKR)" error={errors.perKm}>
              <input value={draft.perKm} onChange={(event) => set('perKm')(event.target.value.replace(/\D/g, ''))} inputMode="numeric" placeholder="100" maxLength={5} className={inputClass} />
            </Field>
            <Field label="Base location" error={errors.baseLocation}>
              <input value={draft.baseLocation} onChange={(event) => set('baseLocation')(event.target.value)} placeholder="Colombo" maxLength={80} className={inputClass} />
            </Field>
          </div>
        </section>

        <section className="border-t border-[#e3e8f4] pt-7">
          <h2 className="mb-5 text-lg font-bold text-[#001a43]">👤 Driver</h2>
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Driver name" error={errors.driverName}>
              <input value={draft.driverName} onChange={(event) => set('driverName')(event.target.value)} maxLength={80} className={inputClass} />
            </Field>
            <Field label="Driver phone" error={errors.driverPhone}>
              <input value={draft.driverPhone} onChange={(event) => set('driverPhone')(event.target.value)} inputMode="tel" placeholder="0771234567" maxLength={16} className={inputClass} />
            </Field>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e8f4] pt-6">
          {editing ? (
            confirmRemove ? (
              <span className="flex items-center gap-3 text-sm">
                Remove this taxi?
                <button type="button" onClick={handleRemove} className="font-bold text-[#c0392b] underline">
                  Yes, remove
                </button>
                <button type="button" onClick={() => setConfirmRemove(false)} className="font-semibold text-[#48566d] underline">
                  Cancel
                </button>
              </span>
            ) : (
              <button type="button" onClick={() => setConfirmRemove(true)} className="text-sm font-bold text-[#c0392b] underline">
                Remove taxi
              </button>
            )
          ) : (
            <span />
          )}
          <button type="submit" className="rounded-full bg-[#001a43] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#0a2a5e]">
            {editing ? 'Save changes' : 'Add taxi'}
          </button>
        </div>
      </form>
    </TaxiFormLayout>
  );
}
