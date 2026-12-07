'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';

import {
  removeProviderTaxi,
  submitTaxiRegistration,
  TAXI_COMPLETE_HREF,
  TAXI_DOCUMENTS,
  TAXI_TYPES,
  useProviderTaxis,
  type ProviderTaxi,
  type ProviderTaxiInput,
  type TaxiDocumentKey,
  type TaxiType,
} from '@/lib/provider-taxis';

const LISTINGS_HREF = '/provider/profile/listings/taxi-listings';
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const DOCUMENT_TYPES = 'image/jpeg,image/png,image/webp,application/pdf';
const PHOTO_TYPES = 'image/jpeg,image/png,image/webp';

const PATTERNS = {
  phone: /^(?:\+94|0)7\d{8}$/,
  nic: /^(?:\d{9}[VvXx]|\d{12})$/,
  license: /^[A-Za-z]?\d{5,8}$/,
  plate: /^[A-Z]{2,3}[ -]?[A-Z]{0,3}[ -]?\d{4}$/,
  account: /^\d{6,18}$/,
};

const STEPS = [
  { title: 'Personal & Licence', subtitle: 'Who will be driving' },
  { title: 'Vehicle & Documents', subtitle: 'The vehicle and its papers' },
  { title: 'Bank Details', subtitle: 'Where your earnings go' },
] as const;

const inputClass =
  'w-full rounded-xl border border-[#dce3f1] bg-white px-4 py-3 text-sm text-[#001a43] outline-none transition placeholder:text-[#8a93a8] focus:border-[#001a43] focus:ring-2 focus:ring-[#001a43]/10';
const labelClass = 'mb-2 block text-[11px] font-bold uppercase tracking-[0.2em] text-[#6c7387]';
const choiceClass = (active: boolean) =>
  `rounded-full border px-5 py-2 text-sm font-bold transition ${
    active ? 'border-[#001a43] bg-[#001a43] text-white' : 'border-[#dce3f1] bg-white text-[#001a43] hover:border-[#001a43]'
  }`;

// The fare is set by the system, not by the provider, so the form asks for no rate.
type Draft = Omit<ProviderTaxiInput, 'seats'> & { seats: string };
type TextKey = { [K in keyof Draft]: Draft[K] extends string ? K : never }[keyof Draft];
type FieldKey = keyof Draft | TaxiDocumentKey;
type Errors = Partial<Record<FieldKey, string>>;
type Files = Partial<Record<TaxiDocumentKey, File>>;

const emptyDraft: Draft = {
  fullName: '',
  phone: '',
  address: '',
  nicNumber: '',
  licenseNumber: '',
  licenseExpiry: '',
  type: 'Car',
  name: '',
  plate: '',
  seats: '4',
  baseLocation: '',
  ownedByDriver: true,
  ownerName: '',
  ownerNic: '',
  revenueLicenseExpiry: '',
  insuranceProvider: '',
  insuranceExpiry: '',
  hiringCover: false,
  bankName: '',
  bankBranch: '',
  accountHolder: '',
  accountNumber: '',
};

const toDraft = (taxi: ProviderTaxi): Draft => {
  const draft = { ...emptyDraft };
  for (const key of Object.keys(emptyDraft) as (keyof Draft)[]) {
    if (key !== 'seats') (draft as Record<string, unknown>)[key] = taxi[key];
  }
  return { ...draft, seats: String(taxi.seats) };
};

const todayKey = () => new Date().toISOString().slice(0, 10);
const isFutureDate = (value: string) => Boolean(value) && value > todayKey();

