"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Panel from "../shared/Panel";
import StatCards from "../shared/StatCards";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import { formatDate } from "../shared/utils";
import { accountCode } from "./account-code";
import AccountDetailsModal from "./AccountDetailsModal";
import AccountStatusModal from "./AccountStatusModal";
import {
  accountStatusLabels,
  fetchUserAccounts,
  type AccountKind,
  type AccountStatusCode,
  type UserAccount,
} from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const selectClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs font-semibold text-on-surface outline-none focus:border-primary";
const inputClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary";

const copy: Record<AccountKind, { singular: string; plural: string; icon: string; totalNote: string }> = {
  tourists: { singular: "tourist", plural: "tourists", icon: "groups", totalNote: "All registered travellers" },
  providers: { singular: "provider", plural: "providers", icon: "storefront", totalNote: "All registered service providers" },
};

function Avatar({ account }: { account: UserAccount }) {
  if (account.profilePicture) {
    return <img src={account.profilePicture} alt="" className="h-9 w-9 shrink-0 rounded-full object-cover" />;
  }
  return (
    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary-container text-xs font-black text-white" aria-hidden="true">
      {account.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

// Lists the real tourist or provider accounts and lets admins restrict, ban or reactivate them.
export default function AccountsManager({ kind }: { kind: AccountKind }) {
  const text = copy[kind];
  const [accounts, setAccounts] = useState<UserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"All" | AccountStatusCode>("All");
  const [detailsId, setDetailsId] = useState<number | null>(null);
  const [pending, setPending] = useState<{ account: UserAccount; status: AccountStatusCode } | null>(null);

  // Bumped by Refresh / Try again to load the list again.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetchUserAccounts(kind)
      .then((items) => {
        if (!active) return;
        setAccounts(items);
        setLoadError("");
      })
      .catch((error) => active && setLoadError(getErrorMessage(error)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [kind, reloadKey]);

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const count = (status: AccountStatusCode) => accounts.filter((item) => item.status === status).length;

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return accounts.filter((item) => {
      const haystack = `${item.name} ${item.email} ${item.mobileNumber ?? ""} ${accountCode(kind, item.id)}`.toLowerCase();
      return (!query || haystack.includes(query)) && (statusFilter === "All" || item.status === statusFilter);
    });
  }, [accounts, search, statusFilter, kind]);

  const onStatusChanged = (updated: UserAccount, message: string) => {
    setAccounts((items) => items.map((item) => (item.id === updated.id ? updated : item)));
    setPending(null);
    setNotice(message);
  };

  const request = (account: UserAccount, status: AccountStatusCode) => {
    setNotice("");
    setPending({ account, status });
  };

  return (
    <div className="space-y-6">
      <StatCards
        label={`${text.singular} summary`}
        items={[
          { label: `Total ${text.plural}`, value: accounts.length, note: text.totalNote, icon: text.icon, tone: kind === "tourists" ? "blue" : "gold" },
          { label: "Active", value: count("ACTIVE"), note: "Full access to the platform", icon: "verified_user", tone: "emerald" },
          { label: "Restricted", value: count("RESTRICTED"), note: "Can browse but not post or submit", icon: "do_not_disturb_on", tone: "slate" },
          { label: "Banned", value: count("BANNED"), note: "Cannot sign in", icon: "block", tone: "red" },
        ]}
      />

      {notice ? (
        <p role="status" className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs font-semibold text-emerald-500">
          <span className="material-symbols-outlined text-base" aria-hidden="true">check_circle</span>
          {notice}
        </p>
      ) : null}

      <Panel
        title={kind === "tourists" ? "Tourists" : "Service Providers"}
        subtitle={loading ? `Loading ${text.plural}…` : `${rows.length} of ${accounts.length} ${text.plural} match the selected filters`}
        action={
          <ActionButton variant="muted" onClick={reload} disabled={loading}>
            <span className={`material-symbols-outlined text-base ${loading ? "animate-spin" : ""}`} aria-hidden="true">refresh</span>
            Refresh
          </ActionButton>
        }
      >
        <div className="grid gap-3 border-b border-outline-variant p-4 sm:grid-cols-2">
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Search
            <input
              aria-label={`Search ${text.plural}`}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, phone or ID"
              className={`w-full ${inputClass}`}
            />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Status
            <select
              aria-label={`Filter ${text.plural} by status`}
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "All" | AccountStatusCode)}
              className={`w-full ${selectClass}`}
            >
              <option value="All">All</option>
              {(Object.keys(accountStatusLabels) as AccountStatusCode[]).map((status) => (
                <option key={status} value={status}>
                  {accountStatusLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loadError ? (
          <div role="alert" className="m-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">
            Could not load {text.plural}: {loadError}
            <ActionButton variant="danger" onClick={reload}>Try again</ActionButton>
          </div>
        ) : null}

        <TableShell
          headers={[kind === "tourists" ? "Tourist" : "Provider", "Contact", "Joined", "Activity", "Status", "Action"]}
          isEmpty={!loading && !loadError && rows.length === 0}
          empty={accounts.length === 0 ? `No ${text.plural} have registered yet.` : `No ${text.plural} match these filters.`}
        >
          {rows.map((account) => (
            <tr key={account.id}>
              <td>
                <div className="flex items-center gap-3">
                  <Avatar account={account} />
                  <div className="min-w-0">
                    <p className="truncate font-bold text-on-surface">{account.name}</p>
                    <p className="mt-0.5 text-[11px]">
                      {accountCode(kind, account.id)}
                      {account.country ? ` · ${account.country}` : ""}
                    </p>
                  </div>
                </div>
              </td>
              <td>
                <p className="text-on-surface">{account.email}</p>
                <p className="mt-0.5 text-[11px]">{account.mobileNumber ?? "No phone number"}</p>
              </td>
              <td className="whitespace-nowrap">{formatDate(account.joinedAt.slice(0, 10))}</td>
              <td className="whitespace-nowrap">
                <span title="Locations submitted">
                  <span className="material-symbols-outlined mr-0.5 align-middle text-sm" aria-hidden="true">location_on</span>
                  {account.locationCount}
                </span>
                <span className="ml-3" title="Social posts">
                  <span className="material-symbols-outlined mr-0.5 align-middle text-sm" aria-hidden="true">photo_library</span>
                  {account.postCount}
                </span>
              </td>
              <td>
                <StatusBadge status={accountStatusLabels[account.status]} />
                {account.statusReason ? (
                  <p className="mt-1 max-w-[180px] truncate text-[11px]" title={account.statusReason}>
                    {account.statusReason}
                  </p>
                ) : null}
              </td>
              <td>
                <div className="flex flex-wrap gap-2">
                  {account.status === "RESTRICTED" ? (
                    <ActionButton variant="gold" onClick={() => request(account, "ACTIVE")}>Unrestrict</ActionButton>
                  ) : account.status === "ACTIVE" ? (
                    <ActionButton variant="muted" onClick={() => request(account, "RESTRICTED")}>Restrict</ActionButton>
                  ) : null}
                  {account.status === "BANNED" ? (
                    <ActionButton variant="gold" onClick={() => request(account, "ACTIVE")}>Unban</ActionButton>
                  ) : (
                    <ActionButton variant="danger" onClick={() => request(account, "BANNED")}>Ban</ActionButton>
                  )}
                  <ActionButton onClick={() => setDetailsId(account.id)}>Details</ActionButton>
                  {kind === "providers" ? (
                    <Link
                      href={`/dashboard/admin/providers/${account.id}/listings`}
                      className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[#c9a227] px-3.5 py-2 text-xs font-bold text-[#001a43] transition hover:bg-[#d8b030] focus:outline-none focus:ring-2 focus:ring-[#c9a227]/50"
                    >
                      <span className="material-symbols-outlined text-base" aria-hidden="true">inventory_2</span>
                      Listings
                    </Link>
                  ) : null}
                </div>
              </td>
            </tr>
          ))}
        </TableShell>
      </Panel>

      {detailsId !== null ? (
        <AccountDetailsModal
          key={detailsId}
          kind={kind}
          id={detailsId}
          onClose={() => setDetailsId(null)}
          onChangeStatus={(account, status) => {
            setDetailsId(null);
            request(account, status);
          }}
        />
      ) : null}

      {pending ? (
        <AccountStatusModal
          kind={kind}
          account={pending.account}
          status={pending.status}
          onClose={() => setPending(null)}
          onDone={onStatusChanged}
        />
      ) : null}
    </div>
  );
}
