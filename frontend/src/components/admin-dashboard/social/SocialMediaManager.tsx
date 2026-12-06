"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import KpiCard from "../shared/KpiCard";
import Panel from "../shared/Panel";
import SearchInput from "../shared/SearchInput";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import Tabs from "../shared/Tabs";
import { getErrorMessage } from "@/lib/api";
import {
  accountRef,
  adminDismissReports,
  adminHidePost,
  adminLiftSuspension,
  adminRemovePost,
  adminRestorePost,
  adminSuspendUser,
  adminTogglePin,
  adminUnhidePost,
  adminWarnUser,
  fetchAdminSocial,
  type AdminSocialOverview,
} from "@/lib/social-api";
import AuthorAvatar from "./AuthorAvatar";
import ModerationReasonDialog from "./ModerationReasonDialog";
import PostReviewModal, { type ModerationAction, type ModerationDialogKind } from "./PostReviewModal";
import { imagesOf, postCode, statusOf, userIdOf, videoOf, type ModerationRow } from "./social-utils";

type Tab = "all" | "flagged" | "tourist" | "provider" | "removed";

const dialogCopy: Record<ModerationDialogKind, { title: string; confirm: string; danger?: boolean; duration?: boolean }> = {
  hide: { title: "Hide / unpublish post", confirm: "Hide and notify author" },
  delete: { title: "Delete post", confirm: "Delete and notify author", danger: true },
  warn: { title: "Warn user", confirm: "Send warning" },
  suspend: { title: "Suspend user", confirm: "Suspend and notify", danger: true, duration: true },
};

