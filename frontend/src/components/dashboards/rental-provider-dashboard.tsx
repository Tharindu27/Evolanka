'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { getErrorMessage } from '@/lib/api';
import {
  addFleetVehicle,
  fetchRentalActivity,
  removeFleetVehicle,
  replyToRentalReview,
  setRentalBookingStatus,
  updateFleetVehicle,
  type RentalActivity,
  type RentalBooking,
  type RentalBookingStatus,
  type RentalVehicle,
  type VehicleCategory,
  type VehicleInput,
  type VehicleStatus,
} from '@/lib/rentals-api';
import { useMyRentalService } from '@/lib/use-my-rental';

type DashboardSection = 'overview' | 'fleet' | 'operations' | 'financials' | 'risk' | 'settings';
type IconName =
  | 'dashboard'
  | 'fleet'
  | 'operations'
  | 'financials'
  | 'risk'
  | 'settings'
  | 'search'
  | 'notifications'
  | 'add'
  | 'help'
  | 'signout'
  | 'check'
  | 'close'
  | 'arrow'
  | 'clock'
  | 'location'
  | 'trend'
  | 'download'
  | 'chevron'
  | 'filter'
  | 'money'
  | 'save'
  | 'more'
  | 'warning'
  | 'calendar'
  | 'edit'
  | 'eye';

type VehicleDraft = {
  name: string;
  category: VehicleCategory;
  dailyRate: string;
  seats: string;
  transmission: 'Automatic' | 'Manual';
  fuel: string;
  plate: string;
  location: string;
};

const navigation: { id: DashboardSection; label: string; icon: IconName }[] = [
  { id: 'overview', label: 'Dashboard', icon: 'dashboard' },
  { id: 'fleet', label: 'Fleet management', icon: 'fleet' },
  { id: 'operations', label: 'Rental operations', icon: 'operations' },
  { id: 'financials', label: 'Financials', icon: 'financials' },
  { id: 'risk', label: 'Risk & safety', icon: 'risk' },
  { id: 'settings', label: 'Settings', icon: 'settings' },
];

const sectionContent: Record<DashboardSection, { title: string; description: string }> = {
  overview: {
    title: 'Rental partner overview',
    description: 'A snapshot of your fleet, booking requests, and rental activity.',
  },
  fleet: {
    title: 'Fleet management',
    description: 'Review your vehicle availability, daily rates, and maintenance status.',
  },
  operations: {
    title: 'Rental operations',
    description: 'Review booking requests, active rentals, and return alerts.',
  },
  financials: {
    title: 'Financial overview',
    description: 'Track your rental income from confirmed and completed bookings.',
  },
  risk: {
    title: 'Risk & safety',
    description: 'Review fleet readiness signals drawn from your real bookings and reviews.',
  },
  settings: {
    title: 'Provider settings',
    description: 'View the business details registered for your rental service.',
  },
};

const icons: Record<IconName, ReactNode> = {
  dashboard: <><rect x="3" y="3" width="8" height="8" rx="1.5" /><rect x="13" y="3" width="8" height="5" rx="1.5" /><rect x="13" y="10" width="8" height="11" rx="1.5" /><rect x="3" y="13" width="8" height="8" rx="1.5" /></>,
  fleet: <><path d="m5 11 1.5-4h11L19 11" /><path d="M3 11h18v7H3zM6 18v2M18 18v2" /><circle cx="7" cy="14" r=".7" /><circle cx="17" cy="14" r=".7" /></>,
  operations: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M9 4V2h6v2M8 10h8M8 14h8M8 18h4" /></>,
  financials: <><path d="M4 19V5M4 19h17" /><path d="m7 15 4-4 3 2 5-6" /><path d="M16 7h3v3" /></>,
  risk: <><path d="M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11Z" /><path d="m9 12 2 2 4-4" /></>,
  settings: <><path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8Z" /><path d="m19.4 15 .1.1 1.1.9-1.4 2.4-1.4-.5a8 8 0 0 1-1.4.8l-.3 1.5h-2.8l-.3-1.5a8 8 0 0 1-1.4-.8l-1.4.5-1.4-2.4 1.1-.9a7 7 0 0 1 0-1.6l-1.1-.9 1.4-2.4 1.4.5a8 8 0 0 1 1.4-.8l.3-1.5h2.8l.3 1.5a8 8 0 0 1 1.4.8l1.4-.5 1.4 2.4-1.1.9a7 7 0 0 1 0 1.6Z" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  notifications: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4" /></>,
  add: <><path d="M12 5v14M5 12h14" /></>,
  help: <><circle cx="12" cy="12" r="9" /><path d="M9.6 9a2.5 2.5 0 1 1 4.5 1.5c-1.2 1.1-2.1 1.4-2.1 3M12 17h.01" /></>,
  signout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6" /></>,
  check: <path d="m5 12 4 4L19 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  arrow: <><path d="M7 17 17 7M7 7h10v10" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  location: <><path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z" /><circle cx="12" cy="10" r="2.5" /></>,
  trend: <><path d="m3 17 6-6 4 4 8-9" /><path d="M15 6h6v6" /></>,
  download: <><path d="M12 3v12M7 10l5 5 5-5M4 20h16" /></>,
  chevron: <path d="m9 18 6-6-6-6" />,
  filter: <><path d="M4 6h16M7 12h10M10 18h4" /><circle cx="8" cy="6" r="1.5" /><circle cx="15" cy="12" r="1.5" /></>,
  money: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18M8 15h3" /></>,
  save: <><path d="M5 3h12l4 4v14H3V3h2Z" /><path d="M7 3v6h10V3M7 21v-8h10v8" /></>,
  more: <><circle cx="5" cy="12" r="1" /><circle cx="12" cy="12" r="1" /><circle cx="19" cy="12" r="1" /></>,
  warning: <><path d="M12 3 2.8 20h18.4L12 3Z" /><path d="M12 9v4M12 16h.01" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></>,
  edit: <><path d="m15 5 4 4M4 20l4-.8L19 8a2.1 2.1 0 0 0-3-3L5 16l-1 4Z" /></>,
  eye: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
};

const initialVehicleDraft: VehicleDraft = {
  name: '',
  category: 'car',
  dailyRate: '',
  seats: '5',
  transmission: 'Automatic',
  fuel: 'Petrol',
  plate: '',
  location: '',
};

const vehicleStatusLabel: Record<VehicleStatus, string> = {
  AVAILABLE: 'Available',
  ON_RENT: 'On rent',
  MAINTENANCE: 'Maintenance',
};

const bookingStatusLabel: Record<RentalBookingStatus, string> = {
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  DECLINED: 'Declined',
  CANCELLED: 'Cancelled',
  COMPLETED: 'Completed',
};

function pad(value: number) {
  return String(value).padStart(2, '0');
}

