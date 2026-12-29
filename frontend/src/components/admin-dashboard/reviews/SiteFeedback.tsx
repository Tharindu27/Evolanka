"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import ActionButton from "../shared/ActionButton";
import KpiCard from "../shared/KpiCard";
import Panel from "../shared/Panel";
import Tabs from "../shared/Tabs";
import { formatDate } from "../shared/utils";
import { useAdminSession } from "../AdminSessionProvider";
import {
  fetchSiteFeedback,
  withdrawFeedbackFromSite,
  type FeedbackGroup,
  type SiteFeedbackItem,
  type SiteFeedbackSummary,
} from "@/lib/admin-api";

const PERIODS = [
  { days: 30, label: "Last 30 days" },
  { days: 90, label: "Last 90 days" },
  { days: 365, label: "Last 12 months" },
  { days: null, label: "All time" },
] as const;

type Loaded = { key: string; summary: SiteFeedbackSummary; items: SiteFeedbackItem[]; limited: boolean };

// NPS bands: 0-6 detractor, 7-8 passive, 9-10 promoter.
const band = (score: number) => (score >= 9 ? "promoter" : score >= 7 ? "passive" : "detractor");
// Inline colours: these exact shades are not otherwise used, so Tailwind classes for them may not be generated.
const bandColor = { promoter: "#10b981", passive: "#c9a227", detractor: "#f43f5e" };
const bandText = { promoter: "#047857", passive: "#8a6a0c", detractor: "#e11d48" };

const errorText = (error: unknown) =>
  axios.isAxiosError<{ message?: string }>(error)
    ? (error.response?.data?.message ?? "Could not load feedback.")
    : "Could not load feedback.";

