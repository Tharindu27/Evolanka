"use client";

import { useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import StatusBadge from "../shared/StatusBadge";
import { formatDate } from "../shared/utils";
import type { FeedAuthor, FeedPost } from "@/data/social-feed-data";
import { getPostComments } from "@/data/social-feed-data/feed-comments";
import type { FeedReport } from "@/data/social-feed-data/feed-reports";
import { useFeedModeration } from "@/lib/feed-moderation";
import AuthorAvatar from "./AuthorAvatar";
import { postCode, userIdOf } from "./social-utils";

export type ModerationRow = {
  post: FeedPost;
  author: FeedAuthor;
  reports: FeedReport[];
  status: "Active" | "Flagged" | "Hidden" | "Removed";
};

export type ModerationDialogKind = "hide" | "delete" | "warn" | "suspend";

interface PostReviewModalProps {
  row: ModerationRow;
  onClose: () => void;
  onOpenDialog: (kind: ModerationDialogKind) => void;
}

const sectionTitle = "mb-2 text-xs font-extrabold uppercase tracking-[0.12em] text-on-surface-variant";

export default function PostReviewModal({ row, onClose, onOpenDialog }: PostReviewModalProps) {
  const { post, author, reports, status } = row;
  const moderation = useFeedModeration();
  const { state } = moderation;
  const [slide, setSlide] = useState(0);

  const comments = getPostComments(post).filter((comment) => !state.deletedComments.includes(comment.id));
  const commentTotal = post.comments - (getPostComments(post).length - comments.length);
  const pinned = state.pinned.includes(post.id);
  const warnings = state.warnings[author.id] ?? 0;
  const suspension = state.suspended[author.id];
  const history = state.log.filter((entry) => entry.authorId === author.id).slice(0, 3);
  const removed = status === "Hidden" || status === "Removed";

  return (
    <Modal
      wide
      title={`${postCode(post)} · ${author.name}`}
      subtitle={`${author.role === "tourist" ? "Tourist" : "Provider"} ${userIdOf(author.id)} · ${formatDate(post.createdAt.slice(0, 10))} · ${post.location}`}
      onClose={onClose}
      footer={<ActionButton variant="muted" onClick={onClose}>Close</ActionButton>}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} />
          {pinned ? <span className="rounded-full bg-[#c9a227]/15 px-2.5 py-1 text-[11px] font-bold text-[#ffd977]">Pinned to top of feed</span> : null}
          {state.hidden[post.id] ? <span className="text-xs text-on-surface-variant">Hidden for: {state.hidden[post.id]}</span> : null}
        </div>

        <section>
          <h3 className={sectionTitle}>Full content</h3>
          {post.images.length > 0 ? (
            <div className="mb-3 space-y-2">
              <div className="overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={post.images[Math.min(slide, post.images.length - 1)]} alt={post.location} className="aspect-[16/9] w-full object-cover" />
              </div>
              {post.images.length > 1 ? (
                <div className="flex gap-2">
                  {post.images.map((image, index) => (
                    <button
                      key={image + index}
                      type="button"
                      aria-label={`Show image ${index + 1}`}
                      onClick={() => setSlide(index)}
                      className={`overflow-hidden rounded-lg border-2 ${index === slide ? "border-[#c9a227]" : "border-transparent opacity-70"}`}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={image} alt="" className="h-14 w-20 object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
          ) : post.video ? (
            <video src={post.video} controls className="mb-3 aspect-[16/9] w-full rounded-2xl bg-black object-contain" />
          ) : null}
          <p className="text-sm leading-relaxed text-on-surface">{post.caption}</p>
          {post.featuredService ? <p className="mt-2 text-xs text-on-surface-variant">Featured service: <span className="font-bold text-on-surface">{post.featuredService}</span></p> : null}
          {post.tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">#{tag.replace(/^#/, "")}</span>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-xs text-on-surface-variant">{post.likes} likes · {commentTotal} comments</p>
        </section>

        <section>
          <h3 className={sectionTitle}>Reports ({reports.length})</h3>
          {reports.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No open reports on this post.</p>
          ) : (
            <ul className="space-y-2">
              {reports.map((report) => (
                <li key={report.id} className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-4 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-full bg-rose-500/15 px-2.5 py-0.5 text-[11px] font-bold text-rose-400">{report.reason}</span>
                    <span className="text-[11px] text-on-surface-variant">{report.reporter} · {formatDate(report.reportedAt.slice(0, 10))}</span>
                  </div>
                  {report.note ? <p className="mt-1.5 text-xs text-on-surface-variant">{report.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Comments">
          <h3 className={sectionTitle}>Comments ({commentTotal})</h3>
          {comments.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No comments on this post.</p>
          ) : (
            <ul className="space-y-2">
              {comments.map((comment) => (
                <li key={comment.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-container px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-on-surface">{comment.author} <span className="font-normal text-on-surface-variant">· {comment.postedAgo}</span></p>
                    <p className="mt-1 text-xs text-on-surface-variant">{comment.text}</p>
                  </div>
                  <ActionButton
                    variant="danger"
                    onClick={() => {
                      if (window.confirm("Delete this comment?")) moderation.deleteComment(comment.id);
                    }}
                  >
                    Delete
                  </ActionButton>
                </li>
              ))}
            </ul>
          )}
          {commentTotal > comments.length ? <p className="mt-2 text-[11px] text-on-surface-variant">Showing {comments.length} of {commentTotal} comments.</p> : null}
        </section>

        <section>
          <h3 className={sectionTitle}>Author</h3>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container px-4 py-3">
            <div className="flex items-center gap-3">
              <AuthorAvatar author={author} />
              <div>
                <p className="text-sm font-bold text-on-surface">{author.name}</p>
                <p className="text-[11px] text-on-surface-variant">
                  {userIdOf(author.id)} · {author.providerType ?? author.country ?? "Tourist"}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-full bg-surface-container-high px-2.5 py-1">{warnings} {warnings === 1 ? "warning" : "warnings"}</span>
              {suspension ? <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-400">Suspended until {formatDate(suspension.until.slice(0, 10))}</span> : null}
            </div>
          </div>
          {history.length > 0 ? (
            <ul className="mt-2 space-y-1 text-[11px] text-on-surface-variant">
              {history.map((entry) => (
                <li key={entry.id}>Sent {formatDate(entry.at.slice(0, 10))}: {entry.message}</li>
              ))}
            </ul>
          ) : null}
        </section>

        <section>
          <h3 className={sectionTitle}>Moderation actions</h3>
          <div className="flex flex-wrap gap-2">
            {status === "Removed" ? (
              <ActionButton onClick={() => moderation.restorePost(post.id)}>Restore post</ActionButton>
            ) : (
              <>
                {status === "Hidden" ? (
                  <ActionButton onClick={() => moderation.showPost(post.id)}>Unhide post</ActionButton>
                ) : (
                  <ActionButton variant="gold" onClick={() => onOpenDialog("hide")}>Hide / Unpublish</ActionButton>
                )}
                {reports.length > 0 ? <ActionButton variant="muted" onClick={() => moderation.dismissReports(post.id)}>Dismiss reports</ActionButton> : null}
                {!removed ? (
                  <ActionButton variant="muted" onClick={() => moderation.togglePin(post.id)}>{pinned ? "Unpin post" : "Feature / Pin post"}</ActionButton>
                ) : null}
                <ActionButton variant="danger" onClick={() => onOpenDialog("delete")}>Delete post</ActionButton>
              </>
            )}
            <ActionButton variant="muted" onClick={() => onOpenDialog("warn")}>Warn user</ActionButton>
            {suspension ? (
              <ActionButton onClick={() => moderation.liftSuspension(author.id)}>Lift suspension</ActionButton>
            ) : (
              <ActionButton variant="danger" onClick={() => onOpenDialog("suspend")}>Suspend user</ActionButton>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
