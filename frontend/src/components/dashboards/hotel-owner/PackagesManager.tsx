"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  createHotelPackage,
  deleteHotelPackage,
  fetchHotelPackages,
  updateHotelPackage,
  type HotelPackageRecord,
  type HotelPackageStatus,
  type UpsertHotelPackagePayload,
} from "@/lib/hotels-api";

const FALLBACK_IMAGE = "/images/landing-page/sigiriya.png";

type PackageFormState = {
  name: string;
  duration: string;
  priceLkr: string;
  priceUnit: string;
  description: string;
  demandBadge: string;
  isBestSeller: boolean;
  status: HotelPackageStatus;
  availableCount: string;
  tagsCsv: string;
};

const emptyForm = (): PackageFormState => ({
  name: "",
  duration: "2 Nights / 3 Days",
  priceLkr: "",
  priceUnit: "net / couple",
  description: "",
  demandBadge: "",
  isBestSeller: false,
  status: "ACTIVE",
  availableCount: "10 Available",
  tagsCsv: "Half Board, Airport Transfer",
});

const formFromRecord = (pkg: HotelPackageRecord): PackageFormState => ({
  name: pkg.name,
  duration: pkg.duration,
  priceLkr: String(pkg.priceLkr),
  priceUnit: pkg.priceUnit || "net / package",
  description: pkg.description ?? "",
  demandBadge: pkg.demandBadge ?? "",
  isBestSeller: pkg.isBestSeller,
  status: pkg.status,
  availableCount: pkg.availableCount ?? "",
  tagsCsv: (pkg.tags ?? []).join(", "),
});

const statusBadge: Record<HotelPackageStatus, { label: string; style: string }> = {
  ACTIVE: {
    label: "Active",
    style: "bg-emerald-500/20 text-emerald-200 border-emerald-400/40",
  },
  SEASONAL: {
    label: "Seasonal",
    style: "bg-amber-500/25 text-amber-200 border-amber-400/40",
  },
  DRAFT: {
    label: "Draft",
    style: "bg-slate-500/30 text-slate-200 border-slate-400/40",
  },
};

interface PackagesManagerProps {
  hotelId?: string;
}

