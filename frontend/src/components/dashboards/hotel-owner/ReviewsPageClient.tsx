"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ReviewCard, { type ReviewItem } from "./ReviewCard";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  fetchHotelReviews,
  replyToHotelReview,
  type HotelReviewRecord,
  type HotelReviewsResponse,
} from "@/lib/hotels-api";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

const toReviewItem = (r: HotelReviewRecord): ReviewItem => {
  const scores = r.categoryScores ?? {};
  return {
    id: String(r.reviewId),
    guestName: r.guestName,
    guestCountry: r.guestCountry,
    roomName: r.roomName,
    stayDate: r.stayDate,
    rating: r.rating,
    title: r.title || "Guest Review",
    comment: r.comment,
    categories: {
      cleanliness: Number(scores.cleanliness ?? r.rating),
      service: Number(scores.service ?? r.rating),
      location: Number(scores.location ?? r.rating),
      value: Number(scores.value ?? r.rating),
    },
    ownerResponse: r.reply
      ? {
          respondedAt: r.repliedAt ? formatDate(r.repliedAt) : "Replied",
          text: r.reply,
        }
      : undefined,
  };
};

interface ReviewsPageClientProps {
  hotelId: string;
}

export default function ReviewsPageClient({ hotelId }: ReviewsPageClientProps) {
  const numericId = Number(hotelId);
  const [data, setData] = useState<HotelReviewsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "5star" | "needs_reply" | "replied">("all");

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
      const res = await fetchHotelReviews(numericId);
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

  const reviews = useMemo(() => (data?.reviews ?? []).map(toReviewItem), [data]);

  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      if (activeTab === "5star") return r.rating === 5;
      if (activeTab === "needs_reply") return !r.ownerResponse;
      if (activeTab === "replied") return Boolean(r.ownerResponse);
      return true;
    });
  }, [reviews, activeTab]);

  const handleReplySubmit = async (reviewId: string, replyText: string) => {
    try {
      setError("");
      await replyToHotelReview(numericId, Number(reviewId), replyText);
      await load();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-surface-container-high" />
        <div className="h-48 rounded-[24px] bg-surface-container-high" />
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-8 text-center">
        <h2 className="text-lg font-black text-on-surface">Sign in required</h2>
        <p className="mt-2 text-xs text-on-surface-variant">
          Please sign in with your provider account to view and reply to guest reviews.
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
  const categoryList = [
    { name: "Cleanliness", score: summary?.categoryAverages?.cleanliness ?? 0, icon: "cleaning_services" },
    { name: "Service & Staff", score: summary?.categoryAverages?.service ?? 0, icon: "handshake" },
    { name: "Location", score: summary?.categoryAverages?.location ?? 0, icon: "pin_drop" },
    { name: "Value for Money", score: summary?.categoryAverages?.value ?? 0, icon: "payments" },
  ];

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ── Page Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-outline-variant">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface">
            Guest Reviews &amp; Ratings
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Track verified guest ratings and respond directly to traveler feedback.
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* ── Summary Overview Card ── */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 rounded-[24px] border border-outline-variant bg-surface-container-low p-6 flex flex-col justify-between">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-on-surface-variant">
                Overall Rating
              </div>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-5xl font-black text-on-surface">
                  {summary.totalReviews > 0 ? summary.averageRating.toFixed(1) : "—"}
                </span>
                <span className="text-sm font-bold text-on-surface-variant">/ 5.0</span>
              </div>
              <p className="mt-1 text-xs text-on-surface-variant">
                Based on {summary.totalReviews}{" "}
                {summary.totalReviews === 1 ? "verified review" : "verified reviews"}
              </p>
            </div>

            <div className="mt-5 space-y-2">
              {summary.starDistribution.map((row) => (
                <div key={row.star} className="flex items-center gap-3 text-xs">
                  <span className="w-8 font-bold text-on-surface">{row.star} ★</span>
                  <div className="flex-1 h-2 rounded-full bg-surface-container-high overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#c9a227]"
                      style={{ width: `${row.percentage}%` }}
                    />
                  </div>
                  <span className="w-8 text-right text-on-surface-variant font-semibold">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-8 rounded-[24px] border border-outline-variant bg-surface-container-low p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-on-surface">Category Breakdown</h2>
              <div className="flex items-center gap-3 text-xs font-bold">
                <span className="text-amber-600">{summary.needsReplyCount} Needs Reply</span>
                <span className="text-emerald-600">{summary.repliedCount} Replied</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {categoryList.map((cat) => (
                <div
                  key={cat.name}
                  className="rounded-2xl border border-outline-variant bg-surface-container p-4 flex items-center justify-between"
                >
                  <div className="flex items-center gap-3">
                    <span className="material-symbols-outlined text-[#001a43] dark:text-primary">
                      {cat.icon}
                    </span>
                    <span className="text-xs font-bold text-on-surface">{cat.name}</span>
                  </div>
                  <span className="text-sm font-black text-on-surface">
                    {summary.totalReviews > 0 ? cat.score.toFixed(1) : "—"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── Filter Tabs ── */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", `All (${reviews.length})`],
            ["5star", "5 Stars"],
            ["needs_reply", `Needs Reply (${summary?.needsReplyCount ?? 0})`],
            ["replied", `Replied (${summary?.repliedCount ?? 0})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-4 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeTab === key
                ? "bg-[#001a43] text-white"
                : "bg-surface-container text-on-surface-variant border border-outline-variant"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Reviews List ── */}
      {filteredReviews.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant/60">
            reviews
          </span>
          <h3 className="mt-3 text-base font-black text-on-surface">
            {reviews.length === 0 ? "No guest reviews yet" : "No reviews match this filter"}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            Verified reviews submitted by guests after completed stays will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReviews.map((review) => (
            <ReviewCard
              key={review.id}
              review={review}
              onReplySubmit={handleReplySubmit}
            />
          ))}
        </div>
      )}
    </div>
  );
}
