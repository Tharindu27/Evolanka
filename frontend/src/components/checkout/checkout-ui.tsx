'use client';

import Link from 'next/link';
import { useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from 'react';

import {
  NOTES_MAX,
  checkCard,
  checkCountry,
  checkEmail,
  checkFullName,
  checkNotes,
  checkPhone,
  checkText,
  detectBrand,
  hasErrors,
  type CardBrand,
  type CardInput,
  type FieldErrors,
  type TextRule,
} from '@/lib/checkout-validation';

// Shared building blocks for the booking checkout pages (tour guides and rental vehicles):
// a step indicator, the page frame, the order summary, the traveler details form and the
// payment method form. No payment gateway is connected yet: card details are only checked
// in the browser and are never sent or stored.

export type CheckoutStep = 'details' | 'payment' | 'confirmed';
export type PaymentMethod = 'card' | 'bank' | 'later';

export type TravelerDetails = {
  fullName: string;
  email: string;
  phone: string;
  country: string;
  notes: string;
  extra: Record<string, string>;
};

export type ExtraField = TextRule & { name: string; placeholder?: string };

type StoredCheckout = { details?: TravelerDetails; method?: PaymentMethod };

const storageKey = (orderKey: string) => `evolanka-checkout:${orderKey}`;

export function loadCheckout(orderKey: string): StoredCheckout {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(orderKey)) ?? '{}') as StoredCheckout;
  } catch {
    return {};
  }
}

export function saveCheckout(orderKey: string, update: StoredCheckout) {
  sessionStorage.setItem(storageKey(orderKey), JSON.stringify({ ...loadCheckout(orderKey), ...update }));
}

const steps: { id: CheckoutStep; label: string }[] = [
  { id: 'details', label: 'Your details' },
  { id: 'payment', label: 'Payment' },
  { id: 'confirmed', label: 'Confirmation' },
];

