import { api, getToken } from '@/lib/api';

// Mirrors backend/src/trip-planner: the optimized route and saved itineraries.

export type Coordinates = { lat: number; lng: number };
export type StartPoint = Coordinates & { name: string };

export type Town = Coordinates & {
  id: string;
  name: string;
  district: string;
  kind: 'city' | 'town' | 'airport';
};

export type PlanStop = Coordinates & {
  id: number;
  name: string;
  district: string | null;
  image: string | null;
  categories: string[];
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
};

export type PlanLeg = {
  from: string;
  to: string;
  toCluster: number;
  distanceKm: number;
  driveMinutes: number;
  towns: (Coordinates & { id: string; name: string; district: string })[];
};

export type TripPlan = {
  start: StartPoint;
  days: number;
  recommendedDays: number;
  totalKm: number;
  driveMinutes: number;
  clusters: PlanCluster[];
  legs: PlanLeg[];
  warnings: string[];
};

// Cluster index -> chosen stay id.
export type HotelChoices = Record<string, string>;

export type TripInput = {
  name: string;
  // Left out for flexible trips: the server works out the days the places need.
  days?: number;
  startDate?: string;
  start: StartPoint;
  locationIds: number[];
  hotelChoices: HotelChoices;
};

export type SavedItinerary = {
  id: number;
  name: string;
  days: number;
  startDate: string | null;
  start: StartPoint;
  locationIds: number[];
  hotelChoices: HotelChoices;
  plan: TripPlan;
  createdAt: string;
  updatedAt: string;
};

export const MAX_TRIP_DAYS = 30;
export const MAX_TRIP_PLACES = 40;

const touristHeaders = () => ({ Authorization: `Bearer ${getToken('tourist')}` });

export const fetchTowns = async () => (await api.get<Town[]>('/trip-planner/towns')).data;

export const optimizeTrip = async (input: { start: StartPoint; locationIds: number[]; days?: number }) =>
  (await api.post<TripPlan>('/trip-planner/optimize', input)).data;

export const fetchItineraries = async () =>
  (await api.get<SavedItinerary[]>('/itineraries', { headers: touristHeaders() })).data;

export const fetchItinerary = async (id: number | string) =>
  (await api.get<SavedItinerary>(`/itineraries/${id}`, { headers: touristHeaders() })).data;

const body = (input: TripInput) => ({ ...input, startDate: input.startDate || undefined });

export const createItinerary = async (input: TripInput) =>
  (await api.post<SavedItinerary>('/itineraries', body(input), { headers: touristHeaders() })).data;

export const updateItinerary = async (id: number, input: TripInput) =>
  (await api.put<SavedItinerary>(`/itineraries/${id}`, body(input), { headers: touristHeaders() })).data;

export const deleteItinerary = async (id: number) => {
  await api.delete(`/itineraries/${id}`, { headers: touristHeaders() });
};

// ----- Display helpers -----

export const formatDrive = (minutes: number) => {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
};

export const dayLabel = (from: number, to: number) => (from === to ? `Day ${from}` : `Days ${from}–${to}`);

// The calendar date of a trip day, when the trip has a start date.
export const dateOfDay = (startDate: string | null | undefined, day: number) => {
  if (!startDate) return null;
  const date = new Date(`${startDate}T00:00:00`);
  date.setDate(date.getDate() + day - 1);
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
};

export const formatLongDate = (value: string | null) =>
  value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : '';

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

// The plan being built, kept while the traveler leaves the planner to look at a place.
export type WorkingTrip = {
  name: string;
  timing: 'exact' | 'flexible';
  days: number;
  startDate: string;
  start: StartPoint | null;
  locationIds: number[];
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
  const trip = readWorkingTrip() ?? {
    name: '',
    timing: 'flexible',
    days: 5,
    startDate: '',
    start: null,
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
