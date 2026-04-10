// NASA EONET (Earth Observatory Natural Event Tracker) — Real-Time Service
// API v3 — No API key required, fully public
// Docs: https://eonet.gsfc.nasa.gov/docs/v3

const EONET_BASE = 'https://eonet.gsfc.nasa.gov/api/v3';

// ─── Category meta (icon, color, label) ────────────────────────────────────
export const CATEGORY_META = {
  wildfires:    { label: 'Wildfire',     color: '#f97316', glowColor: 'rgba(249,115,22,0.6)',  emoji: '🔥', ringColor: '#f97316' },
  volcanoes:    { label: 'Volcano',      color: '#ef4444', glowColor: 'rgba(239,68,68,0.6)',   emoji: '🌋', ringColor: '#ef4444' },
  severeStorms: { label: 'Severe Storm', color: '#8b5cf6', glowColor: 'rgba(139,92,246,0.6)',  emoji: '🌀', ringColor: '#8b5cf6' },
  seaLakeIce:   { label: 'Sea Ice',      color: '#38bdf8', glowColor: 'rgba(56,189,248,0.6)',  emoji: '🧊', ringColor: '#38bdf8' },
  earthquakes:  { label: 'Earthquake',   color: '#facc15', glowColor: 'rgba(250,204,21,0.6)',  emoji: '🌍', ringColor: '#facc15' },
  floods:       { label: 'Flood',        color: '#3b82f6', glowColor: 'rgba(59,130,246,0.6)',  emoji: '🌊', ringColor: '#3b82f6' },
  default:      { label: 'Event',        color: '#94a3b8', glowColor: 'rgba(148,163,184,0.5)', emoji: '⚠️', ringColor: '#94a3b8' },
};

export function getCategoryMeta(categoryId) {
  return CATEGORY_META[categoryId] ?? CATEGORY_META.default;
}

// ─── Normalize a raw EONET event into a flat, usable shape ─────────────────
export function normalizeEvent(event) {
  const sorted = [...event.geometry].sort((a, b) => new Date(b.date) - new Date(a.date));
  const latest = sorted[0];
  const categoryId = event.categories[0]?.id ?? 'default';
  const meta = getCategoryMeta(categoryId);

  return {
    id:             event.id,
    title:          event.title,
    description:    event.description,
    link:           event.link,
    categoryId,
    categoryLabel:  event.categories[0]?.title ?? 'Event',
    isActive:       event.closed === null,
    sourceId:       event.sources[0]?.id ?? null,
    sourceUrl:      event.sources[0]?.url ?? null,
    // Latest position (GeoJSON: [lng, lat])
    lat:            latest?.coordinates[1] ?? null,
    lng:            latest?.coordinates[0] ?? null,
    lastUpdated:    latest?.date ?? null,
    magnitude:      latest?.magnitudeValue ?? null,
    magnitudeUnit:  latest?.magnitudeUnit ?? null,
    // Visual meta
    color:          meta.color,
    glowColor:      meta.glowColor,
    emoji:          meta.emoji,
    ringColor:      meta.ringColor,
    // Full track (oldest → newest)
    track: event.geometry
      .map(g => ({
        lat:       g.coordinates[1],
        lng:       g.coordinates[0],
        date:      g.date,
        magnitude: g.magnitudeValue,
      }))
      .sort((a, b) => new Date(a.date) - new Date(b.date)),
  };
}

// ─── Fetch active events from EONET live API ───────────────────────────────
export async function fetchEONETEvents({ days = 20, limit = 300, status = 'open', category = null } = {}) {
  try {
    const params = new URLSearchParams({ days, status, limit });
    if (category) params.append('category', category);

    const res = await fetch(`${EONET_BASE}/events?${params.toString()}`);
    if (!res.ok) throw new Error(`EONET HTTP ${res.status}`);

    const data = await res.json();
    return data.events.map(normalizeEvent);
  } catch (err) {
    console.error('[EONET] Live fetch failed, using static fallback:', err.message);
    return fetchEONETFallback();
  }
}

// ─── Fallback: parse the local events.js JSON snapshot ────────────────────
async function fetchEONETFallback() {
  try {
    // events.js sits at the project root — served as a static asset via Vite public dir trick
    const res = await fetch('/events.js');
    if (!res.ok) throw new Error('Static fallback not available');
    const text = await res.text();
    const data = JSON.parse(text);
    console.info(`[EONET] Using static snapshot: ${data.events.length} events`);
    return data.events.map(normalizeEvent);
  } catch (e) {
    console.error('[EONET] Fallback also failed:', e);
    return [];
  }
}

// ─── Compute summary statistics from a normalised events array ─────────────
export function computeEventStats(events) {
  const byCategory = {};
  let totalMagnitude = 0;
  let magnitudeCount = 0;
  let largestFire = null;

  events.forEach(ev => {
    byCategory[ev.categoryId] = (byCategory[ev.categoryId] || 0) + 1;
    if (ev.magnitude !== null) {
      totalMagnitude += ev.magnitude;
      magnitudeCount++;
    }
    if (ev.categoryId === 'wildfires' && ev.magnitude) {
      if (!largestFire || ev.magnitude > largestFire.magnitude) {
        largestFire = ev;
      }
    }
  });

  return {
    total:          events.length,
    byCategory,
    largestFire,
    avgMagnitude:   magnitudeCount ? (totalMagnitude / magnitudeCount).toFixed(0) : null,
  };
}

// ─── Determine if any events near a lat/lng deserve an alert ───────────────
export function findNearbyEvents(events, lat, lng, radiusDeg = 10) {
  return events.filter(ev => {
    if (ev.lat === null || ev.lng === null) return false;
    const dist = Math.sqrt(Math.pow(ev.lat - lat, 2) + Math.pow(ev.lng - lng, 2));
    return dist <= radiusDeg;
  });
}
