'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';

import {
  addAgencyGuide,
  assignAgencyGuide,
  fetchGuideActivity,
  removeAgencyGuide,
  replyToGuideReview,
  setGuideBookingStatus,
  updateAgencyGuide,
  type AgencyGuide,
  type AgencyGuideInput,
  type GuideActivity,
  type GuideBooking,
  type MyTourGuide,
  type MyTourGuideUpdate,
} from '@/lib/guides-api';

import ProviderPortalShell, { type PortalNavItem } from '../provider-portal-shell';
import AgencyBookings, { groupBookings, type BookingAction } from './agency-bookings';
import { AgencyEarnings, AgencyOverview, AgencyProfile, AgencyReviews } from './agency-sections';
import AgencyTeam from './agency-team';
import { Icon, apiError, buttonClass } from './agency-ui';

type Section = 'overview' | 'bookings' | 'team' | 'earnings' | 'reviews' | 'profile';

const pages: Record<Section, { eyebrow: string; title: string; description: string }> = {
  overview: { eyebrow: 'Agency overview', title: 'Good to see you', description: 'Requests, tours that still need a guide, and your team at a glance.' },
  bookings: { eyebrow: 'Operations', title: 'Bookings', description: 'Accept requests and choose which of your guides leads each tour.' },
  team: { eyebrow: 'People', title: 'Team guides', description: 'The guides who work with your agency. Active guides set how many tours you can take a day.' },
  earnings: { eyebrow: 'Finance', title: 'Earnings', description: 'Revenue from confirmed and completed tours.' },
  reviews: { eyebrow: 'Reputation', title: 'Reviews', description: 'What travellers say about your tours, and your replies.' },
  profile: { eyebrow: 'Listing', title: 'Agency profile', description: 'How your agency appears to travellers.' },
};

const statusMessages: Record<BookingAction, string> = {
  CONFIRMED: 'Booking accepted',
  DECLINED: 'Booking declined',
  COMPLETED: 'Tour marked completed',
  CANCELLED: 'Booking cancelled',
};

type Props = {
  agency: MyTourGuide;
  onSave: (update: MyTourGuideUpdate) => Promise<MyTourGuide>;
  switcher?: ReactNode;
};

