import React, { useState, useEffect, useCallback, useRef } from 'react';
import GlobeView from './components/GlobeView';
import Sidebar from './components/Sidebar';
import AlertBanner from './components/AlertBanner';
import { fetchWeather } from './services/api';
import { calculateRisks } from './services/aiPredictionEngine';
import { fetchEONETEvents, findNearbyEvents } from './services/eonetService';
import { Loader2, Satellite } from 'lucide-react';

// Auto-refresh EONET every 5 minutes
const EONET_POLL_MS = 5 * 60 * 1000;

function App() {
  const [loadingGlobe, setLoadingGlobe] = useState(true);

  const [weatherData, setWeatherData] = useState(null);
  const [riskData, setRiskData] = useState(null);
  const [zoneLat, setZoneLat] = useState(null);
  const [zoneLng, setZoneLng] = useState(null);

  const [alert, setAlert] = useState({ visible: false, type: '', location: '', detail: '' });

  // ── EONET state ────────────────────────────────────────────────────────────
  const [eonetEvents, setEonetEvents] = useState([]);
  const [eonetLoading, setEonetLoading] = useState(false);
  const [eonetLastUpdated, setEonetLastUpdated] = useState(null);
  const [selectedEONETEvent, setSelectedEONETEvent] = useState(null);
  const eonetPollRef = useRef(null);

  // ── Load EONET data ────────────────────────────────────────────────────────
  const loadEONET = useCallback(async () => {
    setEonetLoading(true);
    try {
      const events = await fetchEONETEvents({ days: 20, limit: 300 });
      setEonetEvents(events);
      setEonetLastUpdated(new Date().toISOString());
    } finally {
      setEonetLoading(false);
    }
  }, []);

  // ── Initial data load ──────────────────────────────────────────────────────
  useEffect(() => {
    async function bootstrap() {
      await loadEONET();
      setLoadingGlobe(false);
    }
    bootstrap();
  }, [loadEONET]);

  // ── EONET polling every 5 min ──────────────────────────────────────────────
  useEffect(() => {
    eonetPollRef.current = setInterval(loadEONET, EONET_POLL_MS);
    return () => clearInterval(eonetPollRef.current);
  }, [loadEONET]);

  // ── Globe click: analyse a region ─────────────────────────────────────────
  const handleLocationClick = useCallback(async (lat, lng) => {
    setSelectedEONETEvent(null);   // ← clear any previously selected EONET event
    const weather = await fetchWeather(lat, lng);
    setWeatherData(weather);
    setZoneLat(lat);
    setZoneLng(lng);

    const risks = calculateRisks(weather, 0); // no earthquake count needed
    setRiskData(risks);

    // Nearby EONET events affect risk alert
    const nearbyEONET = findNearbyEvents(eonetEvents, lat, lng, 12);
    const nearbyFire   = nearbyEONET.find(e => e.categoryId === 'wildfires');
    const nearbyStorm  = nearbyEONET.find(e => e.categoryId === 'severeStorms');
    const nearbyVolc   = nearbyEONET.find(e => e.categoryId === 'volcanoes');

    let alertType = '';
    let alertDetail = '';

    if (risks.floodRisk > 80) { alertType = 'FLOOD'; }
    else if (risks.heatwaveRisk > 80) { alertType = 'HEATWAVE'; }
    else if (risks.droughtRisk > 80)  { alertType = 'DROUGHT'; }
    else if (risks.seismicRisk > 60)  { alertType = 'TSUNAMI / SEISMIC'; }
    // EONET-based alerts override
    if (nearbyVolc) { alertType = 'VOLCANIC ACTIVITY'; alertDetail = nearbyVolc.title; }
    else if (nearbyStorm) { alertType = 'SEVERE STORM'; alertDetail = nearbyStorm.title; }
    else if (nearbyFire && nearbyFire.magnitude > 5000) {
      alertType = 'WILDFIRE'; alertDetail = `${Number(nearbyFire.magnitude).toLocaleString()} acres`;
    }

    if (alertType) {
      setAlert({ visible: true, type: alertType, location: `${lat.toFixed(2)}, ${lng.toFixed(2)}`, detail: alertDetail });
    } else {
      setAlert({ visible: false, type: '', location: '', detail: '' });
    }
  }, [eonetEvents]);

  // ── EONET event clicked on globe ──────────────────────────────────────────
  // Self-contained: sets event, fetches weather, builds BOOSTED risk without
  // ever calling handleLocationClick (which would clear selectedEONETEvent).
  const handleEONETEventClick = useCallback(async (event) => {

    // 1. Register the selected event FIRST — never cleared until user clicks elsewhere
    setSelectedEONETEvent(event);
    setZoneLat(event.lat);
    setZoneLng(event.lng);

    // 2. Show alert banner
    setAlert({
      visible:  true,
      type:     event.categoryId?.toUpperCase().replace('SEALAKEICE', 'SEA ICE') ?? 'EVENT',
      location: event.title,
      detail:   event.magnitude
        ? `${Number(event.magnitude).toLocaleString()} ${event.magnitudeUnit}`
        : '',
    });

    // 3. Fetch weather for the event location (for display only)
    const weather = await fetchWeather(event.lat, event.lng);
    setWeatherData(weather);

    // 4. Calculate base risks from weather...
    const base = calculateRisks(weather, 0);

    // 5. ...then FORCE-boost based on event category
    const BOOSTS = {
      wildfires:    { wildfireProximity: 95, overallRisk: Math.max(base.overallRisk ?? 0, 82) },
      volcanoes:    { seismicRisk:       90, overallRisk: Math.max(base.overallRisk ?? 0, 90) },
      severeStorms: { floodRisk:         85, overallRisk: Math.max(base.overallRisk ?? 0, 82) },
      seaLakeIce:   { droughtRisk:       60, overallRisk: Math.max(base.overallRisk ?? 0, 60) },
    };
    const boost   = BOOSTS[event.categoryId] ?? { overallRisk: Math.max(base.overallRisk ?? 0, 70) };
    const boosted = { ...base, ...boost, isDamageProne: true };
    setRiskData(boosted);

  }, []);   // no dependency on handleLocationClick — fully independent


  const handleResetGlobal = useCallback(() => {
    setWeatherData(null);
    setRiskData(null);
    setZoneLat(null);
    setZoneLng(null);
    setSelectedEONETEvent(null);
    setAlert({ visible: false, type: '', location: '', detail: '' });
  }, []);

  // ── Loading screen ─────────────────────────────────────────────────────────
  if (loadingGlobe) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[#0b0d17] gap-6">
        <div className="relative">
          <Satellite className="w-16 h-16 text-blue-500 opacity-30" />
          <Loader2 className="w-8 h-8 text-blue-400 animate-spin absolute inset-0 m-auto" />
        </div>
        <div className="flex flex-col items-center gap-1">
          <p className="text-blue-300 font-mono text-sm tracking-widest uppercase">Initializing Climate Risk Engine</p>
          <p className="text-blue-600 font-mono text-xs tracking-widest">Connecting to NASA EONET · USGS · OpenWeatherMap</p>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-root relative">

      {/* 3D Globe — EONET events only */}
      <GlobeView
        eonetEvents={eonetEvents}
        onLocationClick={handleLocationClick}
        onEventClick={handleEONETEventClick}
      />

      {/* Early Warning Broadcast */}
      <AlertBanner
        isVisible={alert.visible}
        riskType={alert.type}
        location={alert.location}
        detail={alert.detail}
        onClose={() => setAlert(a => ({ ...a, visible: false }))}
      />

      {/* Data Dashboard (Sidebar) */}
      <Sidebar
        viewMode={weatherData ? 'local' : 'global'}
        weather={weatherData}
        riskData={riskData}
        onReset={handleResetGlobal}
        zoneLat={zoneLat}
        zoneLng={zoneLng}
        eonetEvents={eonetEvents}
        eonetLoading={eonetLoading}
        eonetLastUpdated={eonetLastUpdated}
        onEONETRefresh={loadEONET}
        onEONETEventSelect={handleEONETEventClick}
        selectedEONETEvent={selectedEONETEvent}
      />

      {/* HUD Overlay */}
      <div className="absolute bottom-4 right-4 text-xs text-white/30 font-mono pointer-events-none text-right">
        <p>SYSTEM: ONLINE</p>
        <p>DATA: USGS · OPENWEATHERMAP · NASA EONET</p>
        <p>
          EONET: {eonetLoading
            ? <span style={{ color: '#f97316' }}>SYNCING…</span>
            : <span style={{ color: '#22c55e' }}>{eonetEvents.length} EVENTS LIVE</span>}
        </p>
        <p>AI MODE: ACTIVE</p>
      </div>

    </div>
  );
}

export default App;
