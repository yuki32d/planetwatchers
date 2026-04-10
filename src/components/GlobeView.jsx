import React, { useEffect, useRef, useState, useCallback } from 'react';
import Globe from 'react-globe.gl';
import { getCategoryMeta } from '../services/eonetService';

export default function GlobeView({ eonetEvents = [], onLocationClick, onEventClick }) {
  const globeEl = useRef();
  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });

  // Handle window resize
  useEffect(() => {
    const handleResize = () => setDimensions({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Configure globe on mount
  useEffect(() => {
    if (globeEl.current) {
      globeEl.current.controls().autoRotate = true;
      globeEl.current.controls().autoRotateSpeed = 0.4;
      globeEl.current.pointOfView({ altitude: 2.5 });
    }
  }, []);

  // ── EONET event points ────────────────────────────────────────────────────
  const eonetPoints = eonetEvents
    .filter(ev => ev.lat !== null && ev.lng !== null)
    .map(ev => ({
      lat:  ev.lat,
      lng:  ev.lng,
      // Scale dot by fire acreage; min 0.3, max 1.8
      size: ev.magnitude
        ? Math.min(1.8, 0.3 + ev.magnitude / 10000)
        : 0.4,
      color:    ev.color,
      label:    ev.title,
      categoryId: ev.categoryId,
      magnitude:  ev.magnitude,
      magnitudeUnit: ev.magnitudeUnit,
      _raw: ev,
    }));

  // ── Globe click (empty area) ───────────────────────────────────────────────
  const handleGlobeClick = useCallback(({ lat, lng }) => {
    if (globeEl.current) {
      globeEl.current.controls().autoRotate = false;
      globeEl.current.pointOfView({ lat, lng, altitude: 0.8 }, 1000);
    }
    onLocationClick(lat, lng, 0);
  }, [onLocationClick]);

  // ── EONET point click ─────────────────────────────────────────────────────
  const handlePointClick = useCallback((point) => {
    if (!point?._raw) return;
    if (globeEl.current) {
      globeEl.current.controls().autoRotate = false;
      globeEl.current.pointOfView({ lat: point.lat, lng: point.lng, altitude: 1.1 }, 800);
    }
    onEventClick?.(point._raw);
  }, [onEventClick]);

  return (
    <div className="absolute inset-0 cursor-crosshair">
      <Globe
        ref={globeEl}
        width={dimensions.width}
        height={dimensions.height}
        globeImageUrl="//unpkg.com/three-globe/example/img/earth-blue-marble.jpg"
        bumpImageUrl="//unpkg.com/three-globe/example/img/earth-topology.png"
        backgroundImageUrl="//unpkg.com/three-globe/example/img/night-sky.png"

        showAtmosphere={true}
        atmosphereColor="#3b82f6"
        atmosphereAltitude={0.15}

        // ── EONET event points only ──────────────────────────────────────────
        pointsData={eonetPoints}
        pointLat="lat"
        pointLng="lng"
        pointAltitude={0.01}
        pointRadius="size"
        pointColor="color"
        pointLabel={pt => {
          const meta = getCategoryMeta(pt.categoryId);
          return `
            <div style="
              background:rgba(0,0,0,0.85);
              padding:8px 12px;
              border-radius:8px;
              border:1px solid ${pt.color};
              font-family:monospace;
              font-size:11px;
              max-width:220px;
              line-height:1.6;
            ">
              <strong style="color:${pt.color}">${meta.emoji} ${meta.label}</strong><br/>
              ${pt.label}
              ${pt.magnitude
                ? `<br/><span style="color:#a1a1aa">${Number(pt.magnitude).toLocaleString()} ${pt.magnitudeUnit}</span>`
                : ''}
            </div>`;
        }}
        onPointClick={handlePointClick}

        onGlobeClick={handleGlobeClick}
      />

      {/* Live event count badge */}
      {eonetEvents.length > 0 && (
        <div style={{
          position: 'absolute',
          bottom: 24,
          left: '50%',
          transform: 'translateX(-50%)',
          background: 'rgba(0,0,0,0.7)',
          border: '1px solid rgba(255,255,255,0.1)',
          borderRadius: 999,
          padding: '5px 16px',
          fontFamily: 'monospace',
          fontSize: 11,
          color: 'rgba(255,255,255,0.6)',
          pointerEvents: 'none',
          backdropFilter: 'blur(10px)',
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          whiteSpace: 'nowrap',
        }}>
          <span style={{
            width: 7, height: 7, borderRadius: '50%',
            background: '#22c55e',
            display: 'inline-block',
            boxShadow: '0 0 6px #22c55e',
          }} />
          NASA EONET — {eonetEvents.length} ACTIVE EVENTS LIVE
        </div>
      )}
    </div>
  );
}
