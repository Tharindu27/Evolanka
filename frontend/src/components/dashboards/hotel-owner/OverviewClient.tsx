"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import KpiCard from "./KpiCard";
import BookingsTable from "./BookingsTable";
import OccupancyPanel from "./OccupancyPanel";
import BottomWidgets from "./BottomWidgets";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  fetchHotelOverview,
  updateHotelBookingStatus,
  type HotelOverviewResponse,
  type HotelStatus,
} from "@/lib/hotels-api";

const statusBadgeConfig: Record<HotelStatus, { label: string; icon: string }> = {
  ACTIVE: { label: "Verified Partner", icon: "verified" },
  PENDING: { label: "Pending Review", icon: "schedule" },
  REJECTED: { label: "Application Rejected", icon: "error" },
  SUSPENDED: { label: "Listing Suspended", icon: "block" },
};

const formatCompactLkr = (amount: number) => {
  if (amount >= 1_000_000) return `LKR ${(amount / 1_000_000).toFixed(2)}M`;
  return `LKR ${amount.toLocaleString("en-LK")}`;
};

type LoadState =
  | { status: "loading" }
  | { status: "signed-out" }
  | { status: "error"; message: string }
  | { status: "ready"; data: HotelOverviewResponse };

export default function OverviewClient({ hotelId }: { hotelId: string }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    const numericId = Number(hotelId);
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setState({ status: "error", message: "Invalid hotel ID." });
      return;
    }
    if (!getToken("provider")) {
      setState({ status: "signed-out" });
      return;
    }
    try {
      const data = await fetchHotelOverview(numericId);
      setState({ status: "ready", data });
    } catch (err) {
      setState({ status: "error", message: getErrorMessage(err) });
    }
  }, [hotelId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleCheckIn = async (bookingId: number) => {
    await updateHotelBookingStatus(Number(hotelId), bookingId, "CHECKED_IN");
    await load();
  };

  if (state.status === "loading") {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-40 rounded-[26px] bg-surface-container-high" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-[22px] bg-surface-container-high" />
          ))}
        </div>
      </div>
    );
  }

  if (state.status === "signed-out") {
    return (
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-8 text-center">
        <h2 className="text-lg font-black text-on-surface">Sign in required</h2>
        <p className="mt-2 text-xs text-on-surface-variant">
          Please sign in with your service provider account to view this hotel dashboard.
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

  if (state.status === "error") {
    return (
      <div className="rounded-[24px] border border-red-200 bg-red-50 p-6 text-sm text-red-700">
        <p className="font-bold">Could not load hotel overview</p>
        <p className="mt-1 text-xs">{state.message}</p>
        <Link
          href="/provider/profile/listings/hotel-listings"
          className="mt-4 inline-flex items-center gap-1 text-xs font-bold underline"
        >
          Back to Hotel Listings
        </Link>
      </div>
    );
  }

  const { hotel, kpis, recentBookings, roomOccupancy, latestReview, payout } = state.data;
  const badge = statusBadgeConfig[hotel.status];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ── Welcome Banner ── */}
      <section className="brand-backdrop relative overflow-hidden rounded-[26px] p-6 md:p-8 bg-gradient-to-r from-[#001534] via-[#001a43] to-[#022d6f] text-white shadow-[0_20px_60px_rgba(0,26,67,0.18)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="absolute -left-12 top-4 h-44 w-44 rounded-full bg-[#003d9b]/25 blur-3xl" />
          <div className="absolute -right-14 bottom-0 h-52 w-52 rounded-full bg-[#c9a227]/25 blur-3xl" />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                Welcome back, {hotel.name}!
              </h1>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider bg-white/15 text-[#ffd977] border border-white/20 backdrop-blur">
                <span className="material-symbols-outlined text-[14px]">{badge.icon}</span>
                {badge.label}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-white/85 max-w-2xl leading-relaxed">
              {hotel.location} · Ref <span className="font-mono text-[#ffd977]">{hotel.reference}</span> —{" "}
              {hotel.roomTypesCount} room {hotel.roomTypesCount === 1 ? "type" : "types"} ({hotel.totalUnits} total{" "}
              {hotel.totalUnits === 1 ? "unit" : "units"}) and{" "}
              <span className="text-[#ffd977] font-bold">{kpis.todayCheckIns}</span> check-ins scheduled today.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0 flex-wrap">
            <Link
              href={`/hotels/${hotel.hotelId}`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20 transition-colors shadow-sm"
            >
              <span className="material-symbols-outlined text-[18px]">visibility</span>
              Preview Live Listing
            </Link>
            <Link
              href={`/dashboard/hotel-owner/${hotelId}/rooms`}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#c9a227] text-[#001a43] hover:bg-[#d8b030] transition-all shadow-[0_4px_16px_rgba(201,162,39,0.35)]"
            >
              <span className="material-symbols-outlined text-[18px]">bed</span>
              Manage Inventory
            </Link>
          </div>
        </div>
      </section>

      {/* ── KPI Row (4 Cards) ── */}
      <section aria-label="Key Performance Indicators">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          <KpiCard
            title="Today's Occupancy"
            value={`${kpis.occupancyPercent}%`}
            trend={{
              direction: kpis.occupancyPercent > 0 ? "up" : "neutral",
              label: `${kpis.occupiedUnits}/${kpis.totalUnits} units occupied`,
            }}
            icon="hotel"
            accentColor="primary"
          />
          <KpiCard
            title="Active Bookings"
            value={String(kpis.activeBookings)}
            trend={{
              direction: kpis.todayCheckIns > 0 ? "up" : "neutral",
              label: `${kpis.todayCheckIns} check-ins today`,
            }}
            icon="calendar_month"
            accentColor="emerald"
          />
          <KpiCard
            title="Monthly Net Revenue"
            value={formatCompactLkr(kpis.monthlyNetRevenueLkr)}
            trend={{
              direction: kpis.monthlyNetRevenueLkr > 0 ? "up" : "neutral",
              label: "After 12% commission",
            }}
            icon="payments"
            accentColor="secondary"
          />
          <KpiCard
            title="Overall Guest Rating"
            value={kpis.reviewCount > 0 ? `${kpis.averageRating} / 5` : "No ratings"}
            trend={{
              direction: "neutral",
              label: `${kpis.reviewCount} ${kpis.reviewCount === 1 ? "review" : "reviews"}`,
            }}
            icon="star"
            accentColor="tertiary"
          />
        </div>
      </section>

      {/* ── Main Grid: Bookings Table (8 cols) + Occupancy Panel (4 cols) ── */}
      <section aria-label="Live Operations">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8">
            <BookingsTable
              hotelId={hotelId}
              bookings={recentBookings}
              onCheckIn={handleCheckIn}
            />
          </div>
          <div className="lg:col-span-4">
            <OccupancyPanel hotelId={hotelId} rooms={roomOccupancy} />
          </div>
        </div>
      </section>

      {/* ── Bottom Operational Widgets Row ── */}
      <section aria-label="Reviews and Financial Overview">
        <BottomWidgets hotelId={hotelId} latestReview={latestReview} payout={payout} />
      </section>
    </div>
  );
}
