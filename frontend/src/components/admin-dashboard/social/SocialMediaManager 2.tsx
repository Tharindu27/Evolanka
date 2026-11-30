"use client";

import { useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import Panel from "../shared/Panel";
import SearchInput from "../shared/SearchInput";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import Tabs from "../shared/Tabs";
import { formatDate } from "../shared/utils";
import { feedAuthors, feedPosts, getFeedAuthor, type FeedPost } from "@/data/social-feed-data";
import { getPostComments } from "@/data/social-feed-data/feed-comments";
import { useHiddenPosts } from "@/lib/feed-moderation";

type Tab = "all" | "visible" | "hidden";

// Ids shown to admins: T-#### for tourists, P-#### for providers.
const userIds = new Map<string, string>();
let touristCount = 1000;
let providerCount = 2000;
for (const author of feedAuthors) {
  userIds.set(author.id, author.role === "tourist" ? `T-${++touristCount}` : `P-${++providerCount}`);
}

const postCode = (post: FeedPost) => `POST-${post.id.replace(/\D/g, "").padStart(3, "0")}`;

export default function SocialMediaManager() {
  const { hiddenIds, hidePost, showPost } = useHiddenPosts();
  const [tab, setTab] = useState<Tab>("all");
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [slide, setSlide] = useState(0);

  const rows = useMemo(
    () =>
      feedPosts.flatMap((post) => {
        const author = getFeedAuthor(post.authorId);
        return author ? [{ post, author, userId: userIds.get(author.id) ?? author.id }] : [];
      }),
    [],
  );

  const isHidden = (postId: string) => hiddenIds.includes(postId);
  const visible = rows.filter((row) => tab === "all" || (tab === "hidden") === isHidden(row.post.id)).filter((row) =>
    `${postCode(row.post)} ${row.userId} ${row.author.name} ${row.author.role}`.toLowerCase().includes(query.toLowerCase()),
  );
  const selected = rows.find((row) => row.post.id === selectedId) ?? null;
  const comments = selected ? getPostComments(selected.post) : [];

  const open = (postId: string) => {
    setSlide(0);
    setSelectedId(postId);
  };
  const confirmHide = (postId: string) => {
    if (window.confirm("Hide this post from the social feed?")) hidePost(postId);
  };

  return (
    <>
      <Panel
        title="Posts"
        subtitle="Everything tourists and providers have published on the social feed"
        action={<SearchInput value={query} onChange={setQuery} placeholder="Search by post, user or name" />}
      >
        <div className="border-b border-outline-variant px-5 py-3 sm:px-6">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "all", label: "All", count: rows.length },
              { id: "visible", label: "Visible", count: rows.filter((row) => !isHidden(row.post.id)).length },
              { id: "hidden", label: "Hidden", count: rows.filter((row) => isHidden(row.post.id)).length },
            ]}
          />
        </div>
        <TableShell
          headers={["Post ID", "User ID", "Name", "User Type", "Date", "Action"]}
          isEmpty={visible.length === 0}
          empty="No posts match."
        >
          {visible.map(({ post, author, userId }) => {
            const hidden = isHidden(post.id);
            return (
              <tr key={post.id}>
                <td>
                  <p className="font-bold text-on-surface">{postCode(post)}</p>
                  {hidden ? <span className="mt-1 inline-block"><StatusBadge status="Hidden" /></span> : null}
                </td>
                <td className="font-mono text-on-surface">{userId}</td>
                <td className="font-bold text-on-surface">{author.name}</td>
                <td>{author.role === "tourist" ? "Tourist" : "Provider"}</td>
                <td>{formatDate(post.createdAt.slice(0, 10))}</td>
                <td>
                  <div className="flex flex-wrap gap-2">
                    <ActionButton variant="muted" onClick={() => open(post.id)}>See</ActionButton>
                    {hidden ? (
                      <ActionButton onClick={() => showPost(post.id)}>Unhide</ActionButton>
                    ) : (
                      <ActionButton variant="danger" onClick={() => confirmHide(post.id)}>Hide</ActionButton>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </TableShell>
      </Panel>

      {selected ? (
        <Modal
          title={`${postCode(selected.post)} · ${selected.author.name}`}
          subtitle={`${selected.author.role === "tourist" ? "Tourist" : "Provider"} ${selected.userId} · ${formatDate(selected.post.createdAt.slice(0, 10))} · ${selected.post.location}`}
          onClose={() => setSelectedId(null)}
          footer={
            <>
              {isHidden(selected.post.id) ? (
                <ActionButton onClick={() => showPost(selected.post.id)}>Unhide post</ActionButton>
              ) : (
                <ActionButton variant="danger" onClick={() => confirmHide(selected.post.id)}>Hide post</ActionButton>
              )}
              <ActionButton variant="muted" onClick={() => setSelectedId(null)}>Close</ActionButton>
            </>
          }
        >
          <div className="space-y-5">
            {selected.post.images.length > 0 ? (
              <div className="relative overflow-hidden rounded-2xl bg-black">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={selected.post.images[Math.min(slide, selected.post.images.length - 1)]}
                  alt={selected.post.location}
                  className="aspect-[16/10] w-full object-cover"
                />
                {selected.post.images.length > 1 ? (
                  <div className="absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
                    {selected.post.images.map((_, index) => (
                      <button
                        key={index}
                        type="button"
                        aria-label={`Show image ${index + 1}`}
                        onClick={() => setSlide(index)}
                        className={`h-2 w-2 rounded-full ${index === slide ? "bg-white" : "bg-white/50"}`}
                      />
                    ))}
                  </div>
                ) : null}
              </div>
            ) : selected.post.video ? (
              <video src={selected.post.video} controls className="aspect-[16/10] w-full rounded-2xl bg-black object-contain" />
            ) : null}

            <p className="text-sm leading-relaxed text-on-surface">{selected.post.caption}</p>

            {selected.post.tags.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selected.post.tags.map((tag) => (
                  <span key={tag} className="rounded-full bg-surface-container-high px-2.5 py-1 text-[11px] font-bold text-on-surface-variant">
                    #{tag.replace(/^#/, "")}
                  </span>
                ))}
              </div>
            ) : null}

            <p className="text-xs text-on-surface-variant">
              {selected.post.likes} likes · {selected.post.comments} comments
            </p>

            <section aria-label="Comments">
              <h3 className="mb-3 text-sm font-extrabold text-on-surface">Comments</h3>
              {comments.length === 0 ? (
                <p className="text-xs text-on-surface-variant">No comments on this post.</p>
              ) : (
                <ul className="space-y-3">
                  {comments.map((comment) => (
                    <li key={comment.id} className="rounded-xl bg-surface-container px-4 py-3">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-xs font-bold text-on-surface">{comment.author}</p>
                        <p className="text-[11px] text-on-surface-variant">{comment.postedAgo}</p>
                      </div>
                      <p className="mt-1 text-xs text-on-surface-variant">{comment.text}</p>
                    </li>
                  ))}
                </ul>
              )}
              {selected.post.comments > comments.length ? (
                <p className="mt-3 text-[11px] text-on-surface-variant">
                  Showing {comments.length} of {selected.post.comments} comments.
                </p>
              ) : null}
            </section>
          </div>
        </Modal>
      ) : null}
    </>
  );
}
