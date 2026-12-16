"use client";

import { useState, type FormEvent } from 'react';

import { errorMessage } from '@/lib/my-bookings';

import { iconProps } from './booking-details-ui';

// Asks once more before cancelling, since a cancelled booking cannot be restored.
export function CancelBookingButton({ onCancel }: { onCancel: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cancel = async () => {
    if (working) return;
    setWorking(true);
    setError(null);
    try {
      await onCancel();
      setConfirming(false);
    } catch (caught) {
      setError(errorMessage(caught, 'Could not cancel the booking. Please try again.'));
    } finally {
      setWorking(false);
    }
  };

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="w-full rounded-xl border border-[#f3c8c4] bg-[#fdecea] px-3 py-2.5 text-sm font-semibold text-[#d93025] transition hover:bg-[#fbdcd9]"
      >
        Cancel booking
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-[#f3c8c4] bg-[#fff8f7] p-3" role="alertdialog" aria-labelledby="cancel-booking-question">
      <p id="cancel-booking-question" className="text-sm font-semibold text-[#001a43]">Cancel this booking?</p>
      <p className="mt-1 text-xs text-[#566277]">This cannot be undone.</p>
      {error ? (
        <p role="alert" className="mt-2 text-xs font-semibold text-[#d93025]">
          {error}
        </p>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={working}
          onClick={() => setConfirming(false)}
          className="rounded-lg border border-[#dbe3f0] bg-white px-3 py-2 text-xs font-semibold text-[#001a43] transition hover:bg-[#f4f8ff] disabled:opacity-60"
        >
          Keep it
        </button>
        <button
          type="button"
          disabled={working}
          onClick={() => void cancel()}
          className="rounded-lg bg-[#d93025] px-3 py-2 text-xs font-semibold text-white transition hover:bg-[#b3261e] disabled:opacity-60"
        >
          {working ? 'Cancelling…' : 'Yes, cancel'}
        </button>
      </div>
    </div>
  );
}

const COMMENT_MIN = 3;
const COMMENT_MAX = 1000;

export function ReviewForm({ subject, onSubmit }: { subject: string; onSubmit: (input: { rating: number; comment: string }) => Promise<void> }) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const trimmed = comment.trim();
  const ratingError = rating < 1 ? 'Choose a rating from 1 to 5 stars.' : null;
  const commentError =
    trimmed.length < COMMENT_MIN
      ? `Write at least ${COMMENT_MIN} characters.`
      : trimmed.length > COMMENT_MAX
        ? `Keep it under ${COMMENT_MAX} characters.`
        : null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (ratingError || commentError || working) return;
    setWorking(true);
    setError(null);
    try {
      await onSubmit({ rating, comment: trimmed });
    } catch (caught) {
      setError(errorMessage(caught, 'Could not save your review. Please try again.'));
    } finally {
      setWorking(false);
    }
  };

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <p className="text-sm text-[#566277]">How was your experience with {subject}?</p>
      <div>
        <div className="flex gap-1" role="radiogroup" aria-label="Rating" onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={rating === value}
              aria-label={`${value} star${value === 1 ? '' : 's'}`}
              onClick={() => setRating(value)}
              onMouseEnter={() => setHover(value)}
              className="rounded-md p-0.5 transition hover:scale-110"
            >
              <svg viewBox="0 0 24 24" className={`h-7 w-7 ${(hover || rating) >= value ? 'text-[#f5a623]' : 'text-[#d6deea]'}`} fill="currentColor" aria-hidden="true">
                <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" />
              </svg>
            </button>
          ))}
        </div>
        {submitted && ratingError ? <p className="mt-1 text-xs font-semibold text-[#d93025]">{ratingError}</p> : null}
      </div>
      <div>
        <label htmlFor="booking-review-comment" className="text-[0.68rem] font-bold uppercase tracking-[0.14em] text-[#6d7280]">
          Your review
        </label>
        <textarea
          id="booking-review-comment"
          value={comment}
          onChange={(event) => setComment(event.target.value)}
          rows={4}
          maxLength={COMMENT_MAX}
          aria-invalid={submitted && Boolean(commentError)}
          className="mt-1 w-full rounded-xl border border-[#dbe3f0] bg-white px-3 py-2.5 text-sm text-[#001a43] outline-none transition focus:border-[#0d4abe] focus:ring-2 focus:ring-[#0d4abe]/15"
          placeholder="Share what went well and what could be better"
        />
        <div className="mt-1 flex justify-between text-xs">
          <span className="font-semibold text-[#d93025]">{submitted && commentError ? commentError : ''}</span>
          <span className="text-[#6d7280]">
            {trimmed.length}/{COMMENT_MAX}
          </span>
        </div>
      </div>
      {error ? (
        <p role="alert" className="text-sm font-semibold text-[#d93025]">
          {error}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={working}
        className="btn-primary inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
      >
        <svg {...iconProps}>
          <path d="m5 12 5 5L20 7" />
        </svg>
        {working ? 'Saving…' : 'Submit review'}
      </button>
    </form>
  );
}

export function ReviewSummary({ rating, comment }: { rating: number; comment: string }) {
  return (
    <div>
      <div className="flex gap-0.5" aria-label={`${rating} out of 5 stars`}>
        {[1, 2, 3, 4, 5].map((value) => (
          <svg key={value} viewBox="0 0 24 24" className={`h-5 w-5 ${rating >= value ? 'text-[#f5a623]' : 'text-[#d6deea]'}`} fill="currentColor" aria-hidden="true">
            <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9L12 2.5Z" />
          </svg>
        ))}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-sm text-[#3d4455]">{comment}</p>
    </div>
  );
}

// Contact rows with an icon; phone and email open the device's apps.
export function ContactLine({ kind, value }: { kind: 'phone' | 'email' | 'whatsapp' | 'address'; value: string }) {
  const digits = value.replace(/[^\d+]/g, '');
  const href = kind === 'phone' ? `tel:${digits}` : kind === 'email' ? `mailto:${value}` : kind === 'whatsapp' ? `https://wa.me/${digits.replace(/^\+/, '')}` : null;
  const icon =
    kind === 'phone' ? (
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.8 19.8 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.12.9.34 1.78.66 2.62a2 2 0 0 1-.45 2.11L8.09 9.69a16 16 0 0 0 6 6l1.24-1.23a2 2 0 0 1 2.11-.45c.84.32 1.72.54 2.62.66A2 2 0 0 1 22 16.92Z" />
    ) : kind === 'email' ? (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3 7 9 6 9-6" />
      </>
    ) : kind === 'whatsapp' ? (
      <path d="M21 12a8.5 8.5 0 0 1-12.6 7.4L3 21l1.7-5.2A8.5 8.5 0 1 1 21 12Z" />
    ) : (
      <>
        <path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    );

  return (
    <div className="flex items-center gap-2 text-[0.92rem] text-[#3d4455]">
      <svg {...iconProps} className="h-4 w-4 shrink-0 stroke-current text-[#4f586e]">
        {icon}
      </svg>
      {href ? (
        <a href={href} target={kind === 'whatsapp' ? '_blank' : undefined} rel={kind === 'whatsapp' ? 'noopener noreferrer' : undefined} className="break-all hover:text-[#0d4abe]">
          {value}
        </a>
      ) : (
        <span>{value}</span>
      )}
    </div>
  );
}
