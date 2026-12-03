"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  fetchHotelBookings,
  updateHotelBookingStatus,
  type HotelBookingDetailRecord,
} from "@/lib/hotels-api";

type BookingStatus = HotelBookingDetailRecord["status"];
type PaymentStatus = HotelBookingDetailRecord["paymentStatus"];

const statusBadge: Record<BookingStatus, { label: string; style: string }> = {
  PENDING: {
    label: "Pending",
    style: "bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30",
  },
  CONFIRMED: {
    label: "Confirmed",
    style: "bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30",
  },
  CHECKED_IN: {
    label: "Checked In",
    style: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30",
  },
  COMPLETED: {
    label: "Completed",
    style: "bg-slate-500/15 text-slate-700 dark:text-slate-300 border-slate-500/30",
  },
  DECLINED: {
    label: "Declined",
    style: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  },
  CANCELLED: {
    label: "Cancelled",
    style: "bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30",
  },
};

const paymentBadge: Record<PaymentStatus, { label: string; style: string }> = {
  PAID: {
    label: "Paid",
    style: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300",
  },
  PARTIAL: {
    label: "Partial",
    style: "bg-amber-500/15 text-amber-700 dark:text-amber-300",
  },
  PAY_AT_PROPERTY: {
    label: "Pay at Property",
    style: "bg-blue-500/15 text-blue-700 dark:text-blue-300",
  },
};

const formatLkr = (n: number) => `LKR ${n.toLocaleString("en-LK")}`;

interface BookingsManagerProps {
  hotelId?: string;
}