// Each step's checks; a document counts as provided when chosen now or already on record.
function validateStep(step: number, draft: Draft, files: Files, existing?: ProviderTaxi): Errors {
  const errors: Errors = {};
  const motorised = draft.type !== 'Bicycle';
  const needDocument = (key: TaxiDocumentKey) => {
    if (!files[key] && !existing?.documents[key]) errors[key] = `Upload the ${TAXI_DOCUMENTS[key].toLowerCase()}.`;
  };

  if (step === 0) {
    if (draft.fullName.trim().length < 3) errors.fullName = 'Enter your full name as on your NIC.';
    if (!PATTERNS.phone.test(draft.phone.replace(/[\s-]/g, ''))) errors.phone = 'Enter a Sri Lankan mobile number, e.g. 0771234567.';
    if (draft.address.trim().length < 10) errors.address = 'Enter your full address.';
    if (!PATTERNS.nic.test(draft.nicNumber.trim())) errors.nicNumber = 'Enter a valid NIC: 9 digits with V/X, or 12 digits.';
    needDocument('profilePhoto');
    needDocument('nicFront');
    needDocument('nicBack');
    if (motorised) {
      if (!PATTERNS.license.test(draft.licenseNumber.trim())) errors.licenseNumber = 'Enter your driving licence number, e.g. B1234567.';
      if (!isFutureDate(draft.licenseExpiry)) errors.licenseExpiry = 'Your driving licence must still be valid.';
      needDocument('licenseFront');
      needDocument('licenseBack');
    }
  }

  if (step === 1) {
    if (draft.name.trim().length < 2) errors.name = 'Enter the vehicle make and model.';
    const plate = draft.plate.trim().toUpperCase();
    if ((motorised || plate) && !PATTERNS.plate.test(plate)) errors.plate = 'Enter a Sri Lankan plate number, e.g. WP CAB-1234.';
    const seats = Number(draft.seats);
    if (!Number.isInteger(seats) || seats < 1 || seats > 15) errors.seats = 'Seats must be a whole number from 1 to 15.';
    if (draft.baseLocation.trim().length < 2) errors.baseLocation = 'Enter the city the vehicle operates from.';
    if (!draft.ownedByDriver) {
      if (draft.ownerName.trim().length < 3) errors.ownerName = "Enter the registered owner's name.";
      if (!PATTERNS.nic.test(draft.ownerNic.trim())) errors.ownerNic = "Enter the owner's NIC number.";
      needDocument('ownerConsent');
    }
    if (motorised) {
      if (!isFutureDate(draft.revenueLicenseExpiry)) errors.revenueLicenseExpiry = 'The revenue licence must still be valid.';
      if (draft.insuranceProvider.trim().length < 2) errors.insuranceProvider = 'Enter the insurance company.';
      if (!isFutureDate(draft.insuranceExpiry)) errors.insuranceExpiry = 'The insurance must still be valid.';
      if (!draft.hiringCover) errors.hiringCover = 'The insurance must cover passenger hiring.';
      needDocument('revenueLicense');
      needDocument('registration');
      needDocument('insurance');
    }
    needDocument('vehicleFront');
    needDocument('vehicleBack');
  }

  if (step === 2) {
    if (draft.bankName.trim().length < 2) errors.bankName = 'Enter your bank.';
    if (draft.bankBranch.trim().length < 2) errors.bankBranch = 'Enter the branch.';
    if (draft.accountHolder.trim().length < 3) errors.accountHolder = 'Enter the account holder’s name.';
    if (!PATTERNS.account.test(draft.accountNumber.replace(/\s/g, ''))) errors.accountNumber = 'Enter the account number, 6 to 18 digits.';
    needDocument('passbook');
  }

  return errors;
}

function toInput(draft: Draft): ProviderTaxiInput {
  return {
    ...draft,
    fullName: draft.fullName.trim(),
    phone: draft.phone.replace(/[\s-]/g, ''),
    address: draft.address.trim(),
    nicNumber: draft.nicNumber.trim().toUpperCase(),
    licenseNumber: draft.licenseNumber.trim().toUpperCase(),
    name: draft.name.trim(),
    plate: draft.plate.trim().toUpperCase(),
    seats: Number(draft.seats),
    baseLocation: draft.baseLocation.trim(),
    ownerName: draft.ownedByDriver ? '' : draft.ownerName.trim(),
    ownerNic: draft.ownedByDriver ? '' : draft.ownerNic.trim().toUpperCase(),
    insuranceProvider: draft.insuranceProvider.trim(),
    bankName: draft.bankName.trim(),
    bankBranch: draft.bankBranch.trim(),
    accountHolder: draft.accountHolder.trim(),
    accountNumber: draft.accountNumber.replace(/\s/g, ''),
  };
}

