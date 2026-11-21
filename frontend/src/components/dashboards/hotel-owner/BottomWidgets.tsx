"use client";

import Link from "next/link";
import type { HotelOverviewResponse } from "@/lib/hotels-api";

interface BottomWidgetsProps {
  hotelId: string;
  latestReview: HotelOverviewResponse["latestReview"];
  payout: HotelOverviewResponse["payout"];
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("") || "G";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    month: "short",
    day: "numeric",
  });

export default function BottomWidgets({ hotelId, latestReview, payout }: BottomWidgetsProps) {
  const bankLabel = payout.bankName
    ? `${payout.bankName}${payout.accountNumberMasked ? ` (${payout.accountNumberMasked})` : ""}`
    : "Bank details not set";

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {/* ── Widget 1: Latest Guest Review ── */}
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 shadow-[0_10px_30px_rgba(0,26,67,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-base font-black text-on-surface">Latest Guest Review</h4>
            {latestReview ? (
              <div className="flex items-center gap-0.5 text-[#c9a227] text-xs font-bold">
                ★ {latestReview.rating.toFixed(1)}
              </div>
            ) : null}
          </div>

          {latestReview ? (
            <>
              <blockquote className="text-xs text-on-surface-variant italic mb-4 leading-relaxed">
                &ldquo;{latestReview.comment}&rdquo;
              </blockquote>

              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-full bg-[#001a43] text-white flex items-center justify-center text-xs font-black shadow-sm">
                  {initialsOf(latestReview.guestName)}
                </div>
                <div>
                  <div className="text-xs font-bold text-on-surface">{latestReview.guestName}</div>
                  <div className="text-[11px] text-on-surface-variant">
                    {latestReview.guestCountry} · Stayed in {latestReview.roomName}
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container/40 p-5 text-center my-2">
              <p className="text-xs font-bold text-on-surface">No guest reviews yet</p>
              <p className="mt-1 text-[11px] text-on-surface-variant">
                Verified guest feedback will appear here after completed stays.
              </p>
            </div>
          )}
        </div>

        <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between text-xs">
          <span className="text-[11px] text-on-surface-variant">
            {latestReview ? formatDate(latestReview.createdAt) : "Awaiting first review"}
          </span>
          <Link
            href={`/dashboard/hotel-owner/${hotelId}/reviews`}
            className="text-[#001a43] dark:text-primary hover:underline font-bold inline-flex items-center gap-1"
          >
            {latestReview ? "Reply now" : "View reviews"}
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        </div>
      </div>

      {/* ── Widget 2: Next Settlement Payout ── */}
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 shadow-[0_10px_30px_rgba(0,26,67,0.04)] flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-base font-black text-on-surface">Next Settlement Payout</h4>
            <span className="material-symbols-outlined text-on-surface-variant text-[20px]">
              account_balance
            </span>
          </div>
          <p className="text-xs text-on-surface-variant mb-3">Rolling 3-day automatic disbursement</p>

          <div className="rounded-xl bg-surface-container p-3.5 border border-outline-variant mb-3">
            <div className="text-[11px] uppercase tracking-wider text-on-surface-variant font-bold mb-1">
              Estimated Net Payout
            </div>
            <div className="text-2xl font-black text-on-surface">
              LKR {payout.estimatedNetPayoutLkr.toLocaleString("en-LK")}
            </div>
            <div className="mt-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
              <span className="material-symbols-outlined text-xs">check_circle</span>
              {payout.estimatedNetPayoutLkr > 0
                ? "Scheduled for settlement"
                : "Ready for incoming bookings"}
            </div>
          </div>

          <div className="text-xs space-y-1 text-on-surface-variant">
            <div className="flex justify-between gap-2">
              <span>Disbursement Date:</span>
              <span className="font-semibold text-on-surface">
                {formatDate(payout.nextDisbursementDate)}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span>Recipient:</span>
              <span className="font-semibold text-on-surface truncate">{bankLabel}</span>
            </div>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-outline-variant flex items-center justify-between text-xs">
          <span className="text-on-surface-variant">
            Platform commission: {payout.commissionRatePercent}%
          </span>
          <Link
            href={`/dashboard/hotel-owner/${hotelId}/financials`}
            className="text-[#001a43] dark:text-primary hover:underline font-bold inline-flex items-center gap-1"
          >
            Financials
            <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
