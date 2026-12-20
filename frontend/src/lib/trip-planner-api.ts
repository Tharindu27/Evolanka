import { api, getToken } from '@/lib/api';

// Mirrors backend/src/trip-planner: the optimized route, the map route and saved itineraries.

export type Coordinates = { lat: number; lng: number };
export type StartPoint = Coordinates & { name: string };

// travel: the day count includes travel days; destination: long drives get uncounted travel days.
export type CountMode = 'travel' | 'destination';

export type Town = Coordinates & {
  id: string;
  name: string;
  district: string;
  kind: 'city' | 'town' | 'airport';
  onMap: boolean;
};

export type PlanStop = Coordinates & {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  categories: string[];
  visitMinutes: number;
  hours: string;
};

export type PlanHotel = Coordinates & {
  id: string;
  name: string;
  town: string;
  district: string;
  stars: number;
  rating: number;
  pricePerNight: number;
  style: string;
  image: string;
  amenities: string[];
  distanceKm: number;
};

export type NearbyPlace = { id: number; name: string; district: string | null; image: string | null; km: number };

export type PlanCluster = {
  index: number;
  name: string;
  district: string;
  center: Coordinates;
  stops: PlanStop[];
  dayFrom: number;
  dayTo: number;
  days: number;
  nights: number;
  hours: number;
  hotels: PlanHotel[];
  nearby: NearbyPlace[];
  // The hotel every day of this area starts and ends at: the traveler's choice, or the nearest one.
  stayHotelId: string | null;
};

export type PlanTown = Coordinates & { id: string; name: string; district: string };

export type PlanLeg = {
  kind: 'arrival' | 'transfer' | 'return';
  from: string;
  to: string;
  toCluster: number | null;
  distanceKm: number;
  driveMinutes: number;
  measured: boolean;
  ownDay: boolean;
  towns: PlanTown[];
};

export type DriveKind = 'local' | 'arrival' | 'transfer' | 'return';

// Times are minutes after midnight.
export type PlanItem =
  | {
      type: 'drive';
      kind: DriveKind;
      from: string;
      to: string;
      km: number;
      minutes: number;
      depart: number;
      arrive: number;
      measured: boolean;
    }
  | {
      type: 'visit';
      placeId: number;
      name: string;
      image: string | null;
      arrive: number;
      start: number;
      end: number;
      hours: string;
      note: string | null;
    }
  | { type: 'lunch'; start: number; end: number };

export type PlanDay = {
  index: number;
  number: number | null;
  kind: 'explore' | 'travel' | 'free';
  clusterIndex: number | null;
  title: string;
  items: PlanItem[];
  stayCluster: number | null;
};

export type TripPlan = {
  version: 2;
  start: StartPoint;
  end: StartPoint | null;
  countMode: CountMode;
  days: number;
  totalDays: number;
  recommendedDays: number;
  totalKm: number;
  driveMinutes: number;
  roadSource: 'road' | 'estimate' | 'mixed';
  clusters: PlanCluster[];
  legs: PlanLeg[];
  schedule: PlanDay[];
  unscheduled: { id: number; name: string; reason: string }[];
  line: [number, number][];
  lineMeasured: boolean;
  warnings: string[];
};

export type TownRoute = {
  towns: PlanTown[];
  km: number;
  minutes: number;
  roadSource: TripPlan['roadSource'];
  line: [number, number][];
  lineMeasured: boolean;
  places: { id: number; offRouteKm: number; nearTown: string }[];
};

// Cluster index -> chosen stay id.
export type HotelChoices = Record<string, string>;

export type TripInput = {
  name: string;
  // Left out for flexible trips: the server works out the days the places need.
  days?: number;
  startDate?: string;
  start: StartPoint;
  end?: StartPoint | null;
  countMode: CountMode;
  locationIds: number[];
  hotelChoices: HotelChoices;
};

export type SavedItinerary = {
  id: number;
  name: string;
  days: number;
  startDate: string | null;
  start: StartPoint;
  end: StartPoint | null;
  countMode: CountMode;
  locationIds: number[];
  hotelChoices: HotelChoices;
  // Plans saved by the first planner are rebuilt by the server; one that could not be has no version.
  plan: TripPlan;
  createdAt: string;
  updatedAt: string;
};

export const MAX_TRIP_DAYS = 30;
export const MAX_TRIP_PLACES = 40;
export const MAX_ROUTE_TOWNS = 12;

const touristHeaders = () => ({ Authorization: `Bearer ${getToken('tourist')}` });

export const fetchTowns = async () => (await api.get<Town[]>('/trip-planner/towns')).data;

type OptimizeInput = Pick<TripInput, 'start' | 'end' | 'locationIds' | 'days' | 'countMode' | 'startDate'> & { stayIds?: string[] };

const optimizeBody = (input: OptimizeInput) => ({
  start: input.start,
  end: input.end ?? undefined,
  locationIds: input.locationIds,
  days: input.days,
  countMode: input.countMode,
  startDate: input.startDate || undefined,
  stayIds: input.stayIds?.length ? input.stayIds : undefined,
});

