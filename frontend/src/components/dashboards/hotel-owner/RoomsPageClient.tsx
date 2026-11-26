"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import RoomCard, { type RoomItem } from "./RoomCard";
import { getErrorMessage, getToken } from "@/lib/api";
import {
  createHotelRoom,
  deleteHotelRoom,
  fetchHotelRooms,
  updateHotelRoom,
  updateHotelRoomStatus,
  type HotelRoomRecord,
  type HotelRoomStatus,
  type UpsertHotelRoomPayload,
} from "@/lib/hotels-api";
import { bedTypes, roomTypes } from "@/lib/hotel-rooms-logic";

const FALLBACK_ROOM_IMAGE = "/images/landing-page/sigiriya.png";

const formatBedSummary = (beds: { type: string; count: number }[]) => {
  if (!beds?.length) return "1 King bed";
  return beds.map((b) => `${b.count > 1 ? `${b.count}× ` : ""}${b.type}`).join(" + ");
};

const getMinNightlyPrice = (room: HotelRoomRecord): string => {
  const prices: number[] = [];
  for (const rate of room.rates ?? []) {
    for (const val of Object.values(rate.prices ?? {})) {
      const n = Number(val);
      if (Number.isFinite(n) && n > 0) prices.push(n);
    }
  }
  if (!prices.length) return "Price TBD";
  return `LKR ${Math.min(...prices).toLocaleString("en-LK")}`;
};

const toRoomItem = (room: HotelRoomRecord, fallbackImage: string | null): RoomItem => ({
  id: room.roomId,
  name: room.name,
  roomType: room.roomType,
  floor: room.floor,
  quantity: room.quantity,
  sizeSqm: room.sizeSqm,
  bathrooms: room.bathrooms,
  capacity: room.maxGuests,
  bedSummary: formatBedSummary(room.beds),
  pricePerNight: getMinNightlyPrice(room),
  status: room.status,
  image: room.photos?.[0]?.url || fallbackImage || FALLBACK_ROOM_IMAGE,
  amenities: room.amenities ?? [],
});

type RoomFormState = {
  roomType: string;
  name: string;
  bedType: string;
  bedCount: string;
  sizeSqm: string;
  bathrooms: string;
  quantity: string;
  maxGuests: string;
  floor: string;
  roomOnlyPrice: string;
  bedBreakfastPrice: string;
  amenitiesCsv: string;
  status: HotelRoomStatus;
};

const emptyForm = (): RoomFormState => ({
  roomType: "Deluxe Room",
  name: "",
  bedType: "King bed",
  bedCount: "1",
  sizeSqm: "35",
  bathrooms: "1",
  quantity: "1",
  maxGuests: "2",
  floor: "1",
  roomOnlyPrice: "",
  bedBreakfastPrice: "",
  amenitiesCsv: "Free Wi-Fi, Air Conditioning",
  status: "AVAILABLE",
});

const formFromRecord = (room: HotelRoomRecord): RoomFormState => {
  const firstBed = room.beds?.[0] ?? { type: "King bed", count: 1 };
  const firstRate = room.rates?.[0]?.prices ?? {};
  return {
    roomType: room.roomType,
    name: room.name,
    bedType: firstBed.type,
    bedCount: String(firstBed.count ?? 1),
    sizeSqm: room.sizeSqm ? String(room.sizeSqm) : "",
    bathrooms: String(room.bathrooms ?? 1),
    quantity: String(room.quantity ?? 1),
    maxGuests: String(room.maxGuests ?? 2),
    floor: room.floor !== null && room.floor !== undefined ? String(room.floor) : "",
    roomOnlyPrice: String(firstRate.roomOnly ?? ""),
    bedBreakfastPrice: String(firstRate.bedBreakfast ?? ""),
    amenitiesCsv: (room.amenities ?? []).join(", "),
    status: room.status,
  };
};

interface RoomsPageClientProps {
  hotelId: string;
}

