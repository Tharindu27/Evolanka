import type { RentalVehicle } from '@/data/rentals';

export type PriceBreakdownLine = {
  label: string;
  count: number;
  rate: number;
};

export type PriceQuote = {
  days: number;
  total: number;
  breakdown: PriceBreakdownLine[];
};

export const isDateKey = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

export function getLocalDateValue(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

// The pickup day is charged; the return date is not counted as a rental day.
export function getRentalDays(pickupDate: string, returnDate: string) {
  const [pickupYear, pickupMonth, pickupDay] = pickupDate.split('-').map(Number);
  const [returnYear, returnMonth, returnDay] = returnDate.split('-').map(Number);
  const pickup = Date.UTC(pickupYear, pickupMonth - 1, pickupDay);
  const returned = Date.UTC(returnYear, returnMonth - 1, returnDay);

  return Math.round((returned - pickup) / 86_400_000);
}

// Picks the cheapest mix of 30-day, 7-day and daily rates for the rental period.
export function getPriceQuote(vehicle: RentalVehicle, days: number): PriceQuote {
  const weeklyIsBetter = vehicle.weeklyRate < vehicle.dailyRate * 7;
  const breakdown: PriceBreakdownLine[] = [];
  let bestTotal = Number.POSITIVE_INFINITY;
  let bestCounts = { monthly: 0, weekly: 0, daily: days };

  for (let monthlyCount = 0; monthlyCount <= Math.floor(days / 30); monthlyCount += 1) {
    const remainingDays = days - monthlyCount * 30;
    const weeklyCount = weeklyIsBetter ? Math.floor(remainingDays / 7) : 0;
    const dailyCount = remainingDays - weeklyCount * 7;
    const total = monthlyCount * vehicle.monthlyRate + weeklyCount * vehicle.weeklyRate + dailyCount * vehicle.dailyRate;

    if (total < bestTotal) {
      bestTotal = total;
      bestCounts = { monthly: monthlyCount, weekly: weeklyCount, daily: dailyCount };
    }
  }

  if (bestCounts.monthly > 0) breakdown.push({ label: '30-day monthly rate', count: bestCounts.monthly, rate: vehicle.monthlyRate });
  if (bestCounts.weekly > 0) breakdown.push({ label: '7-day weekly rate', count: bestCounts.weekly, rate: vehicle.weeklyRate });
  if (bestCounts.daily > 0) breakdown.push({ label: 'Daily rate', count: bestCounts.daily, rate: vehicle.dailyRate });

  return { days, total: bestTotal, breakdown };
}

export function formatLkr(amount: number) {
  return `Rs. ${amount.toLocaleString('en-LK')}`;
}
