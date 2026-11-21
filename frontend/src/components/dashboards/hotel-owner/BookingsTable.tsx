"use client";

import { useState } from "react";
import Link from "next/link";
import type { HotelOverviewBooking } from "@/lib/hotels-api";

interface BookingsTableProps {
  hotelId: string;
  bookings: HotelOverviewBooking[];
  onCheckIn?: (bookingId: number) => Promise<void> | void;
}

const formatDates = (checkIn: string, checkOut: string) => `${checkIn} → ${checkOut}`;

const formatLkr = (amount: number) => `LKR ${amount.toLocaleString("en-LK")}`;

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "G";

const statusStyle: Record<
  HotelOverviewBooking["status"],
  { label: string; badge: string }
> = {
  CHECKED_IN: {
    label: "Checked In",
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
  },
  CONFIRMED: {
    label: "Confirmed",
    badge: "bg-blue-500/15 text-blue-700 dark:text-blue-400 border-blue-500/30",
  },
  PENDING: {
    label: "Pending",
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
  },
  COMPLETED: {
    label: "Completed",
    badge: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
  DECLINED: {
    label: "Declined",
    badge: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  },
  CANCELLED: {
    label: "Cancelled",
    badge: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
  },
};

export default function BookingsTable({ hotelId, bookings, onCheckIn }: BookingsTableProps) {
  const [filter, setFilter] = useState<"all" | "arriving" | "in_house">("all");
  const [busyId, setBusyId] = useState<number | null>(null);

  const filteredItems = bookings.filter((b) => {
    if (filter === "arriving") return b.status === "CONFIRMED" || b.status === "PENDING";
    if (filter === "in_house") return b.status === "CHECKED_IN";
    return true;
  });

  const handleCheckIn = async (bookingId: number) => {
    if (!onCheckIn || busyId !== null) return;
    setBusyId(bookingId);
    try {
      await onCheckIn(bookingId);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="bg-surface-container-low rounded-[24px] p-6 border border-outline-variant shadow-[0_10px_30px_rgba(0,26,67,0.04)] space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-black text-on-surface">Live Bookings &amp; Recent Arrivals</h2>
          <p className="text-xs text-on-surface-variant font-medium mt-0.5">
            Manage guest check-ins and reservation lifecycle for this property
          </p>
        </div>

        <div className="flex items-center gap-1.5 p-1 bg-surface-container rounded-full border border-outline-variant">
          {(
            [
              ["all", "All"],
              ["arriving", "Arriving"],
              ["in_house", "In-House"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                filter === key
                  ? "bg-[#001a43] text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container/40 px-6 py-10 text-center">
          <span className="material-symbols-outlined text-3xl text-on-surface-variant/60">
            calendar_month
          </span>
          <p className="mt-2 text-sm font-bold text-on-surface">
            {bookings.length === 0 ? "No bookings yet" : "No bookings match this filter"}
          </p>
          <p className="mt-1 text-xs text-on-surface-variant">
            {bookings.length === 0
              ? "Once travelers book rooms at your property, live reservations and arrivals will appear here."
              : "Switch back to All to see every booking."}
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-outline-variant text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                <th className="py-3 pr-4">Guest</th>
                <th className="py-3 px-4">Room</th>
                <th className="py-3 px-4">Stay Dates</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Amount</th>
                <th className="py-3 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/60 text-xs">
              {filteredItems.map((booking) => {
                const st = statusStyle[booking.status];
                return (
                  <tr key={booking.bookingId} className="hover:bg-surface-container/40 transition-colors">
                    <td className="py-3.5 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#001a43] text-white flex items-center justify-center text-xs font-black shrink-0">
                          {initialsOf(booking.guestName)}
                        </div>
                        <div>
                          <div className="font-bold text-on-surface">{booking.guestName}</div>
                          <div className="text-[11px] text-on-surface-variant font-mono">
                            {booking.reference}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-on-surface">{booking.roomName}</div>
                      <div className="text-[11px] text-on-surface-variant">{booking.roomType}</div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-on-surface">
                        {formatDates(booking.checkIn, booking.checkOut)}
                      </div>
                      <div className="text-[11px] text-on-surface-variant">
                        {booking.nights} {booking.nights === 1 ? "Night" : "Nights"}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-bold border ${st.badge}`}
                      >
                        {st.label}
                      </span>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-on-surface">{formatLkr(booking.totalAmount)}</div>
                      <div className="text-[10px] uppercase tracking-wider text-on-surface-variant">
                        {booking.paymentStatus.replaceAll("_", " ")}
                      </div>
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      {booking.status === "CONFIRMED" || booking.status === "PENDING" ? (
                        <button
                          type="button"
                          disabled={busyId === booking.bookingId}
                          onClick={() => handleCheckIn(booking.bookingId)}
                          className="px-3 py-1.5 rounded-lg bg-[#001a43] text-white text-[11px] font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer"
                        >
                          {busyId === booking.bookingId ? "Updating..." : "Check In"}
                        </button>
                      ) : (
                        <Link
                          href={`/dashboard/hotel-owner/${hotelId}/bookings`}
                          className="text-[#001a43] dark:text-primary font-bold hover:underline"
                        >
                          Details
                        </Link>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pt-2 border-t border-outline-variant flex items-center justify-between text-xs">
        <span className="text-on-surface-variant font-medium">
          Showing {filteredItems.length} of {bookings.length} recent bookings
        </span>
        <Link
          href={`/dashboard/hotel-owner/${hotelId}/bookings`}
          className="text-[#001a43] dark:text-primary font-bold hover:underline inline-flex items-center gap-1"
        >
          View all bookings
          <span className="material-symbols-outlined text-[15px]">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}
