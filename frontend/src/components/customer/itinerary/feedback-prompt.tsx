'use client';

import { useEffect, useRef, useState } from 'react';

import { getErrorMessage, getToken } from '@/lib/api';
import { isFeedbackSnoozed, sendFeedback, shouldAskFeedback, snoozeFeedback } from '@/lib/feedback-api';

const SCORES = Array.from({ length: 11 }, (_, score) => score);

// The follow-up question changes with the score, as in a usual Net Promoter survey.
const followUp = (score: number | null) =>
  score === null
    ? 'Anything you would like to tell us?'
    : score <= 6
      ? 'What could we do better?'
      : score <= 8
        ? 'What would make it a 10?'
        : 'What did you like most?';

// Asked once a traveler has saved a new trip: would they recommend Evolanka, and why.
export default function FeedbackPrompt({ itineraryId }: { itineraryId: number }) {
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [allowPublic, setAllowPublic] = useState(false);
  const [state, setState] = useState<'idle' | 'sending' | 'sent'>('idle');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);

  const dismiss = () => {
    if (state !== 'sent') snoozeFeedback();
    setOpen(false);
  };

  useEffect(() => {
    // Drop ?saved=1 so a refresh or a shared link does not ask again. The browser's own history call
    // keeps this component on screen; a router navigation would render the page again without it.
    window.history.replaceState(window.history.state, '', window.location.pathname);
    if (!getToken('tourist') || isFeedbackSnoozed()) return;
    let alive = true;
    // A moment after the trip appears, so the traveler sees it was saved first.
    const timer = setTimeout(() => {
      shouldAskFeedback()
        .then((ask) => alive && ask && setOpen(true))
        .catch(() => undefined);
    }, 1200);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // Runs once, when the page opens after a save.
  }, []);

  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // dismiss only reads state setters and the current state.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, state]);

  const submit = async () => {
    if (score === null) return;
    setState('sending');
    setError('');
    try {
      const text = comment.trim();
      await sendFeedback({
        score,
        comment: text || undefined,
        allowPublic: Boolean(text) && allowPublic,
        source: 'trip-saved',
        itineraryId,
      });
      setState('sent');
      setTimeout(() => setOpen(false), 2200);
    } catch (caught) {
      setError(getErrorMessage(caught));
      setState('idle');
    }
  };

  if (!open) return null;

  return (
    <div
      // Above the map, whose Leaflet panes and controls reach z-index 1000.
      className="fixed inset-0 z-[1100] flex items-end justify-center bg-[#001a43]/40 p-4 backdrop-blur-[2px] sm:items-center"
      onClick={dismiss}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="feedback-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-[560px] rounded-[1.5rem] bg-white p-6 shadow-[0_30px_80px_rgba(0,26,67,0.25)] outline-none sm:p-7"
      >
        {state === 'sent' ? (
          <div className="py-6 text-center" aria-live="polite">
            <p className="text-3xl" aria-hidden="true">
              🙏
            </p>
            <h2 id="feedback-title" className="mt-3 text-xl font-black tracking-[-0.03em] text-[#001a43]">
              Thank you!
            </h2>
            <p className="mt-1 text-sm text-[#566277]">Your feedback helps us make Evolanka better for every traveler.</p>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.08em] text-[#0b6b3a]">Trip saved</p>
                <h2 id="feedback-title" className="mt-1 text-xl font-black tracking-[-0.03em] text-[#001a43]">
                  How likely are you to recommend Evolanka to a friend?
                </h2>
              </div>
              <button
                type="button"
                onClick={dismiss}
                aria-label="Close"
                className="-mr-2 -mt-1 rounded-full px-2.5 py-1 text-lg text-[#6d7280] hover:bg-[#f3f6fc]"
              >
                ×
              </button>
            </div>

            <div className="mt-5 flex gap-1.5" role="radiogroup" aria-label="Score from 0 to 10">
              {SCORES.map((value) => (
                <button
                  key={value}
                  type="button"
                  role="radio"
                  aria-checked={score === value}
                  onClick={() => setScore(value)}
                  className={[
                    'h-10 min-w-0 flex-1 rounded-lg border text-sm font-bold transition',
                    score === value
                      ? 'border-[#001a43] bg-[#001a43] text-white'
                      : 'border-[#dfe7f5] bg-[#f8fafd] text-[#001a43] hover:border-[#001a43]',
                  ].join(' ')}
                >
                  {value}
                </button>
              ))}
            </div>
            <div className="mt-1.5 flex justify-between text-[0.7rem] font-semibold text-[#6d7280]">
              <span>Not likely</span>
              <span>Very likely</span>
            </div>

            <label htmlFor="feedback-comment" className="mt-5 block text-sm font-bold text-[#001a43]">
              {followUp(score)} <span className="font-normal text-[#6d7280]">(optional)</span>
            </label>
            <textarea
              id="feedback-comment"
              value={comment}
              maxLength={1000}
              rows={3}
              onChange={(event) => setComment(event.target.value)}
              className="mt-1.5 w-full resize-none rounded-xl border border-[#dfe7f5] bg-[#f8fafd] px-4 py-3 text-sm text-[#001a43] outline-none focus:border-[#001a43]"
            />

            {comment.trim() ? (
              <label className="mt-3 flex items-start gap-2.5 text-sm text-[#48566d]">
                <input
                  type="checkbox"
                  checked={allowPublic}
                  onChange={(event) => setAllowPublic(event.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#001a43]"
                />
                Evolanka may show my comment and first name on the website.
              </label>
            ) : null}

            {error ? <p className="mt-3 rounded-xl bg-[#fff1f1] px-4 py-2.5 text-sm text-[#c4161c]">{error}</p> : null}

            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full px-5 py-2.5 text-sm font-semibold text-[#4e5568] hover:bg-[#f3f6fc]"
              >
                Not now
              </button>
              <button
                type="button"
                onClick={submit}
                disabled={score === null || state === 'sending'}
                className="btn-primary rounded-full px-6 py-2.5 text-sm font-bold text-white transition hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {state === 'sending' ? 'Sending…' : 'Send feedback'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