export default function SocialMediaManager() {
  const [overview, setOverview] = useState<AdminSocialOverview | null>(null);
  const [loadError, setLoadError] = useState("");
  const [actionError, setActionError] = useState("");
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [reviewId, setReviewId] = useState<number | null>(null);
  const [dialog, setDialog] = useState<{ kind: ModerationDialogKind; postId: number } | null>(null);

  const load = useCallback(async () => {
    try {
      setOverview(await fetchAdminSocial());
      setLoadError("");
    } catch (error) {
      setLoadError(getErrorMessage(error));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo<ModerationRow[]>(() => (overview?.posts ?? []).map((post) => ({ post, status: statusOf(post) })), [overview]);
  const activeStories = overview?.activeStories ?? 0;

  // Runs a moderation call, then refreshes the list so every count stays accurate.
  const run = useCallback(
    async (task: () => Promise<unknown>) => {
      setActionError("");
      try {
        await task();
      } catch (error) {
        setActionError(getErrorMessage(error));
      }
      await load();
    },
    [load],
  );

  const isRemoved = (row: ModerationRow) => row.status === "Hidden" || row.status === "Removed";
  const live = rows.filter((row) => row.post.status === "ACTIVE" && !row.post.author.suspendedUntil && row.post.visibility !== "PRIVATE").length;
  const flagged = rows.filter((row) => row.post.reports.length > 0 && row.status !== "Removed").length;
  const hiddenCount = rows.filter((row) => row.status === "Hidden").length;
  const removedCount = rows.filter((row) => row.status === "Removed").length;
  const notRemoved = rows.filter((row) => row.status !== "Removed");

  const inTab: Record<Tab, (row: ModerationRow) => boolean> = {
    all: (row) => row.status !== "Removed",
    flagged: (row) => row.post.reports.length > 0 && row.status !== "Removed",
    tourist: (row) => row.status !== "Removed" && row.post.author.role === "tourist",
    provider: (row) => row.status !== "Removed" && row.post.author.role === "provider",
    removed: isRemoved,
  };
  const needle = query.trim().toLowerCase();
  const visible = rows
    .filter(inTab[tab])
    .filter((row) =>
      `${row.post.author.name} ${row.post.location} ${row.post.caption} ${row.post.serviceName ?? ""} ${row.post.tags.join(" ")}`
        .toLowerCase()
        .includes(needle),
    );

  const reviewing = rows.find((row) => row.post.id === reviewId) ?? null;
  const dialogRow = rows.find((row) => row.post.id === dialog?.postId) ?? null;

  const confirmDialog = (reason: string, note: string, days: number) => {
    if (!dialog || !dialogRow) return;
    const { post } = dialogRow;
    const account = accountRef(post.author);
    const task =
      dialog.kind === "hide"
        ? () => adminHidePost(post.id, reason, note)
        : dialog.kind === "delete"
          ? () => adminRemovePost(post.id, reason, note)
          : dialog.kind === "warn"
            ? () => adminWarnUser(account, reason, note, post.id)
            : () => adminSuspendUser(account, days, reason, note, post.id);
    setDialog(null);
    void run(task);
  };

  const applyAction = (row: ModerationRow, action: ModerationAction) => {
    const { post } = row;
    const task =
      action === "unhide"
        ? () => adminUnhidePost(post.id)
        : action === "restore"
          ? () => adminRestorePost(post.id)
          : action === "dismiss"
            ? () => adminDismissReports(post.id)
            : action === "pin"
              ? () => adminTogglePin(post.id)
              : () => adminLiftSuspension(accountRef(post.author));
    void run(task);
  };

  if (!overview) {
    return loadError ? (
      <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-6 text-sm text-rose-300">
        {loadError}{" "}
        <button type="button" onClick={() => void load()} className="font-bold underline">Try again</button>
      </div>
    ) : (
      <p className="p-6 text-sm text-on-surface-variant">Loading social posts...</p>
    );
  }

  return (
    <>
      {actionError ? (
        <p role="alert" className="mb-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">{actionError}</p>
      ) : null}

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <KpiCard title="Total active posts & stories" value={String(live + activeStories)} note={`${live} posts · ${activeStories} stories live`} icon="forum" accent="navy" />
        <KpiCard title="Reported / flagged posts" value={String(flagged)} note="Reported by users, needs review" icon="flag" accent="gold" />
        <KpiCard title="Hidden / removed posts" value={String(hiddenCount + removedCount)} note={`${hiddenCount} hidden · ${removedCount} removed`} icon="visibility_off" accent="blue" />
      </div>

      <Panel
        title="Posts"
        subtitle="Posts shared by tourists and service providers on the social feed"
        action={<SearchInput value={query} onChange={setQuery} placeholder="Search author, location or content" />}
      >
        <div className="border-b border-outline-variant px-5 py-3 sm:px-6">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "all", label: "All Posts", count: notRemoved.length },
              { id: "flagged", label: "Reported / Flagged", count: flagged },
              { id: "tourist", label: "Tourist Posts", count: notRemoved.filter(inTab.tourist).length },
              { id: "provider", label: "Provider Promos", count: notRemoved.filter(inTab.provider).length },
              { id: "removed", label: "Hidden / Removed", count: hiddenCount + removedCount },
            ]}
          />
        </div>
        <TableShell
          headers={["Author", "Post preview", "Engagement & reports", "Status", "Actions"]}
          isEmpty={visible.length === 0}
          empty="No posts match this view."
        >
          {visible.map((row) => {
            const { post, status } = row;
            const { author, reports } = post;
            const images = imagesOf(post);
            const video = videoOf(post);
            const pinned = post.pinned;
            const warnings = author.warnings;
            return (
              <tr key={post.id}>
                <td>
                  <div className="flex items-center gap-3">
                    <AuthorAvatar author={author} />
                    <div className="min-w-0">
                      <p className="truncate font-bold text-on-surface">{author.name}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-black tracking-wide ${author.role === "tourist" ? "bg-[#003d9b]/15 text-[#8cb5ff]" : "bg-[#c9a227]/15 text-[#ffd977]"}`}>
                          {author.role.toUpperCase()}
                        </span>
                        <span className="font-mono text-[11px]">{userIdOf(author)}</span>
                        {warnings > 0 ? <span className="text-[11px] text-[#ffd977]">{warnings}x warned</span> : null}
                      </div>
                    </div>
                  </div>
                </td>
                <td>
                  <div className="flex max-w-xs items-center gap-3">
                    {images[0] ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={images[0]} alt="" className="h-14 w-14 shrink-0 rounded-lg object-cover" />
                    ) : (
                      <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-[10px] font-bold">{video ? "VIDEO" : "TEXT"}</span>
                    )}
                    <div className="min-w-0">
                      <p className="line-clamp-2 text-on-surface">{post.caption}</p>
                      <p className="mt-1 truncate text-[11px]">
                        {post.location}{post.serviceName ? ` · ${post.serviceName}` : ""} · {postCode(post)}
                        {pinned ? " · Pinned" : ""}
                      </p>
                    </div>
                  </div>
                </td>
                <td>
                  <p className="whitespace-nowrap">{post.likes} likes · {post.comments} comments</p>
                  {reports.length > 0 ? (
                    <span className="mt-1.5 inline-block rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-400">
                      {reports.length} {reports.length === 1 ? "report" : "reports"}
                    </span>
                  ) : (
                    <p className="mt-1.5 text-[11px]">No reports</p>
                  )}
                </td>
                <td><StatusBadge status={status} /></td>
                <td>
                  <div className="flex flex-nowrap items-center gap-2">
                    <ActionButton variant="muted" onClick={() => setReviewId(post.id)}>View</ActionButton>
                    {status === "Removed" ? (
                      <ActionButton onClick={() => applyAction(row, "restore")}>Restore</ActionButton>
                    ) : (
                      <>
                        {status === "Hidden" && post.status === "HIDDEN" ? (
                          <ActionButton onClick={() => applyAction(row, "unhide")}>Unhide</ActionButton>
                        ) : status === "Hidden" ? null : (
                          <ActionButton variant="gold" onClick={() => setDialog({ kind: "hide", postId: post.id })}>Hide</ActionButton>
                        )}
                        <ActionButton variant="danger" onClick={() => setDialog({ kind: "delete", postId: post.id })}>Delete</ActionButton>
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </TableShell>
      </Panel>

      {reviewing ? (
        <PostReviewModal
          row={reviewing}
          onClose={() => setReviewId(null)}
          onOpenDialog={(kind) => setDialog({ kind, postId: reviewing.post.id })}
          onAction={(action) => applyAction(reviewing, action)}
          onChanged={() => void load()}
        />
      ) : null}
      {dialog && dialogRow ? (
        <ModerationReasonDialog
          key={`${dialog.kind}-${dialog.postId}`}
          title={dialogCopy[dialog.kind].title}
          subtitle={`${postCode(dialogRow.post)} · ${dialogRow.post.author.name}`}
          confirmLabel={dialogCopy[dialog.kind].confirm}
          danger={dialogCopy[dialog.kind].danger}
          withDuration={dialogCopy[dialog.kind].duration}
          onConfirm={confirmDialog}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