function Field({
  label,
  error,
  required = true,
  hint,
  className = '',
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  hint?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={`block ${className}`} data-field-error={error ? true : undefined}>
      <span className={labelClass}>
        {label} {required ? <span className="text-[#b08d1f]">*</span> : <span className="normal-case tracking-normal">(optional)</span>}
      </span>
      {children}
      {hint && !error ? <span className="mt-1.5 block text-xs text-[#6c7387]">{hint}</span> : null}
      {error ? <span className="mt-1.5 block text-xs font-semibold text-[#c0392b]">{error}</span> : null}
    </label>
  );
}

function Section({ icon, title, subtitle, children }: { icon: string; title: string; subtitle?: string; children: ReactNode }) {
  return (
    <section className="border-t border-[#e3e8f4] pt-7 first:border-t-0 first:pt-0">
      <div className="mb-5 flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f0f4ff] text-base">{icon}</span>
        <div>
          <h2 className="text-lg font-bold text-[#001a43]">{title}</h2>
          {subtitle ? <p className="text-xs text-[#6c7387]">{subtitle}</p> : null}
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </section>
  );
}

// A document picker with an image preview; a file that is too large or of the wrong type is reported as an error.
function DocumentInput({
  docKey,
  file,
  onRecord,
  accept,
  required,
  hint,
  error,
  onChange,
}: {
  docKey: TaxiDocumentKey;
  file?: File;
  onRecord?: string;
  accept: string;
  required: boolean;
  hint?: string;
  error?: string;
  onChange: (file: File | undefined, error?: string) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const preview = useMemo(() => (file && file.type.startsWith('image/') ? URL.createObjectURL(file) : null), [file]);
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const pick = (chosen: File | undefined) => {
    if (inputRef.current) inputRef.current.value = '';
    if (!chosen) return;
    if (!accept.split(',').includes(chosen.type)) {
      onChange(undefined, accept === PHOTO_TYPES ? 'Choose a JPG, PNG or WebP photo.' : 'Choose a JPG, PNG, WebP or PDF file.');
      return;
    }
    if (chosen.size > MAX_FILE_BYTES) {
      onChange(undefined, 'The file must be smaller than 10 MB.');
      return;
    }
    onChange(chosen);
  };

  const formats = accept === PHOTO_TYPES ? 'JPG, PNG or WebP' : 'JPG, PNG, WebP or PDF';

  return (
    <Field label={TAXI_DOCUMENTS[docKey]} required={required} hint={hint} error={error}>
      <div
        className={`flex items-center gap-3 rounded-xl border border-dashed px-3 py-3 ${
          error ? 'border-[#c0392b] bg-[#fdf3f2]' : 'border-[#c9d5e6] bg-[#f8faff]'
        }`}
      >
        <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-xl">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- a local preview of the chosen file
            <img src={preview} alt="" className="h-full w-full object-cover" />
          ) : file || onRecord ? (
            '📄'
          ) : (
            '⬆️'
          )}
        </div>
        <div className="min-w-0 flex-1 text-xs">
          <p className="truncate font-semibold text-[#001a43]">{file?.name ?? onRecord ?? 'No file chosen'}</p>
          <p className="text-[#6c7387]">
            {file ? `${(file.size / 1024 / 1024).toFixed(1)} MB` : onRecord ? 'On record' : `${formats} · up to 10 MB`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="shrink-0 rounded-full border border-[#dce3f1] bg-white px-3 py-1.5 text-xs font-bold text-[#001a43] transition hover:border-[#001a43]"
        >
          {file || onRecord ? 'Change' : 'Choose'}
        </button>
        {file ? (
          <button
            type="button"
            onClick={() => onChange(undefined)}
            className="shrink-0 text-xs font-bold text-[#c0392b]"
            aria-label={`Remove ${TAXI_DOCUMENTS[docKey]}`}
          >
            ✕
          </button>
        ) : null}
        <input ref={inputRef} type="file" accept={accept} className="hidden" onChange={(event) => pick(event.target.files?.[0])} />
      </div>
    </Field>
  );
}

// Registers a taxi, or edits one when taxiId names a saved taxi.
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
  return <TaxiWizard key={editing?.id ?? 'new'} editing={editing} />;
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

