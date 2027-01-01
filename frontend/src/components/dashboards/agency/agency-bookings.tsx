'use client';

import { useState } from 'react';

import type { AgencyGuide, GuideBooking } from '@/lib/guides-api';

import { Avatar, buttonClass, Card, EmptyState, Icon, inputClass, Modal, StatusPill, formatAmount, formatLong, formatRange, localDateKey } from './agency-ui';

export type BookingAction = 'CONFIRMED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED';
type Tab = 'requests' | 'upcoming' | 'history';

type Props = {
  bookings: GuideBooking[];
  team: AgencyGuide[];
  working: boolean;
  initialTab?: Tab;
  onStatus: (booking: GuideBooking, status: BookingAction) => Promise<void>;
  onAssign: (booking: GuideBooking, agencyGuideId: number | null) => Promise<void>;
};

const overlaps = (a: GuideBooking, b: GuideBooking) => a.startDate <= b.endDate && b.startDate <= a.endDate;
const isActive = (booking: GuideBooking) => booking.status === 'PENDING' || booking.status === 'CONFIRMED';

export function groupBookings(bookings: GuideBooking[], today = localDateKey()) {
  const requests = bookings.filter((booking) => booking.status === 'PENDING' && booking.endDate >= today);
  const upcoming = bookings.filter((booking) => booking.status === 'CONFIRMED' && booking.endDate >= today);
  const history = bookings
    .filter((booking) => !requests.includes(booking) && !upcoming.includes(booking))
    .sort((a, b) => b.startDate.localeCompare(a.startDate));
  return { requests, upcoming, history };
}

// Team guides who could lead this booking: active, and not already leading another tour on those dates.
export function guideOptions(booking: GuideBooking, team: AgencyGuide[], bookings: GuideBooking[]) {
  return team
    .filter((member) => member.status === 'ACTIVE' || member.id === booking.assignedGuide?.id)
    .map((member) => {
      const clash = bookings.find((other) => other.id !== booking.id && isActive(other) && other.assignedGuide?.id === member.id && overlaps(other, booking));
      return { member, busyWith: clash?.reference ?? null };
    });
}

export function AssignSelect({ booking, team, bookings, working, onAssign, compact = false }: { booking: GuideBooking; team: AgencyGuide[]; bookings: GuideBooking[]; working: boolean; onAssign: Props['onAssign']; compact?: boolean }) {
  const options = guideOptions(booking, team, bookings);
  if (!isActive(booking)) {
    return <span className="text-xs text-slate-500">{booking.assignedGuide?.name ?? '—'}</span>;
  }
  if (team.length === 0) return <span className="text-xs text-slate-400">Add guides to your team</span>;

  return (
    <label className="block">
      <span className="sr-only">Guide for booking {booking.reference}</span>
      <select
        value={booking.assignedGuide?.id ?? ''}
        disabled={working}
        onChange={(event) => void onAssign(booking, event.target.value ? Number(event.target.value) : null)}
        className={`${inputClass} ${compact ? 'py-1.5 text-xs' : ''} cursor-pointer ${booking.assignedGuide ? '' : 'border-[#f5d98a] bg-[#fffbeb]'}`}
      >
        <option value="">Not assigned</option>
        {options.map(({ member, busyWith }) => (
          <option key={member.id} value={member.id} disabled={Boolean(busyWith)}>
            {member.fullName}
            {busyWith ? ` — busy (${busyWith})` : ''}
          </option>
        ))}
      </select>
    </label>
  );
}

