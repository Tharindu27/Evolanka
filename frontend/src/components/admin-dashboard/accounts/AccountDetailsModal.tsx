"use client";

import { useEffect, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import StatusBadge from "../shared/StatusBadge";
import { formatDate } from "../shared/utils";
import { accountCode } from "./account-code";
import {
  accountStatusLabels,
  fetchUserAccount,
  type AccountKind,
  type AccountStatusCode,
  type UserAccount,
  type UserAccountDetail,
} from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const locationStatusLabel: Record<string, string> = { DRAFT: "Draft", PENDING: "Pending", APPROVED: "Approved", REJECTED: "Rejected" };
const postStatusLabel: Record<string, string> = { ACTIVE: "Visible", HIDDEN: "Hidden", REMOVED: "Removed" };

const day = (iso: string | null) => (iso ? formatDate(iso.slice(0, 10)) : "—");

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 text-sm font-extrabold text-on-surface">{title}</h3>
      {children}
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-outline-variant p-4 text-center text-xs text-on-surface-variant">{children}</p>;
}

export default function AccountDetailsModal({
  kind,
  id,
  onClose,
  onChangeStatus,
}: {
  kind: AccountKind;
  id: number;
  onClose: () => void;
  onChangeStatus: (account: UserAccount, status: AccountStatusCode) => void;
}) {
  const [account, setAccount] = useState<UserAccountDetail | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetchUserAccount(kind, id)
      .then((data) => active && setAccount(data))
      .catch((err) => active && setError(getErrorMessage(err)));
    return () => {
      active = false;
    };
  }, [kind, id]);

  const fields: [string, string | null | undefined][] = account
    ? [
        ["Email", account.email],
        ["Phone", account.mobileNumber],
        ["Country", account.country],
        ["Gender", account.gender],
        ["Date of birth", account.dateOfBirth ? day(account.dateOfBirth) : null],
        ["Native language", account.nativeLanguage],
        ...(kind === "tourists"
          ? ([
              ["NIC", account.nic],
              ["Passport", account.passportNumber],
            ] as [string, string | null | undefined][])
          : []),
        ["Joined", day(account.joinedAt)],
      ]
    : [];

  return (
    <Modal
      wide
      title={account?.name ?? "Loading account…"}
      subtitle={account ? `${accountCode(kind, account.id)} · ${kind === "tourists" ? "Tourist" : "Service provider"}` : undefined}
      onClose={onClose}
      footer={
        account ? (
          <>
            {account.status === "ACTIVE" ? (
              <ActionButton variant="muted" onClick={() => onChangeStatus(account, "RESTRICTED")}>Restrict</ActionButton>
            ) : null}
            {account.status === "RESTRICTED" ? (
              <ActionButton variant="gold" onClick={() => onChangeStatus(account, "ACTIVE")}>Unrestrict</ActionButton>
            ) : null}
            {account.status === "BANNED" ? (
              <ActionButton variant="gold" onClick={() => onChangeStatus(account, "ACTIVE")}>Unban</ActionButton>
            ) : (
              <ActionButton variant="danger" onClick={() => onChangeStatus(account, "BANNED")}>Ban</ActionButton>
            )}
          </>
        ) : null
      }
    >
      {error ? (
        <p role="alert" className="rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">
          {error}
        </p>
      ) : !account ? (
        <p className="py-10 text-center text-sm text-on-surface-variant" role="status">Loading account details…</p>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-4">
            {account.profilePicture ? (
              <img src={account.profilePicture} alt="" className="h-16 w-16 rounded-2xl object-cover" />
            ) : (
              <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-container text-2xl font-black text-white" aria-hidden="true">
                {account.name.charAt(0).toUpperCase()}
              </span>
            )}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={accountStatusLabels[account.status]} />
                {account.socialSuspendedUntil ? (
                  <span className="rounded-full border border-outline-variant px-2.5 py-1 text-[11px] font-semibold text-on-surface-variant">
                    Social suspended until {day(account.socialSuspendedUntil)}
                  </span>
                ) : null}
              </div>
              {account.statusReason ? (
                <p className="text-xs text-on-surface-variant">
                  Reason: <span className="font-semibold text-on-surface">{account.statusReason}</span>
                  {account.statusChangedAt ? ` · since ${day(account.statusChangedAt)}` : ""}
                </p>
              ) : null}
              {account.bio ? <p className="text-xs leading-relaxed text-on-surface-variant">{account.bio}</p> : null}
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 rounded-xl border border-outline-variant bg-surface-container p-4 text-xs sm:grid-cols-3">
            {fields.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="font-semibold text-on-surface-variant">{label}</dt>
                <dd className="mt-0.5 break-words font-bold text-on-surface">{value || "—"}</dd>
              </div>
            ))}
          </dl>

          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-outline-variant p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Locations submitted</p>
              <p className="mt-1 text-2xl font-black text-on-surface">{account.locationCount}</p>
            </div>
            <div className="rounded-xl border border-outline-variant p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-on-surface-variant">Social posts</p>
              <p className="mt-1 text-2xl font-black text-on-surface">{account.postCount}</p>
            </div>
          </div>

          <Section title="Location contributions">
            {account.locations.length === 0 ? (
              <Empty>No locations submitted yet.</Empty>
            ) : (
              <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant">
                {account.locations.map((location) => (
                  <li key={location.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-on-surface">{location.name}</p>
                      <p className="text-[11px] text-on-surface-variant">
                        {location.district ? `${location.district} · ` : ""}
                        {day(location.submittedAt)}
                      </p>
                    </div>
                    <StatusBadge status={locationStatusLabel[location.status] ?? location.status} />
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Recent posts">
            {account.posts.length === 0 ? (
              <Empty>No social posts yet.</Empty>
            ) : (
              <ul className="divide-y divide-outline-variant rounded-xl border border-outline-variant">
                {account.posts.map((post) => (
                  <li key={post.id} className="flex items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-on-surface">{post.caption.trim() || "Photo / video post"}</p>
                      <p className="text-[11px] text-on-surface-variant">{day(post.createdAt)}</p>
                    </div>
                    <StatusBadge status={postStatusLabel[post.status] ?? post.status} />
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      )}
    </Modal>
  );
}
