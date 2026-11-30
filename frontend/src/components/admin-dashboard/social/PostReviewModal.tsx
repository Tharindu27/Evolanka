"use client";

import { useCallback, useEffect, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import StatusBadge from "../shared/StatusBadge";
import { formatDate } from "../shared/utils";
import { getErrorMessage } from "@/lib/api";
import { adminDeleteComment, fetchAdminComments, timeAgo, type AdminComment } from "@/lib/social-api";
import AuthorAvatar from "./AuthorAvatar";
import { imagesOf, postCode, userIdOf, videoOf, type ModerationRow } from "./social-utils";

export type ModerationDialogKind = "hide" | "delete" | "warn" | "suspend";
export type ModerationAction = "unhide" | "restore" | "dismiss" | "pin" | "lift";

interface PostReviewModalProps {
  row: ModerationRow;
  onClose: () => void;
  onOpenDialog: (kind: ModerationDialogKind) => void;
  onAction: (action: ModerationAction) => void;
  // Called after a comment is deleted so the list counts refresh.
  onChanged: () => void;
}

const sectionTitle = "mb-2 text-xs font-extrabold uppercase tracking-[0.12em] text-on-surface-variant";

export default function PostReviewModal({ row, onClose, onOpenDialog, onAction, onChanged }: PostReviewModalProps) {
  const { post, status } = row;
  const { author, reports } = post;
  const [slide, setSlide] = useState(0);
  const [comments, setComments] = useState<AdminComment[] | null>(null);
  const [error, setError] = useState("");

  const images = imagesOf(post);
  const video = videoOf(post);
  const suspendedUntil = author.suspendedUntil;
  const removed = status === "Hidden" || status === "Removed";

  const loadComments = useCallback(async () => {
    try {
      setComments(await fetchAdminComments(post.id));
    } catch (failure) {
      setComments([]);
      setError(getErrorMessage(failure));
    }
  }, [post.id]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const deleteComment = async (comment: AdminComment) => {
    if (!window.confirm("Delete this comment?")) return;
    setError("");
    try {
      await adminDeleteComment(comment.id);
      await loadComments();
      onChanged();
    } catch (failure) {
      setError(getErrorMessage(failure));
    }
  };

  return (
    <Modal
      wide
      title={`${postCode(post)} · ${author.name}`}
      subtitle={`${author.role === "tourist" ? "Tourist" : "Provider"} ${userIdOf(author)} · ${formatDate(post.createdAt.slice(0, 10))} · ${post.location || "No location"}`}
      onClose={onClose}
      footer={<ActionButton variant="muted" onClick={onClose}>Close</ActionButton>}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={status} />
          {post.pinned ? <span className="rounded-full bg-[#c9a227]/15 px-2.5 py-1 text-[11px] font-bold text-[#ffd977]">Pinned to top of feed</span> : null}
          {post.visibility !== "PUBLIC" ? (
            <span className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
              {post.visibility === "MEMBERS" ? "Members only" : "Private"}
            </span>
          ) : null}
          {post.moderationReason ? <span className="text-xs text-on-surface-variant">Moderated for: {post.moderationReason}</span> : null}
        </div>

        <section>
          <h3 className={sectionTitle}>Full content</h3>
          {images.length > 0 ? (
            <div className="mb-3 space-y-2">
              <div className="overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={images[Math.min(slide, images.length - 1)]} alt={post.location} className="aspect-[16/9] w-full object-cover" />
              </div>
              {images.length > 1 ? (
                <div className="flex gap-2">
                  {images.map((image, index) => (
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
          ) : null}
          {video ? <video src={video} controls className="mb-3 aspect-[16/9] w-full rounded-2xl bg-black object-contain" /> : null}
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-on-surface">{post.caption}</p>
          {post.serviceName ? <p className="mt-2 text-xs text-on-surface-variant">Featured service: <span className="font-bold text-on-surface">{post.serviceName}</span></p> : null}
          {post.tags.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {post.tags.map((tag) => (
                <span key={tag} className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">#{tag.replace(/^#/, "")}</span>
              ))}
            </div>
          ) : null}
          <p className="mt-3 text-xs text-on-surface-variant">{post.likes} likes · {post.comments} comments</p>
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
                    <span className="text-[11px] text-on-surface-variant">{report.reporterName} · {formatDate(report.createdAt.slice(0, 10))}</span>
                  </div>
                  {report.note ? <p className="mt-1.5 text-xs text-on-surface-variant">{report.note}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-label="Comments">
          <h3 className={sectionTitle}>Comments ({comments?.length ?? post.comments})</h3>
          {error ? <p className="mb-2 text-xs font-semibold text-rose-400">{error}</p> : null}
          {comments === null ? (
            <p className="text-xs text-on-surface-variant">Loading comments...</p>
          ) : comments.length === 0 ? (
            <p className="text-xs text-on-surface-variant">No comments on this post.</p>
          ) : (
            <ul className="space-y-2">
              {comments.map((comment) => (
                <li key={comment.id} className="flex items-start justify-between gap-3 rounded-xl bg-surface-container px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-on-surface">{comment.authorName} <span className="font-normal text-on-surface-variant">· {timeAgo(comment.createdAt)}</span></p>
                    <p className="mt-1 whitespace-pre-wrap break-words text-xs text-on-surface-variant">{comment.text}</p>
                  </div>
                  <ActionButton variant="danger" onClick={() => void deleteComment(comment)}>Delete</ActionButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <h3 className={sectionTitle}>Author</h3>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface-container px-4 py-3">
            <div className="flex items-center gap-3">
              <AuthorAvatar author={author} />
              <div>
                <p className="text-sm font-bold text-on-surface">{author.name}</p>
                <p className="text-[11px] text-on-surface-variant">
                  {userIdOf(author)} · {author.country ?? (author.role === "provider" ? "Service provider" : "Tourist")}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 text-[11px] font-bold">
              <span className="rounded-full bg-surface-container-high px-2.5 py-1">{author.warnings} {author.warnings === 1 ? "warning" : "warnings"}</span>
              {suspendedUntil ? <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-rose-400">Suspended until {formatDate(suspendedUntil.slice(0, 10))}</span> : null}
            </div>
          </div>
        </section>

        <section>
          <h3 className={sectionTitle}>Moderation actions</h3>
          <div className="flex flex-wrap gap-2">
            {status === "Removed" ? (
              <ActionButton onClick={() => onAction("restore")}>Restore post</ActionButton>
            ) : (
              <>
                {post.status === "HIDDEN" ? (
                  <ActionButton onClick={() => onAction("unhide")}>Unhide post</ActionButton>
                ) : status === "Hidden" ? null : (
                  <ActionButton variant="gold" onClick={() => onOpenDialog("hide")}>Hide / Unpublish</ActionButton>
                )}
                {reports.length > 0 ? <ActionButton variant="muted" onClick={() => onAction("dismiss")}>Dismiss reports</ActionButton> : null}
                {!removed && post.visibility === "PUBLIC" ? (
                  <ActionButton variant="muted" onClick={() => onAction("pin")}>{post.pinned ? "Unpin post" : "Feature / Pin post"}</ActionButton>
                ) : null}
                <ActionButton variant="danger" onClick={() => onOpenDialog("delete")}>Delete post</ActionButton>
              </>
            )}
            <ActionButton variant="muted" onClick={() => onOpenDialog("warn")}>Warn user</ActionButton>
            {suspendedUntil ? (
              <ActionButton onClick={() => onAction("lift")}>Lift suspension</ActionButton>
            ) : (
              <ActionButton variant="danger" onClick={() => onOpenDialog("suspend")}>Suspend user</ActionButton>
            )}
          </div>
        </section>
      </div>
    </Modal>
  );
}
