'use client';

import type { LayerGroup, Map as LeafletMap } from 'leaflet';
import { useEffect, useRef, useState } from 'react';

import { escapeHtml, loadLeaflet, plainTiles, SRI_LANKA_BOUNDS, SRI_LANKA_CENTER, type Leaflet } from '@/lib/leaflet-loader';
import type { StartPoint, Town } from '@/lib/trip-planner-api';

export type RoutePlaceMarker = { id: number; name: string; lat: number; lng: number; selected: boolean };

type Props = {
  towns: Town[];
  // In the order the traveler picked them.
  picked: string[];
  // The optimized visiting order, once the route is known.
  order: string[];
  onToggleTown: (id: string) => void;
  line: [number, number][] | null;
  places: RoutePlaceMarker[];
  onTogglePlace: (id: number) => void;
  start: StartPoint | null;
  end: StartPoint | null;
};

const townHtml = (town: Town, number: number | null) => {
  const dot = number
    ? `<span style="display:flex;height:26px;width:26px;align-items:center;justify-content:center;border-radius:999px;background:#001a43;color:#fff;font-size:12px;font-weight:900;border:2px solid #fff;box-shadow:0 4px 12px rgba(0,26,67,.35)">${number}</span>`
    : `<span style="display:block;height:14px;width:14px;border-radius:999px;background:#fff;border:3px solid #001a43;box-shadow:0 2px 6px rgba(0,26,67,.25)"></span>`;
  return `<div style="transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center;gap:2px;cursor:pointer;white-space:nowrap">
    ${dot}
    <span style="font:800 11px/1.1 system-ui,sans-serif;color:#001a43;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff">${escapeHtml(town.name)}</span>
  </div>`;
};

const placeHtml = (selected: boolean) =>
  `<span style="display:block;transform:translate(-50%,-50%);height:12px;width:12px;border-radius:4px;rotate:45deg;background:${
    selected ? '#c9a227' : '#ffffff'
  };border:2px solid ${selected ? '#7a5b00' : '#c9a227'};box-shadow:0 2px 6px rgba(0,0,0,.25);cursor:pointer"></span>`;

const endpointHtml = (label: string, color: string) =>
  `<div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center">
    <span style="border-radius:8px;background:${color};color:#fff;font:800 10px/1 system-ui,sans-serif;padding:4px 6px;white-space:nowrap">${escapeHtml(label)}</span>
    <span style="height:8px;width:2px;background:${color}"></span>
  </div>`;

