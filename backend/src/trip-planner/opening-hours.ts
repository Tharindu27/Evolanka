// Reads a location's opening hours from its openingDays text and estimates how long a visit takes.
// The contribution form stores openingDays as "Mon, Tue · 06:00 AM - 06:00 PM", "Open all days · …"
// or "… · Open 24 hours". Places with no usable hours are assumed open 8 AM to 6 PM, except beaches,
// which are open all day.

export type OpeningHours = {
  open: number; // minutes after midnight
  close: number; // minutes after midnight; past 1440 when the place closes after midnight
  allDay: boolean;
  closedDays: number[]; // 0 = Sunday … 6 = Saturday
  assumed: boolean; // true when the hours are our default rather than the place's own
  label: string;
};

export const DEFAULT_OPEN = 8 * 60;
export const DEFAULT_CLOSE = 18 * 60;

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const BEACH = 'Beach Places';

const RANGE =
  /(\d{1,2}):(\d{2})\s*(AM|PM)\s*[-–]\s*(\d{1,2}):(\d{2})\s*(AM|PM)/i;

const toMinutes = (hour: string, minute: string, half: string) =>
  ((Number(hour) % 12) + (half.toUpperCase() === 'PM' ? 12 : 0)) * 60 +
  Number(minute);

export const clock = (minutes: number) => {
  const value = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
};

const describe = (hours: Omit<OpeningHours, 'label'>) => {
  const time = hours.allDay
    ? 'Open 24 hours'
    : `${clock(hours.open)}–${clock(hours.close)}`;
  const closed = hours.closedDays.length
    ? ` · closed ${hours.closedDays.map((day) => DAY_NAMES[day]).join(', ')}`
    : '';
  return `${time}${closed}${hours.assumed ? ' (usual hours)' : ''}`;
};

export const parseOpeningHours = (
  text: string | null | undefined,
  categories: string[],
): OpeningHours => {
  const parts = (text ?? '')
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean);

  let closedDays: number[] = [];
  for (const part of parts) {
    const names = part.split(',').map((name) => name.trim());
    if (names.length && names.every((name) => DAY_NAMES.includes(name))) {
      const open = new Set(names.map((name) => DAY_NAMES.indexOf(name)));
      closedDays = DAY_NAMES.map((_, day) => day).filter(
        (day) => !open.has(day),
      );
    }
  }

  let result: Omit<OpeningHours, 'label'>;
  const range = parts.map((part) => RANGE.exec(part)).find(Boolean);
  if (parts.some((part) => /open 24 hours/i.test(part))) {
    result = { open: 0, close: 1440, allDay: true, closedDays, assumed: false };
  } else if (range) {
    const open = toMinutes(range[1], range[2], range[3]);
    let close = toMinutes(range[4], range[5], range[6]);
    if (close <= open) close += 1440;
    result = { open, close, allDay: false, closedDays, assumed: false };
  } else if (categories.includes(BEACH)) {
    result = { open: 0, close: 1440, allDay: true, closedDays, assumed: true };
  } else {
    result = {
      open: DEFAULT_OPEN,
      close: DEFAULT_CLOSE,
      allDay: false,
      closedDays,
      assumed: true,
    };
  }
  return { ...result, label: describe(result) };
};

const CATEGORY_MINUTES: Record<string, number> = {
  'Wild and Nature': 180,
  'Thrills and Adventure': 180,
  'Beach Places': 150,
  'Heritage Places': 120,
  'Scenic and Hill Country': 120,
  'Religious Places': 60,
};

// The place's own visit length, or the longest of its categories' typical visits.
export const visitMinutesFor = (
  visitMinutes: number | null | undefined,
  categories: string[],
) => {
  if (visitMinutes && visitMinutes > 0) return visitMinutes;
  const byCategory = categories
    .map((category) => CATEGORY_MINUTES[category])
    .filter((minutes): minutes is number => Boolean(minutes));
  return byCategory.length ? Math.max(...byCategory) : 120;
};