export default function AgencyBookings({ bookings, team, working, initialTab = 'requests', onStatus, onAssign }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab);
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const today = localDateKey();
  const groups = groupBookings(bookings, today);
  const selected = bookings.find((booking) => booking.id === selectedId) ?? null;

  const needle = query.trim().toLowerCase();
  const rows = (tab === 'requests' ? groups.requests : tab === 'upcoming' ? groups.upcoming : groups.history).filter(
    (booking) => !needle || [booking.reference, booking.traveler.name, booking.traveler.country, booking.assignedGuide?.name ?? ''].some((value) => value.toLowerCase().includes(needle)),
  );

  const tabs: { id: Tab; label: string; count: number }[] = [
    { id: 'requests', label: 'New requests', count: groups.requests.length },
    { id: 'upcoming', label: 'Upcoming', count: groups.upcoming.length },
    { id: 'history', label: 'History', count: groups.history.length },
  ];

  return (
    <>
      <Card>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#e6ebf4] pb-4">
          <div className="flex flex-wrap gap-1 rounded-xl bg-[#f1f5fc] p-1" role="tablist">
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`rounded-lg px-3.5 py-2 text-sm font-semibold transition ${tab === item.id ? 'bg-white text-[#001a43] shadow-sm' : 'text-slate-500 hover:text-[#001a43]'}`}
              >
                {item.label}
                <span className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[11px] ${tab === item.id ? 'bg-[#001a43] text-white' : 'bg-white text-slate-500'}`}>{item.count}</span>
              </button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Search bookings</span>
            <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[18px] text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Traveller, reference or guide" className={`${inputClass} w-64 py-2 pl-9`} />
          </label>
        </div>

        {rows.length === 0 ? (
          <EmptyState icon={tab === 'requests' ? 'inbox' : 'event_available'} title={needle ? 'No bookings match your search' : tab === 'requests' ? 'No new requests' : tab === 'upcoming' ? 'No upcoming tours' : 'No past bookings yet'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#e6ebf4] text-[11px] font-bold uppercase tracking-[0.12em] text-slate-400">
                  <th className="py-3 pr-4 font-bold">Traveller</th>
                  <th className="py-3 pr-4 font-bold">Dates</th>
                  <th className="py-3 pr-4 font-bold">Guests</th>
                  <th className="py-3 pr-4 font-bold">Amount</th>
                  <th className="py-3 pr-4 font-bold">Status</th>
                  <th className="w-56 py-3 pr-4 font-bold">Assigned guide</th>
                  <th className="py-3 font-bold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((booking) => (
                  <tr key={booking.id} className="border-b border-[#f0f3f9] last:border-0">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={booking.traveler.name} size={36} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#001a43]">{booking.traveler.name}</p>
                          <p className="truncate font-mono text-[11px] text-slate-400">#{booking.reference}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600">
                      {formatRange(booking.startDate, booking.endDate)}
                      <span className="block text-xs text-slate-400">{booking.days === 1 ? 'Day tour' : `${booking.days} days`}</span>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-600">{booking.guests}</td>
                    <td className="py-3.5 pr-4 font-semibold text-[#001a43]">{formatAmount(booking.totalAmount)}</td>
                    <td className="py-3.5 pr-4">
                      <StatusPill status={booking.status} />
                    </td>
                    <td className="py-3.5 pr-4">
                      <AssignSelect booking={booking} team={team} bookings={bookings} working={working} onAssign={onAssign} compact />
                    </td>
                    <td className="py-3.5">
                      <div className="flex justify-end gap-1.5">
                        {booking.status === 'PENDING' ? (
                          <>
                            <button type="button" className={`${buttonClass.small} border-transparent bg-[#001a43] text-white hover:bg-[#003d9b]`} disabled={working} onClick={() => void onStatus(booking, 'CONFIRMED')}>
                              Accept
                            </button>
                            <button type="button" className={`${buttonClass.small} text-[#b91c1c]`} disabled={working} onClick={() => void onStatus(booking, 'DECLINED')}>
                              Decline
                            </button>
                          </>
                        ) : null}
                        <button type="button" className={buttonClass.small} onClick={() => setSelectedId(booking.id)} aria-label={`View booking ${booking.reference}`}>
                          <Icon name="visibility" className="text-[15px]" />
                          Details
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selected ? (
        <BookingDetails booking={selected} team={team} bookings={bookings} working={working} today={today} onClose={() => setSelectedId(null)} onStatus={onStatus} onAssign={onAssign} />
      ) : null}
    </>
  );
}

