'use client';

import { useState, type FormEvent } from 'react';

import type { GuideActivity, GuideBooking, MyTourGuide, MyTourGuideUpdate } from '@/lib/guides-api';

import { AssignSelect, groupBookings, type BookingAction } from './agency-bookings';
import {
  Avatar,
  buttonClass,
  Card,
  EmptyState,
  FormField,
  Icon,
  inputClass,
  StatCard,
  StatusPill,
  addDaysKey,
  formatLong,
  formatRange,
  formatShort,
  formatUsd,
  localDateKey,
} from './agency-ui';

const covers = (booking: GuideBooking, key: string) => booking.startDate <= key && key <= booking.endDate;
const isActive = (booking: GuideBooking) => booking.status === 'PENDING' || booking.status === 'CONFIRMED';

/* ───────────── Overview ───────────── */

export function AgencyOverview({
  activity,
  working,
  onOpen,
  onStatus,
  onAssign,
}: {
  activity: GuideActivity;
  working: boolean;
  onOpen: (section: 'bookings' | 'team') => void;
  onStatus: (booking: GuideBooking, status: BookingAction) => Promise<void>;
  onAssign: (booking: GuideBooking, agencyGuideId: number | null) => Promise<void>;
}) {
  const today = localDateKey();
  const { bookings, team } = activity;
  const groups = groupBookings(bookings, today);
  const activeTeam = team.filter((member) => member.status === 'ACTIVE');
  const unassigned = [...groups.requests, ...groups.upcoming].filter((booking) => !booking.assignedGuide).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const week = Array.from({ length: 7 }, (_, index) => addDaysKey(today, index));
  const busyToday = new Set(bookings.filter((booking) => isActive(booking) && covers(booking, today) && booking.assignedGuide).map((booking) => booking.assignedGuide!.id));
  const change = activity.earnings.changePercent;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="inbox" label="New requests" value={groups.requests.length} hint="Waiting for your answer" tone="amber" />
        <StatCard icon="event_upcoming" label="Upcoming tours" value={groups.upcoming.length} hint={`${unassigned.length} without a guide`} />
        <StatCard icon="groups" label="Active guides" value={`${activeTeam.length}/${team.length}`} hint={`${activeTeam.length - busyToday.size > 0 ? activeTeam.length - busyToday.size : 0} free today`} tone="green" />
        <StatCard
          icon="payments"
          label="This month"
          value={formatUsd(activity.earnings.thisMonth)}
          hint={change === null ? 'No earnings last month' : `${change >= 0 ? '+' : ''}${change}% vs last month`}
          tone="gold"
        />
      </div>

      {team.length === 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-[22px] border border-[#f5d98a] bg-[#fffbeb] px-5 py-4">
          <div className="flex items-center gap-3">
            <Icon name="group_add" className="text-[26px] text-[#a16207]" />
            <div>
              <p className="text-sm font-bold text-[#001a43]">Add your guides to start assigning tours</p>
              <p className="text-xs text-slate-600">Your agency can take as many tours a day as it has active guides.</p>
            </div>
          </div>
          <button type="button" className={buttonClass.primary} onClick={() => onOpen('team')}>
            Build your team
          </button>
        </div>
      ) : null}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card
          eyebrow="Needs attention"
          title="Tours without a guide"
          actions={
            <button type="button" className={buttonClass.small} onClick={() => onOpen('bookings')}>
              All bookings
              <Icon name="arrow_forward" className="text-[15px]" />
            </button>
          }
        >
          {unassigned.length === 0 ? (
            <EmptyState icon="task_alt" title="Every upcoming tour has a guide" />
          ) : (
            <ul className="divide-y divide-[#f0f3f9]">
              {unassigned.slice(0, 6).map((booking) => (
                <li key={booking.id} className="flex flex-wrap items-center gap-3 py-3">
                  <Avatar name={booking.traveler.name} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#001a43]">
                      {booking.traveler.name} <span className="font-normal text-slate-400">· {booking.guests} guests</span>
                    </p>
                    <p className="text-xs text-slate-500">
                      {formatRange(booking.startDate, booking.endDate)} · <StatusPill status={booking.status} />
                    </p>
                  </div>
                  <div className="w-52">
                    <AssignSelect booking={booking} team={team} bookings={bookings} working={working} onAssign={onAssign} compact />
                  </div>
                  {booking.status === 'PENDING' ? (
                    <button type="button" className={`${buttonClass.small} border-transparent bg-[#001a43] text-white hover:bg-[#003d9b]`} disabled={working} onClick={() => void onStatus(booking, 'CONFIRMED')}>
                      Accept
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card eyebrow="Today" title="Team availability">
          {activeTeam.length === 0 ? (
            <EmptyState icon="person_off" title="No active guides" />
          ) : (
            <ul className="space-y-2">
              {activeTeam.slice(0, 8).map((member) => {
                const tour = bookings.find((booking) => isActive(booking) && covers(booking, today) && booking.assignedGuide?.id === member.id);
                return (
                  <li key={member.id} className="flex items-center gap-3 rounded-2xl border border-[#e6ebf4] px-3 py-2.5">
                    <Avatar name={member.fullName} size={34} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#001a43]">{member.fullName}</p>
                      <p className="truncate text-xs text-slate-500">{tour ? `On tour with ${tour.traveler.name}` : member.languages.slice(0, 3).join(', ') || 'Available'}</p>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${tour ? 'bg-[#eef3fc] text-[#1d4ed8]' : 'bg-[#e8f7ef] text-[#15803d]'}`}>{tour ? 'On tour' : 'Free'}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card eyebrow="Next 7 days" title="Schedule">
        <div className="grid gap-3 md:grid-cols-7">
          {week.map((key) => {
            const tours = bookings.filter((booking) => isActive(booking) && covers(booking, key));
            const full = tours.length >= Math.max(activeTeam.length, 1);
            return (
              <div key={key} className={`min-h-[120px] rounded-2xl border p-3 ${key === today ? 'border-[#001a43] bg-[#f4f7fd]' : 'border-[#e6ebf4]'}`}>
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#001a43]">{key === today ? 'Today' : formatShort(key)}</p>
                  {full ? <span className="rounded-full bg-[#fdecec] px-1.5 py-0.5 text-[10px] font-bold text-[#b91c1c]">Full</span> : null}
                </div>
                <ul className="mt-2 space-y-1.5">
                  {tours.length === 0 ? <li className="text-[11px] text-slate-400">No tours</li> : null}
                  {tours.slice(0, 3).map((booking) => (
                    <li key={booking.id} className={`rounded-lg px-2 py-1 text-[11px] ${booking.status === 'PENDING' ? 'bg-[#fef6e4] text-[#a16207]' : 'bg-[#eef3fc] text-[#001a43]'}`}>
                      <p className="truncate font-semibold">{booking.traveler.name}</p>
                      <p className="truncate opacity-80">{booking.assignedGuide?.name ?? 'No guide yet'}</p>
                    </li>
                  ))}
                  {tours.length > 3 ? <li className="text-[11px] text-slate-500">+{tours.length - 3} more</li> : null}
                </ul>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

/* ───────────── Reviews ───────────── */

export function AgencyReviews({ activity, working, onReply }: { activity: GuideActivity; working: boolean; onReply: (reviewId: number, reply: string) => Promise<void> }) {
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [errors, setErrors] = useState<Record<number, string>>({});
  const { reviews, rating } = activity;

  const send = async (reviewId: number) => {
    const reply = (drafts[reviewId] ?? '').trim();
    if (!reply) return setErrors((current) => ({ ...current, [reviewId]: 'Write a reply first.' }));
    if (reply.length > 1000) return setErrors((current) => ({ ...current, [reviewId]: 'Keep your reply under 1000 characters.' }));
    setErrors((current) => ({ ...current, [reviewId]: '' }));
    await onReply(reviewId, reply);
    setDrafts((current) => ({ ...current, [reviewId]: '' }));
  };

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard icon="star" label="Average rating" value={rating.count ? rating.average.toFixed(1) : '—'} hint={`${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}`} tone="gold" />
        <StatCard icon="mark_chat_read" label="Replied" value={reviews.filter((review) => review.reply).length} />
        <StatCard icon="chat" label="Waiting for a reply" value={reviews.filter((review) => !review.reply).length} tone="amber" />
      </div>
      <Card eyebrow="Traveller feedback" title="Reviews">
        {reviews.length === 0 ? (
          <EmptyState icon="reviews" title="No reviews yet">
            Travellers can review a tour once you mark it completed.
          </EmptyState>
        ) : (
          <ul className="space-y-4">
            {reviews.map((review) => (
              <li key={review.id} className="rounded-2xl border border-[#e6ebf4] p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <Avatar name={review.traveler} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#001a43]">{review.traveler}</p>
                    <p className="text-xs text-slate-500">
                      #{review.reference} · {formatLong(review.startDate)}
                    </p>
                  </div>
                  <span className="flex gap-0.5 text-[#f5a623]" aria-label={`${review.rating} out of 5 stars`}>
                    {Array.from({ length: 5 }, (_, index) => (
                      <Icon key={index} name="star" className={`text-[18px] ${index < review.rating ? '' : 'text-slate-200'}`} />
                    ))}
                  </span>
                </div>
                <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{review.comment}</p>
                {review.reply ? (
                  <div className="mt-3 rounded-xl border-l-[3px] border-[#b08d1f] bg-[#f8fafc] px-3 py-2 text-sm text-slate-600">
                    <p className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#b08d1f]">Your reply</p>
                    <p className="mt-1 whitespace-pre-wrap">{review.reply}</p>
                  </div>
                ) : (
                  <div className="mt-3">
                    <label htmlFor={`reply-${review.id}`} className="sr-only">
                      Reply to {review.traveler}
                    </label>
                    <textarea
                      id={`reply-${review.id}`}
                      rows={2}
                      maxLength={1000}
                      value={drafts[review.id] ?? ''}
                      onChange={(event) => setDrafts((current) => ({ ...current, [review.id]: event.target.value }))}
                      placeholder="Write a public reply"
                      aria-invalid={Boolean(errors[review.id])}
                      className={inputClass}
                    />
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-xs font-semibold text-[#d93025]">{errors[review.id]}</span>
                      <button type="button" className={buttonClass.small} disabled={working} onClick={() => void send(review.id)}>
                        <Icon name="send" className="text-[15px]" />
                        Reply
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ───────────── Earnings ───────────── */

export function AgencyEarnings({ activity }: { activity: GuideActivity }) {
  const { earnings, bookings, team } = activity;
  const max = Math.max(...earnings.monthly.map((month) => month.total), 1);
  const monthLabel = (month: string) => new Intl.DateTimeFormat('en-US', { month: 'short' }).format(new Date(`${month}-01T00:00:00`));

  // Completed tours and revenue per team guide.
  const perGuide = team
    .map((member) => {
      const done = bookings.filter((booking) => booking.status === 'COMPLETED' && booking.assignedGuide?.id === member.id);
      return { member, tours: done.length, total: done.reduce((sum, booking) => sum + (booking.totalAmount ?? 0), 0) };
    })
    .filter((row) => row.tours > 0)
    .sort((a, b) => b.total - a.total);

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon="payments" label="This month" value={formatUsd(earnings.thisMonth)} tone="gold" />
        <StatCard icon="history" label="Last month" value={formatUsd(earnings.lastMonth)} />
        <StatCard icon="savings" label="Earned from completed tours" value={formatUsd(earnings.paidTotal)} hint={`${earnings.completedTours} tours`} tone="green" />
        <StatCard icon="schedule" label="Confirmed, not yet run" value={formatUsd(earnings.upcomingTotal)} tone="amber" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card eyebrow="Last 8 months" title="Monthly earnings">
          <div className="flex h-56 items-end gap-3" role="img" aria-label="Monthly earnings for the last 8 months">
            {earnings.monthly.map((month) => (
              <div key={month.month} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[10px] font-semibold text-slate-500">{month.total ? formatUsd(month.total) : ''}</span>
                <div className="w-full rounded-t-lg bg-[#001a43]" style={{ height: `${Math.max((month.total / max) * 100, month.total ? 4 : 1)}%`, opacity: month.total ? 1 : 0.15 }} />
                <span className="text-[11px] font-semibold text-slate-500">{monthLabel(month.month)}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card eyebrow="By guide" title="Completed tours">
          {perGuide.length === 0 ? (
            <EmptyState icon="leaderboard" title="No completed tours with an assigned guide yet" />
          ) : (
            <ul className="space-y-2">
              {perGuide.map((row) => (
                <li key={row.member.id} className="flex items-center gap-3 rounded-2xl border border-[#e6ebf4] px-3 py-2.5">
                  <Avatar name={row.member.fullName} size={34} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#001a43]">{row.member.fullName}</p>
                    <p className="text-xs text-slate-500">{row.tours} tours</p>
                  </div>
                  <strong className="text-sm text-[#001a43]">{formatUsd(row.total)}</strong>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ───────────── Agency profile ───────────── */

type ProfileDraft = { fullName: string; headline: string; bio: string; primaryRegion: string; pricePerDay: string; languages: string };

export function AgencyProfile({ agency, onSave }: { agency: MyTourGuide; onSave: (update: MyTourGuideUpdate) => Promise<void> }) {
  const [draft, setDraft] = useState<ProfileDraft>({
    fullName: agency.fullName,
    headline: agency.headline ?? '',
    bio: agency.bio ?? '',
    primaryRegion: agency.primaryRegion ?? '',
    pricePerDay: agency.pricePerDay === null ? '' : String(agency.pricePerDay),
    languages: agency.languages.join(', '),
  });
  const [submitted, setSubmitted] = useState(false);
  const [saving, setSaving] = useState(false);

  const languages = draft.languages.split(',').map((item) => item.trim()).filter(Boolean);
  const errors: Partial<Record<keyof ProfileDraft, string>> = {};
  if (draft.fullName.trim().length < 2 || draft.fullName.trim().length > 120) errors.fullName = 'Enter an agency name of 2–120 characters.';
  if (draft.headline.length > 120) errors.headline = 'Keep the headline under 120 characters.';
  if (draft.bio.length > 1500) errors.bio = 'Keep the description under 1500 characters.';
  if (draft.primaryRegion.length > 80) errors.primaryRegion = 'Keep the region under 80 characters.';
  if (draft.pricePerDay.trim() && (!/^\d{1,7}$/.test(draft.pricePerDay.trim()) || Number(draft.pricePerDay) > 10_000_000)) errors.pricePerDay = 'Enter a whole number of US dollars.';
  if (languages.length > 20 || languages.some((item) => item.length > 40)) errors.languages = 'Up to 20 languages, each under 40 characters.';
  const show = (field: keyof ProfileDraft) => (submitted ? errors[field] : undefined);

  const bind = (name: keyof ProfileDraft) => ({
    id: `agency-profile-${name}`,
    value: draft[name],
    onChange: (event: { target: { value: string } }) => setDraft((current) => ({ ...current, [name]: event.target.value })),
    'aria-invalid': Boolean(show(name)),
    className: inputClass,
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    const first = (Object.keys(errors) as (keyof ProfileDraft)[])[0];
    if (first) {
      document.getElementById(`agency-profile-${first}`)?.focus();
      return;
    }
    setSaving(true);
    try {
      await onSave({
        fullName: draft.fullName.trim(),
        headline: draft.headline.trim(),
        bio: draft.bio.trim(),
        primaryRegion: draft.primaryRegion.trim(),
        languages,
        ...(draft.pricePerDay.trim() ? { pricePerDay: Number(draft.pricePerDay) } : {}),
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Card eyebrow="Public listing" title="Agency profile">
        <form noValidate onSubmit={(event) => void submit(event)} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <FormField label="Agency name *" htmlFor="agency-profile-fullName" error={show('fullName')}>
              <input {...bind('fullName')} maxLength={120} />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="Headline" htmlFor="agency-profile-headline" error={show('headline')} hint="One line travellers see on your listing">
              <input {...bind('headline')} maxLength={120} placeholder="e.g. Licensed guides across the Cultural Triangle" />
            </FormField>
          </div>
          <div className="sm:col-span-2">
            <FormField label="About the agency" htmlFor="agency-profile-bio" error={show('bio')} hint={`${draft.bio.length}/1500`}>
              <textarea {...bind('bio')} rows={5} maxLength={1500} />
            </FormField>
          </div>
          <FormField label="Main region" htmlFor="agency-profile-primaryRegion" error={show('primaryRegion')}>
            <input {...bind('primaryRegion')} maxLength={80} placeholder="e.g. Kandy" />
          </FormField>
          <FormField label="Day rate (USD)" htmlFor="agency-profile-pricePerDay" error={show('pricePerDay')} hint="Per tour day; leave empty for price on request">
            <input {...bind('pricePerDay')} inputMode="numeric" maxLength={7} />
          </FormField>
          <div className="sm:col-span-2">
            <FormField label="Languages offered" htmlFor="agency-profile-languages" error={show('languages')} hint="Separate with commas">
              <input {...bind('languages')} />
            </FormField>
          </div>
          <div className="flex justify-end sm:col-span-2">
            <button type="submit" className={buttonClass.primary} disabled={saving}>
              <Icon name="save" className="text-[18px]" />
              {saving ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </form>
      </Card>

      <Card eyebrow="Registration" title="Agency details">
        <dl className="space-y-3 text-sm">
          {[
            ['Reference', agency.reference],
            ['Status', agency.status],
            ['Email', agency.email],
            ['Phone', agency.mobile],
            ['District', agency.district],
            ['Cancellation policy', agency.cancellationPolicy],
            ['Advance notice', `${agency.advanceBookingDays} ${agency.advanceBookingDays === 1 ? 'day' : 'days'}`],
          ].map(([label, value]) => (
            <div key={label} className="flex items-start justify-between gap-4 border-b border-[#f0f3f9] pb-3 last:border-0 last:pb-0">
              <dt className="text-slate-500">{label}</dt>
              <dd className="text-right font-semibold text-[#001a43]">{value}</dd>
            </div>
          ))}
        </dl>
        <a href={`/tour-guides/${agency.tourGuideId}`} className={`${buttonClass.secondary} mt-5 w-full`}>
          <Icon name="open_in_new" className="text-[18px]" />
          View public listing
        </a>
      </Card>
    </div>
  );
}

