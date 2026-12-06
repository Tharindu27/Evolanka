'use client';

import { useEffect, useRef } from 'react';
import type { Map as LeafletMap, Marker } from 'leaflet';

type LocationPickerMapProps = {
  lat: number | null;
  lng: number | null;
  label: string;
  onPick: (lat: number, lng: number) => void;
};

const SRI_LANKA_CENTER: [number, number] = [7.8731, 80.7718];
// A little wider than the island so the coast is never cut off.
const SRI_LANKA_BOUNDS: [[number, number], [number, number]] = [
  [5.4, 78.9],
  [10.3, 82.5],
];

const round = (value: number) => Number(value.toFixed(6));

const pinHtml = `
  <div style="transform:translate(-50%,-100%);display:flex;flex-direction:column;align-items:center;">
    <svg width="34" height="44" viewBox="0 0 24 32" aria-hidden="true">
      <path d="M12 0C5.4 0 0 5.2 0 11.7 0 20.5 12 32 12 32s12-11.5 12-20.3C24 5.2 18.6 0 12 0Z" fill="#001a43"/>
      <circle cx="12" cy="11.5" r="4.5" fill="#fff"/>
    </svg>
  </div>`;

// Click anywhere on the map, or drag the pin, to set the location's coordinates.
export default function LocationPickerMap({ lat, lng, label, onPick }: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const leafletRef = useRef<typeof import('leaflet') | null>(null);
  const onPickRef = useRef(onPick);
  const initialRef = useRef({ lat, lng });

  useEffect(() => {
    onPickRef.current = onPick;
  }, [onPick]);

  const placeMarker = (nextLat: number, nextLng: number) => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!L || !map) return;

    if (markerRef.current) {
      markerRef.current.setLatLng([nextLat, nextLng]);
    } else {
      const marker = L.marker([nextLat, nextLng], {
        draggable: true,
        icon: L.divIcon({ className: '', html: pinHtml, iconSize: [0, 0] }),
      }).addTo(map);
      marker.on('dragend', () => {
        const position = marker.getLatLng();
        onPickRef.current(round(position.lat), round(position.lng));
      });
      markerRef.current = marker;
    }
  };

  useEffect(() => {
    let cancelled = false;
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      const L = (await import('leaflet')).default;
      if (!document.getElementById('leaflet-css')) {
        const link = document.createElement('link');
        link.id = 'leaflet-css';
        link.rel = 'stylesheet';
        link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
        document.head.appendChild(link);
      }
      if (cancelled || !containerRef.current || mapRef.current) return;

      leafletRef.current = L;
      const start = initialRef.current;
      const hasStart = start.lat !== null && start.lng !== null;
      const map = L.map(containerRef.current, {
        center: hasStart ? [start.lat as number, start.lng as number] : SRI_LANKA_CENTER,
        zoom: hasStart ? 13 : 7,
        minZoom: 7,
        maxBounds: SRI_LANKA_BOUNDS,
        maxBoundsViscosity: 0.8,
      });
      L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
        attribution:
          '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors &copy; <a href="https://carto.com/attributions">CARTO</a>',
        subdomains: 'abcd',
        maxZoom: 19,
      }).addTo(map);

      map.on('click', (event) => onPickRef.current(round(event.latlng.lat), round(event.latlng.lng)));
      mapRef.current = map;
      if (hasStart) placeMarker(start.lat as number, start.lng as number);
      // The container may have been laid out after the map measured it. Skipped if the map is gone by then:
      // resizing a removed map is what throws "el._leaflet_pos".
      resizeTimer = setTimeout(() => {
        if (mapRef.current === map) map.invalidateSize({ animate: false });
      }, 150);
    })();

    return () => {
      cancelled = true;
      clearTimeout(resizeTimer);
      const map = mapRef.current;
      mapRef.current = null;
      markerRef.current = null;
      if (map) {
        // Stop any pan/zoom still running before the DOM is torn down.
        map.stop();
        map.off();
        map.remove();
      }
    };
  }, []);

  // Follow coordinates that come from GPS or are typed in.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (lat === null || lng === null) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    placeMarker(lat, lng);
    if (!map.getBounds().contains([lat, lng])) map.setView([lat, lng], Math.max(map.getZoom(), 12), { animate: false });
  }, [lat, lng]);

  return (
    <div className="relative min-h-[280px] overflow-hidden rounded-2xl border border-[#dfe7f5] bg-[#eef3ff]">
      <div ref={containerRef} className="absolute inset-0 z-0 cursor-crosshair" />
      <span className="pointer-events-none absolute right-3 top-3 z-[500] rounded-md bg-white px-2.5 py-1 text-[0.68rem] font-bold text-[#001a43] shadow-sm">
        {label}
      </span>
      <span className="pointer-events-none absolute bottom-3 left-3 z-[500] rounded-md bg-white/95 px-2.5 py-1 text-[0.68rem] font-medium text-[#4e5568] shadow-sm">
        {lat !== null && lng !== null ? `${lat.toFixed(6)}, ${lng.toFixed(6)}` : 'Click on the map to place the pin'}
      </span>
    </div>
  );
}