export default function BookingsManager({ hotelId }: BookingsManagerProps) {
  const numericId = Number(hotelId);
  const [bookings, setBookings] = useState<HotelBookingDetailRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [statusFilter, setStatusFilter] = useState<"ALL" | BookingStatus>("ALL");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<HotelBookingDetailRecord | null>(null);

  const load = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError("Invalid hotel ID.");
      setLoading(false);
      return;
    }
    if (!getToken("provider")) {
      setSignedOut(true);
      setLoading(false);
      return;
    }
    try {
      setError("");
      const data = await fetchHotelBookings(numericId);
      setBookings(data.bookings);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      const matchStatus = statusFilter === "ALL" || b.status === statusFilter;
      const matchSearch =
        !q ||
        b.reference.toLowerCase().includes(q) ||
        b.guestName.toLowerCase().includes(q) ||
        b.guestEmail.toLowerCase().includes(q) ||
        b.roomName.toLowerCase().includes(q);
      return matchStatus && matchSearch;
    });
  }, [bookings, statusFilter, search]);

  const stats = useMemo(
    () => ({
      total: bookings.length,
      pending: bookings.filter((b) => b.status === "PENDING").length,
      confirmed: bookings.filter((b) => b.status === "CONFIRMED").length,
      inHouse: bookings.filter((b) => b.status === "CHECKED_IN").length,
      completed: bookings.filter((b) => b.status === "COMPLETED").length,
    }),
    [bookings]
  );

  const handleUpdate = async (
    bookingId: number,
    patch: { status?: Exclude<BookingStatus, "PENDING">; paymentStatus?: PaymentStatus }
  ) => {
    setBusyId(bookingId);
    setError("");
    try {
      await updateHotelBookingStatus(numericId, bookingId, patch);
      setBookings((prev) =>
        prev.map((b) =>
          b.bookingId === bookingId
            ? {
                ...b,
                status: patch.status ?? b.status,
                paymentStatus: patch.paymentStatus ?? b.paymentStatus,
              }
            : b
        )
      );
      setSelected((prev) =>
        prev && prev.bookingId === bookingId
          ? {
              ...prev,
              status: patch.status ?? prev.status,
              paymentStatus: patch.paymentStatus ?? prev.paymentStatus,
            }
          : prev
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-20 rounded-2xl bg-surface-container-high" />
          ))}
        </div>
        <div className="h-64 rounded-[24px] bg-surface-container-high" />
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-8 text-center">
        <h2 className="text-lg font-black text-on-surface">Sign in required</h2>
        <p className="mt-2 text-xs text-on-surface-variant">
          Please sign in with your provider account to manage bookings.
        </p>
        <Link
          href="/provider/login"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-bold text-white"
        >
          Go to Provider Login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* ── KPI Summary ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Total Bookings
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
            Confirmed / Pending
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">
            {stats.confirmed + stats.pending}
          </div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
            In-House (Checked In)
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.inHouse}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Completed Stays
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.completed}</div>
        </div>
      </div>

      {/* ── Filters & Search ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ["ALL", "All"],
              ["PENDING", "Pending"],
              ["CONFIRMED", "Confirmed"],
              ["CHECKED_IN", "Checked In"],
              ["COMPLETED", "Completed"],
              ["CANCELLED", "Cancelled"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                statusFilter === key
                  ? "bg-[#001a43] text-white"
                  : "bg-surface-container text-on-surface-variant border border-outline-variant"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search guest, ref, or room..."
          className="rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs text-on-surface outline-none focus:border-[#001a43] w-full md:w-64"
        />
      </div>

      {/* ── Bookings Table ── */}
      <div className="bg-surface-container-low rounded-[24px] p-5 border border-outline-variant shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container/40 px-6 py-12 text-center">
            <span className="material-symbols-outlined text-4xl text-on-surface-variant/60">
              event_note
            </span>
            <h3 className="mt-2 text-sm font-black text-on-surface">
              {bookings.length === 0 ? "No reservations yet" : "No reservations match your filter"}
            </h3>
            <p className="mt-1 text-xs text-on-surface-variant">
              Reservations booked by travelers will appear here in real time.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-outline-variant text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3 pr-4">Reference &amp; Guest</th>
                  <th className="py-3 px-4">Room &amp; Guests</th>
                  <th className="py-3 px-4">Stay Dates</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Payment</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60 text-xs">
                {filtered.map((b) => {
                  const st = statusBadge[b.status];
                  const pay = paymentBadge[b.paymentStatus];
                  const busy = busyId === b.bookingId;
                  return (
                    <tr
                      key={b.bookingId}
                      className="hover:bg-surface-container/40 transition-colors"
                    >
                      <td className="py-3.5 pr-4">
                        <div className="font-mono text-[11px] font-bold text-[#c9a227]">
                          {b.reference}
                        </div>
                        <div className="font-bold text-on-surface">{b.guestName}</div>
                        <div className="text-[11px] text-on-surface-variant">
                          {b.guestCountry} · {b.guestPhone}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-on-surface">{b.roomName}</div>
                        <div className="text-[11px] text-on-surface-variant">
                          {b.adults} Adult{b.adults > 1 ? "s" : ""}
                          {b.children > 0 ? `, ${b.children} Child` : ""} · {b.mealPlan}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-on-surface">
                          {b.checkIn} → {b.checkOut}
                        </div>
                        <div className="text-[11px] text-on-surface-variant">
                          {b.nights} Night{b.nights > 1 ? "s" : ""}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold border ${st.style}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-on-surface">{formatLkr(b.totalAmount)}</div>
                        <span
                          className={`inline-flex mt-0.5 px-2 py-0.5 rounded-md text-[10px] font-bold ${pay.style}`}
                        >
                          {pay.label}
                        </span>
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                          {b.status === "PENDING" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdate(b.bookingId, { status: "CONFIRMED" })}
                              className="px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-bold hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                            >
                              Confirm
                            </button>
                          )}
                          {(b.status === "PENDING" || b.status === "CONFIRMED") && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdate(b.bookingId, { status: "CHECKED_IN" })}
                              className="px-2.5 py-1.5 rounded-lg bg-[#001a43] text-white text-[11px] font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer"
                            >
                              Check In
                            </button>
                          )}
                          {b.status === "CHECKED_IN" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleUpdate(b.bookingId, {
                                  status: "COMPLETED",
                                  paymentStatus: "PAID",
                                })
                              }
                              className="px-2.5 py-1.5 rounded-lg bg-emerald-600 text-white text-[11px] font-bold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                            >
                              Check Out
                            </button>
                          )}
                          {b.paymentStatus !== "PAID" && b.status !== "CANCELLED" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleUpdate(b.bookingId, { paymentStatus: "PAID" })}
                              className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-on-surface text-[11px] font-bold hover:bg-surface-container-high disabled:opacity-50 cursor-pointer"
                            >
                              Mark Paid
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelected(b)}
                            className="px-2.5 py-1.5 rounded-lg border border-outline-variant bg-surface-container text-on-surface text-[11px] font-bold hover:bg-surface-container-high cursor-pointer"
                          >
                            Voucher
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Booking Detail Modal ── */}
      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[24px] border border-outline-variant bg-white dark:bg-[#0f172a] p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-outline-variant pb-3">
              <div>
                <div className="font-mono text-[11px] font-bold text-[#c9a227]">
                  {selected.reference}
                </div>
                <h3 className="text-lg font-black text-on-surface">{selected.guestName}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <div className="text-on-surface-variant">Email</div>
                <div className="font-bold text-on-surface">{selected.guestEmail}</div>
              </div>
              <div>
                <div className="text-on-surface-variant">Phone</div>
                <div className="font-bold text-on-surface">{selected.guestPhone}</div>
              </div>
              <div>
                <div className="text-on-surface-variant">Room</div>
                <div className="font-bold text-on-surface">
                  {selected.roomName} ({selected.roomType})
                </div>
              </div>
              <div>
                <div className="text-on-surface-variant">Stay</div>
                <div className="font-bold text-on-surface">
                  {selected.checkIn} → {selected.checkOut} ({selected.nights} nights)
                </div>
              </div>
            </div>

            {selected.specialRequests && (
              <div className="rounded-xl bg-surface-container p-3 border border-outline-variant">
                <div className="font-bold text-on-surface-variant mb-1">Special Requests</div>
                <div className="text-on-surface">{selected.specialRequests}</div>
              </div>
            )}

            <div className="rounded-xl bg-surface-container p-4 border border-outline-variant space-y-1.5">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">
                  Base ({formatLkr(selected.nightlyRate)} × {selected.nights} nights)
                </span>
                <span className="font-semibold text-on-surface">
                  {formatLkr(selected.baseTotal)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Service Charge (10%)</span>
                <span className="font-semibold text-on-surface">
                  {formatLkr(selected.serviceCharge)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Tourism Levy (2.5%)</span>
                <span className="font-semibold text-on-surface">{formatLkr(selected.tax)}</span>
              </div>
              <div className="flex justify-between border-t border-outline-variant pt-2 text-sm font-black text-on-surface">
                <span>Total</span>
                <span>{formatLkr(selected.totalAmount)}</span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              {selected.status !== "CANCELLED" && selected.status !== "COMPLETED" ? (
                <button
                  type="button"
                  disabled={busyId === selected.bookingId}
                  onClick={() => handleUpdate(selected.bookingId, { status: "CANCELLED" })}
                  className="px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 text-red-700 font-bold hover:bg-red-100 cursor-pointer"
                >
                  Cancel Booking
                </button>
              ) : (
                <span />
              )}
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="px-5 py-2 rounded-xl bg-[#001a43] text-white font-bold cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