// A map of Sri Lanka with only the planner's towns on it. Tap towns to route through them;
// the places near that road appear as diamonds that can be tapped in or out of the trip.
export default function TownRouteMap({ towns, picked, order, onToggleTown, line, places, onTogglePlace, start, end }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const leafletRef = useRef<Leaflet | null>(null);
  const layers = useRef<{ towns: LayerGroup; route: LayerGroup; places: LayerGroup } | null>(null);
  const handlers = useRef({ onToggleTown, onTogglePlace });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    handlers.current = { onToggleTown, onTogglePlace };
  }, [onToggleTown, onTogglePlace]);

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    (async () => {
      const L = await loadLeaflet();
      if (cancelled || !containerRef.current || mapRef.current) return;
      leafletRef.current = L;
      const map = L.map(containerRef.current, {
        center: SRI_LANKA_CENTER,
        zoom: 7,
        minZoom: 7,
        maxBounds: SRI_LANKA_BOUNDS,
        maxBoundsViscosity: 0.8,
        scrollWheelZoom: false,
      });
      L.tileLayer(plainTiles.url, plainTiles.options).addTo(map);
      map.fitBounds([
        [5.9, 79.65],
        [9.85, 81.9],
      ]);
      layers.current = {
        route: L.layerGroup().addTo(map),
        places: L.layerGroup().addTo(map),
        towns: L.layerGroup().addTo(map),
      };
      mapRef.current = map;
      setReady(true);
      resizeTimer = setTimeout(() => {
        if (mapRef.current === map) map.invalidateSize({ animate: false });
      }, 150);
    })();
    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      const map = mapRef.current;
      mapRef.current = null;
      layers.current = null;
      if (map) {
        map.stop();
        map.off();
        map.remove();
      }
    };
  }, []);

  // Towns: numbered in the optimized order once there is one, otherwise in the order picked.
  useEffect(() => {
    const L = leafletRef.current;
    const group = layers.current?.towns;
    if (!ready || !L || !group) return;
    group.clearLayers();
    const sequence = order.length ? order : picked;
    for (const town of towns) {
      const position = sequence.indexOf(town.id);
      const number = picked.includes(town.id) ? (position >= 0 ? position + 1 : picked.indexOf(town.id) + 1) : null;
      L.marker([town.lat, town.lng], {
        icon: L.divIcon({ className: '', html: townHtml(town, number), iconSize: [0, 0] }),
        keyboard: true,
        title: `${number ? 'Remove' : 'Add'} ${town.name}`,
        zIndexOffset: number ? 1000 : 0,
      })
        .on('click', () => handlers.current.onToggleTown(town.id))
        .addTo(group);
    }
  }, [ready, towns, picked, order]);

  // The road, and the start and end points.
  useEffect(() => {
    const L = leafletRef.current;
    const group = layers.current?.route;
    const map = mapRef.current;
    if (!ready || !L || !group || !map) return;
    group.clearLayers();
    if (line && line.length > 1) {
      L.polyline(line, { color: '#ffffff', weight: 8, opacity: 0.9 }).addTo(group);
      L.polyline(line, { color: '#001a43', weight: 4, opacity: 0.9 }).addTo(group);
      map.fitBounds(L.latLngBounds(line), { padding: [40, 40], maxZoom: 10, animate: true });
    }
    if (start)
      L.marker([start.lat, start.lng], {
        icon: L.divIcon({ className: '', html: endpointHtml('Start', '#0b6b3a'), iconSize: [0, 0] }),
        interactive: false,
      }).addTo(group);
    if (end && (!start || end.lat !== start.lat || end.lng !== start.lng))
      L.marker([end.lat, end.lng], {
        icon: L.divIcon({ className: '', html: endpointHtml('End', '#001a43'), iconSize: [0, 0] }),
        interactive: false,
      }).addTo(group);
  }, [ready, line, start, end]);

  // Places along the road.
  useEffect(() => {
    const L = leafletRef.current;
    const group = layers.current?.places;
    if (!ready || !L || !group) return;
    group.clearLayers();
    for (const place of places) {
      L.marker([place.lat, place.lng], {
        icon: L.divIcon({ className: '', html: placeHtml(place.selected), iconSize: [0, 0] }),
        title: place.name,
        zIndexOffset: 500,
      })
        .bindTooltip(`${place.selected ? '✓ ' : '+ '}${place.name}`, { direction: 'top', offset: [0, -8] })
        .on('click', () => handlers.current.onTogglePlace(place.id))
        .addTo(group);
    }
  }, [ready, places]);

  return (
    <div className="relative h-[460px] overflow-hidden rounded-2xl border border-[#dfe7f5] bg-[#eef3ff] sm:h-[540px]">
      <div ref={containerRef} className="absolute inset-0 z-0" />
      <div className="pointer-events-none absolute left-3 top-3 z-[500] rounded-xl bg-white/95 px-3 py-2 text-[0.7rem] text-[#4e5568] shadow-sm">
        <p className="font-bold text-[#001a43]">Tap towns to plan a route</p>
        <p className="mt-1 flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rotate-45 rounded-[3px] border-2 border-[#c9a227] bg-white" /> place near the route
          <span className="ml-2 inline-block h-2.5 w-2.5 rotate-45 rounded-[3px] border-2 border-[#7a5b00] bg-[#c9a227]" /> added
        </p>
      </div>
    </div>
  );
}
