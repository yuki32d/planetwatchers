import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Thermometer, Droplets, Wind, MapPin, Flame, Snowflake, Mountain,
  AlertTriangle, ShieldCheck, ShieldAlert, WifiOff, RefreshCw,
  Clock, DollarSign, Building2, Activity, Phone, ExternalLink,
  ChevronDown, ChevronUp, Siren, Navigation, ArrowRight, Info
} from 'lucide-react';
import EmergencyMap from '../components/EmergencyMap';
import useNearbyFacilities from '../hooks/useNearbyFacilities';

const API_BASE = `http://${window.location.hostname}:4000/api`;

// ── Arc gauge ────────────────────────────────────────────────────────────────
function RiskArc({ value, color, label }) {
  const r = 38;
  const full = Math.PI * r;
  const offset = full - (value / 100) * full;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="96" height="58" viewBox="0 0 96 58">
        <path d="M8,53 A38,38 0 0,1 88,53" fill="none" stroke="#1e293b" strokeWidth="9" strokeLinecap="round" />
        <motion.path
          d="M8,53 A38,38 0 0,1 88,53"
          fill="none" stroke={color} strokeWidth="9" strokeLinecap="round"
          strokeDasharray={full}
          initial={{ strokeDashoffset: full }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
        />
        <text x="48" y="50" textAnchor="middle" fontSize="13" fontWeight="bold" fontFamily="monospace" fill="white">
          {value}%
        </text>
      </svg>
      <span className="text-[9px] font-bold uppercase tracking-widest" style={{ color }}>{label}</span>
    </div>
  );
}

// ── Risk colour ───────────────────────────────────────────────────────────────
function rc(v) {
  return v >= 70 ? '#ef4444' : v >= 40 ? '#f97316' : '#22c55e';
}

// ── Collapsible section ───────────────────────────────────────────────────────
function Section({ title, icon, color = '#60a5fa', children, defaultOpen = false, badge }) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="rounded-2xl overflow-hidden border border-white/10 bg-white/5">
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center gap-3 px-4 py-3.5 cursor-pointer"
      >
        <span style={{ color }} className="flex-shrink-0">{icon}</span>
        <span className="flex-1 text-xs font-black uppercase tracking-widest text-white text-left">{title}</span>
        {badge && (
          <span className="text-[9px] px-2 py-0.5 rounded-full font-bold font-mono"
            style={{ background: `${color}20`, color, border: `1px solid ${color}40` }}>
            {badge}
          </span>
        )}
        {open
          ? <ChevronUp className="w-4 h-4 text-gray-500 flex-shrink-0" />
          : <ChevronDown className="w-4 h-4 text-gray-500 flex-shrink-0" />
        }
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 pt-1">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

// ── Facility card ─────────────────────────────────────────────────────────────
function FacilityCard({ f }) {
  const mapsUrl = `https://www.google.com/maps/dir/${f.userLat},${f.userLng}/${f.lat},${f.lng}`;
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/10">
      <div className="w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 text-xl"
        style={{ background: `${f.color}20`, border: `1px solid ${f.color}40` }}>
        {f.emoji}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-xs font-semibold text-white truncate">{f.name}</p>
        <p className="text-[10px] font-mono mt-0.5" style={{ color: f.color }}>
          {f.dist} km · {f.direction}
        </p>
        {f.phone && (
          <p className="text-[10px] text-gray-400 flex items-center gap-1 mt-0.5">
            <Phone className="w-2.5 h-2.5" />{f.phone}
          </p>
        )}
      </div>
      <a href={mapsUrl} target="_blank" rel="noopener noreferrer"
        className="flex-shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-green-600/80 hover:bg-green-500 transition"
        title="Get directions">
        <Navigation className="w-4 h-4 text-white" />
      </a>
    </div>
  );
}

