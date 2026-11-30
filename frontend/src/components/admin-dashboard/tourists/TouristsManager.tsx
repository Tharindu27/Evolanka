"use client";

import { useMemo, useState } from "react";
import ActionButton from "../shared/ActionButton";
import Panel from "../shared/Panel";
import StatusBadge from "../shared/StatusBadge";
import StatCards from "../shared/StatCards";
import TableShell from "../shared/TableShell";
import { formatDate } from "../shared/utils";
import TouristDetailsModal from "./TouristDetailsModal";
import { tourists as initialTourists } from "@/data/admin-data/tourists";
import type { TouristStatus } from "@/data/admin-data/types";

const selectClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs font-semibold text-on-surface outline-none focus:border-primary";
const inputClass = "rounded-xl border border-outline-variant bg-surface-container px-3 py-2 text-xs text-on-surface outline-none placeholder:text-on-surface-variant focus:border-primary";

export default function TouristsManager() {
  const [tourists, setTourists] = useState(initialTourists);
  const [nameFilter, setNameFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const setStatus = (id: string, status: TouristStatus) =>
    setTourists((items) => items.map((item) => (item.id === id ? { ...item, status } : item)));
  const count = (status: TouristStatus) => tourists.filter((item) => item.status === status).length;

  const rows = useMemo(() => tourists.filter((item) => {
    const matchesName = `${item.name} ${item.email}`.toLowerCase().includes(nameFilter.trim().toLowerCase());
    const matchesStatus = statusFilter === "All" || item.status === statusFilter;
    return matchesName && matchesStatus;
  }), [tourists, nameFilter, statusFilter]);
  const selected = tourists.find((item) => item.id === selectedId) ?? null;

  return (
    <div className="space-y-6">
      <StatCards
        label="Tourist summary"
        items={[
          { label: "Total tourists", value: tourists.length, note: "All registered travellers", icon: "groups", tone: "blue" },
          { label: "Banned tourists", value: count("Banned"), note: "Blocked from the platform", icon: "block", tone: "red" },
        ]}
      />
      <Panel title="Tourists" subtitle={`${rows.length} tourists match the selected filters`}>
        <div className="grid gap-3 border-b border-outline-variant p-4 sm:grid-cols-2">
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Tourist name
            <input aria-label="Filter by tourist name" value={nameFilter} onChange={(event) => setNameFilter(event.target.value)} placeholder="Search tourist or email" className={`w-full ${inputClass}`} />
          </label>
          <label className="space-y-1 text-[11px] font-bold text-on-surface-variant">
            Status
            <select aria-label="Filter tourists by status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className={`w-full ${selectClass}`}>
              <option>All</option><option>Active</option><option>Restricted</option><option>Banned</option>
            </select>
          </label>
        </div>
        <TableShell headers={["Tourist name", "Email", "Joined", "Status", "Action"]} isEmpty={rows.length === 0} empty="No tourists match these filters.">
          {rows.map((tourist) => (
            <tr key={tourist.id}>
              <td><p className="font-bold text-on-surface">{tourist.name}</p><p className="mt-0.5 text-[11px]">{tourist.id}</p></td>
              <td className="text-on-surface">{tourist.email}</td>
              <td>{formatDate(tourist.joinedOn)}</td>
              <td><StatusBadge status={tourist.status} /></td>
              <td>
                <div className="flex flex-wrap gap-2">
                  {tourist.status === "Restricted" ? (
                    <ActionButton variant="gold" onClick={() => setStatus(tourist.id, "Active")}>Unrestrict</ActionButton>
                  ) : (
                    <ActionButton variant="muted" onClick={() => setStatus(tourist.id, "Restricted")}>Restrict</ActionButton>
                  )}
                  {tourist.status === "Banned" ? (
                    <ActionButton variant="gold" onClick={() => setStatus(tourist.id, "Active")}>Unban</ActionButton>
                  ) : (
                    <ActionButton variant="danger" onClick={() => setStatus(tourist.id, "Banned")}>Ban</ActionButton>
                  )}
                  <ActionButton onClick={() => setSelectedId(tourist.id)}>History</ActionButton>
                </div>
              </td>
            </tr>
          ))}
        </TableShell>
      </Panel>

      {selected ? <TouristDetailsModal key={selected.id} tourist={selected} onClose={() => setSelectedId(null)} /> : null}
    </div>
  );
}