export default function AgencyDashboard({ agency, onSave, switcher }: Props) {
  const [section, setSection] = useState<Section>('overview');
  const [activity, setActivity] = useState<GuideActivity | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const [toast, setToast] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      setActivity(await fetchGuideActivity(agency.tourGuideId));
    } catch (error) {
      setLoadError(apiError(error, 'Could not load your agency dashboard.'));
    }
  }, [agency.tourGuideId]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 0);
    return () => clearTimeout(timer);
  }, [load]);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  // Runs one change; the API answers with fresh activity, so the whole dashboard stays in step.
  const run = async (action: () => Promise<GuideActivity>, success: string) => {
    if (working) return;
    setWorking(true);
    try {
      setActivity(await action());
      setToast({ tone: 'ok', text: success });
    } catch (error) {
      setToast({ tone: 'error', text: apiError(error, 'Something went wrong. Please try again.') });
      throw error;
    } finally {
      setWorking(false);
    }
  };
  // For buttons: the toast already reports a failure.
  const quiet = (promise: Promise<void>) => promise.catch(() => undefined);

  const onStatus = (booking: GuideBooking, status: BookingAction) =>
    quiet(run(() => setGuideBookingStatus(agency.tourGuideId, booking.id, status), `${statusMessages[status]} · #${booking.reference}`));

  const onAssign = (booking: GuideBooking, agencyGuideId: number | null) => {
    const name = activity?.team.find((member) => member.id === agencyGuideId)?.fullName;
    return quiet(run(() => assignAgencyGuide(agency.tourGuideId, booking.id, agencyGuideId), name ? `${name} will lead #${booking.reference}` : `Guide removed from #${booking.reference}`));
  };

  // Team forms keep their dialog open on failure, so these rethrow.
  const onAdd = (input: AgencyGuideInput) => run(() => addAgencyGuide(agency.tourGuideId, input), `${input.fullName} added to your team`);
  const onUpdate = (member: AgencyGuide, input: Partial<AgencyGuideInput> & { status?: AgencyGuide['status'] }) =>
    run(
      () => updateAgencyGuide(agency.tourGuideId, member.id, input),
      input.status && Object.keys(input).length === 1 ? `${member.fullName} is now ${input.status === 'ACTIVE' ? 'active' : 'inactive'}` : `${member.fullName} updated`,
    );
  const onRemove = (member: AgencyGuide) => run(() => removeAgencyGuide(agency.tourGuideId, member.id), `${member.fullName} removed from your team`);

  const onReply = (reviewId: number, reply: string) => run(() => replyToGuideReview(agency.tourGuideId, reviewId, reply), 'Reply posted');

  const saveProfile = async (update: MyTourGuideUpdate) => {
    try {
      await onSave(update);
      setToast({ tone: 'ok', text: 'Agency profile saved' });
    } catch (error) {
      setToast({ tone: 'error', text: apiError(error, 'Could not save your profile.') });
    }
  };

  const groups = activity ? groupBookings(activity.bookings) : null;
  const unassigned = groups ? [...groups.requests, ...groups.upcoming].filter((booking) => !booking.assignedGuide).length : 0;

  const navItems: PortalNavItem<Section>[] = [
    { id: 'overview', label: 'Overview', icon: <Icon name="space_dashboard" /> },
    { id: 'bookings', label: 'Bookings', icon: <Icon name="event_note" />, badge: groups?.requests.length || undefined },
    { id: 'team', label: 'Team guides', icon: <Icon name="groups" />, badge: activity?.team.length || undefined },
    { id: 'earnings', label: 'Earnings', icon: <Icon name="payments" /> },
    { id: 'reviews', label: 'Reviews', icon: <Icon name="reviews" />, badge: activity?.reviews.filter((review) => !review.reply).length || undefined },
    { id: 'profile', label: 'Agency profile', icon: <Icon name="apartment" /> },
  ];

  const page = pages[section];
  const requests = groups?.requests.length ?? 0;

  let content: ReactNode;
  if (loadError) {
    content = (
      <div role="alert" className="rounded-[22px] border border-[#f3c8c4] bg-[#fdecea] px-5 py-6 text-center text-sm font-semibold text-[#b3261e]">
        {loadError}
        <button type="button" className={`${buttonClass.secondary} ml-3`} onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  } else if (!activity) {
    content = (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="h-32 animate-pulse rounded-[20px] bg-white" />
        ))}
        <span className="sr-only">Loading your agency dashboard…</span>
      </div>
    );
  } else if (section === 'overview') {
    content = <AgencyOverview activity={activity} working={working} onOpen={setSection} onStatus={onStatus} onAssign={onAssign} />;
  } else if (section === 'bookings') {
    content = <AgencyBookings bookings={activity.bookings} team={activity.team} working={working} initialTab={requests ? 'requests' : 'upcoming'} onStatus={onStatus} onAssign={onAssign} />;
  } else if (section === 'team') {
    content = <AgencyTeam team={activity.team} bookings={activity.bookings} working={working} onAdd={onAdd} onUpdate={onUpdate} onRemove={onRemove} />;
  } else if (section === 'earnings') {
    content = <AgencyEarnings activity={activity} />;
  } else if (section === 'reviews') {
    content = <AgencyReviews activity={activity} working={working} onReply={onReply} />;
  } else {
    content = <AgencyProfile agency={agency} onSave={saveProfile} />;
  }

  return (
    <ProviderPortalShell
      rootClassName="agency-provider-app"
      portalLabel="Agency Portal"
      navItems={navItems}
      activeId={section}
      onNavigate={setSection}
      account={{ name: agency.fullName, subtitle: `Tour guide agency · ${agency.location}`, imageUrl: agency.photoUrl }}
      notifications={{
        count: requests + unassigned,
        message: requests || unassigned ? `${requests} new ${requests === 1 ? 'request' : 'requests'} and ${unassigned} ${unassigned === 1 ? 'tour' : 'tours'} without a guide.` : 'You are all caught up.',
        actionLabel: requests || unassigned ? 'Open bookings' : undefined,
        onAction: () => setSection('bookings'),
      }}
      sidebarAction={
        <button type="button" className="provider-portal-side-action" onClick={() => setSection('team')}>
          <Icon name="person_add" className="text-[18px]" />
          Add a guide
        </button>
      }
      page={{
        ...page,
        title: section === 'overview' ? agency.fullName : page.title,
        actions:
          section === 'overview' && requests ? (
            <button type="button" className={buttonClass.primary} onClick={() => setSection('bookings')}>
              <Icon name="inbox" className="text-[18px]" />
              Review {requests} {requests === 1 ? 'request' : 'requests'}
            </button>
          ) : undefined,
      }}
      beforeHeader={switcher}
    >
      {content}
      {toast ? (
        <div
          role={toast.tone === 'error' ? 'alert' : 'status'}
          className={`fixed bottom-6 right-6 z-[120] flex max-w-sm items-center gap-2 rounded-2xl border px-4 py-3 text-sm font-semibold shadow-[0_18px_45px_rgba(0,26,67,0.12)] ${toast.tone === 'ok' ? 'border-[#e6ebf4] bg-white text-[#001a43]' : 'border-[#f3c8c4] bg-[#fdecea] text-[#b3261e]'}`}
        >
          <Icon name={toast.tone === 'ok' ? 'check_circle' : 'error'} className={`text-[20px] ${toast.tone === 'ok' ? 'text-[#15803d]' : ''}`} />
          {toast.text}
        </div>
      ) : null}
    </ProviderPortalShell>
  );
}