export default function RoomsPageClient({ hotelId }: RoomsPageClientProps) {
  const numericId = Number(hotelId);
  const [records, setRecords] = useState<HotelRoomRecord[]>([]);
  const [fallbackImage, setFallbackImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState("");
  const [busyRoomId, setBusyRoomId] = useState<number | null>(null);

  const [selectedType, setSelectedType] = useState<string>("All");
  const [selectedStatus, setSelectedStatus] = useState<string>("All");
  const [search, setSearch] = useState<string>("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingRoomId, setEditingRoomId] = useState<number | null>(null);
  const [form, setForm] = useState<RoomFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");

  const loadRooms = useCallback(async () => {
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
      const data = await fetchHotelRooms(numericId);
      setRecords(data.rooms);
      setFallbackImage(data.fallbackImage);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [numericId]);

  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  const rooms = useMemo(
    () => records.map((r) => toRoomItem(r, fallbackImage)),
    [records, fallbackImage]
  );

  const availableTypes = useMemo(() => {
    const types = Array.from(new Set(rooms.map((r) => r.roomType)));
    return ["All", ...types];
  }, [rooms]);

  const filteredRooms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rooms.filter((r) => {
      const matchType = selectedType === "All" || r.roomType === selectedType;
      const matchStatus = selectedStatus === "All" || r.status === selectedStatus;
      const matchSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.roomType.toLowerCase().includes(q) ||
        r.bedSummary.toLowerCase().includes(q);
      return matchType && matchStatus && matchSearch;
    });
  }, [rooms, selectedType, selectedStatus, search]);

  const stats = useMemo(() => {
    return {
      totalTypes: rooms.length,
      totalUnits: rooms.reduce((sum, r) => sum + r.quantity, 0),
      available: rooms.filter((r) => r.status === "AVAILABLE").length,
      occupied: rooms.filter((r) => r.status === "OCCUPIED").length,
      maintenance: rooms.filter((r) => r.status === "MAINTENANCE" || r.status === "CLEANING").length,
    };
  }, [rooms]);

  const handleStatusChange = async (roomId: number, newStatus: HotelRoomStatus) => {
    setBusyRoomId(roomId);
    setError("");
    try {
      const updated = await updateHotelRoomStatus(numericId, roomId, newStatus);
      setRecords((prev) => prev.map((r) => (r.roomId === roomId ? updated : r)));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyRoomId(null);
    }
  };

  const openCreateModal = () => {
    setEditingRoomId(null);
    setForm(emptyForm());
    setFormError("");
    setModalOpen(true);
  };

  const openEditModal = (roomId: number) => {
    const target = records.find((r) => r.roomId === roomId);
    if (!target) return;
    setEditingRoomId(roomId);
    setForm(formFromRecord(target));
    setFormError("");
    setModalOpen(true);
  };

  const handleDelete = async (roomId: number) => {
    if (!window.confirm("Delete this room type from your inventory?")) return;
    setBusyRoomId(roomId);
    setError("");
    try {
      await deleteHotelRoom(numericId, roomId);
      setRecords((prev) => prev.filter((r) => r.roomId !== roomId));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusyRoomId(null);
    }
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      setFormError("Room name is required.");
      return;
    }

    const payload: UpsertHotelRoomPayload = {
      roomType: form.roomType,
      name: form.name.trim(),
      beds: [{ type: form.bedType, count: Math.max(1, Number(form.bedCount) || 1) }],
      sizeSqm: form.sizeSqm ? Number(form.sizeSqm) : undefined,
      bathrooms: Math.max(1, Number(form.bathrooms) || 1),
      quantity: Math.max(1, Number(form.quantity) || 1),
      maxGuests: Math.max(1, Number(form.maxGuests) || 2),
      floor: form.floor !== "" ? Number(form.floor) : undefined,
      amenities: form.amenitiesCsv
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean),
      rates: [
        {
          adults: Math.max(1, Number(form.maxGuests) || 2),
          prices: {
            roomOnly: form.roomOnlyPrice.trim(),
            bedBreakfast: form.bedBreakfastPrice.trim(),
          },
        },
      ],
      status: form.status,
    };

    setSaving(true);
    setFormError("");
    try {
      if (editingRoomId !== null) {
        const updated = await updateHotelRoom(numericId, editingRoomId, payload);
        setRecords((prev) => prev.map((r) => (r.roomId === editingRoomId ? updated : r)));
      } else {
        const created = await createHotelRoom(numericId, payload);
        setRecords((prev) => [...prev, created]);
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-20 rounded-2xl bg-surface-container-high" />
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-80 rounded-[24px] bg-surface-container-high" />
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
          Please sign in with your provider account to manage room inventory.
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
            Rooms Inventory
          </h1>
          <p className="text-xs sm:text-sm text-on-surface-variant mt-1">
            Add, edit, and update live availability for your property&apos;s room types.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#001a43] text-white text-xs font-bold shadow-md hover:bg-[#022d6f] transition-colors cursor-pointer self-start sm:self-auto"
        >
          <span className="material-symbols-outlined text-[18px]">add</span>
          Add Room Type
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
            Total Inventory
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">
            {stats.totalTypes} <span className="text-xs font-semibold text-on-surface-variant">({stats.totalUnits} units)</span>
          </div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600">Available</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.available}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-blue-600">Occupied</div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.occupied}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600">
            Cleaning / Maint.
          </div>
          <div className="mt-1 text-2xl font-black text-on-surface">{stats.maintenance}</div>
        </div>
      </div>

      {/* ── Filters & Search ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => setSelectedType(type)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                selectedType === type
                  ? "bg-[#001a43] text-white"
                  : "bg-surface-container text-on-surface-variant hover:text-on-surface border border-outline-variant"
              }`}
            >
              {type}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="rounded-xl border border-outline-variant bg-surface-container-low px-3 py-2 text-xs font-bold text-on-surface outline-none"
          >
            <option value="All">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="CLEANING">Cleaning</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>

          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search rooms..."
            className="rounded-xl border border-outline-variant bg-surface-container-low px-3.5 py-2 text-xs text-on-surface outline-none focus:border-[#001a43] w-48"
          />
        </div>
      </div>

      {/* ── Rooms Grid ── */}
      {filteredRooms.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-outline-variant bg-surface-container-low p-12 text-center">
          <span className="material-symbols-outlined text-4xl text-on-surface-variant/60">bed</span>
          <h3 className="mt-3 text-base font-black text-on-surface">
            {rooms.length === 0 ? "No rooms in inventory yet" : "No rooms match your filter"}
          </h3>
          <p className="mt-1 text-xs text-on-surface-variant">
            {rooms.length === 0
              ? "Click Add Room Type above to create your first room listing."
              : "Try clearing your search or selecting All statuses."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {filteredRooms.map((room) => (
            <RoomCard
              key={room.id}
              room={room}
              busy={busyRoomId === room.id}
              onStatusChange={handleStatusChange}
              onEdit={openEditModal}
              onDelete={handleDelete}
            />
          ))}
        </div>
      )}

      {/* ── Create / Edit Room Modal ── */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-[24px] border border-outline-variant bg-white dark:bg-[#0f172a] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-outline-variant pb-4">
              <h2 className="text-lg font-black text-on-surface">
                {editingRoomId !== null ? "Edit Room Type" : "Add New Room Type"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <span className="material-symbols-outlined">close</span>
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="mt-5 space-y-4 text-xs">
              {formError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block">
                  <span className="font-bold text-on-surface-variant">Room Name *</span>
                  <input
                    type="text"
                    required
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Deluxe Ocean View"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Room Type *</span>
                  <select
                    value={form.roomType}
                    onChange={(e) => setForm((p) => ({ ...p, roomType: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  >
                    {roomTypes.map((rt) => (
                      <option key={rt} value={rt}>
                        {rt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Bed Type</span>
                  <select
                    value={form.bedType}
                    onChange={(e) => setForm((p) => ({ ...p, bedType: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  >
                    {bedTypes.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Bed Count</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={form.bedCount}
                    onChange={(e) => setForm((p) => ({ ...p, bedCount: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Units (Quantity)</span>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={form.quantity}
                    onChange={(e) => setForm((p) => ({ ...p, quantity: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Max Guests</span>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={form.maxGuests}
                    onChange={(e) => setForm((p) => ({ ...p, maxGuests: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Size (sqm)</span>
                  <input
                    type="number"
                    min={1}
                    value={form.sizeSqm}
                    onChange={(e) => setForm((p) => ({ ...p, sizeSqm: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Floor</span>
                  <input
                    type="number"
                    min={0}
                    value={form.floor}
                    onChange={(e) => setForm((p) => ({ ...p, floor: e.target.value }))}
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Room Only Rate (LKR)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.roomOnlyPrice}
                    onChange={(e) => setForm((p) => ({ ...p, roomOnlyPrice: e.target.value }))}
                    placeholder="e.g. 35000"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>

                <label className="block">
                  <span className="font-bold text-on-surface-variant">Bed &amp; Breakfast Rate (LKR)</span>
                  <input
                    type="number"
                    min={0}
                    value={form.bedBreakfastPrice}
                    onChange={(e) => setForm((p) => ({ ...p, bedBreakfastPrice: e.target.value }))}
                    placeholder="e.g. 42000"
                    className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="font-bold text-on-surface-variant">Amenities (comma separated)</span>
                <input
                  type="text"
                  value={form.amenitiesCsv}
                  onChange={(e) => setForm((p) => ({ ...p, amenitiesCsv: e.target.value }))}
                  placeholder="Free Wi-Fi, Air Conditioning, Sea View"
                  className="mt-1 w-full rounded-xl border border-outline-variant bg-surface-container px-3 py-2.5 text-on-surface outline-none focus:border-[#001a43]"
                />
              </label>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-outline-variant text-xs font-bold text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-[#001a43] text-white text-xs font-bold hover:bg-[#022d6f] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? "Saving..." : editingRoomId !== null ? "Save Changes" : "Create Room"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
