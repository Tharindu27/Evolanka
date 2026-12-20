'use client';

import type { Map as LeafletMap } from 'leaflet';
import { useEffect, useRef } from 'react';

import { escapeHtml, loadLeaflet, SRI_LANKA_BOUNDS, SRI_LANKA_CENTER } from '@/lib/leaflet-loader';
import { mapTiles } from '@/lib/map-tiles';
import type { TripPlan } from '@/lib/trip-planner-api';

// One colour per area, repeating after eight.
export const CLUSTER_COLORS = ['#001a43', '#c9a227', '#0b6b3a', '#b4372f', '#0d4abe', '#7a3fb0', '#d2691e', '#00838f'];

const stopHtml = (number: number, color: string) =>
  `<span style="display:flex;transform:translate(-50%,-50%);height:24px;width:24px;align-items:center;justify-content:center;border-radius:999px;background:${color};color:#fff;font:900 11px/1 system-ui,sans-serif;border:2px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.3)">${number}</span>`;

const flagHtml = (label: string, color: string) =>
  `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
    <span style="border-radius:8px;background:${color};color:#fff;font:800 10px/1 system-ui,sans-serif;padding:4px 6px;white-space:nowrap">${escapeHtml(label)}</span>
    <span style="height:8px;width:2px;background:${color}"></span>
  </div>`;

// The whole trip on a map: the road, every place numbered in visiting order and coloured by area.
export default function PlanMap({ plan }: { plan: TripPlan }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const L = await loadLeaflet();
      if (cancelled || !containerRef.current) return;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      const map = L.map(containerRef.current, {
        center: SRI_LANKA_CENTER,
        zoom: 7,
        minZoom: 7,
        maxBounds: SRI_LANKA_BOUNDS,
        maxBoundsViscosity: 0.8,
        scrollWheelZoom: false,
      });
      L.tileLayer(mapTiles.url, mapTiles.options).addTo(map);

      const points: [number, number][] = [];
      if (plan.line.length > 1) {
        L.polyline(plan.line, { color: '#ffffff', weight: 8, opacity: 0.85 }).addTo(map);
        L.polyline(plan.line, {
          color: '#001a43',
          weight: 4,
          opacity: 0.85,
          dashArray: plan.lineMeasured ? undefined : '8 8',
        }).addTo(map);
        points.push(...plan.line);
      }

      const clusterOf = new Map(plan.clusters.flatMap((cluster) => cluster.stops.map((stop) => [stop.id, cluster.index] as const)));
      const stops = new Map(plan.clusters.flatMap((cluster) => cluster.stops.map((stop) => [stop.id, stop] as const)));
      let number = 0;
      for (const day of plan.schedule)
        for (const item of day.items) {
          if (item.type !== 'visit') continue;
          const stop = stops.get(item.placeId);
          if (!stop) continue;
          number += 1;
          const color = CLUSTER_COLORS[(clusterOf.get(stop.id) ?? 0) % CLUSTER_COLORS.length];
          L.marker([stop.lat, stop.lng], {
            icon: L.divIcon({ className: '', html: stopHtml(number, color), iconSize: [0, 0] }),
            title: stop.name,
          })
            .bindTooltip(`${number}. ${stop.name}`, { direction: 'top', offset: [0, -10] })
            .addTo(map);
          points.push([stop.lat, stop.lng]);
        }

      L.marker([plan.start.lat, plan.start.lng], {
        icon: L.divIcon({ className: '', html: flagHtml(`Start · ${plan.start.name}`, '#0b6b3a'), iconSize: [0, 0] }),
        interactive: false,
      }).addTo(map);
      points.push([plan.start.lat, plan.start.lng]);
      if (plan.end && (plan.end.lat !== plan.start.lat || plan.end.lng !== plan.start.lng)) {
        L.marker([plan.end.lat, plan.end.lng], {
          icon: L.divIcon({ className: '', html: flagHtml(`End · ${plan.end.name}`, '#001a43'), iconSize: [0, 0] }),
          interactive: false,
        }).addTo(map);
        points.push([plan.end.lat, plan.end.lng]);
      }
      if (points.length) map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 11 });
      mapRef.current = map;
      resizeTimer = setTimeout(() => {
        if (mapRef.current === map) map.invalidateSize({ animate: false });
      }, 150);
    })();
    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      const map = mapRef.current;
      mapRef.current = null;
      if (map) {
        map.stop();
        map.off();
        map.remove();
      }
    };
  }, [plan]);

  return (
    <div className="relative h-[380px] overflow-hidden rounded-[1.5rem] border border-[#dfe8f4] bg-[#eef3ff] sm:h-[460px]">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      {!plan.lineMeasured ? (
        <span className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-md bg-white/95 px-2.5 py-1 text-[0.68rem] font-medium text-[#4e5568] shadow-sm">
          Dashed line: direct path between stops, not the exact road
        </span>
      ) : null}
    </div>
  );
}
