// useNearbyFacilities.js — OpenStreetMap Overpass API (free, no key needed)
import { useState, useEffect } from 'react';

const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';

export const FACILITY_TYPES = [
  { key: 'fire_station', label: 'Fire Station',  emoji: '🚒', color: '#ef4444' },
  { key: 'hospital',     label: 'Hospital',       emoji: '🏥', color: '#3b82f6' },
  { key: 'police',       label: 'Police',         emoji: '👮', color: '#8b5cf6' },
  { key: 'shelter',      label: 'Shelter',        emoji: '🏠', color: '#22c55e' },
  { key: 'pharmacy',     label: 'Pharmacy',       emoji: '💊', color: '#f97316' },
];

// --- Type matcher: directly checks OSM tags ----------------------------
const TYPE_CHECKS = {
  fire_station: t => t.amenity === 'fire_station',
  hospital:     t => t.amenity === 'hospital' || t.amenity === 'clinic' || t.amenity === 'doctors',
  police:       t => t.amenity === 'police',
  shelter:      t => t.amenity === 'shelter' || t.social_facility === 'shelter'
                     || t.emergency === 'assembly_point' || t.amenity === 'community_centre',
  pharmacy:     t => t.amenity === 'pharmacy' || t.amenity === 'chemist',
};

// --- Haversine distance (km) -------------------------------------------
export function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// --- Compass bearing label ---------------------------------------------
const COMPASS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
export function bearingLabel(lat1, lng1, lat2, lng2) {
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos((lat2 * Math.PI) / 180);
  const x =
    Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
    Math.sin((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) * Math.cos(dLng);
  const deg = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  return COMPASS[Math.round(deg / 22.5) % 16];
}

// --- Build Overpass QL query -------------------------------------------
function buildQuery(lat, lng) {
  // Use 50 km radius for rural areas; Overpass handles large boxes fine
  const r = 50000;
  const checks = [
    `node["amenity"="fire_station"](around:${r},${lat},${lng});`,
    `way["amenity"="fire_station"](around:${r},${lat},${lng});`,
    `node["amenity"="hospital"](around:${r},${lat},${lng});`,
    `way["amenity"="hospital"](around:${r},${lat},${lng});`,
    `node["amenity"="clinic"](around:${r},${lat},${lng});`,
    `node["amenity"="doctors"](around:${r},${lat},${lng});`,
    `node["amenity"="police"](around:${r},${lat},${lng});`,
    `way["amenity"="police"](around:${r},${lat},${lng});`,
    `node["amenity"="shelter"](around:${r},${lat},${lng});`,
    `node["social_facility"="shelter"](around:${r},${lat},${lng});`,
    `node["emergency"="assembly_point"](around:30000,${lat},${lng});`,
    `node["amenity"="community_centre"](around:20000,${lat},${lng});`,
    `node["amenity"="pharmacy"](around:${r},${lat},${lng});`,
    `node["amenity"="chemist"](around:${r},${lat},${lng});`,
  ].join('');
  // out body center qt 60 → full tags + way centers, quadtile-sorted, max 60 results
  return `[out:json][timeout:25];(${checks});out body center qt 60;`;
}

// --- Main hook ---------------------------------------------------------
export default function useNearbyFacilities(lat, lng) {
  const [facilities, setFacilities] = useState({});
  const [loading, setLoading]       = useState(false);
  const [error, setError]           = useState('');

  useEffect(() => {
    if (lat == null || lng == null) return;
    setLoading(true);
    setError('');

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 20000);

    const query = buildQuery(lat, lng);

    fetch(OVERPASS_URL, {
      method:  'POST',
      body:    `data=${encodeURIComponent(query)}`,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal:  controller.signal,
    })
      .then(r => {
        if (!r.ok) throw new Error(`Overpass ${r.status}`);
        return r.json();
      })
      .then(data => {
        const elements = data.elements || [];
        const result = {};

        FACILITY_TYPES.forEach(type => {
          const checker = TYPE_CHECKS[type.key];
          const matched = elements
            .filter(el => el.tags && checker(el.tags))
            .map(el => {
              // Ways return a `center` object; nodes have lat/lon directly
              const elLat = el.lat ?? el.center?.lat;
              const elLng = el.lon ?? el.center?.lon;
              if (elLat == null || elLng == null) return null;
              const dist = haversineKm(lat, lng, elLat, elLng);
              return {
                id:        el.id,
                name:      el.tags.name || type.label,
                lat:       elLat,
                lng:       elLng,
                dist:      parseFloat(dist.toFixed(1)),
                direction: bearingLabel(lat, lng, elLat, elLng),
                type:      type.key,
                label:     type.label,
                emoji:     type.emoji,
                color:     type.color,
                phone:     el.tags.phone || el.tags['contact:phone'] || null,
              };
            })
            .filter(Boolean)
            .sort((a, b) => a.dist - b.dist)
            .slice(0, 5);

          result[type.key] = matched;
        });

        setFacilities(result);
      })
      .catch(err => {
        if (err.name !== 'AbortError') {
          setError('Could not load nearby facilities.');
          console.warn('[Overpass]', err.message);
        }
      })
      .finally(() => {
        setLoading(false);
        clearTimeout(timer);
      });

    return () => { controller.abort(); clearTimeout(timer); };
  }, [lat, lng]);

  const totalCount = Object.values(facilities).reduce((s, a) => s + a.length, 0);
  return { facilities, loading, error, totalCount };
}