// ── Compute escape direction away from threats ─────────────────────────────
function computeEscapeDirection(lat, lng, nearbyEvents) {
  if (!nearbyEvents?.length) return null;
  // Average threat position
  const threatLat = nearbyEvents.reduce((s, e) => s + e.lat, 0) / nearbyEvents.length;
  const threatLng = nearbyEvents.reduce((s, e) => s + e.lng, 0) / nearbyEvents.length;
  // Escape = opposite direction
  const escapeLat = lat + (lat - threatLat) * 0.3;
  const escapeLng = lng + (lng - threatLng) * 0.3;
  const dLng = ((escapeLng - lng) * Math.PI) / 180;
  const y = Math.sin(dLng) * Math.cos((escapeLat * Math.PI) / 180);
  const x =
    Math.cos((lat * Math.PI) / 180) * Math.sin((escapeLat * Math.PI) / 180) -
    Math.sin((lat * Math.PI) / 180) * Math.cos((escapeLat * Math.PI) / 180) * Math.cos(dLng);
  const brng = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  const DIRS = ['N','NNE','NE','ENE','E','ESE','SE','SSE','S','SSW','SW','WSW','W','WNW','NW','NNW'];
  return {
    direction: DIRS[Math.round(brng / 22.5) % 16],
    mapsUrl: `https://www.google.com/maps/dir/${lat},${lng}/${escapeLat.toFixed(4)},${escapeLng.toFixed(4)}`,
  };
}

// ── Category style ────────────────────────────────────────────────────────────
const CAT = {
  wildfires:    { emoji: '🔥', color: '#f97316' },
  volcanoes:    { emoji: '🌋', color: '#ef4444' },
  severeStorms: { emoji: '⛈', color: '#8b5cf6' },
  seaLakeIce:   { emoji: '🧊', color: '#38bdf8' },
};

