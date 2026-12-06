"use client";

import { useState } from "react";
import ActionButton from "../shared/ActionButton";
import KpiCard from "../shared/KpiCard";
import Modal from "../shared/Modal";
import Panel from "../shared/Panel";
import StatusBadge from "../shared/StatusBadge";
import TableShell from "../shared/TableShell";
import Tabs from "../shared/Tabs";
import { formatDate, inputClass } from "../shared/utils";
import { useAdminData } from "../AdminDataProvider";
import { getErrorMessage } from "@/lib/api";
import type { LocationStatusCode } from "@/lib/locations-api";
import { statusLabel, submitterLabel } from "./location-labels";
import LocationReviewModal, { emailNote } from "./LocationReviewModal";

type Tab = "All" | Exclude<LocationStatusCode, "DRAFT">;

export default function LocationRequests() {
  const { locations, locationsLoading, locationsError, approveLocation, rejectLocation, reviseLocation } = useAdminData();
  const [tab, setTab] = useState<Tab>("All");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const selected = locations.find((item) => item.id === selectedId) ?? null;
  const rejecting = locations.find((item) => item.id === rejectingId) ?? null;
  const count = (status: LocationStatusCode) => locations.filter((item) => item.status === status).length;
  const rows = locations.filter((item) => tab === "All" || item.status === tab);

  const run = async (id: number, action: () => Promise<string>) => {
    setBusyId(id);
    setNotice(null);
    try {
      setNotice({ tone: "ok", text: await action() });
      return true;
    } catch (error) {
      setNotice({ tone: "error", text: getErrorMessage(error) });
      return false;
    } finally {
      setBusyId(null);
    }
  };

  const approve = (id: number, name: string) =>
    run(id, async () => `${name} was approved.${emailNote(await approveLocation(id))}`);

  const undo = (id: number, name: string) =>
    run(id, async () => {
      await reviseLocation(id);
      return `${name} was moved back to Pending.`;
    });

  const confirmReject = async () => {
    if (!rejecting) return;
    const done = await run(rejecting.id, async () => `${rejecting.name} was rejected.${emailNote(await rejectLocation(rejecting.id, reason.trim() || undefined))}`);
    if (done) {
      setRejectingId(null);
      setReason("");
    }
  };

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard title="Total locations" value={String(locations.length)} note="All submissions and admin entries" icon="location_on" accent="navy" />
        <KpiCard title="Active locations" value={String(count("APPROVED"))} note="Approved and live for visitors" icon="check_circle" accent="emerald" />
        <KpiCard title="Rejected locations" value={String(count("REJECTED"))} note={`${count("PENDING")} waiting for review`} icon="cancel" accent="gold" />
      </div>

      <Panel title="Location Submissions" subtitle="Review location details submitted by tourists, providers and admins">
        <div className="border-b border-outline-variant px-5 py-3 sm:px-6">
          <Tabs<Tab>
            value={tab}
            onChange={setTab}
            tabs={[
              { id: "All", label: "All", count: locations.length },
              { id: "PENDING", label: "Pending", count: count("PENDING") },
              { id: "APPROVED", label: "Approved", count: count("APPROVED") },
              { id: "REJECTED", label: "Rejected", count: count("REJECTED") },
            ]}
          />
        </div>
        {notice ? (
          <p role="status" className={`border-b border-outline-variant px-5 py-3 text-xs font-semibold sm:px-6 ${notice.tone === "ok" ? "text-emerald-400" : "text-rose-400"}`}>{notice.text}</p>
        ) : null}
        {locationsError ? <p role="alert" className="border-b border-outline-variant px-5 py-3 text-xs font-semibold text-rose-400 sm:px-6">{locationsError}</p> : null}
        <TableShell
          headers={["Location name", "Submitted by", "Type", "Status", "Action"]}
          isEmpty={rows.length === 0}
          empty={locationsLoading ? "Loading location submissions…" : "No location submissions in this view."}
        >
          {rows.map((location) => {
            const busy = busyId === location.id;
            return (
              <tr key={location.id}>
                <td>
                  <p className="font-bold text-on-surface">{location.name}</p>
                  <p className="mt-0.5 text-[11px]">#{location.id} · {formatDate(location.submittedAt)}</p>
                </td>
                <td className="font-semibold text-on-surface">{location.submitterName}</td>
                <td><span className="rounded-full border border-outline-variant bg-surface-container px-2.5 py-1 text-[11px] font-bold">{submitterLabel[location.submitterType]}</span></td>
                <td><StatusBadge status={statusLabel[location.status]} /></td>
                <td>
                  <div className="flex flex-nowrap items-center gap-2">
                    <ActionButton variant="muted" onClick={() => { setNotice(null); setSelectedId(location.id); }}>Review</ActionButton>
                    {location.status === "PENDING" ? (
                      <>
                        <ActionButton disabled={busy} onClick={() => void approve(location.id, location.name)}>{busy ? "Approving…" : "Approve"}</ActionButton>
                        <ActionButton variant="danger" disabled={busy} onClick={() => { setNotice(null); setRejectingId(location.id); }}>Reject</ActionButton>
                      </>
                    ) : (
                      <ActionButton variant="gold" disabled={busy} onClick={() => void undo(location.id, location.name)}>{busy ? "Undoing…" : "Undo"}</ActionButton>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </TableShell>
      </Panel>

      {selected ? (
        <LocationReviewModal
          location={selected}
          onClose={() => setSelectedId(null)}
          onApprove={approveLocation}
          onReject={rejectLocation}
          onDecided={(text) => setNotice({ tone: "ok", text })}
        />
      ) : null}

      {rejecting ? (
        <Modal
          title={`Reject ${rejecting.name}`}
          subtitle="The submitter is told why. You can undo this later."
          onClose={() => { setRejectingId(null); setReason(""); }}
          footer={
            <>
              <ActionButton variant="muted" disabled={busyId === rejecting.id} onClick={() => { setRejectingId(null); setReason(""); }}>Cancel</ActionButton>
              <ActionButton variant="danger" disabled={busyId === rejecting.id} onClick={() => void confirmReject()}>{busyId === rejecting.id ? "Rejecting…" : "Confirm rejection"}</ActionButton>
            </>
          }
        >
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-bold text-on-surface-variant">Reason for rejection (included in the email, optional)</span>
            <textarea aria-label="Reason for rejection" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={500} rows={4} placeholder="e.g. The photos are too blurry. Please upload clearer images." className={inputClass} />
          </label>
        </Modal>
      ) : null}
    </>
  );
}