function BookingDetails({
  booking,
  team,
  bookings,
  working,
  today,
  onClose,
  onStatus,
  onAssign,
}: {
  booking: GuideBooking;
  team: AgencyGuide[];
  bookings: GuideBooking[];
  working: boolean;
  today: string;
  onClose: () => void;
  onStatus: Props['onStatus'];
  onAssign: Props['onAssign'];
}) {
  const act = async (status: BookingAction) => {
    await onStatus(booking, status);
  };

  return (
    <Modal
      eyebrow={`Booking · #${booking.reference}`}
      title={booking.traveler.name}
      onClose={onClose}
      width="max-w-xl"
      footer={
        <>
          <button type="button" className={`${buttonClass.secondary} mr-auto`} onClick={onClose}>
            Close
          </button>
          {booking.status === 'PENDING' ? (
            <>
              <button type="button" className={buttonClass.danger} disabled={working} onClick={() => void act('DECLINED')}>
                Decline
              </button>
              <button type="button" className={buttonClass.primary} disabled={working} onClick={() => void act('CONFIRMED')}>
                <Icon name="check" className="text-[18px]" />
                Accept request
              </button>
            </>
          ) : null}
          {booking.status === 'CONFIRMED' ? (
            <>
              <button type="button" className={buttonClass.danger} disabled={working} onClick={() => void act('CANCELLED')}>
                Cancel booking
              </button>
              {booking.startDate <= today ? (
                <button type="button" className={buttonClass.primary} disabled={working} onClick={() => void act('COMPLETED')}>
                  <Icon name="task_alt" className="text-[18px]" />
                  Mark completed
                </button>
              ) : null}
            </>
          ) : null}
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={booking.status} />
          <span className="rounded-full border border-[#e6ebf4] px-2.5 py-1 text-[11px] font-semibold text-slate-500">{booking.traveler.country}</span>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            { label: 'Dates', value: formatRange(booking.startDate, booking.endDate), hint: formatLong(booking.startDate) },
            { label: 'Duration', value: `${booking.days} ${booking.days === 1 ? 'day' : 'days'}` },
            { label: 'Guests', value: String(booking.guests) },
          ].map((item) => (
            <div key={item.label} className="rounded-2xl border border-[#e6ebf4] p-3">
              <p className="text-[11px] font-semibold text-slate-500">{item.label}</p>
              <p className="mt-1 text-sm font-bold text-[#001a43]">{item.value}</p>
              {item.hint ? <p className="text-[11px] text-slate-400">{item.hint}</p> : null}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-[#f1f5fc] px-4 py-3">
          <span className="text-xs font-semibold text-slate-500">Total amount</span>
          <strong className="text-base text-[#001a43]">{formatAmount(booking.totalAmount)}</strong>
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[#001a43]">Assigned guide</p>
          <AssignSelect booking={booking} team={team} bookings={bookings} working={working} onAssign={onAssign} />
          {booking.status === 'PENDING' && !booking.assignedGuide ? <p className="mt-1 text-xs text-slate-500">Pick the team guide who will lead this tour.</p> : null}
        </div>

        <div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[#001a43]">Traveller contact</p>
          {booking.traveler.email || booking.traveler.phone ? (
            <div className="grid gap-2">
              {booking.traveler.email ? (
                <a href={`mailto:${booking.traveler.email}`} className="flex items-center gap-2 rounded-xl border border-[#e6ebf4] px-3 py-2 text-sm font-semibold text-[#001a43] hover:border-[#001a43]">
                  <Icon name="mail" className="text-[18px] text-slate-500" />
                  {booking.traveler.email}
                </a>
              ) : null}
              {booking.traveler.phone ? (
                <a href={`tel:${booking.traveler.phone.replace(/[^\d+]/g, '')}`} className="flex items-center gap-2 rounded-xl border border-[#e6ebf4] px-3 py-2 text-sm font-semibold text-[#001a43] hover:border-[#001a43]">
                  <Icon name="call" className="text-[18px] text-slate-500" />
                  {booking.traveler.phone}
                </a>
              ) : null}
            </div>
          ) : (
            <p className="rounded-xl bg-[#f8fafc] px-3 py-2.5 text-sm text-slate-500">
              {booking.status === 'PENDING' ? 'Contact details are shared once you accept this request.' : 'No contact details were shared.'}
            </p>
          )}
        </div>

        {booking.notes ? (
          <div>
            <p className="mb-2 text-xs font-bold uppercase tracking-[0.08em] text-[#001a43]">Traveller notes</p>
            <p className="whitespace-pre-wrap rounded-xl border-l-[3px] border-[#b08d1f] bg-[#f8fafc] px-3 py-2.5 text-sm text-slate-600 [overflow-wrap:anywhere]">{booking.notes}</p>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
