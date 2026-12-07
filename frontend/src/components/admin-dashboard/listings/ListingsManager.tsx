"use client";

import { useEffect, useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Panel from "../shared/Panel";
import SearchInput from "../shared/SearchInput";
import StatCards from "../shared/StatCards";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import { formatDate } from "../shared/utils";
import ListingReviewModal, { categoryLabels } from "./ListingReviewModal";
import {
  fetchAdminListings,
  listingReviewStatusLabels,
  type AdminListing,
  type ListingReviewStatus,
  type ReviewableCategory,
} from "@/lib/admin-api";
import { getErrorMessage } from "@/lib/api";

const selectClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs font-semibold text-on-surface outline-none focus:border-primary";

const keyOf = (listing: Pick<AdminListing, "category" | "id">) => `${listing.category}-${listing.id}`;

// Provider listings from the database. Tour guide profiles and rental services can be reviewed today;
// hotels and taxis join once their registrations are connected to the backend.
export default function ListingsManager() {
  const [listings, setListings] = useState<AdminListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");
  const [query, setQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState<"All" | ReviewableCategory>("All");
  const [statusFilter, setStatusFilter] = useState<"All" | ListingReviewStatus>("All");
  const [reviewing, setReviewing] = useState<AdminListing | null>(null);

  // Bumped by Refresh / Try again to load the list again.
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetchAdminListings()
      .then((items) => {
        if (!active) return;
        setListings(items);
        setLoadError("");
      })
      .catch((error) => active && setLoadError(getErrorMessage(error)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 8000);
    return () => clearTimeout(timer);
  }, [notice]);

  const reload = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  const rows = useMemo(() => {
    const search = query.trim().toLowerCase();
    return listings.filter((item) => {
      const matchesQuery =
        !search ||
        `${item.title} ${item.reference} ${item.location} ${item.provider.name} ${item.provider.email} ${categoryLabels[item.category]}`
          .toLowerCase()
          .includes(search);
      const matchesType = typeFilter === "All" || item.category === typeFilter;
      const matchesStatus = statusFilter === "All" || item.status === statusFilter;
      return matchesQuery && matchesType && matchesStatus;
    });
  }, [listings, query, typeFilter, statusFilter]);

  const count = (status: ListingReviewStatus) => listings.filter((item) => item.status === status).length;

  return (
    <div className="space-y-6">
      <StatCards
        label="Listing summary"
        items={[
          { label: "Total listings", value: listings.length, note: "Tour guides and rental services", icon: "inventory_2", tone: "blue" },
          { label: "Pending review", value: count("PENDING"), note: "Waiting for approval", icon: "pending_actions", tone: "gold" },
          { label: "Active listings", value: count("ACTIVE"), note: "Live for travelers", icon: "check_circle", tone: "emerald" },
          {
            label: "Rejected / suspended",
            value: count("REJECTED") + count("SUSPENDED"),
            note: "Not shown to travelers",
            icon: "block",
            tone: "red",
          },
        ]}
      />

      {notice ? (
        <p role="status" className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-500">
          {notice}
        </p>
      ) : null}

      <Panel
        title="Listing Review"
        subtitle="Approve new tour guide profiles and rental services before travelers can see them. Hotels and taxis will appear here once their registrations go live."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search listings or providers" />
            <ActionButton variant="muted" onClick={reload} disabled={loading}>
              {loading ? "Loading…" : "Refresh"}
            </ActionButton>
          </div>
        }
      >
        <div className="grid gap-3 border-b border-outline-variant px-5 py-4 sm:grid-cols-2 sm:px-6">
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Type
            <select
              aria-label="Filter listings by type"
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as typeof typeFilter)}
              className={`w-full ${selectClass}`}
            >
              <option value="All">All</option>
              <option value="TOUR_GUIDE">Tour Guide</option>
              <option value="RENTAL">Rental</option>
            </select>
          </label>
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Status
            <select
              aria-label="Filter listings by status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
              className={`w-full ${selectClass}`}
            >
              <option value="All">All</option>
              {(Object.keys(listingReviewStatusLabels) as ListingReviewStatus[]).map((status) => (
                <option key={status} value={status}>
                  {listingReviewStatusLabels[status]}
                </option>
              ))}
            </select>
          </label>
        </div>

        {loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-5 text-sm text-rose-500">
            <span>Could not load listings: {loadError}</span>
            <ActionButton variant="muted" onClick={reload}>
              Try again
            </ActionButton>
          </div>
        ) : (
          <TableShell
            headers={["Listing", "Type", "Provider", "Submitted", "Status", "Action"]}
            isEmpty={!loading && rows.length === 0}
            empty={listings.length === 0 ? "No tour guide or rental applications yet." : "No listings match these filters."}
          >
            {loading && listings.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-on-surface-variant">
                  Loading listings…
                </td>
              </tr>
            ) : (
              rows.map((listing) => (
                <tr key={keyOf(listing)}>
                  <td>
                    <p className="font-bold text-on-surface">{listing.title}</p>
                    <p className="mt-0.5 text-[11px]">
                      {listing.reference} · {listing.location}
                    </p>
                  </td>
                  <td>{categoryLabels[listing.category]}</td>
                  <td>
                    <p className="text-on-surface">{listing.provider.name}</p>
                    <p className="mt-0.5 text-[11px]">{listing.provider.email}</p>
                  </td>
                  <td>{formatDate(listing.submittedAt)}</td>
                  <td>
                    <StatusBadge status={listingReviewStatusLabels[listing.status]} />
                  </td>
                  <td>
                    <ActionButton variant={listing.status === "PENDING" ? "gold" : "muted"} onClick={() => setReviewing(listing)}>
                      {listing.status === "PENDING" ? "Review & approve" : "View details"}
                    </ActionButton>
                  </td>
                </tr>
              ))
            )}
          </TableShell>
        )}
      </Panel>

      {reviewing ? (
        <ListingReviewModal
          key={keyOf(reviewing)}
          listing={reviewing}
          onClose={() => setReviewing(null)}
          onDecided={(updated, message) => {
            setListings((current) => current.map((item) => (keyOf(item) === keyOf(updated) ? { ...item, ...updated } : item)));
            setReviewing(null);
            setNotice(message);
          }}
        />
      ) : null}
    </div>
  );
}
