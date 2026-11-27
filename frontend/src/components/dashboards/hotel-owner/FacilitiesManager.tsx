"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  createHotelFacility,
  deleteHotelFacility,
  fetchHotelFacilities,
  updateHotelAmenitiesPolicy,
  updateHotelFacility,
  type HotelFacilityRecord,
  type HotelFacilityStatus,
  type UpsertHotelFacilityPayload,
} from "@/lib/hotels-api";
import {
  categoryMetaList,
  masterOptionGroups,
  masterRefundPolicies,
  type GroupKey,
} from "@/lib/hotel-facilities-logic";

const FACILITY_CATEGORIES = ["Pool", "Spa", "Dining", "Gym", "Ballroom", "Lounge", "Outdoor"] as const;
const FALLBACK_IMAGE = "/images/landing-page/sigiriya.png";

type FacilityFormState = {
  name: string;
  category: string;
  location: string;
  hours: string;
  description: string;
  status: HotelFacilityStatus;
  maintenanceNotice: string;
};

const emptyFacilityForm = (): FacilityFormState => ({
  name: "",
  category: "Pool",
  location: "",
  hours: "08:00 - 20:00",
  description: "",
  status: "ACTIVE",
  maintenanceNotice: "",
});

const formFromFacility = (f: HotelFacilityRecord): FacilityFormState => ({
  name: f.name,
  category: f.category,
  location: f.location ?? "",
  hours: f.hours ?? "08:00 - 20:00",
  description: f.description ?? "",
  status: f.status,
  maintenanceNotice: f.maintenanceNotice ?? "",
});

interface FacilitiesManagerProps {
  hotelId?: string;
}

