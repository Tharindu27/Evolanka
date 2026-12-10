"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { getErrorMessage, getToken } from "@/lib/api";
import { fetchMyHotel, updateHotelSettings } from "@/lib/hotels-api";
import { masterRefundPolicies } from "@/lib/hotel-facilities-logic";

interface PropertySettingsManagerProps {
  hotelId?: string;
}

type SettingsForm = {
  name: string;
  propertyType: string;
  starRating: string;
  description: string;
  highlightsCsv: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  district: string;
  province: string;
  postalCode: string;
  ownerPhone: string;
  ownerEmail: string;
  checkInTime: string;
  checkOutTime: string;
  refundPolicyId: string;
  accountHolder: string;
  bankName: string;
  branchName: string;
  accountNumber: string;
  swiftCode: string;
};

const emptySettings: SettingsForm = {
  name: "",
  propertyType: "",
  starRating: "4",
  description: "",
  highlightsCsv: "",
  addressLine1: "",
  addressLine2: "",
  city: "",
  district: "",
  province: "",
  postalCode: "",
  ownerPhone: "",
  ownerEmail: "",
  checkInTime: "14:00",
  checkOutTime: "12:00",
  refundPolicyId: "refund-2-days",
  accountHolder: "",
  bankName: "",
  branchName: "",
  accountNumber: "",
  swiftCode: "",
};