export default function SiteFeedback() {
  const { admin } = useAdminSession();
  const canModerate = admin.role === "SUPER_ADMIN" || admin.role === "CONTENT_MODERATOR";
  const [group, setGroup] = useState<FeedbackGroup>("all");
  const [days, setDays] = useState<number | null>(90);
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const key = `${group}:${days ?? "all"}`;
  const loading = data?.key !== key && error?.key !== key;

  useEffect(() => {
    let cancelled = false;
    fetchSiteFeedback(group, days)
      .then((result) => {
        if (!cancelled) setData({ key, ...result });
      })
      .catch((err: unknown) => {
        if (!cancelled) setError({ key, message: errorText(err) });
      });
    return () => {
      cancelled = true;
    };
  }, [group, days, key]);

  const withdraw = async (id: number) => {
    setBusyId(id);
    try {
      await withdrawFeedbackFromSite(id);
      setData(
        (current) =>
          current && {
            ...current,
            summary: { ...current.summary, publicOk: Math.max(0, current.summary.publicOk - 1) },
            items: current.items
              .map((item) => (item.id === id ? { ...item, allowPublic: false } : item))
              // In the "Website OK" view the withdrawn comment no longer belongs.
              .filter((item) => group !== "public" || item.allowPublic),
          },
      );
    } catch (err) {
      window.alert(errorText(err));
    } finally {
      setBusyId(null);
    }
  };

  const summary = data?.summary;
  const maxScoreCount = Math.max(1, ...(summary?.scores ?? [0]));

  return (
    <section className="space-y-5" aria-label="Site feedback">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-extrabold text-on-surface">Site feedback</h2>
          <p className="mt-0.5 text-xs text-on-surface-variant">
            Answers to “How likely are you to recommend Evolanka?”, asked after a traveler saves a trip.
          </p>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-on-surface-variant">
          Period
          <select
            value={days ?? "all"}
            onChange={(event) => setDays(event.target.value === "all" ? null : Number(event.target.value))}
            className="rounded-xl border border-outline-variant bg-surface px-3 py-2 text-xs font-bold text-on-surface outline-none focus:border-[#315b96]"
          >
            {PERIODS.map((period) => (
              <option key={period.label} value={period.days ?? "all"}>
                {period.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="NPS"
          value={summary?.nps == null ? "–" : `${summary.nps > 0 ? "+" : ""}${summary.nps}`}
          note="% promoters minus % detractors"
          icon="speed"
          accent={summary?.nps == null ? "slate" : summary.nps >= 30 ? "emerald" : summary.nps >= 0 ? "gold" : "red"}
        />
        <KpiCard
          title="Responses"
          value={(summary?.total ?? 0).toLocaleString("en-US")}
          note={summary?.average == null ? "No answers yet" : `Average score ${summary.average} / 10`}
          icon="how_to_vote"
          accent="navy"
        />
        <KpiCard
          title="Promoters / Detractors"
          value={summary ? `${summary.promoters} / ${summary.detractors}` : "–"}
          note={summary ? `${summary.passives} passive (7-8)` : "Scores 9-10 vs 0-6"}
          icon="thumbs_up_down"
          accent="blue"
        />
        <KpiCard
          title="Comments"
          value={(summary?.withComment ?? 0).toLocaleString("en-US")}
          note={`${summary?.publicOk ?? 0} agreed to be shown on the website`}
          icon="chat"
          accent="gold"
        />
      </div>

      <div className="space-y-6">
        <Panel title="Score spread" subtitle="How many travelers gave each score">
          <div className="flex h-44 items-end gap-1.5 px-5 pb-3 pt-6 sm:px-6" role="list">
            {(summary?.scores ?? Array<number>(11).fill(0)).map((count, score) => (
              <div
                key={score}
                role="listitem"
                className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                title={`Score ${score}: ${count}`}
              >
                <span className="text-[10px] font-bold text-on-surface-variant">{count || ""}</span>
                <div
                  className="w-full rounded-t-md"
                  style={{
                    height: `${(count / maxScoreCount) * 100}%`,
                    minHeight: count ? 4 : 0,
                    maxWidth: 48,
                    backgroundColor: bandColor[band(score)],
                  }}
                />
                <span className="text-[11px] font-bold text-on-surface">{score}</span>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-3 border-t border-outline-variant px-5 py-3 text-[11px] font-semibold text-on-surface-variant sm:px-6">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bandColor.detractor }} />
              Detractors 0-6
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bandColor.passive }} />
              Passives 7-8
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: bandColor.promoter }} />
              Promoters 9-10
            </span>
          </div>
        </Panel>

        <Panel title="Answers" subtitle={data?.limited ? "Showing the newest 200" : "Newest first"}>
          <div className="border-b border-outline-variant px-5 py-3 sm:px-6">
            <Tabs<FeedbackGroup>
              value={group}
              onChange={setGroup}
              tabs={[
                { id: "all", label: "All", count: summary?.total },
                { id: "promoters", label: "Promoters", count: summary?.promoters },
                { id: "passives", label: "Passives", count: summary?.passives },
                { id: "detractors", label: "Detractors", count: summary?.detractors },
                { id: "comments", label: "With comment", count: summary?.withComment },
                { id: "public", label: "Website OK", count: summary?.publicOk },
              ]}
            />
          </div>
          {error?.key === key ? (
            <p className="px-5 py-10 text-center text-sm text-rose-600" role="alert">
              {error.message}
            </p>
          ) : loading ? (
            <p className="px-5 py-10 text-center text-sm text-on-surface-variant" role="status">
              Loading feedback…
            </p>
          ) : !data || data.items.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-on-surface-variant">No feedback in this view yet.</p>
          ) : (
            <ul className="max-h-[560px] divide-y divide-outline-variant overflow-y-auto">
              {data.items.map((item) => (
                <li key={item.id} className="flex gap-4 p-5 sm:px-6">
                  <span
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-lg font-black"
                    style={{ color: bandText[band(item.score)], backgroundColor: `${bandColor[band(item.score)]}26` }}
                    aria-label={`Score ${item.score} of 10`}
                  >
                    {item.score}
                  </span>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-on-surface">
                          {item.tourist.name}
                          {item.tourist.country ? (
                            <span className="font-medium text-on-surface-variant"> · {item.tourist.country}</span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-on-surface-variant">
                          {item.tourist.email} · {formatDate(item.createdAt)}
                          {item.itinerary ? ` · after saving “${item.itinerary.name}” (${item.itinerary.days} days)` : ""}
                        </p>
                      </div>
                      {item.allowPublic ? (
                        <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 text-[11px] font-bold text-emerald-700">
                          Website OK
                        </span>
                      ) : null}
                    </div>
                    {item.comment ? (
                      <p className="whitespace-pre-line text-sm leading-relaxed text-on-surface-variant">“{item.comment}”</p>
                    ) : (
                      <p className="text-xs italic text-on-surface-variant/70">No comment</p>
                    )}
                    {item.allowPublic && canModerate ? (
                      <ActionButton variant="danger" disabled={busyId === item.id} onClick={() => void withdraw(item.id)}>
                        {busyId === item.id ? "Removing…" : "Don’t show on website"}
                      </ActionButton>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </section>
  );
}
