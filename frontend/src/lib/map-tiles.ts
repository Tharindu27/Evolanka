// Map images (tiles) for every Leaflet map on the site.
// With NEXT_PUBLIC_MAPTILER_KEY set (frontend/.env.local) MapTiler is used; without it, CARTO's free
// tiles keep local development working. The key is restricted to our domains in the MapTiler dashboard.

const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY?.trim();

const OSM = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors';

export type MapTiles = {
  url: string;
  options: { attribution: string; maxZoom: number; subdomains?: string; crossOrigin?: boolean };
};

export const mapTiles: MapTiles = maptilerKey
  ? {
      // 256px tiles to match Leaflet's grid; {r} asks for @2x tiles on high-density screens.
      url: `https://api.maptiler.com/maps/streets-v2/256/{z}/{x}/{y}{r}.png?key=${encodeURIComponent(maptilerKey)}`,
      options: {
        attribution: `<a href="https://www.maptiler.com/copyright/" target="_blank" rel="noreferrer">&copy; MapTiler</a> ${OSM}`,
        maxZoom: 20,
        crossOrigin: true,
      },
    }
  : {
      url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
      options: {
        attribution: `${OSM} &copy; <a href="https://carto.com/attributions" target="_blank" rel="noreferrer">CARTO</a>`,
        subdomains: 'abcd',
        maxZoom: 19,
      },
    };

export const usingMapTiler = Boolean(maptilerKey);