export default function FacilitiesManager({ hotelId }: FacilitiesManagerProps) {
  const numericId = Number(hotelId);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");

  const [facilities, setFacilities] = useState<HotelFacilityRecord[]>([]);
  const [fallbackImage, setFallbackImage] = useState<string | null>(null);
  const [checkInTime, setCheckInTime] = useState("14:00");
  const [checkOutTime, setCheckOutTime] = useState("12:00");
  const [refundPolicyId, setRefundPolicyId] = useState("refund-2-days");
  const [availableAmenities, setAvailableAmenities] = useState<Record<string, string[]>>({});

  const [activeSection, setActiveSection] = useState<"facilities" | "amenities">("facilities");
  const [filter, setFilter] = useState<"all" | "ACTIVE" | "MAINTENANCE">("all");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [savingPolicy, setSavingPolicy] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<FacilityFormState>(emptyFacilityForm);
  const [savingModal, setSavingModal] = useState(false);
  const [modalError, setModalError] = useState("");

  const load = useCallback(async () => {
    if (!Number.isInteger(numericId) || numericId <= 0) {
      setError("Invalid hotel ID.");
      setLoading(false);
      return;
    }
    if (!getToken("provider")) {
      setSignedOut(true);
      setLoading(false);
      return;
    }
    try {
      setError("");
      const data = await fetchHotelFacilities(numericId);
      setFacilities(data.facilities);
      setFallbackImage(data.fallbackImage);
      setCheckInTime(data.checkInTime || "14:00");
      setCheckOutTime(data.checkOutTime || "12:00");
      setRefundPolicyId(data.refundPolicyId || "refund-2-days");
      setAvailableAmenities(data.availableAmenities || {});
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredFacilities = useMemo(() => {
    if (filter === "all") return facilities;
    return facilities.filter((f) => f.status === filter);
  }, [facilities, filter]);

  const stats = useMemo(() => {
    const active = facilities.filter((f) => f.status === "ACTIVE").length;
    const maintenance = facilities.length - active;
    const amenitiesCount = Object.values(availableAmenities).reduce(
      (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
      0
    );
    return { total: facilities.length, active, maintenance, amenitiesCount };
  }, [facilities, availableAmenities]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyFacilityForm());
    setModalError("");
    setModalOpen(true);
  };

  const openEditModal = (facility: HotelFacilityRecord) => {
    setEditingId(facility.facilityId);
    setForm(formFromFacility(facility));
    setModalError("");
    setModalOpen(true);
  };

  const handleSaveFacility = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setModalError("Facility name is required.");
      return;
    }

    const payload: UpsertHotelFacilityPayload = {
      name: form.name.trim(),
      category: form.category,
      location: form.location.trim() || undefined,
      hours: form.hours.trim() || undefined,
      description: form.description.trim() || undefined,
      status: form.status,
      maintenanceNotice:
        form.status === "MAINTENANCE"
          ? form.maintenanceNotice.trim() || "Scheduled maintenance in progress"
          : undefined,
    };

    setSavingModal(true);
    setModalError("");
    try {
      if (editingId !== null) {
        const updated = await updateHotelFacility(numericId, editingId, payload);
        setFacilities((prev) =>
          prev.map((f) => (f.facilityId === editingId ? updated : f))
        );
      } else {
        const created = await createHotelFacility(numericId, payload);
        setFacilities((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(getErrorMessage(err));
    } finally {
      setSavingModal(false);
    }
  };

  const handleToggleFacilityStatus = async (facility: HotelFacilityRecord) => {
    const nextStatus: HotelFacilityStatus =
      facility.status === "ACTIVE" ? "MAINTENANCE" : "ACTIVE";
    setBusyId(facility.facilityId);
    setError("");
    try {
      const updated = await updateHotelFacility(numericId, facility.facilityId, {
        status: nextStatus,
        maintenanceNotice:
          nextStatus === "MAINTENANCE" ? "Routine maintenance in progress" : undefined,
      });
      setFacilities((prev) =>
        prev.map((f) => (f.facilityId === facility.facilityId ? updated : f))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteFacility = async (facilityId: number) => {
    if (!window.confirm("Remove this facility from your property?")) return;
    setBusyId(facilityId);
    setError("");
    try {
      await deleteHotelFacility(numericId, facilityId);
      setFacilities((prev) => prev.filter((f) => f.facilityId !== facilityId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const toggleAmenity = (group: GroupKey, option: string) => {
    setAvailableAmenities((prev) => {
      const current = prev[group] ?? [];
      const next = current.includes(option)
        ? current.filter((item) => item !== option)
        : [...current, option];
      return { ...prev, [group]: next };
    });
    setSaveNotice("");
  };

  const handleSaveAmenitiesAndPolicy = async () => {
    setSavingPolicy(true);
    setError("");
    setSaveNotice("");
    try {
      await updateHotelAmenitiesPolicy(numericId, {
        checkInTime,
        checkOutTime,
        refundPolicyId,
        availableAmenities,
      });
      setSaveNotice("Amenities, check-in/out schedule, and cancellation policy saved!");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSavingPolicy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-surface-container-high" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-64 rounded-[24px] bg-surface-container-high" />
          ))}
        </div>
      </div>
    );
  }

  if (signedOut) {
    return (
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-8 text-center">
        <h2 className="text-lg font-black text-on-surface">Sign in required</h2>
        <p className="mt-2 text-xs text-on-surface-variant">
          Please sign in with your provider account to manage facilities and amenities.
        </p>
        <Link
          href="/provider/login"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-bold text-white"
        >
          Go to Provider Login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* ── Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-outline-variant">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface">
            Facilities &amp; Amenities
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant font-medium mt-1">
            Manage on-site facilities, property amenities, check-in/out hours, and refund policy.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex p-1 rounded-full bg-surface-container border border-outline-variant">
            <button
              type="button"
              onClick={() => setActiveSection("facilities")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeSection === "facilities"
                  ? "bg-[#001a43] text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Major Facilities ({stats.total})
            </button>
            <button
              type="button"
              onClick={() => setActiveSection("amenities")}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeSection === "amenities"
                  ? "bg-[#001a43] text-white shadow-sm"
                  : "text-on-surface-variant hover:text-on-surface"
              }`}
            >
              Amenities &amp; Policies ({stats.amenitiesCount})
            </button>
          </div>

          {activeSection === "facilities" ? (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] transition-colors shadow-sm cursor-pointer"
            >
              <span className="material-symbols-outlined text-[18px]">add</span>
              Add Facility
            </button>
          ) : (
            <button
              type="button"
              disabled={savingPolicy}
              onClick={handleSaveAmenitiesAndPolicy}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#c9a227] text-[#001a43] text-xs font-bold hover:bg-[#d8b030] transition-colors shadow-sm cursor-pointer disabled:opacity-50"
            >
              <span className="material-symbols-outlined text-[18px]">save</span>
              {savingPolicy ? "Saving..." : "Save Amenities & Policies"}
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {saveNotice && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {saveNotice}
        </div>
      )}

      {/* ── Summary Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Total Facilities
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Active</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.active}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Maintenance</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.maintenance}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Active Amenities
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.amenitiesCount}</div>
        </div>
      </div>

      {/* ── Section 1: Major Facilities ── */}
      {activeSection === "facilities" && (
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            {(
              [
                ["all", "All"],
                ["ACTIVE", "Active"],
                ["MAINTENANCE", "Maintenance"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  filter === key
                    ? "bg-[#001a43] text-white"
                    : "bg-surface-container text-on-surface-variant border border-outline-variant"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filteredFacilities.length === 0 ? (
            <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low p-12 text-center">
              <span className="material-symbols-outlined text-4xl text-on-surface-variant/60">pool</span>
              <h3 className="mt-3 text-base font-black text-on-surface">
                {facilities.length === 0
                  ? "No on-site facilities added yet"
                  : "No facilities match this filter"}
              </h3>
              <p className="mt-1 text-xs text-on-surface-variant">
                Add pools, spas, restaurants, gyms, or event halls to showcase on your hotel page.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
              {filteredFacilities.map((fac) => {
                const isActive = fac.status === "ACTIVE";
                const busy = busyId === fac.facilityId;
                return (
                  <div
                    key={fac.facilityId}
                    className="rounded-[24px] border border-outline-variant bg-surface-container-low overflow-hidden flex flex-col shadow-[0_10px_30px_rgba(0,26,67,0.04)]"
                  >
                    <div className="relative h-40 bg-surface-container-high overflow-hidden">
                      <img
                        src={fac.imageUrl || fallbackImage || FALLBACK_IMAGE}
                        alt={fac.name}
                        className="h-full w-full object-cover"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/85 via-black/20 to-transparent" />
                      <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#001a43] text-white border border-white/20">
                        {fac.category}
                      </span>
                      <span
                        className={`absolute top-3 right-3 px-3 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md ${
                          isActive
                            ? "bg-emerald-500/20 text-emerald-200 border-emerald-400/40"
                            : "bg-amber-500/25 text-amber-200 border-amber-400/40"
                        }`}
                      >
                        {isActive ? "Active" : "Maintenance"}
                      </span>
                      <div className="absolute bottom-3 left-3 right-3 text-white">
                        <h4 className="font-black text-base leading-tight truncate">{fac.name}</h4>
                        <p className="text-[11px] text-white/80 truncate">
                          {fac.location || "On-site"} · {fac.hours || "08:00 - 20:00"}
                        </p>
                      </div>
                    </div>

                    <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        {fac.description && (
                          <p className="text-xs text-on-surface-variant leading-relaxed">
                            {fac.description}
                          </p>
                        )}
                        {!isActive && fac.maintenanceNotice && (
                          <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] font-medium text-amber-900">
                            {fac.maintenanceNotice}
                          </div>
                        )}
                      </div>

                      <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleFacilityStatus(fac)}
                          className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface cursor-pointer disabled:opacity-50"
                        >
                          {isActive ? "Set Maintenance" : "Mark Active"}
                        </button>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => openEditModal(fac)}
                            className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleDeleteFacility(fac.facilityId)}
                            className="px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer"
                            title="Delete facility"
                          >
                            <span className="material-symbols-outlined text-[15px] align-middle">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ── Section 2: Property Amenities, Schedule & Cancellation Policy ── */}
      {activeSection === "amenities" && (
        <div className="space-y-6">
          <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 space-y-5">
            <h2 className="text-base font-black text-on-surface">
              Check-in / Check-out &amp; Cancellation Policy
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <label className="block">
                <span className="font-bold text-on-surface-variant">Check-in Time</span>
                <input
                  type="time"
                  value={checkInTime}
                  onChange={(e) => setCheckInTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                />
              </label>
              <label className="block">
                <span className="font-bold text-on-surface-variant">Check-out Time</span>
                <input
                  type="time"
                  value={checkOutTime}
                  onChange={(e) => setCheckOutTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                />
              </label>
              <label className="block">
                <span className="font-bold text-on-surface-variant">Refund Policy</span>
                <select
                  value={refundPolicyId}
                  onChange={(e) => setRefundPolicyId(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                >
                  {masterRefundPolicies.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {categoryMetaList.map((cat) => {
              const selected = availableAmenities[cat.key] ?? [];
              const options = masterOptionGroups[cat.key];
              return (
                <div
                  key={cat.key}
                  className="rounded-[24px] border border-outline-variant bg-surface-container-low p-5 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-[#001a43] dark:text-primary text-[20px]">
                        {cat.icon}
                      </span>
                      <h3 className="text-sm font-black text-on-surface">{cat.title}</h3>
                    </div>
                    <span className="text-[11px] font-bold text-on-surface-variant">
                      {selected.length}/{options.length}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {options.map((opt) => {
                      const active = selected.includes(opt);
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => toggleAmenity(cat.key, opt)}
                          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#001a43] text-white border-[#001a43]"
                              : "bg-surface-container text-on-surface-variant border-outline-variant hover:border-[#001a43]/50"
                          }`}
                        >
                          {active ? "✓ " : ""}
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Create / Edit Facility Modal ── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-[24px] border border-outline-variant bg-white dark:bg-[#0f172a] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant pb-4">
              <h2 className="text-lg font-black text-on-surface">
                {editingId !== null ? "Edit Facility" : "Add New Facility"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveFacility} className="mt-5 space-y-4 text-xs">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="font-bold text-on-surface-variant">Facility Name *</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Infinity Rooftop Pool"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  >
                    {FACILITY_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Operating Hours</span>
                  <input
                    type="text"
                    value={form.hours}
                    onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))}
                    placeholder="06:00 - 22:00"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Location</span>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                    placeholder="e.g. 5th Floor Deck"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Status</span>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as HotelFacilityStatus }))
                    }
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="MAINTENANCE">Maintenance</option>
                  </select>
                </label>
              </div>

              <label className="block">
                <span className="font-bold text-on-surface-variant">Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe this facility for guests..."
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                />
              </label>

              {form.status === "MAINTENANCE" && (
                <label className="block">
                  <span className="font-bold text-on-surface-variant">Maintenance Notice</span>
                  <input
                    type="text"
                    value={form.maintenanceNotice}
                    onChange={(e) => setForm((p) => ({ ...p, maintenanceNotice: e.target.value }))}
                    placeholder="e.g. Scheduled cleaning until 5 PM"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingModal}
                  className="px-5 py-2 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer"
                >
                  {savingModal ? "Saving..." : editingId !== null ? "Save Changes" : "Add Facility"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