function todayKey() {
  const now = new Date();
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

function dateFromKey(key: string) {
  const [year, month, day] = key.split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

function formatDateLabel(key: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' }).format(dateFromKey(key));
}

function formatMonth(month: string) {
  return new Intl.DateTimeFormat('en-US', { month: 'short' }).format(dateFromKey(`${month}-01`));
}

function initialsOf(name: string) {
  return name.split(/\s+/).map((part) => part.charAt(0)).join('').slice(0, 2).toUpperCase();
}

function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

function formatRupees(amount: number) {
  return `Rs. ${amount.toLocaleString('en-LK')}`;
}

function categoryLabel(category: VehicleCategory) {
  const labels: Record<VehicleCategory, string> = {
    car: 'Car',
    motorbike: 'Motorbike',
    suv: 'SUV',
    van: 'Van',
  };
  return labels[category];
}

function fleetStatusClass(status: VehicleStatus) {
  return status.toLowerCase().replace('_', '-');
}

function bookingStatusClass(status: RentalBookingStatus) {
  if (status === 'CONFIRMED' || status === 'COMPLETED') return 'accepted';
  if (status === 'DECLINED' || status === 'CANCELLED') return 'declined';
  return 'pending';
}

function IconButton({
  icon,
  label,
  onClick,
  expanded,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  expanded?: boolean;
}) {
  return (
    <button className="rental-provider-icon-button" type="button" aria-label={label} aria-expanded={expanded} onClick={onClick}>
      <Icon name={icon} size={19} />
    </button>
  );
}

const rentalStatusLabel = {
  ACTIVE: 'Active',
  PENDING: 'Pending approval',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
} as const;

// Shows the provider's real registered rental service above the dashboard.
const REGISTER_RENTAL_HREF = '/provider/verification-main/rental-verification/upload-details';

function RealRentalServiceBanner({ state }: { state: ReturnType<typeof useMyRentalService>['state'] }) {
  const router = useRouter();
  if (state.status === 'loading' || state.status === 'signed-out') return null;

  if (state.status === 'none') {
    return (
      <div className="rental-provider-real-banner">
        <p>
          You have not registered a rental service yet.{' '}
          <Link href={REGISTER_RENTAL_HREF}>Register your rental service</Link> to
          appear on EVOLANKA for travelers.
        </p>
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className="rental-provider-real-banner rental-provider-real-banner-error">
        <p>Could not load your rental service: {state.message}</p>
      </div>
    );
  }

  const { rental, rentals } = state;
  return (
    <div className="rental-provider-real-banner" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <div>
        <strong>{rental.companyName}</strong>
        <span className={`rental-provider-real-banner-status status-${rental.status.toLowerCase()}`}>
          {rentalStatusLabel[rental.status]}
        </span>
        <p>
          Reference {rental.reference} · {rental.city}, {rental.district}
          {rental.status === 'REJECTED' && rental.rejectionReason ? ` · ${rental.rejectionReason}` : ''}
        </p>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
        {rentals.length > 1 ? (
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 600 }}>
            Rental service
            <select
              value={rental.rentalId}
              onChange={(event) => router.push(`/dashboard/rental?rental=${event.target.value}`)}
              style={{ border: '1px solid #dce3f1', borderRadius: 10, padding: '6px 10px', background: '#fff', color: '#001a43', fontWeight: 600 }}
            >
              {rentals.map((item) => (
                <option key={item.rentalId} value={item.rentalId}>
                  {item.companyName} · {item.city}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <Link href={REGISTER_RENTAL_HREF} style={{ fontSize: 13, fontWeight: 700, color: '#a28116', textDecoration: 'underline' }}>
          + Add another rental service
        </Link>
      </div>
    </div>
  );
}

// rentalId picks which of the provider's rental services to manage; without it, the first one opens.
export default function RentalProviderDashboard({ rentalId }: { rentalId?: number }) {
  const { state: myRentalState } = useMyRentalService(rentalId);
  const selectedRentalId = myRentalState.status === 'ready' ? myRentalState.rental.rentalId : null;
  const [section, setSection] = useState<DashboardSection>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [fleetFilter, setFleetFilter] = useState<'all' | VehicleStatus>('all');
  const [requestFilter, setRequestFilter] = useState<'all' | RentalBookingStatus>('all');
  const [activity, setActivity] = useState<RentalActivity | null>(null);
  const [activityError, setActivityError] = useState('');
  const [working, setWorking] = useState(false);
  const [notice, setNotice] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [addVehicleOpen, setAddVehicleOpen] = useState(false);
  const [vehicleDetails, setVehicleDetails] = useState<RentalVehicle | null>(null);
  const [vehicleDraft, setVehicleDraft] = useState(initialVehicleDraft);
  const [replyDrafts, setReplyDrafts] = useState<Record<number, string>>({});
  const [replyOpen, setReplyOpen] = useState<number | null>(null);

  const loadActivity = useCallback(async () => {
    if (selectedRentalId === null) return;
    try {
      setActivity(await fetchRentalActivity(selectedRentalId));
      setActivityError('');
    } catch (error) {
      setActivityError(getErrorMessage(error));
    }
  }, [selectedRentalId]);

  useEffect(() => {
    if (selectedRentalId === null) return;
    // Defer so the state updates happen after the effect has run, not during it.
    const timer = setTimeout(loadActivity, 0);
    return () => clearTimeout(timer);
  }, [selectedRentalId, loadActivity]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(''), 6000);
    return () => clearTimeout(timer);
  }, [notice]);

  const fleet = useMemo(() => activity?.vehicles ?? [], [activity]);
  const bookings = useMemo(() => activity?.bookings ?? [], [activity]);
  const reviews = activity?.reviews ?? [];
  const earnings = activity?.earnings;

  const pendingRequests = bookings.filter((booking) => booking.status === 'PENDING');
  const confirmedBookings = bookings.filter((booking) => booking.status === 'CONFIRMED');
  const overdueBookings = confirmedBookings.filter((booking) => booking.endDate < todayKey());
  const unansweredReviews = reviews.filter((review) => !review.reply);
  const fleetCounts = {
    all: fleet.length,
    available: fleet.filter((vehicle) => vehicle.status === 'AVAILABLE').length,
    onRent: fleet.filter((vehicle) => vehicle.status === 'ON_RENT').length,
    maintenance: fleet.filter((vehicle) => vehicle.status === 'MAINTENANCE').length,
  };
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredFleet = useMemo(
    () =>
      fleet.filter((vehicle) => {
        const matchesStatus = fleetFilter === 'all' || vehicle.status === fleetFilter;
        const matchesQuery = `${vehicle.name} ${vehicle.plate} ${vehicle.location ?? ''}`.toLowerCase().includes(normalizedQuery);
        return matchesStatus && matchesQuery;
      }),
    [fleet, fleetFilter, normalizedQuery],
  );
  const filteredRequests = bookings.filter((booking) => {
    const matchesStatus = requestFilter === 'all' || booking.status === requestFilter;
    const matchesQuery = `${booking.traveler.name} ${booking.vehicle.name} ${booking.reference}`.toLowerCase().includes(normalizedQuery);
    return matchesStatus && matchesQuery;
  });
  const filteredRentals = confirmedBookings.filter((booking) =>
    `${booking.traveler.name} ${booking.pickupLocation ?? ''} ${booking.reference}`.toLowerCase().includes(normalizedQuery),
  );
  const content = sectionContent[section];

  function changeSection(nextSection: DashboardSection) {
    setSection(nextSection);
    setMobileMoreOpen(false);
    setNotificationsOpen(false);
    setSearchQuery('');
  }

  // Every change is saved on the server, which replies with the refreshed activity.
  async function applyChange(change: Promise<RentalActivity>, message: string) {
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

  function applyFleetUpdate(vehicles: RentalVehicle[]) {
    setActivity((current) => (current ? { ...current, vehicles } : current));
  }

  function respondToRequest(booking: RentalBooking, status: 'CONFIRMED' | 'DECLINED') {
    const messages = {
      CONFIRMED: `Booking ${booking.reference} accepted. ${booking.vehicle.name} is now marked on rent.`,
      DECLINED: `Booking ${booking.reference} declined.`,
    };
    void applyChange(setRentalBookingStatus(selectedRentalId ?? 0, booking.id, status), messages[status]);
  }

  function markRentalStatus(booking: RentalBooking, status: 'COMPLETED' | 'CANCELLED') {
    const messages = {
      COMPLETED: `Booking ${booking.reference} marked as completed. ${booking.vehicle.name} is available again.`,
      CANCELLED: `Booking ${booking.reference} cancelled. ${booking.vehicle.name} is available again.`,
    };
    void applyChange(setRentalBookingStatus(selectedRentalId ?? 0, booking.id, status), messages[status]);
  }

  async function toggleMaintenanceStatus(vehicle: RentalVehicle) {
    if (vehicle.status === 'ON_RENT') {
      setNotice('A vehicle that is currently on rent cannot change status.');
      return;
    }

    const nextStatus: VehicleStatus = vehicle.status === 'MAINTENANCE' ? 'AVAILABLE' : 'MAINTENANCE';
    setWorking(true);
    try {
      const vehicles = await updateFleetVehicle(selectedRentalId ?? 0, vehicle.vehicleId, { status: nextStatus });
      applyFleetUpdate(vehicles);
      setVehicleDetails((current) =>
        current && current.vehicleId === vehicle.vehicleId ? vehicles.find((item) => item.vehicleId === vehicle.vehicleId) ?? null : current,
      );
      setNotice(`${vehicle.name} marked ${vehicleStatusLabel[nextStatus].toLowerCase()}.`);
    } catch (error) {
      setNotice(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  async function addVehicle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const dailyRate = Number(vehicleDraft.dailyRate);
    const seats = Number(vehicleDraft.seats);
    if (!vehicleDraft.name.trim() || !vehicleDraft.plate.trim() || !vehicleDraft.fuel.trim() || !(dailyRate > 0) || !(seats > 0)) {
      setNotice('Fill in all required vehicle details.');
      return;
    }

    const input: VehicleInput = {
      name: vehicleDraft.name.trim(),
      category: vehicleDraft.category,
      dailyRate,
      seats,
      transmission: vehicleDraft.transmission,
      fuel: vehicleDraft.fuel.trim(),
      plate: vehicleDraft.plate.trim(),
      location: vehicleDraft.location.trim() || undefined,
    };

    setWorking(true);
    try {
      applyFleetUpdate(await addFleetVehicle(selectedRentalId ?? 0, input));
      setVehicleDraft(initialVehicleDraft);
      setAddVehicleOpen(false);
      setNotice(`${input.name} added to your fleet.`);
    } catch (error) {
      setNotice(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  async function removeVehicle(vehicle: RentalVehicle) {
    setWorking(true);
    try {
      applyFleetUpdate(await removeFleetVehicle(selectedRentalId ?? 0, vehicle.vehicleId));
      setVehicleDetails(null);
      setNotice(`${vehicle.name} removed from your fleet.`);
    } catch (error) {
      setNotice(getErrorMessage(error));
    } finally {
      setWorking(false);
    }
  }

  async function sendReply(reviewId: number) {
    const reply = (replyDrafts[reviewId] ?? '').trim();
    if (!reply) return;
    if (await applyChange(replyToRentalReview(selectedRentalId ?? 0, reviewId, reply), 'Your reply is now public.')) setReplyOpen(null);
  }

  function renderVehicleThumb(vehicle: Pick<RentalVehicle, 'imageUrl'>) {
    if (!vehicle.imageUrl) {
      return <span className="rental-provider-vehicle-placeholder"><Icon name="fleet" size={22} /></span>;
    }

    return <Image src={vehicle.imageUrl} alt="" width={72} height={52} unoptimized className="rental-provider-vehicle-thumb" />;
  }

  function renderStatus(status: VehicleStatus) {
    return <span className={`rental-provider-status rental-provider-status-${fleetStatusClass(status)}`}>{vehicleStatusLabel[status]}</span>;
  }

  function renderRequestStatus(status: RentalBookingStatus) {
    return <span className={`rental-provider-status rental-provider-request-${bookingStatusClass(status)}`}>{bookingStatusLabel[status]}</span>;
  }

  function renderRequestCard(booking: RentalBooking) {
    return (
      <article className="rental-provider-request-card" key={booking.id}>
        <div className="rental-provider-request-top">
          <span className="rental-provider-avatar">{initialsOf(booking.traveler.name)}</span>
          <div className="rental-provider-request-renter">
            <strong>{booking.traveler.name}</strong>
            <span>{booking.traveler.country} · {booking.reference}</span>
          </div>
          <div className="rental-provider-request-amount">
            <strong>{booking.totalAmount !== null ? formatRupees(booking.totalAmount) : 'Price pending'}</strong>
            <span>{booking.days} day{booking.days === 1 ? '' : 's'}</span>
          </div>
        </div>
        <div className="rental-provider-request-vehicle">
          <Icon name="fleet" size={16} />
          <span>{booking.vehicle.name}</span>
          <span className="rental-provider-request-date">
            {formatDateLabel(booking.startDate)}{booking.pickupLocation ? ` · ${booking.pickupLocation}` : ''}
          </span>
        </div>
        <div className="rental-provider-request-actions">
          {booking.status === 'PENDING' ? (
            <>
              <button className="rental-provider-button rental-provider-button-primary" type="button" disabled={working} onClick={() => respondToRequest(booking, 'CONFIRMED')}>
                <Icon name="check" size={15} />Accept request
              </button>
              <button className="rental-provider-button rental-provider-button-danger" type="button" disabled={working} onClick={() => respondToRequest(booking, 'DECLINED')}>
                <Icon name="close" size={15} />Decline
              </button>
            </>
          ) : (
            renderRequestStatus(booking.status)
          )}
        </div>
      </article>
    );
  }

  function renderOverview() {
    const stats = [
      { title: 'Fleet vehicles', value: String(fleetCounts.all), detail: 'In your fleet', icon: 'fleet' as const, tone: 'blue' },
      { title: 'Available', value: String(fleetCounts.available), detail: 'Ready to rent', icon: 'check' as const, tone: 'green' },
      { title: 'On rent', value: String(fleetCounts.onRent), detail: 'Active agreements', icon: 'operations' as const, tone: 'gold' },
      { title: 'Pending requests', value: String(pendingRequests.length), detail: 'Need a response', icon: 'calendar' as const, tone: 'orange' },
    ];

    return (
      <>
        <div className="rental-provider-stat-grid">
          {stats.map((stat) => (
            <article className="rental-provider-stat-card" key={stat.title}>
              <div className="rental-provider-stat-heading">
                <span className={`rental-provider-stat-icon rental-provider-stat-icon-${stat.tone}`}><Icon name={stat.icon} size={19} /></span>
                <span>{stat.title}</span>
              </div>
              <strong>{stat.value}</strong>
              <small>{stat.detail}</small>
            </article>
          ))}
        </div>

        <div className="rental-provider-overview-grid">
          <section className="rental-provider-panel">
            <div className="rental-provider-panel-heading">
              <div><p className="rental-provider-eyebrow">Needs attention</p><h2>New booking requests</h2></div>
              <button className="rental-provider-text-button" type="button" onClick={() => changeSection('operations')}>
                Review all <Icon name="chevron" size={15} />
              </button>
            </div>
            <div className="rental-provider-request-list">
              {pendingRequests.length > 0
                ? pendingRequests.slice(0, 2).map(renderRequestCard)
                : <div className="rental-provider-empty">No booking requests are waiting for review.</div>}
            </div>
          </section>

          <aside className="rental-provider-overview-aside">
            <section className="rental-provider-panel rental-provider-utilization-card">
              <div className="rental-provider-panel-heading">
                <div><p className="rental-provider-eyebrow">Fleet snapshot</p><h2>Availability</h2></div>
                <button className="rental-provider-icon-button" type="button" aria-label="Open fleet management" onClick={() => changeSection('fleet')}><Icon name="arrow" size={17} /></button>
              </div>
              <div className="rental-provider-utilization-value"><strong>{fleetCounts.all ? Math.round((fleetCounts.onRent / fleetCounts.all) * 100) : 0}%</strong><span>Fleet utilization</span></div>
              <div className="rental-provider-progress"><span style={{ width: `${fleetCounts.all ? (fleetCounts.onRent / fleetCounts.all) * 100 : 0}%` }} /></div>
              <div className="rental-provider-utilization-legend">
                <span><i className="rental-provider-dot rental-provider-dot-available" />Available <b>{fleetCounts.available}</b></span>
                <span><i className="rental-provider-dot rental-provider-dot-rented" />On rent <b>{fleetCounts.onRent}</b></span>
                <span><i className="rental-provider-dot rental-provider-dot-service" />Service <b>{fleetCounts.maintenance}</b></span>
              </div>
            </section>
            <section className="rental-provider-panel rental-provider-quick-actions">
              <p className="rental-provider-eyebrow">Shortcuts</p>
              <button type="button" onClick={() => { changeSection('fleet'); setAddVehicleOpen(true); }}>
                <span><Icon name="add" size={17} />Add vehicle</span><Icon name="chevron" size={15} />
              </button>
              <button type="button" onClick={() => changeSection('financials')}>
                <span><Icon name="financials" size={17} />Review finances</span><Icon name="chevron" size={15} />
              </button>
            </section>
          </aside>
        </div>
        <section className="rental-provider-panel rental-provider-recent-panel">
          <div className="rental-provider-panel-heading">
            <div><p className="rental-provider-eyebrow">Active agreements</p><h2>Current rentals</h2></div>
            <button className="rental-provider-text-button" type="button" onClick={() => changeSection('operations')}>Open operations <Icon name="chevron" size={15} /></button>
          </div>
          {renderActiveRentalsTable(confirmedBookings.slice(0, 3))}
        </section>
      </>
    );
  }

  function renderFleet() {
    return (
      <>
        <div className="rental-provider-stat-grid rental-provider-stat-grid-compact">
          <article className="rental-provider-stat-card"><div className="rental-provider-stat-heading"><span className="rental-provider-stat-icon rental-provider-stat-icon-blue"><Icon name="fleet" /></span><span>Vehicles</span></div><strong>{fleetCounts.all}</strong><small>Your fleet inventory</small></article>
          <article className="rental-provider-stat-card"><div className="rental-provider-stat-heading"><span className="rental-provider-stat-icon rental-provider-stat-icon-green"><Icon name="check" /></span><span>Available</span></div><strong>{fleetCounts.available}</strong><small>Ready to rent now</small></article>
          <article className="rental-provider-stat-card"><div className="rental-provider-stat-heading"><span className="rental-provider-stat-icon rental-provider-stat-icon-gold"><Icon name="operations" /></span><span>On rent</span></div><strong>{fleetCounts.onRent}</strong><small>Active agreements</small></article>
          <article className="rental-provider-stat-card"><div className="rental-provider-stat-heading"><span className="rental-provider-stat-icon rental-provider-stat-icon-red"><Icon name="warning" /></span><span>Maintenance</span></div><strong>{fleetCounts.maintenance}</strong><small>Currently unavailable</small></article>
        </div>

        <section className="rental-provider-panel rental-provider-fleet-panel">
          <div className="rental-provider-panel-heading rental-provider-fleet-heading">
            <div><p className="rental-provider-eyebrow">Your inventory</p><h2>Fleet availability tracker</h2></div>
            <div className="rental-provider-fleet-tools">
              <label>
                <span className="rental-provider-visually-hidden">Filter fleet by status</span>
                <select value={fleetFilter} onChange={(event) => setFleetFilter(event.target.value as 'all' | VehicleStatus)}>
                  <option value="all">All statuses</option>
                  <option value="AVAILABLE">Available</option>
                  <option value="ON_RENT">On rent</option>
                  <option value="MAINTENANCE">Maintenance</option>
                </select>
              </label>
              <button className="rental-provider-button rental-provider-button-secondary" type="button" onClick={() => setAddVehicleOpen(true)}>
                <Icon name="add" size={16} />Add vehicle
              </button>
            </div>
          </div>
          <div className="rental-provider-table-scroll">
            <table className="rental-provider-table rental-provider-fleet-table">
              <thead><tr><th>Vehicle</th><th>Status</th><th>Location</th><th>Daily rate</th><th><span className="rental-provider-visually-hidden">Actions</span></th></tr></thead>
              <tbody>
                {filteredFleet.map((vehicle) => (
                  <tr key={vehicle.vehicleId}>
                    <td>
                      <div className="rental-provider-vehicle-cell">
                        {renderVehicleThumb(vehicle)}
                        <span><strong>{vehicle.name}</strong><small>{vehicle.plate} · {categoryLabel(vehicle.category)}</small></span>
                      </div>
                    </td>
                    <td>{renderStatus(vehicle.status)}</td>
                    <td><span className="rental-provider-table-main">{vehicle.location ?? 'Not set'}</span><small className="rental-provider-table-secondary">{vehicle.seats} seats · {vehicle.transmission}</small></td>
                    <td><strong>{formatRupees(vehicle.dailyRate)}</strong><small className="rental-provider-table-secondary">per day</small></td>
                    <td>
                      <div className="rental-provider-row-actions">
                        <button className="rental-provider-icon-button" type="button" aria-label={`View ${vehicle.name} details`} onClick={() => setVehicleDetails(vehicle)}><Icon name="eye" size={17} /></button>
                        <button
                          className="rental-provider-icon-button"
                          type="button"
                          aria-label={vehicle.status === 'MAINTENANCE' ? `Mark ${vehicle.name} available` : `Mark ${vehicle.name} for maintenance`}
                          disabled={vehicle.status === 'ON_RENT' || working}
                          onClick={() => void toggleMaintenanceStatus(vehicle)}
                        >
                          <Icon name={vehicle.status === 'MAINTENANCE' ? 'check' : 'settings'} size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {filteredFleet.length === 0 ? <tr><td className="rental-provider-empty-cell" colSpan={5}>No vehicles match your search and status filters.</td></tr> : null}
              </tbody>
            </table>
          </div>
          <div className="rental-provider-table-footer">
            <span>Showing {filteredFleet.length} of {fleet.length} vehicles</span>
            <span>Vehicle status updates automatically when a booking is accepted, completed, or cancelled.</span>
          </div>
        </section>
        <div className="rental-provider-fleet-health">
          <section className="rental-provider-panel">
            <p className="rental-provider-eyebrow">Service readiness</p>
            <h2>Fleet health pulse</h2>
            <div className="rental-provider-health-item"><div><span>Maintenance status</span><strong>{Math.max(fleetCounts.all - fleetCounts.maintenance, 0)} / {fleetCounts.all} vehicles ready</strong></div><div className="rental-provider-progress"><span style={{ width: `${fleetCounts.all ? ((fleetCounts.all - fleetCounts.maintenance) / fleetCounts.all) * 100 : 0}%` }} /></div></div>
            <div className="rental-provider-insight"><Icon name="warning" size={18} /><p><strong>Service tip</strong><span>Mark a vehicle for maintenance from the table above when it is due for service; switch it back to make it bookable again.</span></p></div>
          </section>
          <section className="rental-provider-panel rental-provider-fleet-location">
            <p className="rental-provider-eyebrow">Pickup locations</p>
            <h2>Regional distribution</h2>
            <div><Icon name="location" size={18} /><span>Colombo 07</span><strong>{fleet.filter((vehicle) => (vehicle.location ?? '').includes('Colombo')).length}</strong></div>
            <div><Icon name="location" size={18} /><span>Airport / Negombo</span><strong>{fleet.filter((vehicle) => /airport|negombo/i.test(vehicle.location ?? '')).length}</strong></div>
            <p>GPS positioning and live vehicle tracking are not connected.</p>
          </section>
        </div>
      </>
    );
  }

  function renderOperations() {
    return (
      <>
        <section className="rental-provider-panel rental-provider-alert-panel">
          <div className="rental-provider-panel-heading">
            <div className="rental-provider-alert-title"><span><Icon name="warning" size={20} /></span><div><p className="rental-provider-eyebrow">Return alerts</p><h2>Overdue return review</h2></div></div>
            <span className="rental-provider-alert-count">{overdueBookings.length} ALERT{overdueBookings.length === 1 ? '' : 'S'}</span>
          </div>
          <div className="rental-provider-alert-grid">
            {overdueBookings.map((booking) => (
              <article className="rental-provider-alert-card" key={booking.id}>
                <span className="rental-provider-alert-car"><Icon name="fleet" size={21} /></span>
                <div><strong>{booking.vehicle.name}</strong><span>Return was due {formatDateLabel(booking.endDate)}</span><small>{booking.traveler.name} · {booking.pickupLocation ?? 'Pickup location not set'}</small></div>
                <button className="rental-provider-icon-button" type="button" aria-label={`Mark ${booking.vehicle.name} returned`} disabled={working} onClick={() => markRentalStatus(booking, 'COMPLETED')}><Icon name="check" size={16} /></button>
              </article>
            ))}
            {overdueBookings.length === 0 ? <div className="rental-provider-empty">No rentals are overdue for return.</div> : null}
          </div>
        </section>

        <div className="rental-provider-operations-grid">
          <section className="rental-provider-panel rental-provider-requests-panel">
            <div className="rental-provider-panel-heading">
              <div><p className="rental-provider-eyebrow">Renter requests</p><h2>Booking requests</h2></div>
              <span className="rental-provider-count-pill">{pendingRequests.length} pending</span>
            </div>
            <div className="rental-provider-request-toolbar">
              <label>
                <span className="rental-provider-visually-hidden">Filter booking requests</span>
                <select value={requestFilter} onChange={(event) => setRequestFilter(event.target.value as 'all' | RentalBookingStatus)}>
                  <option value="all">All requests</option>
                  <option value="PENDING">Pending</option>
                  <option value="CONFIRMED">Confirmed</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="DECLINED">Declined</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </label>
            </div>
            <div className="rental-provider-request-list">
              {filteredRequests.length > 0
                ? filteredRequests.map(renderRequestCard)
                : <div className="rental-provider-empty">No booking requests match these filters.</div>}
            </div>
          </section>
          <section className="rental-provider-panel rental-provider-active-panel">
            <div className="rental-provider-panel-heading">
              <div><p className="rental-provider-eyebrow">Current agreements</p><h2>Active rentals</h2></div>
              <span className="rental-provider-tracking-chip"><span />No live GPS tracking</span>
            </div>
            {renderActiveRentalsTable(filteredRentals)}
          </section>
        </div>
      </>
    );
  }

  function renderActiveRentalsTable(rentals: RentalBooking[]) {
    const today = todayKey();
    return (
      <div className="rental-provider-table-scroll">
        <table className="rental-provider-table rental-provider-active-table">
          <thead><tr><th>Vehicle</th><th>Renter</th><th>Status</th><th>Return due</th><th>Location</th><th><span className="rental-provider-visually-hidden">Actions</span></th></tr></thead>
          <tbody>
            {rentals.map((booking) => {
              const overdue = booking.endDate < today;
              const fullVehicle = fleet.find((item) => item.vehicleId === booking.vehicle.id);
              return (
                <tr key={booking.id}>
                  <td><div className="rental-provider-vehicle-cell">{renderVehicleThumb(fullVehicle ?? { imageUrl: null })}<span><strong>{booking.vehicle.name}</strong><small>{booking.vehicle.plate} · {booking.reference}</small></span></div></td>
                  <td>{booking.traveler.name}</td>
                  <td><span className={`rental-provider-status ${overdue ? 'rental-provider-status-overdue' : 'rental-provider-status-on-rent'}`}>{overdue ? 'Return overdue' : 'On rent'}</span></td>
                  <td>{formatDateLabel(booking.endDate)}</td>
                  <td>{booking.pickupLocation ?? '—'}</td>
                  <td>
                    <div className="rental-provider-row-actions">
                      <button className="rental-provider-icon-button" type="button" aria-label={`Mark ${booking.vehicle.name} returned`} disabled={working} onClick={() => markRentalStatus(booking, 'COMPLETED')}><Icon name="check" size={16} /></button>
                      <button className="rental-provider-icon-button" type="button" aria-label={`Cancel ${booking.reference}`} disabled={working} onClick={() => markRentalStatus(booking, 'CANCELLED')}><Icon name="close" size={16} /></button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {rentals.length === 0 ? <tr><td className="rental-provider-empty-cell" colSpan={6}>No active rentals match your search.</td></tr> : null}
          </tbody>
        </table>
      </div>
    );
  }

  function renderFinancials() {
    const monthly = earnings?.monthly ?? [];
    const maxMonthly = Math.max(1, ...monthly.map((entry) => entry.total));

    return (
      <>
        <div className="rental-provider-financial-summary">
          <article className="rental-provider-financial-total">
            <span><Icon name="financials" size={20} />This month&apos;s income</span>
            <strong>{formatRupees(earnings?.thisMonth ?? 0)}</strong>
            <small>
              {earnings?.changePercent === null || earnings?.changePercent === undefined
                ? 'No prior month to compare yet'
                : `${earnings.changePercent >= 0 ? '+' : ''}${earnings.changePercent}% vs last month`}
            </small>
          </article>
          <article className="rental-provider-financial-stat"><span>Last month</span><strong>{formatRupees(earnings?.lastMonth ?? 0)}</strong><small>Confirmed &amp; completed rentals</small></article>
          <article className="rental-provider-financial-stat"><span>Completed rentals</span><strong>{earnings?.completedRentals ?? 0}</strong><small>All-time total</small></article>
          <article className="rental-provider-financial-stat"><span>Upcoming income</span><strong>{formatRupees(earnings?.upcomingTotal ?? 0)}</strong><small>From confirmed bookings</small></article>
        </div>

        <div className="rental-provider-financial-grid">
          <section className="rental-provider-panel rental-provider-revenue-panel">
            <div className="rental-provider-panel-heading rental-provider-revenue-heading">
              <div><p className="rental-provider-eyebrow">Last 8 months</p><h2>Rental income analytics</h2><p>Income from confirmed and completed rentals, by start month</p></div>
            </div>
            <div className="rental-provider-chart" role="img" aria-label="Monthly rental income chart">
              <div className="rental-provider-chart-y-labels"><span>High</span><span>Mid</span><span>Low</span></div>
              <div className="rental-provider-chart-grid">
                {[0, 1, 2].map((line) => <i key={line} />)}
                <div className="rental-provider-chart-bars">
                  {monthly.map((entry) => (
                    <div className="rental-provider-chart-column" key={entry.month}>
                      <span style={{ height: `${Math.round((entry.total / maxMonthly) * 100)}%` }} />
                      <small>{formatMonth(entry.month)}</small>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          <section className="rental-provider-panel rental-provider-deposits-panel">
            <div className="rental-provider-panel-heading"><div><p className="rental-provider-eyebrow">Total paid out</p><h2>Completed rental income</h2></div><Icon name="money" size={21} /></div>
            <p className="rental-provider-deposit-caption">Total income from completed rentals</p>
            <strong className="rental-provider-deposit-total">{formatRupees(earnings?.paidTotal ?? 0)}</strong>
            <div className="rental-provider-deposit-breakdown"><span>Confirmed bookings <b>{confirmedBookings.length}</b></span><span>Pending requests <b>{pendingRequests.length}</b></span></div>
          </section>
        </div>

        <section className="rental-provider-insight">
          <span className="rental-provider-insight-icon"><Icon name="risk" size={20} /></span>
          <div>
            <p className="rental-provider-eyebrow">Heads up</p>
            <h2>Payments are not processed in-app</h2>
            <p>EVOLANKA does not yet process payments or payouts. The income figures above are calculated from your confirmed and completed bookings only.</p>
          </div>
        </section>
      </>
    );
  }

  function renderReviewsList() {
    if (reviews.length === 0) return <div className="rental-provider-empty">No traveler reviews yet.</div>;

    return (
      <div className="rental-provider-request-list">
        {reviews.map((review) => (
          <article className="rental-provider-request-card" key={review.id}>
            <div className="rental-provider-request-top">
              <span className="rental-provider-avatar">{initialsOf(review.traveler)}</span>
              <div className="rental-provider-request-renter">
                <strong>{review.traveler}</strong>
                <span>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)} · {review.reference}</span>
              </div>
            </div>
            <p>{review.comment}</p>
            {review.reply ? (
              <p className="rental-provider-panel-note">Your reply: {review.reply}</p>
            ) : replyOpen === review.id ? (
              <div className="rental-provider-request-actions">
                <input
                  value={replyDrafts[review.id] ?? ''}
                  onChange={(event) => setReplyDrafts((current) => ({ ...current, [review.id]: event.target.value }))}
                  placeholder="Write a reply…"
                />
                <button className="rental-provider-button rental-provider-button-primary" type="button" disabled={working} onClick={() => void sendReply(review.id)}>Send reply</button>
              </div>
            ) : (
              <button className="rental-provider-text-button" type="button" onClick={() => setReplyOpen(review.id)}>Reply</button>
            )}
          </article>
        ))}
      </div>
    );
  }

  function renderRisk() {
    const maintenanceVehicles = fleet.filter((vehicle) => vehicle.status === 'MAINTENANCE');

    return (
      <>
        <section className="rental-provider-risk-banner">
          <span><Icon name="risk" size={22} /></span>
          <div>
            <p className="rental-provider-eyebrow">Fleet health</p>
            <h2>Readiness at a glance</h2>
            <p>Vehicle GPS tracking, insurance verification, and payment risk services are not available yet; the signals below come from your real fleet and booking data.</p>
          </div>
        </section>
        <div className="rental-provider-risk-stats">
          <article className="rental-provider-panel"><span>Overdue returns</span><strong>{overdueBookings.length}</strong><small>Confirmed rentals past their return date.</small></article>
          <article className="rental-provider-panel"><span>Vehicles in maintenance</span><strong>{maintenanceVehicles.length}</strong><small>Marked unavailable from the fleet page.</small></article>
          <article className="rental-provider-panel"><span>Reviews needing a reply</span><strong>{unansweredReviews.length}</strong><small>Traveler reviews without a response yet.</small></article>
        </div>
        <div className="rental-provider-risk-layout">
          <section className="rental-provider-panel">
            <div className="rental-provider-panel-heading"><div><p className="rental-provider-eyebrow">Traveler feedback</p><h2>Reviews</h2></div><span className="rental-provider-count-pill">{reviews.length} total</span></div>
            {renderReviewsList()}
          </section>
          <section className="rental-provider-panel rental-provider-risk-checklist">
            <p className="rental-provider-eyebrow">Fleet safeguards</p>
            <h2>Readiness checklist</h2>
            <div><Icon name={overdueBookings.length === 0 ? 'check' : 'warning'} size={16} /><span>Overdue returns reviewed</span><b>{overdueBookings.length === 0 ? 'All clear' : `${overdueBookings.length} to review`}</b></div>
            <div><Icon name="warning" size={16} /><span>Insurance status integration</span><b>Not connected</b></div>
            <div><Icon name="warning" size={16} /><span>GPS and return alerts</span><b>Not connected</b></div>
            <div><Icon name="warning" size={16} /><span>Payment risk signals</span><b>Not connected</b></div>
          </section>
        </div>
      </>
    );
  }

  function renderSettings() {
    if (myRentalState.status !== 'ready') {
      return (
        <div className="rental-provider-empty">
          {myRentalState.status === 'none'
            ? 'Register your rental service to see your business profile here.'
            : 'Your business profile will appear here once it has loaded.'}
        </div>
      );
    }

    const { rental } = myRentalState;
    return (
      <div className="rental-provider-settings-grid">
        <section className="rental-provider-panel rental-provider-settings-panel">
          <div className="rental-provider-panel-heading">
            <div><p className="rental-provider-eyebrow">Business profile</p><h2>Provider details</h2></div>
            <span className={`rental-provider-real-banner-status status-${rental.status.toLowerCase()}`}>{rentalStatusLabel[rental.status]}</span>
          </div>
          <div className="rental-provider-vehicle-modal-details">
            <span>Business name <b>{rental.companyName}</b></span>
            <span>Reference <b>{rental.reference}</b></span>
            <span>Contact email <b>{rental.email}</b></span>
            <span>Mobile <b>{rental.mobile}</b></span>
            <span>Location <b>{rental.city}, {rental.district}, {rental.province}</b></span>
            <span>SLTDA registration <b>{rental.sltdaRegNumber || 'Not provided'}</b></span>
          </div>
          <p className="rental-provider-panel-note">
            To update these details, contact EVOLANKA support — editing your registered business profile isn&apos;t available from this dashboard yet.
          </p>
        </section>
        <div className="rental-provider-settings-aside">
          <section className="rental-provider-settings-safety">
            <Icon name="risk" size={20} />
            <div>
              <strong>Account status</strong>
              <p>
                {rental.status === 'REJECTED' && rental.rejectionReason
                  ? rental.rejectionReason
                  : 'Your dashboard above reflects live bookings and fleet data from the EVOLANKA database.'}
              </p>
            </div>
          </section>
        </div>
      </div>
    );
  }

  function renderActiveSection() {
    switch (section) {
      case 'overview':
        return renderOverview();
      case 'fleet':
        return renderFleet();
      case 'operations':
        return renderOperations();
      case 'financials':
        return renderFinancials();
      case 'risk':
        return renderRisk();
      case 'settings':
        return renderSettings();
    }
  }

  const primaryMobileNavigation = navigation.slice(0, 4);
  const secondaryMobileNavigation = navigation.slice(4);
  const providerName = myRentalState.status === 'ready' ? myRentalState.rental.companyName : 'Rental partner';
  const providerLogo = myRentalState.status === 'ready' ? myRentalState.rental.logoUrl : null;

  return (
    <div className="rental-provider-app">
      <aside className="rental-provider-sidebar">
        <Link className="rental-provider-brand" href="/" aria-label="EVOLANKA home">
          <span className="rental-provider-brand-mark">E</span>
          <span><strong>EVOLANKA</strong><small>Rental partner hub</small></span>
        </Link>
        <nav className="rental-provider-sidebar-nav" aria-label="Rental provider dashboard">
          <span className="rental-provider-nav-label">WORKSPACE</span>
          {navigation.map((item) => (
            <button
              key={item.id}
              className={`rental-provider-nav-item${section === item.id ? ' is-active' : ''}`}
              type="button"
              aria-current={section === item.id ? 'page' : undefined}
              onClick={() => changeSection(item.id)}
            >
              <Icon name={item.icon} size={18} />
              <span>{item.label}</span>
              {item.id === 'operations' && pendingRequests.length > 0 ? <small>{pendingRequests.length}</small> : null}
            </button>
          ))}
        </nav>
        <div className="rental-provider-sidebar-footer">
          <button className="rental-provider-sidebar-link" type="button" onClick={() => setNotice('Provider support is not available yet.')}><Icon name="help" size={17} />Support</button>
          <Link className="rental-provider-sidebar-link" href="/provider/login"><Icon name="signout" size={17} />Back to provider sign in</Link>
        </div>
      </aside>

      <div className="rental-provider-main">
        <header className="rental-provider-header">
          <div className="rental-provider-header-title"><strong>Rental partner hub</strong><small>Manage your fleet and bookings</small></div>
          <div className="rental-provider-header-actions">
            <div className={`rental-provider-search-toggle${searchOpen || searchQuery ? ' is-open' : ''}`}>
              {searchOpen || searchQuery ? (
                <input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onBlur={() => setSearchOpen(false)} placeholder="Search…" aria-label="Search fleet and requests" />
              ) : null}
              <IconButton icon="search" label="Search fleet and requests" onClick={() => setSearchOpen((open) => !open)} />
            </div>
            <div className="rental-provider-notification-wrap">
              <IconButton icon="notifications" label="Show notifications" expanded={notificationsOpen} onClick={() => setNotificationsOpen((open) => !open)} />
              {notificationsOpen ? (
                <div className="rental-provider-notification-popover">
                  <strong>Alerts</strong>
                  <p>{pendingRequests.length} booking requests are waiting for review.</p>
                  <button type="button" onClick={() => changeSection('operations')}>Open rental operations <Icon name="chevron" size={14} /></button>
                </div>
              ) : null}
            </div>
            <div className="rental-provider-header-account">
              {providerLogo ? (
                <Image src={providerLogo} alt="" width={38} height={38} unoptimized style={{ borderRadius: '50%', objectFit: 'cover' }} />
              ) : (
                <span
                  aria-hidden="true"
                  style={{ display: 'inline-grid', placeItems: 'center', width: 38, height: 38, borderRadius: '50%', background: '#e4eaf4', color: '#001a43', fontWeight: 800 }}
                >
                  {providerName.charAt(0).toUpperCase()}
                </span>
              )}
              <span><strong>{providerName}</strong><small>Rental partner account</small></span>
            </div>
          </div>
        </header>

        <RealRentalServiceBanner state={myRentalState} />
        {activityError ? (
          <div className="rental-provider-real-banner rental-provider-real-banner-error"><p>Could not load your rental activity: {activityError}</p></div>
        ) : null}

        <main className="rental-provider-content">
          <div className="rental-provider-page-heading">
            <div><p className="rental-provider-page-eyebrow">RENTAL SERVICE PROVIDER</p><h1>{content.title}</h1><p>{content.description}</p></div>
            {section === 'fleet' ? (
              <button className="rental-provider-button rental-provider-button-primary" type="button" onClick={() => setAddVehicleOpen(true)}><Icon name="add" size={17} />Add vehicle</button>
            ) : null}
          </div>

          <div className="rental-provider-section-content">{renderActiveSection()}</div>
        </main>
      </div>

      <nav className="rental-provider-mobile-nav" aria-label="Mobile rental dashboard">
        {primaryMobileNavigation.map((item) => (
          <button className={section === item.id ? 'is-active' : ''} key={item.id} type="button" aria-current={section === item.id ? 'page' : undefined} onClick={() => changeSection(item.id)}>
            <Icon name={item.icon} size={18} /><span>{item.label === 'Rental operations' ? 'Operations' : item.label === 'Fleet management' ? 'Fleet' : item.label === 'Financials' ? 'Finance' : item.label}</span>
          </button>
        ))}
        <button className={secondaryMobileNavigation.some((item) => item.id === section) ? 'is-active' : ''} type="button" aria-expanded={mobileMoreOpen} onClick={() => setMobileMoreOpen((open) => !open)}>
          <Icon name="more" size={18} /><span>More</span>
        </button>
      </nav>
      {mobileMoreOpen ? (
        <div className="rental-provider-mobile-more" role="menu">
          {secondaryMobileNavigation.map((item) => (
            <button key={item.id} type="button" role="menuitem" onClick={() => changeSection(item.id)}><Icon name={item.icon} size={17} />{item.label}</button>
          ))}
        </div>
      ) : null}

      {addVehicleOpen ? (
        <div className="rental-provider-modal-backdrop" role="presentation" onClick={() => setAddVehicleOpen(false)}>
          <section className="rental-provider-modal" role="dialog" aria-modal="true" aria-labelledby="rental-provider-add-title" onClick={(event) => event.stopPropagation()}>
            <button className="rental-provider-modal-close" type="button" aria-label="Close add vehicle form" onClick={() => setAddVehicleOpen(false)}><Icon name="close" size={18} /></button>
            <p className="rental-provider-eyebrow">Fleet management</p>
            <h2 id="rental-provider-add-title">Add a fleet vehicle</h2>
            <p>This vehicle is added to your real fleet, and can be booked by travelers once it is available.</p>
            <form className="rental-provider-modal-form" onSubmit={(event) => void addVehicle(event)}>
              <label>Vehicle name<input value={vehicleDraft.name} onChange={(event) => setVehicleDraft((current) => ({ ...current, name: event.target.value }))} placeholder="e.g. Toyota Corolla" required /></label>
              <div className="rental-provider-modal-form-row">
                <label>Category<select value={vehicleDraft.category} onChange={(event) => setVehicleDraft((current) => ({ ...current, category: event.target.value as VehicleCategory }))}><option value="car">Car</option><option value="suv">SUV</option><option value="motorbike">Motorbike</option><option value="van">Van</option></select></label>
                <label>Transmission<select value={vehicleDraft.transmission} onChange={(event) => setVehicleDraft((current) => ({ ...current, transmission: event.target.value as 'Automatic' | 'Manual' }))}><option value="Automatic">Automatic</option><option value="Manual">Manual</option></select></label>
              </div>
              <div className="rental-provider-modal-form-row">
                <label>Daily rate (LKR)<input type="number" min="1" step="1" value={vehicleDraft.dailyRate} onChange={(event) => setVehicleDraft((current) => ({ ...current, dailyRate: event.target.value }))} required /></label>
                <label>Seats<input type="number" min="1" max="50" step="1" value={vehicleDraft.seats} onChange={(event) => setVehicleDraft((current) => ({ ...current, seats: event.target.value }))} required /></label>
              </div>
              <div className="rental-provider-modal-form-row">
                <label>Fuel type<input value={vehicleDraft.fuel} onChange={(event) => setVehicleDraft((current) => ({ ...current, fuel: event.target.value }))} placeholder="Petrol" required /></label>
                <label>Registration / plate<input value={vehicleDraft.plate} onChange={(event) => setVehicleDraft((current) => ({ ...current, plate: event.target.value }))} placeholder="e.g. WP CAB-1234" required /></label>
              </div>
              <label>Pickup location<input value={vehicleDraft.location} onChange={(event) => setVehicleDraft((current) => ({ ...current, location: event.target.value }))} placeholder="e.g. Colombo 07" /></label>
              <button className="rental-provider-button rental-provider-button-primary" type="submit" disabled={working}><Icon name="add" size={16} />{working ? 'Adding…' : 'Add to fleet'}</button>
            </form>
          </section>
        </div>
      ) : null}

      {vehicleDetails ? (
        <div className="rental-provider-modal-backdrop" role="presentation" onClick={() => setVehicleDetails(null)}>
          <section className="rental-provider-modal rental-provider-vehicle-modal" role="dialog" aria-modal="true" aria-labelledby="rental-provider-vehicle-title" onClick={(event) => event.stopPropagation()}>
            <button className="rental-provider-modal-close" type="button" aria-label="Close vehicle details" onClick={() => setVehicleDetails(null)}><Icon name="close" size={18} /></button>
            <div className="rental-provider-vehicle-modal-image">{renderVehicleThumb(vehicleDetails)}</div>
            <p className="rental-provider-eyebrow">Fleet record · {vehicleDetails.plate}</p>
            <h2 id="rental-provider-vehicle-title">{vehicleDetails.name}</h2>
            <div className="rental-provider-vehicle-modal-details">
              <span>Category <b>{categoryLabel(vehicleDetails.category)}</b></span>
              <span>Status <b>{vehicleStatusLabel[vehicleDetails.status]}</b></span>
              <span>Daily rate <b>{formatRupees(vehicleDetails.dailyRate)}</b></span>
              <span>Seats <b>{vehicleDetails.seats}</b></span>
              <span>Transmission <b>{vehicleDetails.transmission}</b></span>
              <span>Fuel <b>{vehicleDetails.fuel}</b></span>
              <span>Location <b>{vehicleDetails.location ?? 'Not set'}</b></span>
            </div>
            <div className="rental-provider-request-actions">
              <button
                className="rental-provider-button rental-provider-button-secondary"
                type="button"
                disabled={working || vehicleDetails.status === 'ON_RENT'}
                onClick={() => void toggleMaintenanceStatus(vehicleDetails)}
              >
                <Icon name={vehicleDetails.status === 'MAINTENANCE' ? 'check' : 'settings'} size={15} />
                {vehicleDetails.status === 'MAINTENANCE' ? 'Mark available' : 'Mark for maintenance'}
              </button>
              <button
                className="rental-provider-button rental-provider-button-danger"
                type="button"
                disabled={working}
                onClick={() => { if (window.confirm(`Remove ${vehicleDetails.name} from your fleet?`)) void removeVehicle(vehicleDetails); }}
              >
                <Icon name="close" size={15} />Remove vehicle
              </button>
            </div>
          </section>
        </div>
      ) : null}

      {notice ? <div className="rental-provider-toast" role="status" aria-live="polite"><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice('')}><Icon name="close" size={15} /></button></div> : null}
    </div>
  );
}