function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="mt-6 grid grid-cols-3 gap-2">
      {STEPS.map((item, index) => {
        const state = index < step ? 'done' : index === step ? 'current' : 'next';
        return (
          <li
            key={item.title}
            aria-current={state === 'current' ? 'step' : undefined}
            className={`rounded-xl border px-3 py-3 ${
              state === 'current' ? 'border-[#001a43] bg-white shadow-[0_8px_20px_rgba(0,26,67,0.08)]' : 'border-[#e3e8f4] bg-white/60'
            }`}
          >
            <div className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${
                  state === 'next' ? 'bg-[#e4eaf4] text-[#6c7387]' : 'bg-[#001a43] text-white'
                }`}
              >
                {state === 'done' ? '✓' : index + 1}
              </span>
              <span className={`text-sm font-bold ${state === 'next' ? 'text-[#8a93a8]' : 'text-[#001a43]'}`}>{item.title}</span>
            </div>
            <p className="mt-1 hidden text-xs text-[#6c7387] sm:block">{item.subtitle}</p>
          </li>
        );
      })}
    </ol>
  );
}

function TaxiWizard({ editing }: { editing?: ProviderTaxi }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<Draft>(editing ? toDraft(editing) : emptyDraft);
  const [files, setFiles] = useState<Files>({});
  const [errors, setErrors] = useState<Errors>({});
  const [confirmRemove, setConfirmRemove] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const motorised = draft.type !== 'Bicycle';

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: undefined }));
  };
  const text = (key: TextKey) => ({
    value: draft[key],
    onChange: (event: { target: { value: string } }) => set(key, event.target.value),
  });
  const documentProps = (key: TaxiDocumentKey, required: boolean) => ({
    docKey: key,
    file: files[key],
    onRecord: editing?.documents[key]?.name,
    required,
    error: errors[key],
    onChange: (file: File | undefined, error?: string) => {
      setFiles((current) => ({ ...current, [key]: file }));
      setErrors((current) => ({ ...current, [key]: error }));
    },
  });

  const scrollToFirstError = () =>
    requestAnimationFrame(() => {
      formRef.current?.querySelector('[data-field-error]')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

  const goTo = (next: number) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const found = validateStep(step, draft, files, editing);
    setErrors(found);
    if (Object.values(found).some(Boolean)) {
      scrollToFirstError();
      return;
    }
    if (step < STEPS.length - 1) {
      goTo(step + 1);
      return;
    }
    const taxi = submitTaxiRegistration(toInput(draft), files, editing?.id);
    // A new registration shows its confirmation; an edit goes straight back to the listings.
    router.push(editing ? LISTINGS_HREF : `${TAXI_COMPLETE_HREF}?taxi=${taxi.id}`);
  };

  const handleRemove = () => {
    if (!editing) return;
    removeProviderTaxi(editing.id);
    router.push(LISTINGS_HREF);
  };

  return (
    <TaxiFormLayout title={editing ? `Edit ${editing.name}` : 'Taxi Driver Registration'}>
      <p className="brand-page-subtitle mt-2 text-sm md:text-base">
        {editing ? 'Update this taxi’s details and documents.' : 'Register a vehicle for your taxi service. You can add as many taxis as you run.'}
      </p>
      <p className="mt-3 rounded-xl border border-[#e6d9a8] bg-[#fbf6e4] px-4 py-3 text-xs text-[#7a6418]">
        Taxi registrations are saved in this browser for now, and only the names of your documents are kept. Uploads, OTP
        verification and admin review will start once taxi bookings go live.
      </p>

      <StepIndicator step={step} />

      <form
        ref={formRef}
        onSubmit={handleSubmit}
        noValidate
        className="mt-6 space-y-7 rounded-[1.3rem] border border-[#e3e8f4] bg-white p-5 shadow-[0_18px_50px_rgba(0,26,67,0.08)] md:p-8"
      >
        {step === 0 ? (
          <>
            <Section icon="🚕" title="What will you drive?" subtitle="Bicycles do not need a driving licence or vehicle papers.">
              <div className="flex flex-wrap gap-2 md:col-span-2">
                {TAXI_TYPES.map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => set('type', type as TaxiType)}
                    aria-pressed={draft.type === type}
                    className={choiceClass(draft.type === type)}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </Section>

            <Section icon="👤" title="Personal Details">
              <Field label="Full name" error={errors.fullName}>
                <input {...text('fullName')} placeholder="As shown on your NIC" maxLength={120} className={inputClass} />
              </Field>
              <Field label="Mobile number" error={errors.phone} hint="We will send a one-time code (OTP) to verify this number.">
                <input {...text('phone')} inputMode="tel" placeholder="0771234567" maxLength={16} className={inputClass} />
              </Field>
              <Field label="NIC number" error={errors.nicNumber}>
                <input {...text('nicNumber')} placeholder="199012345678 or 901234567V" maxLength={12} className={inputClass} />
              </Field>
              <Field label="Address" error={errors.address}>
                <input {...text('address')} placeholder="No, street, city" maxLength={250} className={inputClass} />
              </Field>
              <DocumentInput {...documentProps('profilePhoto', true)} accept={PHOTO_TYPES} hint="A clear photo of your face, like a selfie." />
              <div className="hidden md:block" />
              <DocumentInput {...documentProps('nicFront', true)} accept={DOCUMENT_TYPES} />
              <DocumentInput {...documentProps('nicBack', true)} accept={DOCUMENT_TYPES} />
            </Section>

            <Section
              icon="🪪"
              title="Driving Licence"
              subtitle={motorised ? `A valid Sri Lankan licence for a ${draft.type.toLowerCase()}.` : 'Not needed for a bicycle.'}
            >
              <Field label="Licence number" error={errors.licenseNumber} required={motorised}>
                <input {...text('licenseNumber')} placeholder="B1234567" maxLength={9} className={inputClass} />
              </Field>
              <Field label="Licence expiry date" error={errors.licenseExpiry} required={motorised}>
                <input type="date" {...text('licenseExpiry')} min={todayKey()} className={inputClass} />
              </Field>
              <DocumentInput {...documentProps('licenseFront', motorised)} accept={DOCUMENT_TYPES} />
              <DocumentInput {...documentProps('licenseBack', motorised)} accept={DOCUMENT_TYPES} />
            </Section>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Section icon="🚗" title="Vehicle Details" subtitle={`Vehicle type: ${draft.type}`}>
              <Field label="Make & model" error={errors.name}>
                <input {...text('name')} placeholder={motorised ? 'Toyota Aqua' : 'Giant Escape 3'} maxLength={80} className={inputClass} />
              </Field>
              <Field label="Plate number" error={errors.plate} required={motorised}>
                <input
                  value={draft.plate}
                  onChange={(event) => set('plate', event.target.value.toUpperCase())}
                  placeholder="WP CAB-1234"
                  maxLength={14}
                  className={inputClass}
                />
              </Field>
              <Field label="Passenger seats" error={errors.seats}>
                <input
                  value={draft.seats}
                  onChange={(event) => set('seats', event.target.value.replace(/\D/g, ''))}
                  inputMode="numeric"
                  maxLength={2}
                  className={inputClass}
                />
              </Field>
              <Field label="Base location" error={errors.baseLocation}>
                <input {...text('baseLocation')} placeholder="Colombo" maxLength={80} className={inputClass} />
              </Field>
            </Section>

            <Section icon="📑" title="Ownership" subtitle="Who the vehicle is registered to.">
              <div className="flex flex-wrap gap-2 md:col-span-2">
                {[
                  { value: true, label: 'Registered in my name' },
                  { value: false, label: 'Registered to someone else' },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    onClick={() => set('ownedByDriver', option.value)}
                    aria-pressed={draft.ownedByDriver === option.value}
                    className={choiceClass(draft.ownedByDriver === option.value)}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
              {!draft.ownedByDriver ? (
                <>
                  <Field label="Owner's full name" error={errors.ownerName}>
                    <input {...text('ownerName')} maxLength={120} className={inputClass} />
                  </Field>
                  <Field label="Owner's NIC number" error={errors.ownerNic}>
                    <input {...text('ownerNic')} maxLength={12} className={inputClass} />
                  </Field>
                  <DocumentInput
                    {...documentProps('ownerConsent', true)}
                    accept={DOCUMENT_TYPES}
                    hint="A signed letter from the owner allowing you to use the vehicle for hire."
                  />
                </>
              ) : null}
            </Section>

            {motorised ? (
              <Section icon="🧾" title="Vehicle Documents" subtitle="Clear photos or scans of valid documents.">
                <Field label="Revenue licence expiry" error={errors.revenueLicenseExpiry}>
                  <input type="date" {...text('revenueLicenseExpiry')} min={todayKey()} className={inputClass} />
                </Field>
                <DocumentInput {...documentProps('revenueLicense', true)} accept={DOCUMENT_TYPES} />
                <DocumentInput {...documentProps('registration', true)} accept={DOCUMENT_TYPES} hint="The page of the CR book that shows the owner." />
                <div className="hidden md:block" />
                <Field label="Insurance company" error={errors.insuranceProvider}>
                  <input {...text('insuranceProvider')} placeholder="Sri Lanka Insurance" maxLength={80} className={inputClass} />
                </Field>
                <Field label="Insurance expiry" error={errors.insuranceExpiry}>
                  <input type="date" {...text('insuranceExpiry')} min={todayKey()} className={inputClass} />
                </Field>
                <DocumentInput {...documentProps('insurance', true)} accept={DOCUMENT_TYPES} />
                <label className="flex items-start gap-3 self-center text-sm text-[#001a43]" data-field-error={errors.hiringCover ? true : undefined}>
                  <input
                    type="checkbox"
                    checked={draft.hiringCover}
                    onChange={(event) => set('hiringCover', event.target.checked)}
                    className="mt-0.5 h-4 w-4 accent-[#001a43]"
                  />
                  <span>
                    The insurance covers carrying passengers for hire.
                    {errors.hiringCover ? <span className="mt-1 block text-xs font-semibold text-[#c0392b]">{errors.hiringCover}</span> : null}
                  </span>
                </label>
              </Section>
            ) : null}

            <Section icon="📸" title="Vehicle Photos" subtitle={motorised ? 'The number plate must be clearly visible.' : undefined}>
              <DocumentInput {...documentProps('vehicleFront', true)} accept={PHOTO_TYPES} />
              <DocumentInput {...documentProps('vehicleBack', true)} accept={PHOTO_TYPES} />
            </Section>
          </>
        ) : null}

        {step === 2 ? (
          <Section icon="🏦" title="Bank Details" subtitle="Card payments, earnings and bonuses are paid to this account.">
            <Field label="Bank" error={errors.bankName}>
              <input {...text('bankName')} placeholder="Bank of Ceylon" maxLength={80} className={inputClass} />
            </Field>
            <Field label="Branch" error={errors.bankBranch}>
              <input {...text('bankBranch')} placeholder="Colombo Fort" maxLength={80} className={inputClass} />
            </Field>
            <Field label="Account holder name" error={errors.accountHolder}>
              <input {...text('accountHolder')} maxLength={120} className={inputClass} />
            </Field>
            <Field label="Account number" error={errors.accountNumber}>
              <input
                value={draft.accountNumber}
                onChange={(event) => set('accountNumber', event.target.value.replace(/[^\d\s]/g, ''))}
                inputMode="numeric"
                maxLength={22}
                className={inputClass}
              />
            </Field>
            <DocumentInput
              {...documentProps('passbook', true)}
              accept={DOCUMENT_TYPES}
              hint="The passbook page or a statement showing the account name and number."
            />
          </Section>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#e3e8f4] pt-6">
          <div className="flex flex-wrap items-center gap-4">
            {step > 0 ? (
              <button
                type="button"
                onClick={() => goTo(step - 1)}
                className="rounded-full border border-[#dce3f1] px-6 py-3 text-sm font-bold text-[#001a43] transition hover:border-[#001a43]"
              >
                Back
              </button>
            ) : null}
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
            ) : null}
          </div>
          <button type="submit" className="rounded-full bg-[#001a43] px-7 py-3 text-sm font-bold text-white transition hover:bg-[#0a2a5e]">
            {step < STEPS.length - 1 ? 'Continue' : editing ? 'Save changes' : 'Submit registration'}
          </button>
        </div>
      </form>
    </TaxiFormLayout>
  );
}
