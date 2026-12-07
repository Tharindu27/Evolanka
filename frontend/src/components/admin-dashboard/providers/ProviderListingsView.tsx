"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Modal from "../shared/Modal";
import Panel from "../shared/Panel";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import { formatDate } from "../shared/utils";
import { accountCode } from "../accounts/account-code";
import {
  accountStatusLabels,
  fetchProviderListings,
  listingCategoryLabels,
  type ListingCategory,
  type ProviderListing,
  type ProviderListings,
} from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const selectClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs font-semibold text-on-surface outline-none focus:border-primary";
const inputClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary";

const categoryIcons: Record<ListingCategory, string> = {
  HOTEL: "hotel",
  TOUR_GUIDE: "hiking",
  RENTAL: "directions_car",
  TAXI: "local_taxi",
};

// Category-specific column shown next to the common ones.
const extraColumn: Record<ListingCategory, { header: string; key: string }> = {
  HOTEL: { header: "Rooms", key: "Rooms" },
  TOUR_GUIDE: { header: "Languages", key: "Languages" },
  RENTAL: { header: "Vehicles", key: "Vehicles" },
  TAXI: { header: "Vehicle", key: "Vehicle" },
};

// Listing statuses come from different services; show them in the admin's usual words.
const statusLabel = (status: string) => {
  const map: Record<string, string> = { ACTIVE: "Active", APPROVED: "Approved", PENDING: "Pending", REJECTED: "Rejected", SUSPENDED: "Restricted", INACTIVE: "Hidden" };
  return map[status.toUpperCase()] ?? status.charAt(0).toUpperCase() + status.slice(1).toLowerCase();
};

type Tab = "ALL" | ListingCategory;

function ListingDetailsModal({ listing, onClose }: { listing: ProviderListing; onClose: () => void }) {
  return (
    <Modal wide title={listing.title} subtitle={`${listingCategoryLabels[listing.category]} · ${listing.id}`} onClose={onClose}>
      <div className="space-y-5">
        {listing.coverImage ? <img src={listing.coverImage} alt="" className="h-52 w-full rounded-2xl object-cover" /> : null}
        <dl className="grid grid-cols-2 gap-4 rounded-xl border border-outline-variant bg-surface-container p-4 text-xs sm:grid-cols-3">
          {[
            ["Category", listingCategoryLabels[listing.category]],
            ["Location", listing.location ?? "—"],
            ["Price", listing.price ?? "—"],
            ["Created", formatDate(listing.createdAt.slice(0, 10))],
            ...Object.entries(listing.details),
          ].map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="font-semibold text-on-surface-variant">{label}</dt>
              <dd className="mt-0.5 break-words font-bold text-on-surface">{value}</dd>
            </div>
          ))}
          <div>
            <dt className="font-semibold text-on-surface-variant">Status</dt>
            <dd className="mt-0.5">
              <StatusBadge status={statusLabel(listing.status)} />
            </dd>
          </div>
        </dl>
      </div>
    </Modal>
  );
}

