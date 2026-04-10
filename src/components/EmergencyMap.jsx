import React, { useEffect, useRef } from 'react';

const FACILITY_COLORS = {
  fire_station: '#ef4444',
  hospital:     '#3b82f6',
  police:       '#8b5cf6',
  shelter:      '#22c55e',
  pharmacy:     '#f97316',
};
const FACILITY_EMOJI = {
  fire_station: '🚒',
  hospital:     '🏥',
  police:       '👮',
  shelter:      '🏠',
  pharmacy:     '💊',
};

export default function EmergencyMap({ lat, lng, facilities = {}, riskLevel = 0, nearbyEvents = [] }) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);   // L.Map instance
  const markersRef   = useRef([]);     // all layers after the base ones

  const riskColor    = riskLevel >= 70 ? '#ef4444' : riskLevel >= 40 ? '#f97316' : '#22c55e';
  const dangerRadius = riskLevel >= 70 ? 5000 : riskLevel >= 40 ? 3000 : 1500;

  // ── Build map once ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!containerRef.current) return;

    // ── KEY FIX: if Leaflet already stamped this div, remove the stamp ──────
    // This happens in React StrictMode (double-mount) or HMR
    if (containerRef.current._leaflet_id) {
      delete containerRef.current._leaflet_id;
    }
    // If a previous map instance exists, destroy it cleanly
    if (mapRef.current) {
      try { mapRef.current.remove(); } catch (_) {}
      mapRef.current = null;
    }

    let L, map;

    import('leaflet').then(mod => {
      // Import CSS once
      if (!document.querySelector('link[href*="leaflet"]')) {
        import('leaflet/dist/leaflet.css');
      }
      L = mod.default;

      // Guard: component unmounted while import was in-flight
      if (!containerRef.current) return;

      map = L.map(containerRef.current, {
        center:           [lat, lng],
        zoom:             12,
        zoomControl:      true,
        attributionControl: false,
        scrollWheelZoom:  true,
      });

      mapRef.current = map;

      // Dark tile layer
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19,
      }).addTo(map);

      // Danger zone circle
      L.circle([lat, lng], {
        radius:      dangerRadius,
        color:       riskColor,
        fillColor:   riskColor,
        fillOpacity: 0.08,
        weight:      2,
        dashArray:   '6,4',
      }).addTo(map);

      // User marker
      const userIcon = L.divIcon({
        html: `<div style="width:20px;height:20px;border-radius:50%;
          background:${riskColor};border:3px solid white;
          box-shadow:0 0 0 4px ${riskColor}40,0 0 20px ${riskColor}60;"></div>`,
        className: '',
        iconSize:   [20, 20],
        iconAnchor: [10, 10],
      });
      L.marker([lat, lng], { icon: userIcon })
        .addTo(map)
        .bindPopup(`<b style="color:${riskColor}">📍 Your Zone</b><br/>Risk: ${riskLevel}%`);
    });

    return () => {
      if (mapRef.current) {
        try { mapRef.current.remove(); } catch (_) {}
        mapRef.current = null;
        markersRef.current = [];
      }
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once on mount

  // ── Update overlay layers when facilities / events change ─────────────────
  useEffect(() => {
    if (!mapRef.current) return;

    // Remove old overlay markers
    markersRef.current.forEach(l => { try { l.remove(); } catch (_) {} });
    markersRef.current = [];

    import('leaflet').then(mod => {
      const L = mod.default;
      if (!mapRef.current) return;

      // EONET event markers
      nearbyEvents.forEach(ev => {
        if (ev.lat == null || ev.lng == null) return;
        const icon = L.divIcon({
          html: `<div style="background:#f97316;border-radius:4px;padding:2px 5px;
            font-size:11px;color:white;font-weight:bold;white-space:nowrap;
            box-shadow:0 2px 8px rgba(0,0,0,.4);border:1px solid rgba(255,255,255,.3);">
            ${ev.categoryId === 'wildfires' ? '🔥' : '⚠'}
          </div>`,
          className: '',
          iconSize:   [30, 22],
          iconAnchor: [15, 11],
        });
        const m = L.marker([ev.lat, ev.lng], { icon })
          .addTo(mapRef.current)
          .bindPopup(`<b style="color:#f97316">${ev.title}</b>`);
        markersRef.current.push(m);
      });

      // Facility markers
      Object.entries(facilities).forEach(([type, list]) => {
        const color = FACILITY_COLORS[type] || '#fff';
        const emoji = FACILITY_EMOJI[type] || '📍';

        (list || []).forEach(f => {
          if (f.lat == null || f.lng == null) return;
          const icon = L.divIcon({
            html: `<div style="background:${color};width:32px;height:32px;
              border-radius:50%;display:flex;align-items:center;justify-content:center;
              font-size:16px;box-shadow:0 0 0 3px rgba(255,255,255,.25),0 4px 12px rgba(0,0,0,.4);
              border:2px solid white;">${emoji}</div>`,
            className: '',
            iconSize:   [32, 32],
            iconAnchor: [16, 16],
            popupAnchor:[0, -20],
          });
          const m = L.marker([f.lat, f.lng], { icon })
            .addTo(mapRef.current)
            .bindPopup(`
              <div style="font-family:monospace;font-size:12px;min-width:160px">
                <b style="color:${color}">${emoji} ${f.name}</b><br/>
                <span style="color:#888">${f.dist} km ${f.direction}</span><br/>
                ${f.phone ? `📞 ${f.phone}<br/>` : ''}
                <a href="https://www.google.com/maps/dir/${lat},${lng}/${f.lat},${f.lng}"
                  target="_blank" style="color:#60a5fa;font-size:11px">🗺 Get Directions →</a>
              </div>`);
          markersRef.current.push(m);
        });
      });

      // Escape route line to nearest priority facility
      const anchor = facilities.fire_station?.[0] || facilities.hospital?.[0];
      if (anchor && riskLevel >= 40) {
        const line = L.polyline(
          [[lat, lng], [anchor.lat, anchor.lng]],
          { color: '#22c55e', weight: 3, dashArray: '8,6', opacity: 0.85 }
        ).addTo(mapRef.current);
        markersRef.current.push(line);
      }
    });
  }, [facilities, nearbyEvents, lat, lng, riskLevel]);

  return (
    <div
      ref={containerRef}
      style={{
        height:       '280px',
        width:        '100%',
        borderRadius: '16px',
        overflow:     'hidden',
        border:       `1px solid ${riskColor}40`,
        zIndex:       1,   // keep below modals
      }}
    />
  );
}
