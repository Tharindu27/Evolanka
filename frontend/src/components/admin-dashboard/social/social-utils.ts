import { reportReasons } from "@/data/social-feed-data";
import type { AdminPost, AdminPostAuthor } from "@/lib/social-api";

export type ModerationStatus = "Active" | "Flagged" | "Hidden" | "Removed";

export type ModerationRow = { post: AdminPost; status: ModerationStatus };

// Ids shown to admins: T-#### for tourists, P-#### for providers.
export const userIdOf = (author: Pick<AdminPostAuthor, "role" | "accountId">) =>
  `${author.role === "tourist" ? "T" : "P"}-${String(author.accountId).padStart(4, "0")}`;

export const postCode = (post: Pick<AdminPost, "id">) => `POST-${String(post.id).padStart(3, "0")}`;

export const moderationReasons: string[] = [...reportReasons, "Other"];

export const initialsOf = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

export const statusOf = (post: AdminPost): ModerationStatus =>
  post.status === "REMOVED"
    ? "Removed"
    : post.status === "HIDDEN" || post.author.suspendedUntil
      ? "Hidden"
      : post.reports.length > 0
        ? "Flagged"
        : "Active";

export const imagesOf = (post: AdminPost) => post.media.filter((item) => item.type === "IMAGE").map((item) => item.url);

export const videoOf = (post: AdminPost) => post.media.find((item) => item.type === "VIDEO")?.url;