// Every listing a provider has added, split by service category.
export default function ProviderListingsView({ providerId }: { providerId: number }) {
  const [data, setData] = useState<ProviderListings | null>(null);
  const [error, setError] = useState("");
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<Tab>("ALL");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selected, setSelected] = useState<ProviderListing | null>(null);

  useEffect(() => {
    let active = true;
    fetchProviderListings(providerId)
      .then((result) => {
        if (!active) return;
        setData(result);
        setError("");
      })
      .catch((err) => active && setError(getErrorMessage(err)));
    return () => {
      active = false;
    };
  }, [providerId, reloadKey]);

  const listings = useMemo(() => data?.listings ?? [], [data]);
  const inTab = useMemo(() => (tab === "ALL" ? listings : listings.filter((item) => item.category === tab)), [listings, tab]);
  const statuses = useMemo(() => [...new Set(inTab.map((item) => statusLabel(item.status)))].sort(), [inTab]);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return inTab.filter(
      (item) =>
        (!query || `${item.title} ${item.location ?? ""} ${item.id}`.toLowerCase().includes(query)) &&
        (statusFilter === "All" || statusLabel(item.status) === statusFilter),
    );
  }, [inTab, search, statusFilter]);

  const category = data?.categories.find((item) => item.category === tab);
  const connectedCount = data?.categories.filter((item) => item.connected).length ?? 0;
  const headers = ["Listing", ...(tab === "ALL" ? ["Category"] : [extraColumn[tab].header]), "Location", "Price", "Created", "Status", "Action"];

  const emptyMessage = (() => {
    if (tab !== "ALL" && category && !category.connected) {
      return `${listingCategoryLabels[tab]} listings are not connected to the backend yet, so they cannot be shown here.`;
    }
    if (listings.length === 0) return connectedCount === 0 ? "Listings are not connected to the backend yet." : "This provider has not added any listings yet.";
    if (inTab.length === 0 && tab !== "ALL") return `This provider has no ${listingCategoryLabels[tab].toLowerCase()} listings.`;
    return "No listings match these filters.";
  })();

  const changeTab = (next: Tab) => {
    setTab(next);
    setStatusFilter("All");
  };

  const provider = data?.provider;

  return (
    <div className="space-y-6">
      <div>
        <Link href="/dashboard/admin/providers" className="mb-3 inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline">
          <span className="material-symbols-outlined text-base" aria-hidden="true">arrow_back</span>
          Back to providers
        </Link>
        <div className="flex flex-wrap items-center gap-4">
          {provider?.profilePicture ? (
            <img src={provider.profilePicture} alt="" className="h-14 w-14 rounded-2xl object-cover" />
          ) : (
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary-container text-xl font-black text-white" aria-hidden="true">
              {provider?.name.charAt(0).toUpperCase() ?? "…"}
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#c9a227]">Provider listings</p>
            <h1 className="text-2xl font-black tracking-tight text-on-surface">{provider?.name ?? "Loading provider…"}</h1>
            {provider ? (
              <p className="mt-0.5 text-xs text-on-surface-variant">
                {accountCode("providers", provider.id)} · {provider.email}
                {provider.mobileNumber ? ` · ${provider.mobileNumber}` : ""}
              </p>
            ) : null}
          </div>
          {provider ? <StatusBadge status={accountStatusLabels[provider.status]} /> : null}
        </div>
      </div>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">
          Could not load listings: {error}
          <ActionButton variant="danger" onClick={() => setReloadKey((key) => key + 1)}>Try again</ActionButton>
        </div>
      ) : null}

      {/* Category cards double as the filter tabs. */}
      <div role="tablist" aria-label="Listing categories" className="grid gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {(["ALL", "HOTEL", "TOUR_GUIDE", "RENTAL", "TAXI"] as Tab[]).map((item) => {
          const info = item === "ALL" ? null : data?.categories.find((entry) => entry.category === item);
          const count = item === "ALL" ? listings.length : (info?.count ?? 0);
          const active = tab === item;
          return (
            <button
              key={item}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => changeTab(item)}
              className={`flex items-center gap-3 rounded-2xl border p-4 text-left transition ${
                active
                  ? "border-[#c9a227] bg-[#c9a227]/10 shadow-[0_10px_24px_rgba(201,162,39,0.15)]"
                  : "border-outline-variant bg-surface-container-low hover:border-[#c9a227]/50"
              }`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${active ? "bg-[#c9a227] text-[#001a43]" : "bg-surface-container-high text-on-surface"}`}>
                <span className="material-symbols-outlined text-[20px]" aria-hidden="true">{item === "ALL" ? "apps" : categoryIcons[item]}</span>
              </span>
              <span className="min-w-0">
                <span className="block text-xs font-bold text-on-surface">{item === "ALL" ? "All listings" : listingCategoryLabels[item]}</span>
                <span className="block text-[11px] text-on-surface-variant">
                  {!data ? "…" : info && !info.connected ? "Not connected yet" : `${count} listing${count === 1 ? "" : "s"}`}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      <Panel
        title={tab === "ALL" ? "All listings" : `${listingCategoryLabels[tab]} listings`}
        subtitle={data ? `${rows.length} of ${inTab.length} listings shown` : "Loading listings…"}
      >
        <div className="grid gap-3 border-b border-outline-variant p-4 sm:grid-cols-2">
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Search
            <input aria-label="Search listings" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Listing name, location or ID" className={`w-full ${inputClass}`} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Status
            <select aria-label="Filter listings by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={`w-full ${selectClass}`}>
              <option>All</option>
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
        </div>

        <TableShell headers={headers} isEmpty={Boolean(data) && rows.length === 0} empty={emptyMessage}>
          {rows.map((listing) => (
            <tr key={listing.id}>
              <td>
                <div className="flex items-center gap-3">
                  {listing.coverImage ? (
                    <img src={listing.coverImage} alt="" className="h-10 w-14 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <span className="flex h-10 w-14 shrink-0 items-center justify-center rounded-lg bg-surface-container-high text-on-surface-variant">
                      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">{categoryIcons[listing.category]}</span>
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="truncate font-bold text-on-surface">{listing.title}</p>
                    <p className="mt-0.5 text-[11px]">{listing.id}</p>
                  </div>
                </div>
              </td>
              <td>{tab === "ALL" ? listingCategoryLabels[listing.category] : (listing.details[extraColumn[tab].key] ?? "—")}</td>
              <td>{listing.location ?? "—"}</td>
              <td className="whitespace-nowrap">{listing.price ?? "—"}</td>
              <td className="whitespace-nowrap">{formatDate(listing.createdAt.slice(0, 10))}</td>
              <td>
                <StatusBadge status={statusLabel(listing.status)} />
              </td>
              <td>
                <ActionButton onClick={() => setSelected(listing)}>View details</ActionButton>
              </td>
            </tr>
          ))}
        </TableShell>
      </Panel>

      {selected ? <ListingDetailsModal key={selected.id} listing={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}