export const optimizeTrip = async (input: OptimizeInput) => (await api.post<TripPlan>('/trip-planner/optimize', optimizeBody(input))).data;

export const fetchTownRoute = async (input: { townIds: string[]; start?: StartPoint | null; end?: StartPoint | null }) =>
  (
    await api.post<TownRoute>('/trip-planner/town-route', {
      townIds: input.townIds,
      start: input.start ?? undefined,
      end: input.end ?? undefined,
    })
  ).data;

export const fetchItineraries = async () => (await api.get<SavedItinerary[]>('/itineraries', { headers: touristHeaders() })).data;

export const fetchItinerary = async (id: number | string) =>
  (await api.get<SavedItinerary>(`/itineraries/${id}`, { headers: touristHeaders() })).data;

const body = (input: TripInput) => ({ ...optimizeBody(input), name: input.name, hotelChoices: input.hotelChoices });

export const createItinerary = async (input: TripInput) =>
  (await api.post<SavedItinerary>('/itineraries', body(input), { headers: touristHeaders() })).data;

export const updateItinerary = async (id: number, input: TripInput) =>
  (await api.put<SavedItinerary>(`/itineraries/${id}`, body(input), { headers: touristHeaders() })).data;

export const deleteItinerary = async (id: number) => {
  await api.delete(`/itineraries/${id}`, { headers: touristHeaders() });
};

// ----- Display helpers -----

export const isCurrentPlan = (plan: TripPlan | null | undefined): plan is TripPlan => plan?.version === 2;

export const formatDrive = (minutes: number) => {
  const rounded = Math.round(minutes);
  const hours = Math.floor(rounded / 60);
  const rest = rounded % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

// Minutes after midnight as a 12-hour clock time, e.g. 510 -> "8:30 AM".
export const formatClock = (minutes: number) => {
  const value = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const hours = Math.floor(value / 60);
  const rest = value % 60;
  return `${hours % 12 || 12}:${String(rest).padStart(2, '0')} ${hours < 12 ? 'AM' : 'PM'}`;
};

export const dayLabel = (from: number, to: number) => (from === to ? `Day ${from}` : `Days ${from}–${to}`);

// The calendar date of a trip day (calendar index from 1), when the trip has a start date.
export const dateOfDay = (startDate: string | null | undefined, day: number, style: 'short' | 'long' = 'short') => {
  if (!startDate) return null;
  const date = new Date(`${startDate}T00:00:00`);
  date.setDate(date.getDate() + day - 1);
  return date.toLocaleDateString(
    'en-GB',
    style === 'long' ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' },
  );
};

export const formatLongDate = (value: string | null) =>
  value ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

// An unsaved plan survives a trip to the sign-in page.
const DRAFT_KEY = 'evolanka-trip-draft';

export const saveDraft = (draft: TripInput & { editId?: number }) => sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));

export const readDraft = (): (TripInput & { editId?: number }) | null => {
  try {
    return JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
  } catch {
    return null;
  }
};

export const clearDraft = () => sessionStorage.removeItem(DRAFT_KEY);

// Where the trip ends: back where it started, another point, or simply at the last place.
export type EndMode = 'same' | 'other' | 'none';

// The plan being built, kept while the traveler leaves the planner to look at a place.
export type WorkingTrip = {
  name: string;
  timing: 'exact' | 'flexible';
  days: number;
  startDate: string;
  start: StartPoint | null;
  endMode?: EndMode;
  end?: StartPoint | null;
  countMode?: CountMode;
  locationIds: number[];
  // Places left out of the plan for now; they are still in locationIds.
  skipped?: number[];
  hotelChoices: HotelChoices;
  editId?: number;
};

const WORKING_KEY = 'evolanka-trip-working';

export const readWorkingTrip = (): WorkingTrip | null => {
  try {
    return JSON.parse(sessionStorage.getItem(WORKING_KEY) ?? 'null');
  } catch {
    return null;
  }
};

export const writeWorkingTrip = (trip: WorkingTrip) => sessionStorage.setItem(WORKING_KEY, JSON.stringify(trip));

export const clearWorkingTrip = () => sessionStorage.removeItem(WORKING_KEY);

export const plannerHref = (trip: WorkingTrip | null) => (trip?.editId ? `/trip-plan?edit=${trip.editId}` : '/trip-plan');

// Adds a place to the trip in progress, starting a new one if there is none.
export const addPlaceToWorkingTrip = (placeId: number) => {
  const trip: WorkingTrip = readWorkingTrip() ?? {
    name: '',
    timing: 'flexible',
    days: 5,
    startDate: '',
    start: null,
    endMode: 'same',
    end: null,
    countMode: 'travel',
    locationIds: [],
    hotelChoices: {},
  };
  if (!trip.locationIds.includes(placeId) && trip.locationIds.length < MAX_TRIP_PLACES) trip.locationIds.push(placeId);
  writeWorkingTrip(trip);
  return trip;
};

export const removePlaceFromWorkingTrip = (placeId: number) => {
  const trip = readWorkingTrip();
  if (!trip) return null;
  trip.locationIds = trip.locationIds.filter((id) => id !== placeId);
  writeWorkingTrip(trip);
  return trip;
};
