"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getErrorMessage, getToken } from "@/lib/api";
import { fetchHotelFinancials, type HotelFinancialsResponse } from "@/lib/hotels-api";

const formatLkr = (n: number) => `LKR ${n.toLocaleString("en-LK")}`;

interface FinancialsManagerProps {
  hotelId?: string;
}

export default function FinancialsManager({ hotelId }: FinancialsManagerProps) {
  const numericId = Number(hotelId);
  const [data, setData] = useState<HotelFinancialsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [paymentFilter, setPaymentFilter] = useState<"ALL" | "PAID" | "PAY_AT_PROPERTY">("ALL");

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
      const res = await fetchHotelFinancials(numericId);
      setData(res);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredTx = useMemo(() => {
    const items = data?.transactions ?? [];
    if (paymentFilter === "ALL") return items;
    return items.filter((t) => t.paymentStatus === paymentFilter);
  }, [data, paymentFilter]);

  const handleDownloadCsv = () => {
    if (!data) return;
    const headers = [
      "Reference",
      "Guest",
      "Room",
      "Check-In",
      "Check-Out",
      "Gross (LKR)",
      "Commission (LKR)",
      "Net Payout (LKR)",
      "Status",
      "Payment",
    ];
    const rows = data.transactions.map((t) => [
      t.reference,
      `"${t.guestName}"`,
      `"${t.roomName}"`,
      t.checkIn,
      t.checkOut,
      t.grossAmountLkr,
      t.commissionLkr,
      t.netPayoutLkr,
      t.status,
      t.paymentStatus,
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `evolanka-financials-hotel-${data.hotelId}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-surface-container-high" />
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
          Please sign in with your provider account to view financial statements.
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

  const summary = data?.summary;
  const bank = data?.bankAccount;

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-outline-variant">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface">
            Financials &amp; Payouts
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Live revenue ledger, 12% platform commission breakdown, and settlement bank details.
          </p>
        </div>

        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={!data?.transactions.length}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">download</span>
          Export CSV Statement
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* ── KPI Cards ── */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
              Gross Booking Revenue
            </div>
            <div className="mt-1 text-2xl font-black text-on-surface">
              {formatLkr(summary.grossRevenueLkr)}
            </div>
            <div className="mt-1 text-[11px] text-on-surface-variant">
              Across {summary.billableBookingsCount} billable bookings
            </div>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">
              Net Earnings (After {summary.commissionRatePercent}%)
            </div>
            <div className="mt-1 text-2xl font-black text-on-surface">
              {formatLkr(summary.netRevenueLkr)}
            </div>
            <div className="mt-1 text-[11px] text-on-surface-variant">
              Commission: {formatLkr(summary.platformCommissionLkr)}
            </div>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">
              Settled / Paid Net
            </div>
            <div className="mt-1 text-2xl font-black text-on-surface">
              {formatLkr(summary.paidNetLkr)}
            </div>
            <div className="mt-1 text-[11px] text-on-surface-variant">Paid bookings</div>
          </div>

          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
              Pending Settlement
            </div>
            <div className="mt-1 text-2xl font-black text-on-surface">
              {formatLkr(summary.pendingNetLkr)}
            </div>
            <div className="mt-1 text-[11px] text-on-surface-variant">Pay-at-property / pending</div>
          </div>
        </div>
      )}

      {/* ── Bank Account Summary ── */}
      {bank && (
        <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-[#001a43] text-[#ffd977] flex items-center justify-center">
              <span className="material-symbols-outlined text-2xl">account_balance</span>
            </div>
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Primary Settlement Bank Account
              </div>
              <div className="text-base font-black text-on-surface">
                {bank.bankName || "Not configured"}
                {bank.branchName ? ` · ${bank.branchName}` : ""}
              </div>
              <div className="text-xs text-on-surface-variant">
                {bank.accountHolder || "—"} · Account{" "}
                <span className="font-mono font-bold text-on-surface">
                  {bank.accountNumberMasked || "—"}
                </span>
              </div>
            </div>
          </div>

          <Link
            href={`/dashboard/hotel-owner/${hotelId}/settings`}
            className="px-4 py-2 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface self-start sm:self-auto"
          >
            Update Bank Details
          </Link>
        </div>
      )}

      {/* ── Transactions Ledger ── */}
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-black text-on-surface">Booking Revenue Ledger</h2>
            <p className="text-xs text-on-surface-variant">
              Itemized gross totals, 12% platform fee, and net partner payouts
            </p>
          </div>
          <div className="flex items-center gap-2">
            {(
              [
                ["ALL", "All"],
                ["PAID", "Paid"],
                ["PAY_AT_PROPERTY", "Pay at Property"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPaymentFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold cursor-pointer ${
                  paymentFilter === key
                    ? "bg-[#001a43] text-white"
                    : "bg-surface-container text-on-surface-variant border border-outline-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {filteredTx.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-outline-variant bg-surface-container/40 p-10 text-center">
            <p className="text-sm font-bold text-on-surface">No financial transactions yet</p>
            <p className="mt-1 text-xs text-on-surface-variant">
              Confirmed, checked-in, and completed bookings will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-outline-variant text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
                  <th className="py-3 pr-4">Booking Ref</th>
                  <th className="py-3 px-4">Guest &amp; Room</th>
                  <th className="py-3 px-4">Stay</th>
                  <th className="py-3 px-4 text-right">Gross</th>
                  <th className="py-3 px-4 text-right">Fee (12%)</th>
                  <th className="py-3 px-4 text-right">Net Payout</th>
                  <th className="py-3 pl-4 text-right">Payment</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/60">
                {filteredTx.map((tx) => (
                  <tr key={tx.bookingId} className="hover:bg-surface-container/40">
                    <td className="py-3.5 pr-4 font-mono font-bold text-[#c9a227]">
                      {tx.reference}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-bold text-on-surface">{tx.guestName}</div>
                      <div className="text-[11px] text-on-surface-variant">{tx.roomName}</div>
                    </td>
                    <td className="py-3.5 px-4 text-on-surface-variant">
                      {tx.checkIn} → {tx.checkOut}
                    </td>
                    <td className="py-3.5 px-4 text-right font-semibold text-on-surface">
                      {formatLkr(tx.grossAmountLkr)}
                    </td>
                    <td className="py-3.5 px-4 text-right text-red-600">
                      -{formatLkr(tx.commissionLkr)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-black text-emerald-700 dark:text-emerald-400">
                      {formatLkr(tx.netPayoutLkr)}
                    </td>
                    <td className="py-3.5 pl-4 text-right">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          tx.paymentStatus === "PAID"
                            ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                            : "bg-blue-500/15 text-blue-700 dark:text-blue-300"
                        }`}
                      >
                        {tx.paymentStatus.replaceAll("_", " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
