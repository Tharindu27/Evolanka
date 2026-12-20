// Loads Leaflet and its stylesheet once, in the browser only.

export type Leaflet = typeof import('leaflet');

export const loadLeaflet = async (): Promise<Leaflet> => {
  const L = (await import('leaflet')).default;
  if (!document.getElementById('leaflet-css')) {
    const link = document.createElement('link');
    link.id = 'leaflet-css';
    link.rel = 'stylesheet';
    link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(link);
  }
  return L;
};

export const SRI_LANKA_CENTER: [number, number] = [7.8731, 80.7718];
// A little wider than the island so the coast is never cut off.
export const SRI_LANKA_BOUNDS: [[number, number], [number, number]] = [
  [5.4, 78.9],
  [10.3, 82.5],
];

const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY?.trim();
const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

// Map tiles with no place names, so only the towns we draw are labelled: MapTiler's "ocean" style
// (land, terrain and water only). Without a MapTiler key, OpenStreetMap's standard tiles keep
// local development working, labels and all.
export const plainTiles = maptilerKey
  ? {
      url: `https://api.maptiler.com/maps/ocean/256/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(maptilerKey)}`,
      options: {
        attribution: `<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">&copy; MapTiler</a> ${OSM}`,
        maxZoom: 20,
        crossOrigin: true,
      },
    }
  : {
      url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      options: { attribution: OSM, maxZoom: 19 },
    };

export const escapeHtml = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
