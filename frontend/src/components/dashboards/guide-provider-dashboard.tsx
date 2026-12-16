'use client';

import Image from 'next/image';
import { useCallback, useEffect, useState, useSyncExternalStore, type FormEvent, type ReactNode } from 'react';
import { getErrorMessage } from '../../lib/api';
import {
  fetchGuideActivity,
  replyToGuideReview,
  setGuideBookingStatus,
  updateGuideBlockedDates,
  type GuideActivity,
  type GuideBooking,
  type MyTourGuide,
  type MyTourGuideUpdate,
} from '../../lib/guides-api';
import ProviderPortalShell from './provider-portal-shell';

type DashboardSection = 'dashboard' | 'bookings' | 'calendar' | 'earnings' | 'reviews' | 'profile' | 'settings';
type IconName =
  | 'dashboard'
  | 'bookings'
  | 'calendar'
  | 'settings'
  | 'vehicle'
  | 'shield'
  | 'globe'
  | 'save'
  | 'earnings'
  | 'reviews'
  | 'profile'
  | 'plus'
  | 'help'
  | 'logout'
  | 'bell'
  | 'location'
  | 'clock'
  | 'message'
  | 'more'
  | 'search'
  | 'arrow'
  | 'check'
  | 'close'
  | 'chevron'
  | 'edit'
  | 'trend'
  | 'star'
  | 'eye'
  | 'mail'
  | 'phone';

type DashboardBooking = Omit<GuideBooking, 'startDate' | 'endDate'> & {
  guest: string;
  initials: string;
  tour: string;
  amount: number | null;
  startKey: string;
  endKey: string;
  startDate: Date;
  endDate: Date;
};

type BookingTab = 'upcoming' | 'requests' | 'history';

const statusLabels: Record<GuideBooking['status'], string> = {
  PENDING: 'New request',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
};
const icons: Record<IconName, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>,
  bookings: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="m9 15 2 2 4-4" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /><path d="M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01" /></>,
  settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="m19.4 15 .1.1 1.1.9-1.4 2.4-1.4-.5a8 8 0 0 1-1.4.8l-.3 1.5h-2.8l-.3-1.5a8 8 0 0 1-1.4-.8l-1.4.5-1.4-2.4 1.1-.9a7 7 0 0 1 0-1.6l-1.1-.9 1.4-2.4 1.4.5a8 8 0 0 1 1.4-.8l.3-1.5h2.8l.3 1.5a8 8 0 0 1 1.4.8l1.4-.5 1.4 2.4-1.1.9a7 7 0 0 1 0 1.6Z" /></>,
  vehicle: <><path d="m5 11 1.5-4h11L19 11" /><path d="M3 11h18v7H3zM6 18v2M18 18v2" /><circle cx="7" cy="14" r=".7" /><circle cx="17" cy="14" r=".7" /></>,
  shield: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18" /></>,
  save: <><path d="M5 3h12l4 4v14H3V3h2Z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></>,
  earnings: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /><path d="M16 7h3v3" /></>,
  reviews: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9L12 3Z" /></>,
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  plus: <><path d="M12 5v14M5 12h14" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.5 1.5c-1.2 1.1-2.1 1.4-2.1 3M12 17h.01" /></>,
  logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
  location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  message: <><path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5Z" /></>,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  check: <><path d="m5 12 4 4L19 6" /></>,
  close: <><path d="m6 6 12 12M18 6 6 18" /></>,
  chevron: <><path d="m9 18 6-6-6-6" /></>,
  edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></>,
  trend: <><path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" /></>,
  star: <><path d="m12 3 2.7 5.5 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1L3.2 9.4l6.1-.9L12 3Z" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
};

const navigation: { id: DashboardSection; label: string; icon: IconName }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: 'dashboard' },
  { id: 'bookings', label: 'Bookings', icon: 'bookings' },
  { id: 'calendar', label: 'Calendar', icon: 'calendar' },
  { id: 'earnings', label: 'Earnings', icon: 'earnings' },
  { id: 'reviews', label: 'Reviews', icon: 'reviews' },
  { id: 'profile', label: 'Profile', icon: 'profile' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const sectionContent: Record<DashboardSection, { title: string; description: string }> = {
  dashboard: {
    title: 'Your guide dashboard',
    description: 'A quick look at your tours, requests, and provider activity.',
  },
  bookings: {
    title: 'Bookings & schedule',
    description: 'Manage upcoming tours and review new traveler requests.',
  },
  calendar: {
    title: 'Availability calendar',
    description: 'Manage tour dates and review your upcoming confirmed expeditions.',
  },
  earnings: {
    title: 'Earnings',
    description: 'Track what you have earned from confirmed and completed tours.',
  },
  reviews: {
    title: 'Traveler reviews',
    description: 'See what travelers are saying about their guide experience.',
  },
  profile: {
    title: 'Guide profile',
    description: 'Review your public profile and account details.',
  },
  settings: {
    title: 'Settings',
    description: 'Manage your guide profile, vehicle details, and availability preferences.',
  },
};

const statusDetails: Record<MyTourGuide['status'], { label: string; text: string }> = {
  ACTIVE: { label: 'Active listing', text: 'Your guide profile is live and shown in your listings.' },
  PENDING: { label: 'Pending review', text: 'Your application was received and is waiting for approval. You can still edit your profile.' },
  REJECTED: { label: 'Application rejected', text: 'Your application was not approved. Update your details and contact support to reapply.' },
  SUSPENDED: { label: 'Suspended', text: 'Your guide profile is currently suspended. Please contact support.' },
};

const maxLanguages = 20;

function getSettingsDefaults(guide: MyTourGuide) {
  return {
    specialization: guide.expertise[0] ?? '',
    languages: [...guide.languages],
    headline: (guide.headline ?? '').slice(0, 150),
    bio: guide.bio ?? '',
    vehicleModel: guide.vehicleModel ?? '',
    vehicleDetails: guide.vehicleDetails ?? '',
    vehicleCapacity: guide.vehicleCapacity ? String(guide.vehicleCapacity) : '',
  };
}

function GuideAvatar({ url, name, size, className }: { url: string | null; name: string; size: number; className: string }) {
  if (url) return <Image src={url} alt="" width={size} height={size} unoptimized className={className} style={{ objectFit: 'cover' }} />;
  return (
    <span
      aria-hidden="true"
      className={className}
      style={{ display: 'inline-grid', placeItems: 'center', width: size, height: size, borderRadius: '50%', background: '#e4eaf4', color: '#001a43', fontWeight: 800, fontSize: size * 0.4 }}
    >
      {name.charAt(0).toUpperCase()}
    </span>
  );
}

const formatCurrency = (amount: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);

const formatDate = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(date);

const formatLongDate = (date: Date) =>
  new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date);

function dateKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function getCurrentDateKey() {
  return dateKey(new Date());
}

function getServerDateKey() {
  return '';
}

function subscribeToDateChange(onStoreChange: () => void) {
  const now = new Date();
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const timeout = window.setTimeout(onStoreChange, Math.max(nextDay.getTime() - now.getTime() + 50, 1000));
  return () => window.clearTimeout(timeout);
}

