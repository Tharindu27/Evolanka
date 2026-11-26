"use client";

import type { HotelRoomStatus } from "@/lib/hotels-api";

export interface RoomItem {
  id: number;
  name: string;
  roomType: string;
  floor: number | null;
  quantity: number;
  sizeSqm: number | null;
  bathrooms: number;
  capacity: number;
  bedSummary: string;
  pricePerNight: string;
  status: HotelRoomStatus;
  image: string;
  amenities: string[];
}

interface RoomCardProps {
  room: RoomItem;
  busy?: boolean;
  onStatusChange?: (roomId: number, newStatus: HotelRoomStatus) => void;
  onEdit?: (roomId: number) => void;
  onDelete?: (roomId: number) => void;
}

const statusBadgeConfig: Record<
  HotelRoomStatus,
  { label: string; badge: string; dot: string }
> = {
  AVAILABLE: {
    label: "Available",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/30",
    dot: "bg-emerald-400",
  },
  OCCUPIED: {
    label: "Occupied",
    badge: "bg-[#001a43]/80 text-white border-white/20",
    dot: "bg-[#ffd977]",
  },
  CLEANING: {
    label: "Cleaning",
    badge: "bg-amber-500/20 text-amber-300 border-amber-500/30",
    dot: "bg-amber-400",
  },
  MAINTENANCE: {
    label: "Maintenance",
    badge: "bg-red-500/20 text-red-300 border-red-500/30",
    dot: "bg-red-400",
  },
};

export default function RoomCard({
  room,
  busy = false,
  onStatusChange,
  onEdit,
  onDelete,
}: RoomCardProps) {
  const cfg = statusBadgeConfig[room.status];

  return (
    <div className="rounded-[24px] border border-outline-variant bg-surface-container-low overflow-hidden hover:border-[#001a43]/30 hover:shadow-[0_18px_50px_rgba(0,26,67,0.11)] transition-all duration-300 hover:-translate-y-1 flex flex-col">
      {/* ── Image Header with Badge ── */}
      <div className="relative h-48 w-full bg-surface-container-high overflow-hidden">
        <img
          src={room.image}
          alt={room.name}
          className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
          onError={(e) => {
            (e.target as HTMLElement).style.display = "none";
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#001a43]/90 via-black/25 to-transparent" />

        {/* Top Badges */}
        <div className="absolute top-3 left-3 flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-black/60 text-white backdrop-blur-md border border-white/15">
            {room.quantity} {room.quantity === 1 ? "Unit" : "Units"}
          </span>
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#001a43] text-white border border-white/20">
            {room.roomType}
          </span>
        </div>

        {/* Status Pill */}
        <div className="absolute top-3 right-3">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold backdrop-blur-md border ${cfg.badge}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />
            {cfg.label}
          </span>
        </div>

        {/* Bottom Title on Image */}
        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
          <div className="min-w-0">
            <h4 className="font-black text-base leading-tight drop-shadow-sm truncate">{room.name}</h4>
            <p className="text-[11px] text-white/80 font-medium truncate">
              {room.floor !== null ? `Floor ${room.floor} · ` : ""}
              {room.bedSummary}
            </p>
          </div>
          <div className="text-right shrink-0">
            <span className="text-base font-black text-[#c9a227] dark:text-[#ffd977]">
              {room.pricePerNight}
            </span>
            <span className="text-[10px] text-white/80 block">/ night</span>
          </div>
        </div>
      </div>

      {/* ── Content & Features ── */}
      <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-on-surface-variant font-medium">
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">person</span>
              Up to {room.capacity} Guests
            </span>
            {room.sizeSqm ? (
              <span className="inline-flex items-center gap-1">
                <span className="material-symbols-outlined text-[16px]">square_foot</span>
                {room.sizeSqm} sqm
              </span>
            ) : null}
            <span className="inline-flex items-center gap-1">
              <span className="material-symbols-outlined text-[16px]">bathtub</span>
              {room.bathrooms} Bath
            </span>
          </div>

          {room.amenities.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {room.amenities.slice(0, 5).map((amenity) => (
                <span
                  key={amenity}
                  className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-surface-container text-on-surface-variant border border-outline-variant"
                >
                  {amenity}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Footer Controls */}
        <div className="pt-3 border-t border-outline-variant flex items-center justify-between gap-2">
          <select
            aria-label="Room status"
            disabled={busy}
            value={room.status}
            onChange={(e) => onStatusChange?.(room.id, e.target.value as HotelRoomStatus)}
            className="rounded-xl border border-outline-variant bg-surface-container px-2.5 py-1.5 text-xs font-bold text-on-surface outline-none focus:border-[#001a43] disabled:opacity-50"
          >
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="CLEANING">Cleaning</option>
            <option value="MAINTENANCE">Maintenance</option>
          </select>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => onEdit?.(room.id)}
              className="px-3 py-1.5 rounded-xl border border-outline-variant bg-surface-container hover:bg-surface-container-high text-xs font-bold text-on-surface transition-colors cursor-pointer disabled:opacity-50"
            >
              Edit
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onDelete?.(room.id)}
              className="px-2.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 transition-colors cursor-pointer disabled:opacity-50"
              title="Delete room"
            >
              <span className="material-symbols-outlined text-[15px] align-middle">delete</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