// ── Main Page ─────────────────────────────────────────────────────────────────
export default function MobileRiskPage() {
  const [params] = useSearchParams();
  const lat = parseFloat(params.get('lat'));
  const lng = parseFloat(params.get('lng'));

  const [data, setData]           = useState(null);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [isOffline, setIsOffline] = useState(false);
  const [mitigated, setMitigated] = useState(false);

  const { facilities, loading: facLoading, totalCount: facilityCount } = useNearbyFacilities(
    data ? lat : null,
    data ? lng : null
  );

  async function fetchData() {
    setLoading(true);
    setError('');
    setMitigated(false);
    try {
      const res = await fetch(`${API_BASE}/zone?lat=${lat}&lng=${lng}`);
      const offline = res.headers.get('X-Served-From') === 'service-worker-cache';
      setIsOffline(offline || !navigator.onLine);
      if (!res.ok) throw new Error(`API ${res.status}`);
      setData(await res.json());
    } catch {
      setError(
        navigator.onLine
          ? 'Backend unreachable — make sure the API server is running on port 4000.'
          : 'You are offline. Cached data not found.'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!isNaN(lat) && !isNaN(lng)) fetchData();
    else setError('Invalid coordinates in URL.');
  }, []);

  const risk    = data?.riskData;
  const weather = data?.weatherData;
  const events  = data?.nearbyEvents ?? [];
  const isDanger = (risk?.overallRisk ?? 0) >= 40;
  const escapeDir = computeEscapeDirection(lat, lng, events);

  // Attach user coords to each facility for directions link
  const enrichedFacilities = Object.fromEntries(
    Object.entries(facilities).map(([k, arr]) => [
      k, arr.map(f => ({ ...f, userLat: lat, userLng: lng }))
    ])
  );

  // Google Maps search URLs as fallback when OSM has no data
  const gmapsFallback = [
    { label: '🚒 Fire Station',  query: 'fire+station' , color: '#ef4444' },
    { label: '🏥 Hospital',      query: 'hospital',       color: '#3b82f6' },
    { label: '👮 Police',        query: 'police+station', color: '#8b5cf6' },
    { label: '🏠 Shelter',       query: 'emergency+shelter', color: '#22c55e' },
  ].map(f => ({
    ...f,
    url: `https://www.google.com/maps/search/${f.query}/@${lat},${lng},13z`,
  }));

  return (
    // iOS Safari requires position:fixed outer + overflow-y:scroll inner for universal scroll
    <div style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      overflowY: 'scroll',
      WebkitOverflowScrolling: 'touch',
      overscrollBehavior: 'contain',
      background: '#080c14',
      color: 'white',
      fontFamily: "'Inter', system-ui, sans-serif",
    }}>
      {/* ── Sticky top bar ── */}
      <div className="sticky top-0 z-50 bg-[#080c14]/95 backdrop-blur border-b border-white/10 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-blue-400" />
          <span className="font-black text-sm uppercase tracking-widest">Climate Risk</span>
          {!loading && risk && (
            <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold"
              style={{ background: `${rc(risk.overallRisk)}20`, color: rc(risk.overallRisk) }}>
              {risk.overallRisk}%
            </span>
          )}
        </div>
        <button onClick={fetchData} disabled={loading}
          className="p-2 rounded-full hover:bg-white/10 transition cursor-pointer">
          <RefreshCw className={`w-4 h-4 text-gray-400 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* ── Offline banner ── */}
      <AnimatePresence>
        {isOffline && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }}
            className="bg-amber-600 text-white text-xs font-bold flex items-center gap-2 px-4 py-2 overflow-hidden">
            <WifiOff className="w-4 h-4 flex-shrink-0" />OFFLINE — Showing cached data
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Loading ── */}
      {loading && (
        <div className="flex flex-col items-center justify-center gap-4 pt-24 px-4 text-center">
          <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.5, ease: 'linear' }}>
            <Activity className="w-10 h-10 text-blue-500 opacity-50" />
          </motion.div>
          <p className="text-gray-400 font-mono text-sm tracking-widest uppercase">Analysing Zone…</p>
          <p className="text-gray-600 text-xs font-mono">{lat?.toFixed(4)}, {lng?.toFixed(4)}</p>
        </div>
      )}

      {/* ── Error ── */}
      {!loading && error && (
        <div className="mx-4 mt-6 p-5 rounded-2xl bg-red-900/30 border border-red-500/40 flex flex-col gap-3">
          <AlertTriangle className="w-8 h-8 text-red-400" />
          <p className="text-red-300 font-mono text-sm">{error}</p>
          <button onClick={fetchData}
            className="py-2 bg-red-600/60 hover:bg-red-600 rounded-xl text-xs font-bold uppercase tracking-widest transition cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* ── Main content ── */}
      {!loading && data && (
        <div className="flex flex-col gap-3 px-4 pt-4">

          {/* Zone header card */}
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl p-4 border border-white/10"
            style={{ background: 'linear-gradient(135deg,#0f172a,#1e293b)' }}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h1 className="text-lg font-black text-white">{weather?.city ?? 'Zone Report'}</h1>
                <p className="text-[10px] text-gray-400 font-mono mt-1 flex items-center gap-1">
                  <MapPin className="w-3 h-3" />{lat.toFixed(4)}, {lng.toFixed(4)}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <span className={`text-[9px] font-mono px-2 py-0.5 rounded-full border ${
                    data.source === 'cache'
                      ? 'border-amber-500/40 text-amber-400 bg-amber-500/10'
                      : 'border-green-500/40 text-green-400 bg-green-500/10'
                  }`}>{data.source === 'cache' ? '⚡ cached' : '🛰 live'}</span>
                  <span className="text-[9px] text-gray-500 font-mono">{new Date(data.createdAt).toLocaleTimeString()}</span>
                </div>
              </div>
              {/* Overall risk ring */}
              <div className="flex flex-col items-center flex-shrink-0">
                <div className="relative w-16 h-16">
                  <svg className="absolute inset-0 w-full h-full -rotate-90">
                    <circle cx="32" cy="32" r="22" stroke="#1e293b" strokeWidth="7" fill="none" />
                    <motion.circle cx="32" cy="32" r="22"
                      stroke={rc(risk.overallRisk)} strokeWidth="7" fill="none"
                      strokeDasharray={2 * Math.PI * 22}
                      initial={{ strokeDashoffset: 2 * Math.PI * 22 }}
                      animate={{ strokeDashoffset: 2 * Math.PI * 22 * (1 - risk.overallRisk / 100) }}
                      transition={{ duration: 1.5, ease: 'easeOut' }}
                      strokeLinecap="round"
                    />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-sm font-black font-mono" style={{ color: rc(risk.overallRisk) }}>
                      {risk.overallRisk}%
                    </span>
                  </div>
                </div>
                <span className="text-[9px] text-gray-400 uppercase tracking-widest mt-1">Risk</span>
              </div>
            </div>
          </motion.div>

          {/* ── DANGER ALERT ── */}
          {risk.overallRisk >= 70 && (
            <motion.div initial={{ opacity: 0, scale: 0.97 }} animate={{ opacity: 1, scale: 1 }}
              className="rounded-2xl border-2 border-red-500/60 bg-red-950/50 p-4 flex flex-col gap-3">
              <div className="flex items-center gap-2">
                <Siren className="w-5 h-5 text-red-400 animate-pulse" />
                <span className="text-sm font-black text-red-400 uppercase tracking-widest">DANGER ZONE ACTIVE</span>
              </div>
              <p className="text-xs text-red-200/80">
                This zone has a <strong>{risk.overallRisk}% overall risk</strong>.
                Immediate precautionary action is advised.
              </p>
              {escapeDir && (
                <a href={escapeDir.mapsUrl} target="_blank" rel="noopener noreferrer"
                  className="flex items-center justify-between bg-green-600 hover:bg-green-500 rounded-xl px-4 py-3 transition">
                  <div className="flex items-center gap-2">
                    <Navigation className="w-5 h-5 text-white" />
                    <div>
                      <p className="text-xs font-black text-white uppercase tracking-wider">Best Escape Route</p>
                      <p className="text-[10px] text-green-200">Head {escapeDir.direction} · Tap to open Maps</p>
                    </div>
                  </div>
                  <ArrowRight className="w-5 h-5 text-white" />
                </a>
              )}
            </motion.div>
          )}

          {/* Weather row */}
          {weather && (
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}
              className="grid grid-cols-3 gap-2">
              {[
                { icon: <Thermometer className="w-4 h-4 text-red-400" />, label: 'Temp',     value: `${weather.temp}°C` },
                { icon: <Droplets    className="w-4 h-4 text-blue-400" />, label: 'Humidity', value: `${weather.humidity}%` },
                { icon: <Wind        className="w-4 h-4 text-teal-400" />, label: 'Wind',     value: `${weather.windSpeed} m/s` },
              ].map(({ icon, label, value }) => (
                <div key={label} className="bg-white/5 rounded-2xl p-3 border border-white/10 flex flex-col items-center gap-1 text-center">
                  {icon}
                  <span className="text-sm font-bold font-mono text-white">{value}</span>
                  <span className="text-[9px] text-gray-400 uppercase tracking-widest">{label}</span>
                </div>
              ))}
            </motion.div>
          )}

          {/* ── Interactive Emergency Map ── */}
          <Section
            title="Emergency Map"
            icon={<MapPin className="w-4 h-4" />}
            color="#3b82f6"
            defaultOpen={isDanger}
            badge={facLoading ? '…' : facilityCount > 0 ? `${facilityCount} nearby` : ''}
          >
            <div className="flex flex-col gap-3">
              <EmergencyMap
                lat={lat}
                lng={lng}
                facilities={enrichedFacilities}
                riskLevel={risk.overallRisk}
                nearbyEvents={events}
              />
              <div className="flex flex-wrap gap-2 text-[9px] font-mono text-gray-400">
                {[
                  { color: '#ef4444', label: '🚒 Fire Station' },
                  { color: '#3b82f6', label: '🏥 Hospital' },
                  { color: '#8b5cf6', label: '👮 Police' },
                  { color: '#22c55e', label: '🏠 Shelter' },
                  { color: '#f97316', label: '💊 Pharmacy' },
                ].map(l => (
                  <span key={l.label} className="flex items-center gap-1">
                    <span className="w-2 h-2 rounded-full" style={{ background: l.color }} />
                    {l.label}
                  </span>
                ))}
              </div>
            </div>
          </Section>

          {/* ── Escape Routes ── */}
          {isDanger && (
            <Section
              title="Escape Routes"
              icon={<Navigation className="w-4 h-4" />}
              color="#22c55e"
              defaultOpen={risk.overallRisk >= 70}
              badge="PRIORITY"
            >
              <div className="flex flex-col gap-3">
                {escapeDir ? (
                  <div className="bg-green-500/10 border border-green-500/30 rounded-xl p-3 flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-600 flex items-center justify-center flex-shrink-0">
                      <Navigation className="w-5 h-5 text-white" />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-green-400">Recommended Direction: <strong>{escapeDir.direction}</strong></p>
                      <p className="text-[10px] text-green-200/60 mt-0.5">Away from nearest threat cluster</p>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">No immediate threats detected nearby. Stay alert.</p>
                )}

                {/* Route to nearest facilities */}
                <p className="text-[10px] text-gray-400 uppercase tracking-widest font-bold">Route to Safety</p>
                <div className="flex flex-col gap-2">
                  {[
                    enrichedFacilities.fire_station?.[0],
                    enrichedFacilities.hospital?.[0],
                    enrichedFacilities.shelter?.[0],
                  ].filter(Boolean).map(f => (
                    <a key={f.id}
                      href={`https://www.google.com/maps/dir/${f.userLat},${f.userLng}/${f.lat},${f.lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-3 p-3 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 transition">
                      <span className="text-xl">{f.emoji}</span>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white truncate">{f.name}</p>
                        <p className="text-[10px] font-mono text-gray-400">{f.dist} km {f.direction}</p>
                      </div>
                      <div className="flex items-center gap-1 text-[10px] text-green-400 font-mono flex-shrink-0">
                        Maps <ExternalLink className="w-3 h-3" />
                      </div>
                    </a>
                  ))}
                  {facilityCount === 0 && !facLoading && (
                    <div className="flex flex-col gap-2">
                      <p className="text-xs text-gray-500">No OSM data found — use Google Maps to find nearby:</p>
                      {gmapsFallback.map(f => (
                        <a key={f.query} href={f.url} target="_blank" rel="noopener noreferrer"
                          className="flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold"
                          style={{ borderColor: `${f.color}40`, background: `${f.color}10`, color: f.color }}>
                          {f.label} <ExternalLink className="w-3 h-3 ml-auto" />
                        </a>
                      ))}
                    </div>
                  )}
                  {facLoading && <p className="text-xs text-gray-500 animate-pulse">Finding nearby facilities…</p>}
                </div>
              </div>
            </Section>
          )}

          {/* ── Emergency Services ── */}
          <Section
            title="Emergency Services"
            icon={<Siren className="w-4 h-4" />}
            color="#ef4444"
            defaultOpen={false}
            badge={facilityCount > 0 ? `${facilityCount} found` : facLoading ? 'Loading…' : 'None found'}
          >
            {facLoading ? (
              <p className="text-xs text-gray-500 animate-pulse py-2">Querying OpenStreetMap (50km radius)…</p>
            ) : facilityCount === 0 ? (
              <div className="flex flex-col gap-2">
                <p className="text-xs text-gray-400 mb-1">No OSM data found for this area — search Google Maps:</p>
                {gmapsFallback.map(f => (
                  <a key={f.query} href={f.url} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold"
                    style={{ borderColor: `${f.color}40`, background: `${f.color}10`, color: f.color }}>
                    {f.label} <ExternalLink className="w-3 h-3 ml-auto" />
                  </a>
                ))}
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {[
                  { key: 'fire_station', label: '🚒 Fire Stations',  color: '#ef4444' },
                  { key: 'hospital',     label: '🏥 Hospitals',      color: '#3b82f6' },
                  { key: 'police',       label: '👮 Police Stations', color: '#8b5cf6' },
                  { key: 'shelter',      label: '🏠 Shelters',        color: '#22c55e' },
                  { key: 'pharmacy',     label: '💊 Pharmacies',      color: '#f97316' },
                ].map(({ key, label, color }) => {
                  const list = enrichedFacilities[key];
                  if (!list?.length) return null;
                  return (
                    <div key={key}>
                      <p className="text-[9px] font-bold uppercase tracking-widest mb-2" style={{ color }}>{label}</p>
                      <div className="flex flex-col gap-2">
                        {list.map(f => <FacilityCard key={f.id} f={f} />)}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Section>

          {/* ── Shelters ── */}
          <Section
            title="Shelters & Safe Houses"
            icon={<ShieldCheck className="w-4 h-4" />}
            color="#22c55e"
            defaultOpen={false}
            badge={enrichedFacilities.shelter?.length > 0 ? `${enrichedFacilities.shelter.length} found` : ''}
          >
            {facLoading ? (
              <p className="text-xs text-gray-500 animate-pulse py-2">Searching for shelters…</p>
            ) : enrichedFacilities.shelter?.length > 0 ? (
              <div className="flex flex-col gap-2">
                {enrichedFacilities.shelter.map(f => <FacilityCard key={f.id} f={f} />)}
              </div>
            ) : (
              <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-xs text-amber-200">
                <p className="font-bold mb-1">No registered shelters found nearby in OSM data.</p>
                <p className="text-amber-200/60">In an emergency, contact local authorities or head to the nearest school, community centre, or fire station.</p>
                <div className="flex gap-2 mt-3">
                  {enrichedFacilities.fire_station?.[0] && (
                    <a href={`https://www.google.com/maps/dir/${lat},${lng}/${enrichedFacilities.fire_station[0].lat},${enrichedFacilities.fire_station[0].lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex-1 text-center py-2 bg-red-600/40 border border-red-500/30 rounded-xl text-[10px] font-bold text-white">
                      🚒 Nearest Fire Station
                    </a>
                  )}
                  {enrichedFacilities.hospital?.[0] && (
                    <a href={`https://www.google.com/maps/dir/${lat},${lng}/${enrichedFacilities.hospital[0].lat},${enrichedFacilities.hospital[0].lng}`}
                      target="_blank" rel="noopener noreferrer"
                      className="flex-1 text-center py-2 bg-blue-600/40 border border-blue-500/30 rounded-xl text-[10px] font-bold text-white">
                      🏥 Nearest Hospital
                    </a>
                  )}
                </div>
              </div>
            )}
          </Section>

          {/* ── Risk Breakdown ── */}
          <Section
            title="Risk Breakdown"
            icon={<Activity className="w-4 h-4" />}
            color="#60a5fa"
            defaultOpen={true}
          >
            <div className="grid grid-cols-3 gap-2 justify-items-center pt-1">
              <RiskArc value={risk.floodRisk}            color="#3b82f6" label="Flood"    />
              <RiskArc value={risk.heatwaveRisk}         color="#ef4444" label="Heat"     />
              <RiskArc value={risk.droughtRisk}          color="#eab308" label="Drought"  />
              <RiskArc value={risk.seismicRisk}          color="#a855f7" label="Seismic"  />
              <RiskArc value={risk.wildfireProximity??0} color="#f97316" label="Wildfire" />
            </div>
          </Section>

          {/* ── AI Mitigations ── */}
          {risk.mitigations?.length > 0 && (
            <Section title="AI Recommendations" icon={<Info className="w-4 h-4" />} color="#a78bfa" defaultOpen={false}>
              <div className="flex flex-col gap-2 pt-1">
                {risk.mitigations.map((m, i) => (
                  <div key={i} className="flex items-start gap-2">
                    <span className="text-[10px] font-mono text-blue-400 flex-shrink-0 mt-0.5">→</span>
                    <span className="text-xs text-gray-300">{m}</span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* ── Economic Impact ── */}
          {risk.isDamageProne && (
            <Section title="Crisis Economics" icon={<DollarSign className="w-4 h-4" />} color="#10b981" defaultOpen={false}>
              <div className="flex flex-col gap-3 pt-1">
                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[9px] text-gray-400 uppercase tracking-widest">GDP Loss</p>
                    <p className={`text-xl font-mono font-bold ${mitigated ? 'text-green-400' : 'text-red-400'}`}>
                      ${mitigated ? risk.economics.mitigatedGdpDamage : risk.economics.gdpDamage}B
                    </p>
                  </div>
                  <div className="bg-white/5 rounded-xl p-3 border border-white/10">
                    <p className="text-[9px] text-gray-400 uppercase tracking-widest">Recovery</p>
                    <p className={`text-xl font-mono font-bold flex items-center gap-1 ${mitigated ? 'text-green-400' : 'text-orange-400'}`}>
                      <Clock className="w-4 h-4" />
                      {mitigated ? risk.economics.mitigatedRecoveryDays : risk.economics.recoveryDays}d
                    </p>
                  </div>
                </div>
                {!mitigated && (
                  <button onClick={() => setMitigated(true)}
                    className="py-3 bg-gradient-to-r from-emerald-600 to-emerald-500 rounded-xl text-xs font-bold uppercase tracking-widest flex items-center justify-center gap-2 cursor-pointer">
                    <ShieldAlert className="w-4 h-4" /> Simulate Mitigation
                  </button>
                )}
                {mitigated && (
                  <p className="text-xs text-green-400 text-center font-bold">✅ Mitigation strategies deployed — showing reduced projections</p>
                )}
              </div>
            </Section>
          )}

          {/* ── EONET Events ── */}
          {events.length > 0 && (
            <Section
              title="NASA EONET — Active Events"
              icon={<Flame className="w-4 h-4" />}
              color="#f97316"
              defaultOpen={false}
              badge={`${events.length} events`}
            >
              <div className="flex flex-col gap-2 pt-1">
                {events.map(ev => {
                  const c = CAT[ev.categoryId] ?? { emoji: '⚠', color: '#94a3b8' };
                  return (
                    <div key={ev.id}
                      className="flex items-start gap-3 p-2.5 rounded-xl"
                      style={{ background: `${c.color}10`, border: `1px solid ${c.color}30` }}>
                      <span className="text-base flex-shrink-0">{c.emoji}</span>
                      <div>
                        <p className="text-xs font-semibold text-white">{ev.title}</p>
                        {ev.magnitude && (
                          <p className="text-[10px] font-mono mt-0.5" style={{ color: c.color }}>
                            {Number(ev.magnitude).toLocaleString()} {ev.magnitudeUnit}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </Section>
          )}

          {/* Footer */}
          <p className="text-center text-[9px] text-gray-600 font-mono py-2">
            DATA: NASA EONET · USGS · OPENWEATHERMAP · OPENSTREETMAP<br/>
            Climate Risk AI — Early Warning Platform
          </p>
        </div>
      )}
    </div>
  );
}
