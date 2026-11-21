"use client";

import Link from "next/link";
import type { HotelOverviewRoomOccupancy } from "@/lib/hotels-api";

interface OccupancyPanelProps {
  hotelId: string;
  rooms: HotelOverviewRoomOccupancy[];
}

export default function OccupancyPanel({ hotelId, rooms }: OccupancyPanelProps) {
  return (
    <div className="space-y-6">
      <div className="bg-surface-container-low rounded-[24px] p-6 border border-outline-variant shadow-[0_10px_30px_rgba(0,26,67,0.04)]">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h3 className="text-base font-black text-on-surface">Room Occupancy</h3>
            <p className="text-xs text-on-surface-variant font-medium">Live room inventory quotas</p>
          </div>
          <span className="material-symbols-outlined text-[#001a43] dark:text-primary text-[22px]">
            pie_chart
          </span>
        </div>

        {rooms.length === 0 ? (
          <div className="rounded-xl border border-dashed border-outline-variant bg-surface-container/40 p-5 text-center">
            <p className="text-xs font-bold text-on-surface">No rooms configured yet</p>
            <p className="mt-1 text-[11px] text-on-surface-variant">
              Add room types in Inventory to track occupancy.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {rooms.map((room, index) => {
              const barColor =
                index % 2 === 0
                  ? "bg-[#001a43] dark:bg-primary"
                  : "bg-[#c9a227] dark:bg-secondary";
              return (
                <div key={room.roomId} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs gap-2">
                    <span className="text-on-surface font-semibold truncate">{room.name}</span>
                    <span className="text-[#001a43] dark:text-primary font-bold shrink-0">
                      {room.percentage}% ({room.occupied}/{room.total})
                    </span>
                  </div>
                  <div className="w-full bg-surface-container-high rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                      style={{ width: `${room.percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <Link
          href={`/dashboard/hotel-owner/${hotelId}/rooms`}
          className="w-full mt-6 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-all border bg-surface-container hover:bg-surface-container-high text-on-surface border-outline-variant"
        >
          <span className="material-symbols-outlined text-[16px]">bed</span>
          <span>Manage Rooms &amp; Availability</span>
        </Link>
      </div>
    </div>
  );
}