export default function PropertySettingsManager({ hotelId }: PropertySettingsManagerProps) {
  const numericId = Number(hotelId);
  const [form, setForm] = useState<SettingsForm>(emptySettings);
  const [reference, setReference] = useState("");
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [savedMsg, setSavedMsg] = useState("");
  const [activeTab, setActiveTab] = useState<"general" | "location" | "policies" | "bank">("general");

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
      const h = await fetchMyHotel(numericId);
      setReference(h.reference ?? "");
      setStatus(h.status ?? "");
      setForm({
        name: h.name ?? "",
        propertyType: h.propertyType ?? "",
        starRating: h.starRating ? String(h.starRating) : "0",
        description: h.description ?? "",
        highlightsCsv: Array.isArray(h.highlights) ? h.highlights.join(", ") : "",
        addressLine1: h.addressLine1 ?? "",
        addressLine2: h.addressLine2 ?? "",
        city: h.city ?? "",
        district: h.district ?? "",
        province: h.province ?? "",
        postalCode: h.postalCode ?? "",
        ownerPhone: h.ownerPhone ?? "",
        ownerEmail: h.ownerEmail ?? "",
        checkInTime: h.checkInTime ?? "14:00",
        checkOutTime: h.checkOutTime ?? "12:00",
        refundPolicyId: h.refundPolicyId ?? "refund-2-days",
        accountHolder: h.accountHolder ?? "",
        bankName: h.bankName ?? "",
        branchName: h.branchName ?? "",
        accountNumber: h.accountNumber ?? "",
        swiftCode: h.swiftCode ?? "",
      });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async () => {
    setSaving(true);
    setError("");
    setSavedMsg("");
    try {
      await updateHotelSettings(numericId, {
        name: form.name.trim(),
        propertyType: form.propertyType.trim() || undefined,
        starRating: Number(form.starRating) || 0,
        description: form.description.trim() || undefined,
        highlights: form.highlightsCsv
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        addressLine1: form.addressLine1.trim(),
        addressLine2: form.addressLine2.trim() || undefined,
        city: form.city.trim(),
        district: form.district.trim(),
        province: form.province.trim(),
        postalCode: form.postalCode.trim() || undefined,
        ownerPhone: form.ownerPhone.trim(),
        ownerEmail: form.ownerEmail.trim() || undefined,
        checkInTime: form.checkInTime,
        checkOutTime: form.checkOutTime,
        refundPolicyId: form.refundPolicyId,
        accountHolder: form.accountHolder.trim() || undefined,
        bankName: form.bankName.trim() || undefined,
        branchName: form.branchName.trim() || undefined,
        ...(form.accountNumber.trim() && !form.accountNumber.includes("*")
          ? { accountNumber: form.accountNumber.trim() }
          : {}),
        swiftCode: form.swiftCode.trim() || undefined,
      });
      setSavedMsg("Property settings saved to database!");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="h-72 rounded-[24px] bg-surface-container-high animate-pulse" />;
  }

  if (signedOut) {
    return (
      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-8 text-center">
        <h2 className="text-lg font-black text-on-surface">Sign in required</h2>
        <Link
          href="/provider/login"
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#001a43] px-5 py-2.5 text-xs font-bold text-white"
        >
          Go to Provider Login
        </Link>
      </div>
    );
  }

  const inputClass =
    "mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3.5 py-2.5 text-xs text-on-surface outline-none focus:border-[#001a43]";

  return (
    <div className="space-y-8 animate-in fade-in duration-200">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-outline-variant">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#c9a227]">
            <span className="font-mono">{reference}</span>
            {status && <span>· {status}</span>}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-on-surface mt-1">
            Property Settings
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Update master hotel profile, address, check-in policies, and bank payout credentials.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">save</span>
          {saving ? "Saving..." : "Save Changes"}
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}
      {savedMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-800">
          {savedMsg}
        </div>
      )}

      {/* ── Tabs ── */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ["general", "General Profile"],
            ["location", "Location & Contact"],
            ["policies", "Schedule & Policy"],
            ["bank", "Bank Payout"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-4 py-2 rounded-full text-xs font-bold cursor-pointer ${
              activeTab === key
                ? "bg-[#001a43] text-white"
                : "bg-surface-container text-on-surface-variant border border-outline-variant"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="rounded-[24px] border border-outline-variant bg-surface-container-low p-6 space-y-5 text-xs">
        {activeTab === "general" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Property Name</span>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Property Type</span>
              <input
                type="text"
                value={form.propertyType}
                onChange={(e) => setForm((p) => ({ ...p, propertyType: e.target.value }))}
                placeholder="e.g. Luxury Resort, Boutique Villa"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Star Rating (0–5)</span>
              <select
                value={form.starRating}
                onChange={(e) => setForm((p) => ({ ...p, starRating: e.target.value }))}
                className={inputClass}
              >
                <option value="0">Unrated</option>
                <option value="1">1 Star</option>
                <option value="2">2 Stars</option>
                <option value="3">3 Stars</option>
                <option value="4">4 Stars</option>
                <option value="5">5 Stars</option>
              </select>
            </label>
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Property Description</span>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                placeholder="Tell travelers what makes your property special..."
                className={inputClass}
              />
            </label>
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Highlights (comma separated)</span>
              <input
                type="text"
                value={form.highlightsCsv}
                onChange={(e) => setForm((p) => ({ ...p, highlightsCsv: e.target.value }))}
                placeholder="UNESCO location, Rooftop infinity pool, Private butler service"
                className={inputClass}
              />
            </label>
          </div>
        )}

        {activeTab === "location" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Address Line 1</span>
              <input
                type="text"
                value={form.addressLine1}
                onChange={(e) => setForm((p) => ({ ...p, addressLine1: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Address Line 2</span>
              <input
                type="text"
                value={form.addressLine2}
                onChange={(e) => setForm((p) => ({ ...p, addressLine2: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">City</span>
              <input
                type="text"
                value={form.city}
                onChange={(e) => setForm((p) => ({ ...p, city: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">District</span>
              <input
                type="text"
                value={form.district}
                onChange={(e) => setForm((p) => ({ ...p, district: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Province</span>
              <input
                type="text"
                value={form.province}
                onChange={(e) => setForm((p) => ({ ...p, province: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Postal Code</span>
              <input
                type="text"
                value={form.postalCode}
                onChange={(e) => setForm((p) => ({ ...p, postalCode: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Contact Phone</span>
              <input
                type="tel"
                value={form.ownerPhone}
                onChange={(e) => setForm((p) => ({ ...p, ownerPhone: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Contact Email</span>
              <input
                type="email"
                value={form.ownerEmail}
                onChange={(e) => setForm((p) => ({ ...p, ownerEmail: e.target.value }))}
                className={inputClass}
              />
            </label>
          </div>
        )}

        {activeTab === "policies" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <label className="block">
              <span className="font-bold text-on-surface-variant">Check-in Time</span>
              <input
                type="time"
                value={form.checkInTime}
                onChange={(e) => setForm((p) => ({ ...p, checkInTime: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Check-out Time</span>
              <input
                type="time"
                value={form.checkOutTime}
                onChange={(e) => setForm((p) => ({ ...p, checkOutTime: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Cancellation / Refund Policy</span>
              <select
                value={form.refundPolicyId}
                onChange={(e) => setForm((p) => ({ ...p, refundPolicyId: e.target.value }))}
                className={inputClass}
              >
                {masterRefundPolicies.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {activeTab === "bank" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <label className="block md:col-span-2">
              <span className="font-bold text-on-surface-variant">Account Holder Name</span>
              <input
                type="text"
                value={form.accountHolder}
                onChange={(e) => setForm((p) => ({ ...p, accountHolder: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Bank Name</span>
              <input
                type="text"
                value={form.bankName}
                onChange={(e) => setForm((p) => ({ ...p, bankName: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Branch Name</span>
              <input
                type="text"
                value={form.branchName}
                onChange={(e) => setForm((p) => ({ ...p, branchName: e.target.value }))}
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">Account Number</span>
              <input
                type="text"
                value={form.accountNumber}
                onChange={(e) => setForm((p) => ({ ...p, accountNumber: e.target.value }))}
                placeholder="Enter new number to replace masked account"
                className={inputClass}
              />
            </label>
            <label className="block">
              <span className="font-bold text-on-surface-variant">SWIFT / BIC Code</span>
              <input
                type="text"
                value={form.swiftCode}
                onChange={(e) => setForm((p) => ({ ...p, swiftCode: e.target.value }))}
                className={inputClass}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