export default function PackagesManager({ hotelId }: PackagesManagerProps) {
  const numericId = Number(hotelId);
  const [packages, setPackages] = useState<HotelPackageRecord[]>([]);
  const [fallbackImage, setFallbackImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState<number | null>(null);

  const [activeFilter, setActiveFilter] = useState<"all" | HotelPackageStatus>("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<PackageFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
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
      const data = await fetchHotelPackages(numericId);
      setPackages(data.packages);
      setFallbackImage(data.fallbackImage);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredPackages = useMemo(() => {
    if (activeFilter === "all") return packages;
    return packages.filter((p) => p.status === activeFilter);
  }, [packages, activeFilter]);

  const stats = useMemo(
    () => ({
      total: packages.length,
      active: packages.filter((p) => p.status === "ACTIVE").length,
      seasonal: packages.filter((p) => p.status === "SEASONAL").length,
      draft: packages.filter((p) => p.status === "DRAFT").length,
    }),
    [packages]
  );

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm());
    setModalError("");
    setModalOpen(true);
  };

  const openEditModal = (pkg: HotelPackageRecord) => {
    setEditingId(pkg.packageId);
    setForm(formFromRecord(pkg));
    setModalError("");
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(form.priceLkr);
    if (!form.name.trim()) {
      setModalError("Package name is required.");
      return;
    }
    if (!Number.isFinite(price) || price < 0) {
      setModalError("Enter a valid price in LKR.");
      return;
    }

    const payload: UpsertHotelPackagePayload = {
      name: form.name.trim(),
      duration: form.duration.trim() || "2 Nights / 3 Days",
      priceLkr: Math.round(price),
      priceUnit: form.priceUnit.trim() || "net / package",
      description: form.description.trim() || undefined,
      demandBadge: form.demandBadge.trim() || undefined,
      isBestSeller: form.isBestSeller,
      status: form.status,
      availableCount: form.availableCount.trim() || undefined,
      tags: form.tagsCsv
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean),
    };

    setSaving(true);
    setModalError("");
    try {
      if (editingId !== null) {
        const updated = await updateHotelPackage(numericId, editingId, payload);
        setPackages((prev) =>
          prev.map((p) => (p.packageId === editingId ? updated : p))
        );
      } else {
        const created = await createHotelPackage(numericId, payload);
        setPackages((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setModalError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (packageId: number, status: HotelPackageStatus) => {
    setBusyId(packageId);
    setError("");
    try {
      const updated = await updateHotelPackage(numericId, packageId, { status });
      setPackages((prev) =>
        prev.map((p) => (p.packageId === packageId ? updated : p))
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (packageId: number) => {
    if (!window.confirm("Delete this package offer?")) return;
    setBusyId(packageId);
    setError("");
    try {
      await deleteHotelPackage(numericId, packageId);
      setPackages((prev) => prev.filter((p) => p.packageId !== packageId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-surface-container-high" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {[1, 2].map((i) => (
            <div key={i} className="h-72 rounded-[24px] bg-surface-container-high" />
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
          Please sign in with your provider account to manage special packages.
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-outline-variant">
        <div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface">
            Special Packages &amp; Offers
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Curate honeymoon, wellness, and seasonal stay bundles for travelers.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] transition-colors shadow-sm cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Create Package
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* ── KPI Strip ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">
            Total Packages
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Active</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.active}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">Seasonal</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.seasonal}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-on-surface-variant">Drafts</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.draft}</div>
        </div>
      </div>

      {/* ── Filter Pills ── */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            ["all", "All"],
            ["ACTIVE", "Active"],
            ["SEASONAL", "Seasonal"],
            ["DRAFT", "Draft"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveFilter(key)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
              activeFilter === key
                ? "bg-[#001a43] text-white"
                : "bg-surface-container text-on-surface-variant border border-outline-variant"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* ── Packages Grid ── */}
      {filteredPackages.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant/60">
            redeem
          </span>
          <h3 className="mt-3 text-base font-black text-on-surface">
            {packages.length === 0 ? "No packages created yet" : "No packages match this filter"}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            Create bundled experiences with meals, spa sessions, or local tours to boost direct bookings.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredPackages.map((pkg) => {
            const st = statusBadge[pkg.status];
            const busy = busyId === pkg.packageId;
            return (
              <div
                key={pkg.packageId}
                className="rounded-[24px] border border-outline-variant bg-surface-container-low overflow-hidden flex flex-col shadow-[0_10px_30px_rgba(0,26,67,0.04)]"
              >
                <div className="relative h-44 bg-surface-container-high overflow-hidden">
                  <img
                    src={pkg.imageUrl || fallbackImage || FALLBACK_IMAGE}
                    alt={pkg.name}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/90 via-black/25 to-transparent" />

                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#001a43] text-white border border-white/20">
                      {pkg.duration}
                    </span>
                    {pkg.isBestSeller && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#c9a227] text-[#001a43]">
                        Best Seller
                      </span>
                    )}
                    {pkg.demandBadge && !pkg.isBestSeller && (
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/90 text-[#001a43]">
                        {pkg.demandBadge}
                      </span>
                    )}
                  </div>

                  <span
                    className={`absolute top-3 right-3 px-3 py-1 rounded-full text-[11px] font-bold border backdrop-blur-md ${st.style}`}
                  >
                    {st.label}
                  </span>

                  <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
                    <div className="min-w-0">
                      <h3 className="font-black text-base leading-tight truncate">{pkg.name}</h3>
                      {pkg.availableCount && (
                        <p className="text-[11px] text-white/80">{pkg.availableCount}</p>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-base font-black text-[#ffd977]">
                        LKR {pkg.priceLkr.toLocaleString("en-LK")}
                      </div>
                      <div className="text-[10px] text-white/80">{pkg.priceUnit}</div>
                    </div>
                  </div>
                </div>

                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    {pkg.description && (
                      <p className="text-xs text-on-surface-variant leading-relaxed">
                        {pkg.description}
                      </p>
                    )}
                    {pkg.tags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {pkg.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-container text-on-surface-variant border border-outline-variant"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
                    <select
                      aria-label="Package status"
                      disabled={busy}
                      value={pkg.status}
                      onChange={(e) =>
                        handleStatusChange(pkg.packageId, e.target.value as HotelPackageStatus)
                      }
                      className="rounded-xl border border-outline-variant bg-surface-container px-2.5 py-1.5 text-xs font-bold text-on-surface outline-none disabled:opacity-50"
                    >
                      <option value="ACTIVE">Active</option>
                      <option value="SEASONAL">Seasonal</option>
                      <option value="DRAFT">Draft</option>
                    </select>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => openEditModal(pkg)}
                        className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => handleDelete(pkg.packageId)}
                        className="px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 cursor-pointer"
                        title="Delete package"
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

      {/* ── Create / Edit Package Modal ── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[24px] border border-outline-variant bg-white dark:bg-[#0f172a] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant pb-4">
              <h2 className="text-lg font-black text-on-surface">
                {editingId !== null ? "Edit Package" : "Create New Package"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-5 space-y-4 text-xs">
              {modalError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                  {modalError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block sm:col-span-2">
                  <span className="font-bold text-on-surface-variant">Package Name *</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Honeymoon Spa Retreat"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Duration *</span>
                  <input
                    type="text"
                    required
                    value={form.duration}
                    onChange={(e) => setForm((p) => ({ ...p, duration: e.target.value }))}
                    placeholder="3 Nights / 4 Days"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Price (LKR) *</span>
                  <input
                    type="number"
                    required
                    min={0}
                    value={form.priceLkr}
                    onChange={(e) => setForm((p) => ({ ...p, priceLkr: e.target.value }))}
                    placeholder="250000"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Price Unit</span>
                  <input
                    type="text"
                    value={form.priceUnit}
                    onChange={(e) => setForm((p) => ({ ...p, priceUnit: e.target.value }))}
                    placeholder="net / couple"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Status</span>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as HotelPackageStatus }))
                    }
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="SEASONAL">Seasonal</option>
                    <option value="DRAFT">Draft</option>
                  </select>
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Availability Label</span>
                  <input
                    type="text"
                    value={form.availableCount}
                    onChange={(e) => setForm((p) => ({ ...p, availableCount: e.target.value }))}
                    placeholder="e.g. 10 Available / mo"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Highlight Badge</span>
                  <input
                    type="text"
                    value={form.demandBadge}
                    onChange={(e) => setForm((p) => ({ ...p, demandBadge: e.target.value }))}
                    placeholder="e.g. High Demand"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-bold text-on-surface-variant">Description</span>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="What is included in this package..."
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                />
              </label>

              <label className="block">
                <span className="font-bold text-on-surface-variant">Tags (comma separated)</span>
                <input
                  type="text"
                  value={form.tagsCsv}
                  onChange={(e) => setForm((p) => ({ ...p, tagsCsv: e.target.value }))}
                  placeholder="Half Board, Couples Spa, Late Checkout"
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none"
                />
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isBestSeller}
                  onChange={(e) => setForm((p) => ({ ...p, isBestSeller: e.target.checked }))}
                  className="h-4 w-4 accent-[#001a43]"
                />
                <span className="font-bold text-on-surface">Mark as Best Seller</span>
              </label>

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
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingId !== null ? "Save Changes" : "Create Package"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