function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function toDashboardBooking(booking: GuideBooking): DashboardBooking {
  const guest = booking.traveler.name;
  return {
    ...booking,
    guest,
    initials: guest.split(/\s+/).map((part) => part.charAt(0)).join('').slice(0, 2).toUpperCase(),
    tour: booking.days === 1 ? 'Day tour' : `${booking.days}-day tour`,
    amount: booking.totalAmount,
    startKey: booking.startDate,
    endKey: booking.endDate,
    startDate: dateFromKey(booking.startDate),
    endDate: dateFromKey(booking.endDate),
  };
}

const formatAmount = (amount: number | null) => (amount === null ? 'Price on request' : formatCurrency(amount));

const formatMonth = (month: string) =>
  new Intl.DateTimeFormat('en-US', { month: 'short' }).format(dateFromKey(`${month}-01`));

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name]}
    </svg>
  );
}

type GuideProviderDashboardProps = {
  guide: MyTourGuide;
  onSave: (update: MyTourGuideUpdate) => Promise<MyTourGuide>;
  // Shown above the page heading, e.g. to switch between the provider's guide profiles.
  switcher?: ReactNode;
};

export default function GuideProviderDashboard({ guide, onSave, switcher }: GuideProviderDashboardProps) {
  const settingsDefaults = getSettingsDefaults(guide);
  const [section, setSection] = useState<DashboardSection>('dashboard');
  const [bookingTab, setBookingTab] = useState<BookingTab>('upcoming');
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDateKey, setSelectedDateKey] = useState('');
  const [activity, setActivity] = useState<GuideActivity | null>(null);
  const [activityError, setActivityError] = useState('');
  const [working, setWorking] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyOpen, setReplyOpen] = useState<number | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<DashboardBooking | null>(null);

  // Escape closes the booking details dialog.
  useEffect(() => {
    if (!selectedBooking) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSelectedBooking(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedBooking]);
  const [searchQuery, setSearchQuery] = useState('');
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const [profileName, setProfileName] = useState(guide.fullName);
  const [profileLocation, setProfileLocation] = useState(guide.location);
  const [profileBio, setProfileBio] = useState(settingsDefaults.bio);
  const [vehicleAvailable, setVehicleAvailable] = useState(guide.vehicleAvailable);
  const [vehicleModel, setVehicleModel] = useState(settingsDefaults.vehicleModel);
  const [vehicleDetails, setVehicleDetails] = useState(settingsDefaults.vehicleDetails);
  const [vehicleCapacity, setVehicleCapacity] = useState(settingsDefaults.vehicleCapacity);
  const [guideSpecialization, setGuideSpecialization] = useState(settingsDefaults.specialization);
  const [guideLanguages, setGuideLanguages] = useState(settingsDefaults.languages);
  const [newLanguage, setNewLanguage] = useState('');
  const [settingsBio, setSettingsBio] = useState(settingsDefaults.headline);
  const [saving, setSaving] = useState(false);

  const currentDateKey = useSyncExternalStore(subscribeToDateChange, getCurrentDateKey, getServerDateKey);
  const today = currentDateKey ? dateFromKey(currentDateKey) : null;

  const loadActivity = useCallback(async () => {
    try {
      setActivity(await fetchGuideActivity(guide.tourGuideId));
      setActivityError('');
    } catch (error) {
      setActivityError(getErrorMessage(error));
    }
  }, [guide.tourGuideId]);

  useEffect(() => {
    // Defer so the state updates happen after the effect has run, not during it.
    const timer = setTimeout(loadActivity, 0);
    return () => clearTimeout(timer);
  }, [loadActivity]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const allBookings = (activity?.bookings ?? []).map(toDashboardBooking);
  const upcomingBookings = allBookings.filter((booking) => booking.status === 'CONFIRMED');
  const requests = allBookings.filter((booking) => booking.status === 'PENDING');
  const historyBookings = allBookings.filter((booking) => ['COMPLETED', 'DECLINED', 'CANCELLED'].includes(booking.status)).reverse();
  const scheduledBookings = allBookings.filter((booking) => ['PENDING', 'CONFIRMED', 'COMPLETED'].includes(booking.status));
  const blockedDates = activity?.blockedDates ?? [];
  const pendingRequestsCount = requests.length;
  const earnings = activity?.earnings;
  const rating = activity?.rating;
  const activeSelectedDateKey = selectedDateKey || (today ? dateKey(today) : '');
  const selectedCalendarDate = activeSelectedDateKey ? dateFromKey(activeSelectedDateKey) : today;
  const isSelectedDateBlocked = activeSelectedDateKey !== '' && blockedDates.includes(activeSelectedDateKey);
  const selectedDateBookings = selectedCalendarDate
    ? scheduledBookings.filter((booking) => selectedCalendarDate >= booking.startDate && selectedCalendarDate <= booking.endDate)
    : [];

  const pageContent = sectionContent[section];

  // Every change is saved on the server, which replies with the refreshed activity.
  async function applyChange(change: Promise<GuideActivity>, message: string) {
    setWorking(true);
    try {
      setActivity(await change);
      setNotice(message);
      return true;
    } catch (error) {
      setNotice(getErrorMessage(error));
      return false;
    } finally {
      setWorking(false);
    }
  }

  function changeBookingStatus(booking: DashboardBooking, status: 'CONFIRMED' | 'DECLINED' | 'COMPLETED' | 'CANCELLED') {
    const messages = {
      CONFIRMED: `Booking #${booking.reference} accepted. The dates are now blocked for other travelers.`,
      DECLINED: `Booking #${booking.reference} declined. The dates are open again.`,
      COMPLETED: `Booking #${booking.reference} marked as completed.`,
      CANCELLED: `Booking #${booking.reference} cancelled. The dates are open again.`,
    };
    void applyChange(setGuideBookingStatus(guide.tourGuideId, booking.id, status), messages[status]).then((ok) => {
      if (ok) setSelectedBooking(null);
    });
  }

  function toggleBlackoutDate() {
    if (!activeSelectedDateKey) return;
    if (today && selectedCalendarDate && selectedCalendarDate < today) {
      setNotice('Only future dates can be changed.');
      return;
    }
    if (selectedDateBookings.length > 0) {
      setNotice('A tour is already scheduled for this date.');
      return;
    }

    void applyChange(
      updateGuideBlockedDates(guide.tourGuideId, isSelectedDateBlocked ? { unblock: [activeSelectedDateKey] } : { block: [activeSelectedDateKey] }),
      isSelectedDateBlocked ? 'Date reopened for bookings.' : 'Date blocked. Travelers cannot book it.',
    );
  }

  function handleOfferSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const price = Number.parseInt(String(new FormData(event.currentTarget).get('price')), 10);
    if (!(price > 0)) {
      setNotice('Enter a day rate above zero.');
      return;
    }
    setOfferModalOpen(false);
    void save({ pricePerDay: price }, `Your day rate is now ${formatCurrency(price)}. It shows on your public profile.`);
  }

  async function sendReply(reviewId: number) {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (!reply) return;
    if (await applyChange(replyToGuideReview(guide.tourGuideId, reviewId, reply), 'Your reply is now public.')) setReplyOpen(null);
  }

  function downloadStatement() {
    const rows = allBookings.filter((booking) => booking.status === 'CONFIRMED' || booking.status === 'COMPLETED');
    const csv = [
      ['Reference', 'Traveler', 'Start', 'End', 'Days', 'Status', 'Amount (USD)'],
      ...rows.map((booking) => [booking.reference, booking.guest, booking.startKey, booking.endKey, booking.days, statusLabels[booking.status], booking.amount ?? '']),
    ]
      .map((row) => row.map((cell) => `"${String(cell).replaceAll('"', '""')}"`).join(','))
      .join('\n');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    link.download = 'evolanka-earnings.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  }

  async function save(update: MyTourGuideUpdate, message: string) {
    setSaving(true);
    try {
      await onSave(update);
      setNotice(message);
    } catch (error) {
      setNotice(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function handleProfileSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void save({ fullName: profileName, primaryRegion: profileLocation, bio: profileBio }, 'Your profile was saved.');
  }

  function handleSettingsSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const expertise = guideSpecialization
      ? [guideSpecialization, ...guide.expertise.filter((item) => item !== guideSpecialization)]
      : guide.expertise;
    void save({ headline: settingsBio, expertise, languages: guideLanguages }, 'Guide profile changes were saved.');
  }

  function handleVehicleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const capacity = Number.parseInt(vehicleCapacity, 10);
    void save(
      { vehicleModel, vehicleDetails, ...(capacity > 0 && { vehicleCapacity: capacity }) },
      'Vehicle details were saved.',
    );
  }

  function discardSettingsChanges() {
    setGuideSpecialization(settingsDefaults.specialization);
    setGuideLanguages([...settingsDefaults.languages]);
    setSettingsBio(settingsDefaults.headline);
    setVehicleModel(settingsDefaults.vehicleModel);
    setVehicleDetails(settingsDefaults.vehicleDetails);
    setVehicleCapacity(settingsDefaults.vehicleCapacity);
    setVehicleAvailable(guide.vehicleAvailable);
    setNotice('Unsaved settings were reset.');
  }

  function addGuideLanguage() {
    const language = newLanguage.trim();
    if (!language) return;
    if (guideLanguages.length >= maxLanguages) {
      setNotice(`You can list up to ${maxLanguages} languages.`);
      return;
    }
    if (guideLanguages.some((currentLanguage) => currentLanguage.toLowerCase() === language.toLowerCase())) {
      setNotice('That language is already listed.');
      return;
    }
    setGuideLanguages((current) => [...current, language]);
    setNewLanguage('');
  }

  function removeGuideLanguage(language: string) {
    setGuideLanguages((current) => current.filter((currentLanguage) => currentLanguage !== language));
  }

  const isHeld = (date: Date) => scheduledBookings.some((booking) => date >= booking.startDate && date <= booking.endDate);

  function blockVisibleMonthWeekends() {
    if (!today) return;
    const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const toBlock = Array.from({ length: daysInMonth }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1))
      .filter((date) => (date.getDay() === 0 || date.getDay() === 6) && date >= today && !isHeld(date))
      .map(dateKey)
      .filter((key) => !blockedDates.includes(key));
    if (toBlock.length === 0) {
      setNotice('There are no open weekend dates left to block in this month.');
      return;
    }
    void applyChange(updateGuideBlockedDates(guide.tourGuideId, { block: toBlock }), 'Open weekends in the displayed month were blocked.');
  }

  function clearVisibleMonthAvailability() {
    if (!today) return;
    const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const toOpen = blockedDates.filter((key) => {
      const date = dateFromKey(key);
      return date.getFullYear() === month.getFullYear() && date.getMonth() === month.getMonth();
    });
    if (toOpen.length === 0) {
      setNotice('No blocked dates in the displayed month.');
      return;
    }
    void applyChange(updateGuideBlockedDates(guide.tourGuideId, { unblock: toOpen }), 'Blocked dates in the displayed month were reopened.');
  }

  function copyPreviousMonthAvailability() {
    if (!today) return;
    const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const previousMonth = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const previousMonthPrefix = `${previousMonth.getFullYear()}-${String(previousMonth.getMonth() + 1).padStart(2, '0')}-`;
    const blockedDays = blockedDates
      .filter((key) => key.startsWith(previousMonthPrefix))
      .map((key) => dateFromKey(key).getDate());
    if (blockedDays.length === 0) {
      setNotice('The previous month has no blocked dates to copy.');
      return;
    }

    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    const copiedDates = blockedDays
      .map((day) => new Date(month.getFullYear(), month.getMonth(), Math.min(day, daysInMonth)))
      .filter((date) => date >= today && !isHeld(date))
      .map(dateKey);
    if (copiedDates.length === 0) {
      setNotice('None of the previous month’s blocked days can be copied here.');
      return;
    }
    void applyChange(updateGuideBlockedDates(guide.tourGuideId, { block: copiedDates }), 'The previous month’s blocked dates were copied.');
  }

  function renderCalendar(compact = false) {
    if (!today) return null;

    const month = new Date(today.getFullYear(), today.getMonth() + monthOffset, 1);
    const year = month.getFullYear();
    const monthIndex = month.getMonth();
    const leadingDays = month.getDay();
    const monthLength = new Date(year, monthIndex + 1, 0).getDate();
    const totalCells = Math.ceil((leadingDays + monthLength) / 7) * 7;
    const calendarCells = Array.from({ length: totalCells }, (_, index) => {
      const date = new Date(year, monthIndex, index - leadingDays + 1);
      return { date, isCurrentMonth: date.getMonth() === monthIndex };
    });

    return (
      <section className={`guide-panel guide-calendar-panel${compact ? ' guide-calendar-panel-compact' : ' guide-calendar-panel-full'}`}>
        <div className="guide-calendar-heading">
          <div>
            <p className="guide-panel-eyebrow">Availability</p>
            <h2>{new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(month)}</h2>
          </div>
          <div className="guide-calendar-controls">
            <button type="button" aria-label="Previous month" onClick={() => setMonthOffset((value) => value - 1)}>
              <span className="guide-chevron-left"><Icon name="chevron" size={16} /></span>
            </button>
            <button type="button" aria-label="Next month" onClick={() => setMonthOffset((value) => value + 1)}>
              <Icon name="chevron" size={16} />
            </button>
          </div>
        </div>

        <div className={`guide-calendar-grid guide-calendar-weekdays${compact ? '' : ' guide-calendar-full-grid guide-calendar-full-weekdays'}`} aria-hidden="true">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <span key={day}>{day}</span>)}
        </div>
        <div className={`guide-calendar-grid${compact ? '' : ' guide-calendar-full-grid guide-calendar-full-days'}`}>
          {calendarCells.map(({ date, isCurrentMonth }) => {
            const key = dateKey(date);
            const dateBookings = scheduledBookings.filter((booking) => date >= booking.startDate && date <= booking.endDate);
            const isBooked = dateBookings.length > 0;
            const isBlocked = blockedDates.includes(key);
            const isSelected = key === activeSelectedDateKey;
            const isToday = key === dateKey(today);
            const classes = [
              'guide-calendar-day',
              isBooked ? 'guide-calendar-day-booked' : '',
              isBlocked ? 'guide-calendar-day-blocked' : '',
              isSelected ? 'guide-calendar-day-selected' : '',
              isToday ? 'guide-calendar-day-today' : '',
              !isCurrentMonth ? 'guide-calendar-day-outside' : '',
            ].filter(Boolean).join(' ');

            return (
              <button
                key={key}
                type="button"
                className={classes}
                aria-label={`${formatLongDate(date)}${dateBookings.length ? `, ${dateBookings.map((booking) => `${booking.guest} (${statusLabels[booking.status].toLowerCase()})`).join(', ')}` : ''}${isBlocked ? ', unavailable' : ''}`}
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedDateKey(key);
                  if (!isCurrentMonth) {
                    setMonthOffset((date.getFullYear() - today.getFullYear()) * 12 + date.getMonth() - today.getMonth());
                  }
                }}
              >
                <span className="guide-calendar-day-number">{date.getDate()}</span>
                {!compact && dateBookings[0] ? <span className="guide-calendar-event">{dateBookings[0].guest}{dateBookings[0].status === 'PENDING' ? ' · pending' : ''}</span> : null}
                {!compact && dateBookings.length > 1 ? <span className="guide-calendar-event-overflow">+{dateBookings.length - 1} more</span> : null}
                {!compact && !isBooked && isBlocked ? <span className="guide-calendar-blocked-label">Blocked</span> : null}
                {!compact && isCurrentMonth && !isBooked && !isBlocked ? <span className="guide-calendar-available-label">Available</span> : null}
              </button>
            );
          })}
        </div>

        {compact ? (
          <div className="guide-calendar-legend">
            <span><i className="guide-legend-dot guide-legend-tour" />Tour scheduled</span>
            <span><i className="guide-legend-dot guide-legend-blocked" />Unavailable</span>
          </div>
        ) : null}
        {compact ? (
          <button className="guide-text-button guide-calendar-open" type="button" onClick={() => setSection('calendar')}>
            Manage calendar <Icon name="chevron" size={14} />
          </button>
        ) : null}
      </section>
    );
  }

  function renderBookingCard(booking: DashboardBooking) {
    const started = today ? booking.startDate <= today : false;
    const statusClass = booking.status === 'CONFIRMED' || booking.status === 'COMPLETED'
      ? ' guide-status-accepted'
      : booking.status === 'DECLINED' || booking.status === 'CANCELLED'
        ? ' guide-status-declined'
        : '';

    return (
      <article className="guide-booking-card" key={booking.id}>
        <div className="guide-guest-avatar" aria-hidden="true">{booking.initials}</div>
        <div className="guide-booking-main">
          <div className="guide-booking-meta">
            <span className={`guide-status-pill${statusClass}`}>{statusLabels[booking.status]}</span>
            <span className="guide-booking-reference">#{booking.reference}</span>
          </div>
          <h3>{booking.guest}</h3>
          <p className="guide-booking-tour"><Icon name="location" size={15} />{booking.tour} · {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}</p>
          <p className="guide-booking-region">{booking.traveler.country}</p>
        </div>
        <div className="guide-booking-end">
          <p className="guide-booking-date">{formatDate(booking.startDate)}{booking.days > 1 ? ` – ${formatDate(booking.endDate)}` : ' · one day'}</p>
          <p className="guide-booking-amount">{formatAmount(booking.amount)}</p>
          <div className="guide-booking-actions">
            <button type="button" aria-label={`View ${booking.guest} booking details`} onClick={() => setSelectedBooking(booking)}>
              <Icon name="eye" size={16} />
              <span>Details</span>
            </button>
            {booking.status === 'PENDING' ? (
              <>
                <button className="guide-action-accept" type="button" disabled={working} aria-label={`Accept ${booking.guest} request`} onClick={() => changeBookingStatus(booking, 'CONFIRMED')}>
                  <Icon name="check" size={15} />
                  <span>Accept</span>
                </button>
                <button className="guide-action-decline" type="button" disabled={working} aria-label={`Decline ${booking.guest} request`} onClick={() => changeBookingStatus(booking, 'DECLINED')}>
                  <Icon name="close" size={15} />
                  <span className="guide-visually-hidden">Decline</span>
                </button>
              </>
            ) : null}
            {booking.status === 'CONFIRMED' && started ? (
              <button className="guide-action-accept" type="button" disabled={working} aria-label={`Mark ${booking.guest} tour completed`} onClick={() => changeBookingStatus(booking, 'COMPLETED')}>
                <Icon name="check" size={15} />
                <span>Mark completed</span>
              </button>
            ) : null}
          </div>
        </div>
      </article>
    );
  }

  function renderEarningsSummary() {
    const change = earnings?.changePercent;
    return (
      <section className="guide-earnings-summary">
        <p className="guide-panel-eyebrow">This month&apos;s earnings</p>
        <strong>{formatCurrency(earnings?.thisMonth ?? 0)}</strong>
        <span>
          <Icon name="trend" size={15} />
          {change === null || change === undefined ? 'No earnings last month to compare' : `${change >= 0 ? '+' : ''}${change}% from last month`}
        </span>
        <button className="guide-text-button" type="button" onClick={() => setSection('earnings')}>View earnings <Icon name="chevron" size={14} /></button>
      </section>
    );
  }

  function renderQuickActions() {
    return (
      <section className="guide-quick-actions">
        <h2>Quick actions</h2>
        <button type="button" onClick={() => setSection('calendar')}>
          <span><Icon name="calendar" size={18} />Update blackout dates</span>
          <Icon name="chevron" size={16} />
        </button>
        <button type="button" onClick={() => setOfferModalOpen(true)}>
          <span><Icon name="edit" size={18} />Set your day rate</span>
          <Icon name="chevron" size={16} />
        </button>
      </section>
    );
  }

  function renderDashboardOverview() {
    const stats = [
      { icon: 'bookings' as const, label: 'Upcoming tours', value: String(upcomingBookings.length), detail: 'Confirmed bookings' },
      { icon: 'calendar' as const, label: 'New requests', value: String(pendingRequestsCount), detail: 'Needs your attention' },
      { icon: 'star' as const, label: 'Guide rating', value: rating && rating.count > 0 ? rating.average.toFixed(1) : '–', detail: rating && rating.count > 0 ? `From ${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}` : 'No reviews yet' },
      { icon: 'earnings' as const, label: 'This month', value: formatCurrency(earnings?.thisMonth ?? 0), detail: 'Confirmed and completed tours' },
    ];
    const nextTour = upcomingBookings.find((booking) => today && booking.endDate >= today);

    return (
      <>
        <section className="guide-welcome-panel">
          <div>
            <p className="guide-panel-eyebrow">Provider overview</p>
            <h2>Welcome back, {profileName.split(' ')[0]}</h2>
            <p>
              {nextTour
                ? `Your next tour is ${nextTour.guest} on ${formatDate(nextTour.startDate)}. Here's a snapshot of your guide activity.`
                : 'No confirmed tours yet. New traveler requests will appear here.'}
            </p>
          </div>
          <button className="guide-primary-button" type="button" onClick={() => setOfferModalOpen(true)}>
            <Icon name="plus" size={17} />Set your day rate
          </button>
        </section>
        <div className="guide-stat-grid">
          {stats.map((stat) => (
            <article className="guide-stat-card" key={stat.label}>
              <div className="guide-stat-top"><span className="guide-stat-icon"><Icon name={stat.icon} size={18} /></span><span>{stat.label}</span></div>
              <strong>{stat.value}</strong>
              <small>{stat.detail}</small>
            </article>
          ))}
        </div>
        <div className="guide-dashboard-grid">
          <section className="guide-panel guide-overview-bookings">
            <div className="guide-panel-heading">
              <div><p className="guide-panel-eyebrow">Coming up</p><h2>{requests.length > 0 ? 'Requests & next tours' : 'Next tours'}</h2></div>
              <button className="guide-text-button" type="button" onClick={() => setSection('bookings')}>All bookings <Icon name="chevron" size={14} /></button>
            </div>
            <div className="guide-booking-list">
              {[...requests, ...upcomingBookings].slice(0, 3).map((booking) => renderBookingCard(booking))}
              {requests.length + upcomingBookings.length === 0
                ? <div className="guide-empty-state"><Icon name="bookings" size={22} /><strong>No bookings yet</strong><span>When a traveler books you from your public profile, it shows up here.</span></div>
                : null}
            </div>
          </section>
          <aside className="guide-dashboard-side">
            {renderCalendar(true)}
            {renderEarningsSummary()}
          </aside>
        </div>
      </>
    );
  }

  function renderBookings() {
    const list = bookingTab === 'upcoming' ? upcomingBookings : bookingTab === 'requests' ? requests : historyBookings;
    const matching = list.filter((booking) =>
      `${booking.guest} ${booking.tour} ${booking.traveler.country} ${booking.reference}`.toLowerCase().includes(searchQuery.toLowerCase()),
    );

    return (
      <div className="guide-bookings-layout">
        <section className="guide-panel guide-booking-manager">
          <div className="guide-booking-tabs" role="tablist" aria-label="Booking type">
            <button type="button" role="tab" aria-selected={bookingTab === 'upcoming'} className={bookingTab === 'upcoming' ? 'is-active' : ''} onClick={() => setBookingTab('upcoming')}>
              Upcoming bookings <span>{upcomingBookings.length}</span>
            </button>
            <button type="button" role="tab" aria-selected={bookingTab === 'requests'} className={bookingTab === 'requests' ? 'is-active' : ''} onClick={() => setBookingTab('requests')}>
              Booking requests <span>{pendingRequestsCount}</span>
            </button>
            <button type="button" role="tab" aria-selected={bookingTab === 'history'} className={bookingTab === 'history' ? 'is-active' : ''} onClick={() => setBookingTab('history')}>
              History <span>{historyBookings.length}</span>
            </button>
          </div>
          <div className="guide-booking-toolbar">
            <label className="guide-search-field">
              <Icon name="search" size={17} />
              <span className="guide-visually-hidden">Search bookings</span>
              <input value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} placeholder="Search traveler or reference" />
            </label>
          </div>
          <div className="guide-booking-list">
            {matching.length > 0
              ? matching.map((booking) => renderBookingCard(booking))
              : <div className="guide-empty-state"><Icon name="search" size={22} /><strong>{searchQuery ? 'No matching bookings' : 'Nothing here yet'}</strong><span>{searchQuery ? 'Try a different name or reference.' : 'Bookings in this list will appear automatically.'}</span></div>}
          </div>
        </section>
        <aside className="guide-bookings-side">
          {renderCalendar(true)}
          {renderEarningsSummary()}
          {renderQuickActions()}
        </aside>
      </div>
    );
  }

  function renderCalendarSection() {
    const cannotBlock = selectedDateBookings.length > 0;
    return (
      <div className="guide-calendar-layout">
        <div className="guide-calendar-main-column">
          <div className="guide-calendar-page-heading">
            <div><p className="guide-panel-eyebrow">Monthly planner</p><h2>Availability calendar</h2></div>
            <span className="guide-preview-inline">Live bookings</span>
          </div>
          {renderCalendar()}
        </div>
        <aside className="guide-calendar-sidebar">
          <section className="guide-panel guide-date-details">
            <p className="guide-panel-eyebrow">Selected date</p>
            <h2>{selectedCalendarDate ? formatLongDate(selectedCalendarDate) : 'Choose a date'}</h2>
            {selectedDateBookings.length > 0 ? (
              <div className="guide-scheduled-list">
                {selectedDateBookings.map((booking) => (
                  <article key={booking.id}>
                    <span className="guide-schedule-dot" />
                    <div><strong>{booking.guest}</strong><p>{booking.tour} · {booking.guests} {booking.guests === 1 ? 'guest' : 'guests'}</p><small>#{booking.reference} · {statusLabels[booking.status]}</small></div>
                  </article>
                ))}
              </div>
            ) : (
              <p className="guide-schedule-empty">{isSelectedDateBlocked ? 'You blocked this date, so travelers cannot book it.' : 'No tours are scheduled for this date.'}</p>
            )}
            <button className="guide-primary-button guide-block-date-button" type="button" onClick={toggleBlackoutDate} disabled={cannotBlock || working}>
              <Icon name={isSelectedDateBlocked ? 'check' : 'calendar'} size={17} />
              {isSelectedDateBlocked ? 'Reopen selected date' : 'Block selected date'}
            </button>
          </section>

          <section className="guide-panel guide-calendar-quick-actions">
            <h2>Quick actions</h2>
            <button type="button" disabled={working} onClick={blockVisibleMonthWeekends}><span><Icon name="calendar" size={17} />Block all weekends</span><Icon name="chevron" size={15} /></button>
            <button type="button" disabled={working} onClick={clearVisibleMonthAvailability}><span><Icon name="close" size={17} />Clear this month</span><Icon name="chevron" size={15} /></button>
            <button type="button" disabled={working} onClick={copyPreviousMonthAvailability}><span><Icon name="calendar" size={17} />Copy past month</span><Icon name="chevron" size={15} /></button>
          </section>

          <section className="guide-panel guide-calendar-legend-panel">
            <h2>Calendar legend</h2>
            <span><i className="guide-legend-dot guide-legend-available" />Available for booking</span>
            <span><i className="guide-legend-dot guide-legend-blocked" />Blocked / unavailable</span>
            <span><i className="guide-legend-dot guide-legend-tour" />Booked tour</span>
            <span><i className="guide-legend-dot guide-legend-multi" />Multi-day tour</span>
          </section>

          <section className="guide-calendar-sync-panel">
            <div><Icon name="globe" size={18} /><strong>External calendar</strong></div>
            <p>Your changes save automatically. Google Calendar and Outlook sync is not available yet.</p>
            <button type="button" disabled>Connect calendar</button>
          </section>
        </aside>
      </div>
    );
  }

  function renderEarnings() {
    const monthly = earnings?.monthly ?? [];
    const peak = Math.max(...monthly.map((entry) => entry.total), 1);
    const currentMonthLabel = today
      ? new Intl.DateTimeFormat('en-US', { month: 'long' }).format(today)
      : 'Current month';
    const change = earnings?.changePercent;
    const payouts = allBookings
      .filter((booking) => booking.status === 'CONFIRMED' || booking.status === 'COMPLETED')
      .sort((a, b) => b.startKey.localeCompare(a.startKey))
      .slice(0, 8);
    return (
      <>
        <div className="guide-stat-grid guide-stat-grid-earnings">
          <article className="guide-stat-card"><div className="guide-stat-top"><span className="guide-stat-icon"><Icon name="earnings" /></span><span>{currentMonthLabel} earnings</span></div><strong>{formatCurrency(earnings?.thisMonth ?? 0)}</strong><small>Confirmed and completed tours</small></article>
          <article className="guide-stat-card"><div className="guide-stat-top"><span className="guide-stat-icon"><Icon name="bookings" /></span><span>Completed tours</span></div><strong>{earnings?.completedTours ?? 0}</strong><small>{formatCurrency(earnings?.paidTotal ?? 0)} earned in total</small></article>
          <article className="guide-stat-card"><div className="guide-stat-top"><span className="guide-stat-icon"><Icon name="trend" /></span><span>Change from last month</span></div><strong className={change !== null && change !== undefined && change >= 0 ? 'guide-positive-value' : undefined}>{change === null || change === undefined ? '–' : `${change >= 0 ? '+' : ''}${change}%`}</strong><small>{formatCurrency(earnings?.upcomingTotal ?? 0)} still to be completed</small></article>
        </div>
        <section className="guide-panel guide-chart-panel">
          <div className="guide-panel-heading"><div><p className="guide-panel-eyebrow">Earnings overview</p><h2>Monthly performance</h2></div></div>
          <div className="guide-chart" role="img" aria-label="Earnings for the past eight months">
            {monthly.map((entry) => (
              <div className="guide-chart-column" key={entry.month} title={formatCurrency(entry.total)}>
                <span style={{ height: `${Math.max((entry.total / peak) * 100, entry.total > 0 ? 6 : 2)}%` }} />
                <small>{formatMonth(entry.month)}</small>
              </div>
            ))}
          </div>
        </section>
        <section className="guide-panel guide-payout-panel">
          <div className="guide-panel-heading"><div><p className="guide-panel-eyebrow">Activity</p><h2>Recent tour earnings</h2></div><button className="guide-secondary-button" type="button" disabled={payouts.length === 0} onClick={downloadStatement}>Download statement</button></div>
          {payouts.length === 0 ? <div className="guide-empty-state"><Icon name="earnings" size={22} /><strong>No earnings yet</strong><span>Earnings appear here once you accept a booking.</span></div> : null}
          {payouts.map((booking) => (
            <div className="guide-payout-row" key={booking.id}>
              <span className="guide-payout-icon"><Icon name={booking.status === 'COMPLETED' ? 'check' : 'clock'} size={17} /></span>
              <div><strong>{booking.guest} · {booking.tour}</strong><small>{formatDate(booking.startDate)} · #{booking.reference}</small></div>
              <b>{formatAmount(booking.amount)}</b>
              <span className={`guide-status-pill${booking.status === 'COMPLETED' ? ' guide-status-accepted' : ''}`}>{booking.status === 'COMPLETED' ? 'Completed' : 'Upcoming'}</span>
            </div>
          ))}
        </section>
      </>
    );
  }

  function renderReviews() {
    const reviews = activity?.reviews ?? [];
    return (
      <>
        <section className="guide-review-summary">
          <div className="guide-review-score"><Icon name="star" size={21} /><strong>{rating && rating.count > 0 ? rating.average.toFixed(1) : '–'}</strong><span>{rating && rating.count > 0 ? `Average · ${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}` : 'No reviews yet'}</span></div>
          <p>Travelers can review you once you mark a booking as completed.</p>
        </section>
        <div className="guide-review-list">
          {reviews.length === 0 ? <div className="guide-empty-state"><Icon name="star" size={22} /><strong>No reviews yet</strong><span>Complete a tour and your traveler can leave a review.</span></div> : null}
          {reviews.map((review) => (
            <article className="guide-panel guide-review-card" key={review.id}>
              <div className="guide-review-card-heading"><div className="guide-guest-avatar">{review.traveler.charAt(0).toUpperCase()}</div><div><strong>{review.traveler}</strong><span>{review.days === 1 ? 'Day tour' : `${review.days}-day tour`} · {formatDate(dateFromKey(review.startDate))}</span></div><div className="guide-review-stars" aria-label={`${review.rating} out of 5 stars`}>{Array.from({ length: review.rating }, (_, index) => <Icon key={index} name="star" size={15} />)}</div></div>
              <p>“{review.comment}”</p>
              {review.reply ? <p className="guide-small-note"><strong>Your reply:</strong> {review.reply}</p> : null}
              {replyOpen === review.id ? (
                <div className="guide-review-reply">
                  <textarea rows={3} maxLength={1000} aria-label="Your reply" value={replyDrafts[review.id] ?? review.reply ?? ''} onChange={(event) => setReplyDrafts((current) => ({ ...current, [review.id]: event.target.value }))} placeholder="Thank your traveler or respond to their feedback" />
                  <div className="guide-settings-form-actions">
                    <button className="guide-secondary-button" type="button" onClick={() => setReplyOpen(null)}>Cancel</button>
                    <button className="guide-primary-button" type="button" disabled={working} onClick={() => void sendReply(review.id)}>Publish reply</button>
                  </div>
                </div>
              ) : (
                <button className="guide-text-button" type="button" onClick={() => setReplyOpen(review.id)}>
                  <Icon name="message" size={15} />{review.reply ? 'Edit reply' : 'Reply to review'}
                </button>
              )}
            </article>
          ))}
        </div>
      </>
    );
  }

    function renderSettings() {
      const specializationOptions = Array.from(new Set([
        ...guide.expertise,
        'Wildlife',
        'Bird Watching',
        'Heritage Sites',
        'History',
        'Food',
        'Local Culture',
        'Adventure',
        'Hiking',
        'City Tours',
        'Airport Transfers',
        'Coastal & Beach Tours',
      ]));
      const status = statusDetails[guide.status];
      const vehicleFeatures = [guide.vehicleType, guide.vehicleCapacity ? `${guide.vehicleCapacity} seats` : null].filter(Boolean) as string[];

      return (
        <div className="guide-settings-page">
          <div className="guide-settings-summary">
            <section className="guide-settings-status-card">
              <span className="guide-settings-status-icon"><Icon name="shield" size={26} /></span>
              <div>
                <p className="guide-panel-eyebrow">Guide profile status</p>
                <h2>{status.label}</h2>
                <p>{status.text}</p>
                <span className="guide-settings-status-badge">{guide.reference}</span>
              </div>
            </section>
            <section className="guide-settings-earnings-card">
              <p className="guide-panel-eyebrow">Earnings this month</p>
              <strong>{formatCurrency(earnings?.thisMonth ?? 0)}</strong>
              <span><Icon name="trend" size={15} />From confirmed and completed tours</span>
              <div className="guide-settings-earnings-track"><span /></div>
            </section>
          </div>

          <div className="guide-settings-layout">
            <section className="guide-panel guide-vehicle-settings">
              <div className="guide-settings-panel-heading">
                <div><Icon name="vehicle" size={19} /><h2>Vehicle control</h2></div>
              </div>
              <div className="guide-vehicle-toggle-row">
                <div><strong>Vehicle availability</strong><small>{vehicleAvailable ? 'Shown as available for bookings' : 'Shown as unavailable for bookings'}</small></div>
                <label className="guide-toggle-switch">
                  <span className="guide-visually-hidden">Vehicle available for bookings</span>
                  <input
                    type="checkbox"
                    checked={vehicleAvailable}
                    disabled={saving}
                    onChange={(event) => {
                      const next = event.target.checked;
                      setVehicleAvailable(next);
                      void onSave({ vehicleAvailable: next }).then(
                        () => setNotice('Vehicle availability was updated.'),
                        (error) => {
                          setVehicleAvailable(!next);
                          setNotice(getErrorMessage(error));
                        },
                      );
                    }}
                  />
                  <span aria-hidden="true" />
                </label>
              </div>
              <div className="guide-vehicle-settings-no-image">No vehicle photo has been supplied.</div>
              <form className="guide-vehicle-settings-form" onSubmit={handleVehicleSubmit}>
                <label>Vehicle model<input value={vehicleModel} onChange={(event) => setVehicleModel(event.target.value)} /></label>
                <label>Vehicle details<input value={vehicleDetails} onChange={(event) => setVehicleDetails(event.target.value)} /></label>
                <label>Passenger capacity<input type="number" min={1} value={vehicleCapacity} onChange={(event) => setVehicleCapacity(event.target.value)} /></label>
                <div className="guide-vehicle-features">
                  <span className="guide-panel-eyebrow">Vehicle features</span>
                  <div>{vehicleFeatures.length ? vehicleFeatures.map((feature) => <span key={feature}>{feature}</span>) : <small>No vehicle registered.</small>}</div>
                </div>
                <button className="guide-secondary-button" type="submit" disabled={saving}><Icon name="edit" size={16} />Update vehicle specs</button>
              </form>
              <p className="guide-small-note">Vehicle changes are saved to your guide profile.</p>
            </section>

            <div className="guide-settings-profile-column">
              <section className="guide-panel guide-settings-profile">
                <div className="guide-settings-panel-heading">
                  <div><Icon name="profile" size={19} /><h2>Profile details</h2></div>
                </div>
                <form onSubmit={handleSettingsSubmit}>
                  <div className="guide-settings-fields">
                    <label>Guide category
                      <span className="guide-locked-setting"><strong>{guide.guideLevels.join(', ') || 'Tour guide'}</strong><Icon name="shield" size={16} /></span>
                      <small>Category was set during registration.</small>
                    </label>
                    <label>Specialization
                      <select value={guideSpecialization} onChange={(event) => setGuideSpecialization(event.target.value)}>
                        {specializationOptions.map((specialization) => <option key={specialization}>{specialization}</option>)}
                      </select>
                    </label>
                  </div>

                  <div className="guide-language-settings">
                    <label>Languages spoken</label>
                    <div className="guide-language-chips">
                      {guideLanguages.map((language) => (
                        <span key={language}>
                          {language}
                          <button type="button" aria-label={`Remove ${language}`} onClick={() => removeGuideLanguage(language)}><Icon name="close" size={13} /></button>
                        </span>
                      ))}
                      {guideLanguages.length === 0 ? <small>No languages added yet.</small> : null}
                    </div>
                    <div className="guide-language-add">
                      <input aria-label="Add a language" value={newLanguage} onChange={(event) => setNewLanguage(event.target.value)} placeholder="Add a language" />
                      <button type="button" onClick={addGuideLanguage} disabled={guideLanguages.length >= maxLanguages}><Icon name="plus" size={15} />Add</button>
                    </div>
                    <small>Languages you can guide in.</small>
                  </div>

                  <label className="guide-settings-bio-label">Bio snippet
                    <textarea value={settingsBio} maxLength={150} rows={4} onChange={(event) => setSettingsBio(event.target.value)} placeholder="Describe your guide experience in 150 characters." />
                    <small>{settingsBio.length}/150 characters</small>
                  </label>

                  <div className="guide-settings-form-actions">
                    <button className="guide-secondary-button" type="button" onClick={discardSettingsChanges}>Discard changes</button>
                    <button className="guide-primary-button" type="submit"><Icon name="save" size={16} />{saving ? 'Saving…' : 'Save profile'}</button>
                  </div>
                </form>
              </section>

              <section className="guide-settings-safety">
                <span><Icon name="shield" size={20} /></span>
                <div><strong>Data protection &amp; compliance</strong><p>Your ID and bank details are stored privately and are never shown on your public listing.</p></div>
              </section>
            </div>
          </div>
        </div>
      );
    }

    function renderProfile() {
    return (
      <div className="guide-profile-layout">
        <section className="guide-panel guide-profile-form-panel">
          <div className="guide-panel-heading"><div><p className="guide-panel-eyebrow">Public information</p><h2>Your profile</h2></div>          <span className="guide-preview-inline">{statusDetails[guide.status].label}</span></div>
          <form className="guide-profile-form" onSubmit={handleProfileSubmit}>
            <label>Full name<input value={profileName} onChange={(event) => setProfileName(event.target.value)} required /></label>
            <label>Primary region<input value={profileLocation} onChange={(event) => setProfileLocation(event.target.value)} required /></label>
            <label>About your tours<textarea rows={5} value={profileBio} onChange={(event) => setProfileBio(event.target.value)} required /></label>
                      <div className="guide-profile-readonly"><span>Email address</span><strong>{guide.email}</strong><small>Your sign-in email.</small></div>
                      <button className="guide-primary-button" type="submit" disabled={saving}><Icon name="check" size={17} />{saving ? 'Saving…' : 'Save changes'}</button>
          </form>
        </section>
        <aside className="guide-profile-aside">
          <section className="guide-panel guide-profile-preview">
            <p className="guide-panel-eyebrow">Public profile preview</p>
            <GuideAvatar url={guide.photoUrl} name={profileName || guide.fullName} size={72} className="guide-profile-image" />
            <h2>{profileName || 'Your name'}</h2>
            <p>{profileLocation || 'Your region'}</p>
            <span className="guide-profile-rating"><Icon name="star" size={15} />{rating && rating.count > 0 ? rating.average.toFixed(1) : 'New'} <small>· {rating && rating.count > 0 ? `${rating.count} ${rating.count === 1 ? 'review' : 'reviews'}` : 'no reviews yet'}</small></span>
            <p className="guide-profile-bio">{profileBio || 'Add a short introduction to your tours.'}</p>
            <span className="guide-guide-type">Tour guide · {guide.reference}</span>
          </section>
          <section className="guide-security-note"><Icon name="help" size={18} /><p><strong>Account security</strong><span>Sign in with your provider email and password. Change your password from My account.</span></p></section>
        </aside>
      </div>
    );
  }

  const renderActiveSection = () => {
    if (!today || (!activity && !activityError)) {
      return <div className="guide-dashboard-loading" aria-live="polite">Loading your dashboard…</div>;
    }
    if (!activity) {
      return (
        <div className="guide-dashboard-loading" role="alert">
          {activityError}{' '}
          <button className="guide-text-button" type="button" onClick={() => void loadActivity()}>Try again</button>
        </div>
      );
    }

    switch (section) {
      case 'dashboard':
        return renderDashboardOverview();
      case 'bookings':
        return renderBookings();
      case 'calendar':
        return renderCalendarSection();
      case 'earnings':
        return renderEarnings();
      case 'reviews':
        return renderReviews();
      case 'profile':
        return renderProfile();
      case 'settings':
        return renderSettings();
    }
  };

  return (
    <ProviderPortalShell
      rootClassName="guide-provider-app"
      portalLabel="Guide Portal"
      navItems={navigation.map((item) => ({
        id: item.id,
        label: item.label,
        icon: <Icon name={item.icon} size={19} />,
        badge: item.id === 'bookings' ? pendingRequestsCount : undefined,
      }))}
      activeId={section}
      onNavigate={setSection}
      account={{ name: profileName || guide.fullName, subtitle: `Tour guide · ${statusDetails[guide.status].label}`, imageUrl: guide.photoUrl }}
      notifications={{
        count: pendingRequestsCount,
        message: pendingRequestsCount > 0
          ? `${pendingRequestsCount} booking ${pendingRequestsCount === 1 ? 'request is' : 'requests are'} waiting for a response.`
          : 'You are all caught up.',
        actionLabel: pendingRequestsCount > 0 ? 'Review requests' : undefined,
        onAction: () => { setSection('bookings'); setBookingTab('requests'); },
      }}
      sidebarAction={
        <button className="provider-portal-side-action" type="button" onClick={() => setOfferModalOpen(true)}>
          <Icon name="plus" size={17} />Set day rate
        </button>
      }
      onHelp={() => setNotice('Help resources will be connected with provider accounts later.')}
      page={{ eyebrow: 'Tour guide workspace', title: pageContent.title, description: pageContent.description }}
      beforeHeader={switcher}
    >
      <div className="guide-provider-content">{renderActiveSection()}</div>

      {selectedBooking ? (
        <div className="guide-modal-backdrop" role="presentation" onClick={() => setSelectedBooking(null)}>
          <section className="booking-sheet" role="dialog" aria-modal="true" aria-labelledby="guide-booking-modal-title" onClick={(event) => event.stopPropagation()}>
            <header className="booking-sheet-head">
              <div className="booking-sheet-avatar" aria-hidden="true">{selectedBooking.initials}</div>
              <div className="booking-sheet-title">
                <p className="booking-sheet-eyebrow">Booking details</p>
                <h2 id="guide-booking-modal-title">{selectedBooking.guest}</h2>
                <p className="booking-sheet-sub">
                  <Icon name="globe" size={14} />
                  {selectedBooking.traveler.country}
                </p>
              </div>
              <button className="booking-sheet-close" type="button" aria-label="Close booking details" onClick={() => setSelectedBooking(null)}><Icon name="close" size={18} /></button>
              <div className="booking-sheet-tags">
                <span className={`booking-sheet-status booking-sheet-status-${selectedBooking.status.toLowerCase()}`}>{statusLabels[selectedBooking.status]}</span>
                <span className="booking-sheet-ref" title={selectedBooking.reference}>#{selectedBooking.reference}</span>
              </div>
            </header>

            <div className="booking-sheet-body">
              <div className="booking-sheet-stats">
                <div>
                  <span><Icon name="calendar" size={15} />Tour dates</span>
                  <strong>{formatDate(selectedBooking.startDate)}{selectedBooking.days > 1 ? ` – ${formatDate(selectedBooking.endDate)}` : ''}</strong>
                  <small>{new Intl.DateTimeFormat('en-US', { weekday: 'short', year: 'numeric' }).format(selectedBooking.startDate)}</small>
                </div>
                <div>
                  <span><Icon name="clock" size={15} />Duration</span>
                  <strong>{selectedBooking.days} {selectedBooking.days === 1 ? 'day' : 'days'}</strong>
                  <small>{selectedBooking.tour}</small>
                </div>
                <div>
                  <span><Icon name="profile" size={15} />Guests</span>
                  <strong>{selectedBooking.guests}</strong>
                  <small>{selectedBooking.guests === 1 ? 'traveller' : 'travellers'}</small>
                </div>
              </div>

              <div className="booking-sheet-amount">
                <span><Icon name="earnings" size={16} />Total amount</span>
                <strong>{formatAmount(selectedBooking.amount)}</strong>
              </div>

              <section className="booking-sheet-section" aria-labelledby="booking-sheet-contact">
                <h3 id="booking-sheet-contact">Traveller contact</h3>
                {selectedBooking.traveler.email || selectedBooking.traveler.phone ? (
                  <ul className="booking-sheet-contact">
                    {selectedBooking.traveler.email ? (
                      <li>
                        <span className="booking-sheet-contact-icon"><Icon name="mail" size={16} /></span>
                        <div><small>Email</small><a href={`mailto:${selectedBooking.traveler.email}`}>{selectedBooking.traveler.email}</a></div>
                      </li>
                    ) : null}
                    {selectedBooking.traveler.phone ? (
                      <li>
                        <span className="booking-sheet-contact-icon"><Icon name="phone" size={16} /></span>
                        <div><small>Phone</small><a href={`tel:${selectedBooking.traveler.phone.replace(/\s+/g, '')}`}>{selectedBooking.traveler.phone}</a></div>
                      </li>
                    ) : null}
                  </ul>
                ) : (
                  <p className="booking-sheet-empty">
                    {selectedBooking.status === 'PENDING' ? 'Contact details are shared once you accept this request.' : 'No contact details were shared.'}
                  </p>
                )}
              </section>

              {selectedBooking.notes ? (
                <section className="booking-sheet-section" aria-labelledby="booking-sheet-notes">
                  <h3 id="booking-sheet-notes">Traveller notes</h3>
                  <p className="booking-sheet-notes">{selectedBooking.notes}</p>
                </section>
              ) : null}

              <p className="booking-sheet-meta"><Icon name="bookings" size={14} />Requested on {formatLongDate(new Date(selectedBooking.createdAt))}</p>
            </div>

            <footer className="booking-sheet-foot">
              <button className="booking-sheet-link" type="button" onClick={() => setSelectedBooking(null)}>Close</button>
              <div className="booking-sheet-actions">
                {selectedBooking.status === 'PENDING' ? (
                  <>
                    <button className="booking-sheet-btn booking-sheet-btn-danger" type="button" disabled={working} onClick={() => changeBookingStatus(selectedBooking, 'DECLINED')}>Decline</button>
                    <button className="booking-sheet-btn booking-sheet-btn-primary" type="button" disabled={working} onClick={() => changeBookingStatus(selectedBooking, 'CONFIRMED')}><Icon name="check" size={16} />Accept request</button>
                  </>
                ) : null}
                {selectedBooking.status === 'CONFIRMED' ? (
                  <>
                    <button className="booking-sheet-btn booking-sheet-btn-danger" type="button" disabled={working} onClick={() => changeBookingStatus(selectedBooking, 'CANCELLED')}>Cancel booking</button>
                    {today && selectedBooking.startDate <= today ? <button className="booking-sheet-btn booking-sheet-btn-primary" type="button" disabled={working} onClick={() => changeBookingStatus(selectedBooking, 'COMPLETED')}><Icon name="check" size={16} />Mark completed</button> : null}
                  </>
                ) : null}
              </div>
            </footer>
          </section>
        </div>
      ) : null}

      {offerModalOpen ? (
        <div className="guide-modal-backdrop" role="presentation" onClick={() => setOfferModalOpen(false)}>
          <section className="guide-modal" role="dialog" aria-modal="true" aria-labelledby="guide-offer-modal-title" onClick={(event) => event.stopPropagation()}>
            <button className="guide-modal-close" type="button" aria-label="Close day rate form" onClick={() => setOfferModalOpen(false)}><Icon name="close" size={19} /></button>
            <p className="guide-panel-eyebrow">Pricing</p>
            <h2 id="guide-offer-modal-title">Set your day rate</h2>
            <p className="guide-modal-intro">This is the price per day shown on your public profile and used to total each booking.</p>
            <form className="guide-offer-form" onSubmit={handleOfferSubmit}>
              <label>Price per day (USD)<input name="price" type="number" min="1" step="1" defaultValue={guide.pricePerDay ?? ''} placeholder="95" required /></label>
              <button className="guide-primary-button" type="submit" disabled={saving}><Icon name="check" size={17} />Save day rate</button>
            </form>
          </section>
        </div>
      ) : null}

      {notice ? <div className="guide-toast" role="status"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><Icon name="close" size={15} /></button></div> : null}
    </ProviderPortalShell>
  );
}