function CheckoutSteps({ current }: { current: CheckoutStep }) {
  const currentIndex = steps.findIndex((step) => step.id === current);
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Checkout progress">
      {steps.map((step, index) => {
        const done = index < currentIndex;
        const active = index === currentIndex;
        return (
          <li key={step.id} className="flex flex-1 items-center gap-2 sm:gap-3" aria-current={active ? 'step' : undefined}>
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                done ? 'bg-emerald-600 text-white' : active ? 'bg-[#001a43] text-white shadow-md shadow-[#001a43]/20' : 'border border-[#d6dcef] bg-white text-slate-400'
              }`}
            >
              {done ? <span className="material-symbols-outlined text-[18px]">check</span> : index + 1}
            </span>
            <span className={`hidden text-sm font-bold sm:inline ${active ? 'text-[#001a43]' : done ? 'text-emerald-700' : 'text-slate-400'}`}>{step.label}</span>
            {index < steps.length - 1 ? <span className={`h-0.5 flex-1 rounded-full ${done ? 'bg-emerald-500' : 'bg-[#e4e9f3]'}`} aria-hidden="true" /> : null}
          </li>
        );
      })}
    </ol>
  );
}

export function CheckoutShell({
  step,
  eyebrow,
  title,
  description,
  backHref,
  backLabel,
  summary,
  children,
}: {
  step: CheckoutStep;
  eyebrow: string;
  title: string;
  description: string;
  backHref: string;
  backLabel: string;
  summary?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-28 sm:px-6 md:px-8">
      <Link href={backHref} className="inline-flex items-center gap-1.5 text-sm font-bold text-[#003d9b] transition hover:text-[#001a43]">
        <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_back</span>
        {backLabel}
      </Link>

      <header className="mt-5 space-y-2">
        <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#b08d1f]">{eyebrow}</p>
        <h1 className="text-3xl font-black tracking-tight text-[#001a43] sm:text-4xl">{title}</h1>
        <p className="max-w-2xl text-sm leading-relaxed text-slate-500">{description}</p>
      </header>

      <div className="mt-7 rounded-2xl border border-[#e6ebf4] bg-white px-5 py-4 shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
        <CheckoutSteps current={step} />
      </div>

      <div className={`mt-8 grid gap-8 ${summary ? 'lg:grid-cols-[minmax(0,1fr)_380px]' : ''}`}>
        <div className="min-w-0 space-y-6">{children}</div>
        {summary ? <aside className="lg:sticky lg:top-28 lg:self-start">{summary}</aside> : null}
      </div>
    </div>
  );
}

export function CheckoutCard({ title, icon, children, action }: { title: string; icon: string; children: ReactNode; action?: ReactNode }) {
  return (
    <section className="rounded-[22px] border border-[#e6ebf4] bg-white p-5 shadow-[0_10px_30px_rgba(0,26,67,0.04)] sm:p-6">
      <div className="mb-5 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 text-base font-extrabold text-[#001a43]">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#edf3ff] text-[#003d9b]">
            <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{icon}</span>
          </span>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export type SummaryLine = { label: string; value: string };

export function OrderSummary({
  image,
  imageFallback,
  kicker,
  title,
  subtitle,
  details,
  lines,
  totalLabel,
  total,
  footnote,
}: {
  image: string | null;
  imageFallback: string;
  kicker: string;
  title: string;
  subtitle: string;
  details: SummaryLine[];
  lines: SummaryLine[];
  totalLabel: string;
  total: string;
  footnote?: ReactNode;
}) {
  return (
    <div className="overflow-hidden rounded-[22px] border border-[#e6ebf4] bg-white shadow-[0_18px_45px_rgba(0,26,67,0.07)]">
      <div className="flex items-center gap-4 border-b border-[#e6ebf4] p-5">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover object-[50%_20%]" />
        ) : (
          <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#edf3ff] text-2xl font-black text-[#40506f]">{imageFallback}</span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#b08d1f]">{kicker}</p>
          <h2 className="truncate text-lg font-extrabold text-[#001a43]">{title}</h2>
          <p className="truncate text-xs text-slate-500">{subtitle}</p>
        </div>
      </div>

      <dl className="space-y-2.5 border-b border-[#e6ebf4] p-5 text-sm">
        {details.map((item) => (
          <div key={item.label} className="flex items-start justify-between gap-4">
            <dt className="text-slate-500">{item.label}</dt>
            <dd className="text-right font-semibold text-[#001a43]">{item.value}</dd>
          </div>
        ))}
      </dl>

      <div className="space-y-2.5 p-5 text-sm">
        {lines.map((line) => (
          <div key={line.label} className="flex items-start justify-between gap-4">
            <span className="text-slate-500">{line.label}</span>
            <span className="text-right font-semibold text-[#001a43]">{line.value}</span>
          </div>
        ))}
        <div className="mt-3 flex items-end justify-between gap-4 border-t border-dashed border-[#d6dcef] pt-4">
          <span className="text-sm font-bold text-[#001a43]">{totalLabel}</span>
          <span className="text-2xl font-black tracking-tight text-[#001a43]">{total}</span>
        </div>
      </div>

      {footnote ? <div className="border-t border-[#e6ebf4] bg-[#f8faff] p-5 text-xs leading-relaxed text-slate-500">{footnote}</div> : null}
    </div>
  );
}

const inputClass =
  'mt-1.5 w-full rounded-xl border bg-[#fbfcff] px-3.5 py-2.5 text-sm normal-case tracking-normal text-[#001a43] placeholder:text-slate-400 transition focus:bg-white focus:outline-none focus:ring-2';
const inputState = (error: string) =>
  error ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500 focus:ring-rose-200' : 'border-[#d6dcef] focus:border-[#003d9b] focus:ring-[#003d9b]/15';
const labelClass = 'block text-xs font-bold uppercase tracking-wider text-slate-500';

function FieldError({ id, message }: { id: string; message: string }) {
  if (!message) return null;
  return (
    <span id={id} role="alert" className="mt-1.5 flex items-center gap-1 text-xs font-semibold normal-case tracking-normal text-rose-600">
      <span className="material-symbols-outlined text-[15px]" aria-hidden="true">error</span>
      {message}
    </span>
  );
}

type FieldProps = {
  name: string;
  label: string;
  value: string;
  error: string;
  onChange: (value: string) => void;
  onBlur: () => void;
  className?: string;
  hint?: ReactNode;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'onBlur' | 'name' | 'className'>;

function Field({ name, label, value, error, onChange, onBlur, className = '', hint, ...input }: FieldProps) {
  const errorId = `${name}-error`;
  return (
    <label className={`${labelClass} ${className}`}>
      <span className="flex items-center justify-between gap-2">
        {label}
        {hint}
      </span>
      <input
        {...input}
        name={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? errorId : undefined}
        className={`${inputClass} ${inputState(error)} ${input.inputMode === 'numeric' ? 'font-mono tracking-wider' : ''}`}
      />
      <FieldError id={errorId} message={error} />
    </label>
  );
}

// Moves the cursor to the first field that has a problem after a failed submit.
function focusFirstInvalid(form: HTMLFormElement) {
  const invalid = form.querySelector<HTMLElement>('[aria-invalid="true"]');
  invalid?.focus();
  invalid?.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function validateDetails(details: TravelerDetails, extraFields: ExtraField[]): FieldErrors {
  const errors: FieldErrors = {
    fullName: checkFullName(details.fullName),
    email: checkEmail(details.email),
    phone: checkPhone(details.phone),
    country: checkCountry(details.country),
    notes: checkNotes(details.notes),
  };
  for (const field of extraFields) errors[`extra.${field.name}`] = checkText(details.extra[field.name] ?? '', field);
  return errors;
}

// Details saved in an earlier step are checked again before they are used (they live in sessionStorage).
export function isTravelerDetailsValid(details: TravelerDetails | undefined): details is TravelerDetails {
  return Boolean(details) && !hasErrors(validateDetails(details as TravelerDetails, []));
}

export function TravelerDetailsForm({
  initial,
  extraFields = [],
  notesLabel,
  notesPlaceholder,
  submitLabel,
  onSubmit,
}: {
  initial: TravelerDetails;
  extraFields?: ExtraField[];
  notesLabel: string;
  notesPlaceholder: string;
  submitLabel: string;
  onSubmit: (details: TravelerDetails) => void;
}) {
  const [details, setDetails] = useState(initial);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const errors = validateDetails(details, extraFields);
  const shown = (field: string) => (submitted || touched[field] ? errors[field] ?? '' : '');
  const touch = (field: string) => () => setTouched((current) => ({ ...current, [field]: true }));
  const set = (field: keyof Omit<TravelerDetails, 'extra'>) => (value: string) => setDetails((current) => ({ ...current, [field]: value }));
  const setExtra = (name: string) => (value: string) => setDetails((current) => ({ ...current, extra: { ...current.extra, [name]: value } }));
  const errorCount = Object.values(errors).filter(Boolean).length;

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitted(true);
    if (hasErrors(errors)) {
      const form = event.currentTarget;
      setTimeout(() => focusFirstInvalid(form), 0);
      return;
    }
    onSubmit({
      fullName: details.fullName.trim().replace(/\s+/g, ' '),
      email: details.email.trim().toLowerCase(),
      phone: details.phone.trim(),
      country: details.country.trim(),
      notes: details.notes.trim(),
      extra: Object.fromEntries(Object.entries(details.extra).map(([key, value]) => [key, value.trim()])),
    });
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6" noValidate>
      {submitted && errorCount > 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700" role="alert">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
          Please fix {errorCount === 1 ? 'the highlighted field' : `the ${errorCount} highlighted fields`} to continue.
        </p>
      ) : null}

      <CheckoutCard title="Lead traveler" icon="person">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field name="fullName" label="Full name" className="sm:col-span-2" value={details.fullName} error={shown('fullName')} onChange={set('fullName')} onBlur={touch('fullName')} autoComplete="name" maxLength={80} />
          <Field name="email" label="Email address" type="email" value={details.email} error={shown('email')} onChange={set('email')} onBlur={touch('email')} autoComplete="email" maxLength={120} />
          <Field name="phone" label="Mobile number" type="tel" value={details.phone} error={shown('phone')} onChange={set('phone')} onBlur={touch('phone')} autoComplete="tel" placeholder="+94 77 123 4567" maxLength={20} />
          <Field name="country" label="Country of residence" className="sm:col-span-2" value={details.country} error={shown('country')} onChange={set('country')} onBlur={touch('country')} autoComplete="country-name" maxLength={56} />
        </div>
      </CheckoutCard>

      <CheckoutCard title="Trip details" icon="edit_note">
        <div className="grid gap-4 sm:grid-cols-2">
          {extraFields.map((field) => (
            <Field
              key={field.name}
              name={`extra-${field.name}`}
              label={field.required ? field.label : `${field.label} (optional)`}
              value={details.extra[field.name] ?? ''}
              error={shown(`extra.${field.name}`)}
              onChange={setExtra(field.name)}
              onBlur={touch(`extra.${field.name}`)}
              placeholder={field.placeholder}
              maxLength={field.maxLength}
            />
          ))}
          <label className={`${labelClass} sm:col-span-2`}>
            <span className="flex items-center justify-between gap-2">
              {notesLabel} (optional)
              <span className={`font-semibold normal-case tracking-normal ${details.notes.length > NOTES_MAX ? 'text-rose-600' : 'text-slate-400'}`}>
                {details.notes.length}/{NOTES_MAX}
              </span>
            </span>
            <textarea
              name="notes"
              className={`${inputClass} ${inputState(shown('notes'))} min-h-28 resize-y`}
              value={details.notes}
              onChange={(event) => set('notes')(event.target.value)}
              onBlur={touch('notes')}
              maxLength={NOTES_MAX}
              placeholder={notesPlaceholder}
              aria-invalid={Boolean(shown('notes'))}
            />
            <FieldError id="notes-error" message={shown('notes')} />
          </label>
        </div>
      </CheckoutCard>

      <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <span className="material-symbols-outlined text-[18px] text-emerald-600" aria-hidden="true">lock</span>
          Your details are only shared with the provider you are booking.
        </p>
        <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#001a43] px-7 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#003d9b]">
          {submitLabel}
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">arrow_forward</span>
        </button>
      </div>
    </form>
  );
}

// ---- Payment ----

const brandLabel: Record<CardBrand, string> = { visa: 'Visa', mastercard: 'Mastercard', amex: 'American Express', unknown: '' };

function formatCardNumber(value: string) {
  const digits = value.replace(/\D/g, '').slice(0, 19);
  return detectBrand(digits) === 'amex'
    ? digits.slice(0, 15).replace(/^(\d{0,4})(\d{0,6})(\d{0,5}).*/, (_, a, b, c) => [a, b, c].filter(Boolean).join(' '))
    : digits.replace(/(\d{4})(?=\d)/g, '$1 ');
}

function formatExpiry(value: string, previous: string) {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  // Typing "4" becomes "04/", but deleting back over the slash is allowed.
  if (digits.length === 1 && Number(digits) > 1 && value.length > previous.length) return `0${digits}/`;
  if (digits.length === 2 && value.length > previous.length) return `${digits}/`;
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
}

function MethodOption({ id, selected, onSelect, icon, title, text }: { id: PaymentMethod; selected: boolean; onSelect: (id: PaymentMethod) => void; icon: string; title: string; text: string }) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 transition ${
        selected ? 'border-[#001a43] bg-[#f5f8ff] shadow-[0_0_0_3px_rgba(0,26,67,0.08)]' : 'border-[#e4e9f3] bg-white hover:border-[#c3cfe6]'
      }`}
    >
      <input type="radio" name="payment-method" className="mt-1 h-4 w-4 accent-[#001a43]" checked={selected} onChange={() => onSelect(id)} />
      <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${selected ? 'bg-[#001a43] text-white' : 'bg-[#edf3ff] text-[#003d9b]'}`}>
        <span className="material-symbols-outlined text-[21px]" aria-hidden="true">{icon}</span>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-extrabold text-[#001a43]">{title}</span>
        <span className="mt-0.5 block text-xs leading-relaxed text-slate-500">{text}</span>
      </span>
    </label>
  );
}

const emptyCard: CardInput = { name: '', number: '', expiry: '', cvc: '' };

export function PaymentMethodForm({
  amount,
  payLaterTitle,
  payLaterText,
  onPay,
}: {
  // Formatted amount due, or null when the price is agreed later (e.g. "price on request").
  amount: string | null;
  payLaterTitle: string;
  payLaterText: string;
  onPay: (method: PaymentMethod) => Promise<void>;
}) {
  const [method, setMethod] = useState<PaymentMethod>(amount ? 'card' : 'later');
  const [card, setCard] = useState<CardInput>(emptyCard);
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [submitted, setSubmitted] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const brand = detectBrand(card.number.replace(/\D/g, ''));
  const cardErrors = method === 'card' ? checkCard(card) : {};
  const termsError = agreed ? '' : 'Please accept the booking and cancellation terms to continue.';
  const shown = (field: string) => (submitted || touched[field] ? cardErrors[field] ?? '' : '');
  const touch = (field: string) => () => setTouched((current) => ({ ...current, [field]: true }));
  const setCardField = (field: keyof CardInput) => (value: string) => setCard((current) => ({ ...current, [field]: value }));

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setSubmitted(true);
    setError('');
    if (hasErrors(cardErrors) || termsError) {
      const form = event.currentTarget;
      setTimeout(() => focusFirstInvalid(form), 0);
      return;
    }
    setSubmitting(true);
    try {
      await onPay(method);
      // Card details never leave this form; clear them as soon as the step is done.
      setCard(emptyCard);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel = submitting ? 'Processing…' : method === 'card' && amount ? `Pay ${amount}` : 'Confirm booking';

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-6" noValidate>
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span className="material-symbols-outlined mt-0.5 text-[20px] text-amber-600" aria-hidden="true">science</span>
        <p>
          <strong className="font-bold">Test mode.</strong> Online payments are not connected yet, so no money will be taken. Card details are only checked in your
          browser and are never sent or saved.
        </p>
      </div>

      <CheckoutCard title="Payment method" icon="account_balance_wallet">
        <div className="grid gap-3" role="radiogroup" aria-label="Payment method">
          {amount ? (
            <MethodOption id="card" selected={method === 'card'} onSelect={setMethod} icon="credit_card" title="Credit or debit card" text="Visa, Mastercard or American Express." />
          ) : null}
          {amount ? (
            <MethodOption id="bank" selected={method === 'bank'} onSelect={setMethod} icon="account_balance" title="Bank transfer" text="We email you the bank details once the provider confirms your booking." />
          ) : null}
          <MethodOption id="later" selected={method === 'later'} onSelect={setMethod} icon="schedule" title={payLaterTitle} text={payLaterText} />
        </div>

        {method === 'card' ? (
          <div className="mt-5 grid gap-4 rounded-2xl border border-[#e4e9f3] bg-[#fbfcff] p-4 sm:grid-cols-2 sm:p-5">
            <Field name="cardName" label="Name on card" className="sm:col-span-2" value={card.name} error={shown('name')} onChange={setCardField('name')} onBlur={touch('name')} autoComplete="cc-name" maxLength={60} />
            <Field
              name="cardNumber"
              label="Card number"
              className="sm:col-span-2"
              inputMode="numeric"
              value={card.number}
              error={shown('number')}
              onChange={(value) => setCardField('number')(formatCardNumber(value))}
              onBlur={touch('number')}
              placeholder="1234 5678 9012 3456"
              autoComplete="cc-number"
              hint={brand !== 'unknown' ? <span className="rounded-md bg-[#edf3ff] px-2 py-0.5 text-[10px] font-bold normal-case tracking-normal text-[#003d9b]">{brandLabel[brand]}</span> : null}
            />
            <Field
              name="cardExpiry"
              label="Expiry date"
              inputMode="numeric"
              value={card.expiry}
              error={shown('expiry')}
              onChange={(value) => setCardField('expiry')(formatExpiry(value, card.expiry))}
              onBlur={touch('expiry')}
              placeholder="MM/YY"
              autoComplete="cc-exp"
              maxLength={5}
            />
            <Field
              name="cardCvc"
              label="Security code"
              inputMode="numeric"
              value={card.cvc}
              error={shown('cvc')}
              onChange={(value) => setCardField('cvc')(value.replace(/\D/g, '').slice(0, brand === 'amex' ? 4 : 3))}
              onBlur={touch('cvc')}
              placeholder={brand === 'amex' ? '4 digits' : '3 digits'}
              autoComplete="cc-csc"
            />
          </div>
        ) : null}

        {method === 'bank' ? (
          <p className="mt-5 rounded-2xl border border-[#e4e9f3] bg-[#fbfcff] px-4 py-3 text-sm leading-relaxed text-slate-600">
            Your booking is held while the provider confirms. You will then receive the bank account details and a payment reference by email.
          </p>
        ) : null}
      </CheckoutCard>

      <div>
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-2xl border bg-white p-4 text-sm text-slate-600 ${submitted && termsError ? 'border-rose-300 bg-rose-50/40' : 'border-[#e6ebf4]'}`}
        >
          <input
            type="checkbox"
            checked={agreed}
            onChange={(event) => setAgreed(event.target.checked)}
            aria-invalid={submitted && Boolean(termsError)}
            aria-describedby={submitted && termsError ? 'terms-error' : undefined}
            className="mt-0.5 h-4 w-4 rounded accent-[#001a43]"
          />
          <span>I agree to the booking terms and understand the cancellation policy: free cancellation up to 48 hours before the booking starts.</span>
        </label>
        <FieldError id="terms-error" message={submitted ? termsError : ''} />
      </div>

      {error ? (
        <p className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700" role="alert">
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">error</span>
          {error}
        </p>
      ) : null}

      <div className="flex flex-col-reverse items-stretch justify-between gap-3 sm:flex-row sm:items-center">
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <span className="material-symbols-outlined text-[18px] text-emerald-600" aria-hidden="true">verified_user</span>
          Secure checkout · Test mode
        </p>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#001a43] px-7 py-3.5 text-sm font-bold text-white shadow-md transition hover:bg-[#003d9b] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{method === 'card' ? 'lock' : 'check_circle'}</span>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

export const paymentMethodText = (method: PaymentMethod | undefined, payLaterTitle: string) =>
  method === 'card' ? 'Card (test mode, not charged)' : method === 'bank' ? 'Bank transfer (details sent by email)' : payLaterTitle;

export function ConfirmationCard({
  title,
  text,
  reference,
  rows,
  notice,
  actions,
}: {
  title: string;
  text: string;
  reference?: string;
  rows: SummaryLine[];
  notice?: ReactNode;
  actions: ReactNode;
}) {
  return (
    <section className="mx-auto max-w-2xl overflow-hidden rounded-[26px] border border-[#e6ebf4] bg-white text-center shadow-[0_18px_45px_rgba(0,26,67,0.07)]">
      <div className="bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.12),transparent_60%)] px-6 pb-6 pt-10">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
          <span className="material-symbols-outlined text-[44px]" aria-hidden="true">check_circle</span>
        </div>
        <h2 className="mt-5 text-2xl font-black text-[#001a43]">{title}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">{text}</p>
        {reference ? (
          <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#f1f5fc] px-4 py-1.5 text-sm font-bold text-[#001a43]">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Reference</span>
            {reference}
          </p>
        ) : null}
      </div>
      <dl className="space-y-2.5 border-y border-[#e6ebf4] px-6 py-5 text-left text-sm sm:px-10">
        {rows.map((row) => (
          <div key={row.label} className="flex items-start justify-between gap-4">
            <dt className="text-slate-500">{row.label}</dt>
            <dd className="text-right font-semibold text-[#001a43]">{row.value}</dd>
          </div>
        ))}
      </dl>
      {notice ? <div className="bg-[#f8faff] px-6 py-4 text-left text-xs leading-relaxed text-slate-500 sm:px-10">{notice}</div> : null}
      <div className="flex flex-col gap-3 p-6 sm:flex-row sm:justify-center">{actions}</div>
    </section>
  );
}

export const primaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-[#001a43] px-6 py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#003d9b]';
export const secondaryButtonClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6dcef] bg-white px-6 py-3 text-sm font-bold text-[#001a43] transition hover:bg-[#f1f5fc]';
