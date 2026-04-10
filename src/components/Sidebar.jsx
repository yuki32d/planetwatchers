import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Thermometer, Wind, Droplets, Info, MapPin, Users, Sun, Globe, DollarSign, Clock, Building2, ShieldCheck, ShieldAlert, Flame, Siren, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import EONETPanel from './EONETPanel';
import QRPanel from './QRPanel';

const RiskGauge = ({ value, label, color }) => {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (value / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center space-y-1">
      <div className="relative w-24 h-24 flex items-center justify-center">
        <svg className="absolute inset-0 w-full h-full transform -rotate-90">
          <circle cx="48" cy="48" r={radius} stroke="currentColor" strokeWidth="8" fill="transparent" className="text-gray-700 opacity-50" />
          <motion.circle cx="48" cy="48" r={radius} stroke={color} strokeWidth="8" fill="transparent" strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }} animate={{ strokeDashoffset }} transition={{ duration: 1.5, ease: "easeOut" }} strokeLinecap="round" />
        </svg>
        <div className="absolute flex flex-col items-center">
          <span className="text-xl font-bold font-mono">{value}%</span>
        </div>
      </div>
      <span className="text-xs uppercase tracking-wider font-semibold text-gray-300">{label}</span>
    </div>
  );
};

const historicalMockData = [
  { year: '2020', temp: 22 }, { year: '2021', temp: 23.5 }, { year: '2022', temp: 24 },
  { year: '2023', temp: 26 }, { year: '2024', temp: 27.5 }, { year: '2025', temp: 29 }, { year: '2026', temp: 31 }, 
];

export default function Sidebar({ viewMode, weather, riskData, onReset, eonetEvents, eonetLoading, eonetLastUpdated, onEONETRefresh, onEONETEventSelect, zoneLat, zoneLng, selectedEONETEvent }) {
  const [mitigated, setMitigated] = useState(false);

  // Reset mitigation state when viewing a new location
  useEffect(() => {
    setMitigated(false);
  }, [weather]);

  return (
    <AnimatePresence mode='wait'>
      <motion.div
        key={viewMode}
        initial={{ x: -400, opacity: 0 }}
        animate={{ x: 0, opacity: 1 }}
        exit={{ x: -400, opacity: 0 }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="absolute left-6 top-6 bottom-6 w-96 glass-panel rounded-2xl p-6 flex flex-col gap-5 overflow-y-auto z-10"
      >
        
        {viewMode === 'global' ? (
          <>
            <div>
              <h2 className="text-2xl font-bold flex items-center gap-2 text-white">
                <Globe className="text-blue-400" /> Earth Overview
              </h2>
              <p className="text-sm text-gray-400 mt-1 uppercase tracking-widest">Global Vital Signs</p>
            </div>
            <div className="flex flex-col gap-4">
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex items-center gap-4">
                <Users className="text-purple-400 w-10 h-10" />
                <div>
                  <p className="text-2xl font-mono">8.1 Billion</p>
                  <p className="text-xs text-gray-400 uppercase">Population</p>
                </div>
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex items-center gap-4">
                <Sun className="text-yellow-400 w-10 h-10" />
                <div>
                  <p className="text-2xl font-mono">Moderate (5-7)</p>
                  <p className="text-xs text-gray-400 uppercase">Global UV Avg</p>
                </div>
              </div>
              <div className="bg-white/5 rounded-xl p-4 border border-white/10 flex items-center gap-4">
                <Thermometer className="text-red-400 w-10 h-10" />
                <div>
                  <p className="text-2xl font-mono flex items-center gap-2">
                    14.9°C <span className="text-xs text-red-400 bg-red-400/10 px-2 py-1 rounded">+1.1°C</span>
                  </p>
                  <p className="text-xs text-gray-400 uppercase">Avg Global Temp</p>
                </div>
              </div>
            </div>

            {/* ── NASA EONET Live Events Feed ── */}
            <div className="border-t border-white/10 pt-4">
              <EONETPanel
                events={eonetEvents}
                isLoading={eonetLoading}
                lastUpdated={eonetLastUpdated}
                onRefresh={onEONETRefresh}
                onEventSelect={onEONETEventSelect}
              />
            </div>
          </>
        ) : (
          <>
            {weather && riskData && (
              <>
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-2xl font-bold flex items-center gap-2 text-white">
                      <MapPin className="text-blue-400" />
                      {weather.coord.lat.toFixed(2)}, {weather.coord.lon.toFixed(2)}
                    </h2>
                    <p className="text-sm text-gray-400 mt-1 uppercase tracking-widest">Live Region Analysis</p>
                  </div>
                  <button onClick={onReset} className="bg-white/10 hover:bg-red-500/80 transition px-3 py-1 text-xs rounded-full cursor-pointer text-white flex items-center">
                    Reset
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                   <RiskGauge value={riskData.floodRisk} label="Flood" color="#3b82f6" />
                   <RiskGauge value={riskData.heatwaveRisk} label="Heat" color="#ef4444" />
                   <RiskGauge value={riskData.droughtRisk} label="Drought" color="#eab308" />
                </div>

                {/* ECONOMIC IMPACT DASHBOARD */}
                {riskData.isDamageProne ? (
                  <div className="bg-black/40 border border-white/10 rounded-xl p-4 flex flex-col gap-3 relative overflow-hidden">
                    {mitigated && (
                      <motion.div initial={{opacity:0}} animate={{opacity:1}} className="absolute inset-0 bg-green-900/20 border-2 border-green-500/50 rounded-xl pointer-events-none" />
                    )}

                    <div className="flex justify-between items-start border-b border-white/10 pb-2">
                      <h3 className="text-xs text-white uppercase tracking-widest font-black flex items-center gap-2">
                        <DollarSign className="w-4 h-4 text-emerald-400"/> Crisis Economics
                      </h3>
                      <div className="flex flex-col items-end gap-0.5">
                        {/* Data source badge */}
                        <span className={`text-[8px] px-1.5 py-0.5 rounded font-mono ${
                          riskData.economics?.dataSource === 'World Bank API'
                            ? 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                            : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        }`}>
                          {riskData.economics?.dataSource ?? 'Estimated'}
                        </span>
                        {riskData.economics?.countryName && (
                          <span className="text-[8px] text-gray-500 font-mono">
                            {riskData.economics.countryName} · {riskData.economics.dataYear}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Context row */}
                    {riskData.economics?.regionGDP_B != null && (
                      <div className="flex items-center gap-2 bg-white/5 rounded-lg px-2 py-1.5">
                        <span className="text-[9px] text-gray-400 uppercase tracking-widest">Region GDP</span>
                        <span className="text-[10px] font-mono text-blue-300 ml-auto">
                          ${riskData.economics.regionGDP_B < 1
                            ? (riskData.economics.regionGDP_B * 1000).toFixed(0) + 'M'
                            : riskData.economics.regionGDP_B.toFixed(1) + 'B'}
                        </span>
                        <span className="text-[9px] text-gray-500 capitalize">
                          · {riskData.economics.dominant} risk
                        </span>
                      </div>
                    )}

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-widest">Projected Damage</p>
                        <p className={`text-2xl font-mono font-bold ${mitigated ? 'text-green-400' : 'text-red-400'}`}>
                          {(() => {
                            const v = mitigated ? riskData.economics.mitigatedGdpDamage : riskData.economics.gdpDamage;
                            return v < 1 ? `$${(v * 1000).toFixed(0)}M` : `$${parseFloat(v).toFixed(2)}B`;
                          })()}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-gray-400 uppercase tracking-widest">Recovery Window</p>
                        <p className={`text-xl font-mono flex items-center gap-1 ${mitigated ? 'text-green-400' : 'text-orange-400'}`}>
                           <Clock className="w-4 h-4"/> {mitigated ? riskData.economics.mitigatedRecoveryDays : riskData.economics.recoveryDays} Days
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-between items-center bg-white/5 p-2 rounded-lg">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-gray-400"/>
                        <span className="text-xs text-gray-300">Property Damage</span>
                      </div>
                      <div className="font-mono text-sm font-bold opacity-80">{mitigated ? Math.max(2, riskData.economics.propertyDamageRatio - 15) : riskData.economics.propertyDamageRatio}%</div>
                    </div>

                    {!mitigated && (
                      <button
                        onClick={() => setMitigated(true)}
                        className="mt-2 w-full py-2 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white text-xs font-bold uppercase tracking-widest rounded shadow-[0_0_15px_rgba(16,185,129,0.4)] transition-all cursor-pointer flex items-center justify-center gap-2"
                      >
                         <ShieldAlert className="w-4 h-4"/> Simulate Mitigation
                      </button>
                    )}
                    {mitigated && <span className="text-xs font-bold text-green-400 flex items-center gap-1"><ShieldCheck className="w-3 h-3"/> RESOURCES DEPLOYED</span>}
                  </div>
                ) : selectedEONETEvent ? (
                  /* ── EONET EVENT DANGER PANEL ── */
                  (() => {
                    const EVT = {
                      wildfires:    { emoji: '🔥', color: '#f97316', bg: 'orange', threat: 'Active wildfire burning in this zone. Evacuation may be required.' },
                      volcanoes:    { emoji: '🌋', color: '#ef4444', bg: 'red',    threat: 'Active volcanic activity detected. Avoid area immediately.' },
                      severeStorms: { emoji: '⛈',  color: '#8b5cf6', bg: 'purple', threat: 'Severe storm system active. Seek shelter and avoid travel.' },
                      seaLakeIce:   { emoji: '🧊',  color: '#38bdf8', bg: 'blue',  threat: 'Sea/lake ice event. Coastal and marine operations at risk.' },
                    };
                    const meta = EVT[selectedEONETEvent.categoryId] ?? { emoji: '⚠', color: '#f97316', bg: 'amber', threat: 'Active natural hazard detected in this zone.' };
                    return (
                      <motion.div
                        initial={{ opacity: 0, scale: 0.96 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="rounded-xl p-4 flex flex-col gap-3 mt-2 border-2"
                        style={{ borderColor: `${meta.color}50`, background: `${meta.color}10` }}
                      >
                        {/* Header */}
                        <div className="flex items-center gap-2">
                          <Siren className="w-4 h-4 animate-pulse" style={{ color: meta.color }} />
                          <span className="text-xs font-black uppercase tracking-widest" style={{ color: meta.color }}>
                            NASA EONET — Active Event
                          </span>
                        </div>

                        {/* Event card */}
                        <div className="flex items-start gap-3">
                          <span className="text-3xl flex-shrink-0">{meta.emoji}</span>
                          <div>
                            <p className="text-sm font-bold text-white leading-tight">{selectedEONETEvent.title}</p>
                            {selectedEONETEvent.magnitude && (
                              <p className="text-xs font-mono mt-0.5" style={{ color: meta.color }}>
                                {Number(selectedEONETEvent.magnitude).toLocaleString()} {selectedEONETEvent.magnitudeUnit}
                              </p>
                            )}
                            <p className="text-[10px] text-gray-400 font-mono mt-1">
                              {selectedEONETEvent.lat?.toFixed(3)}, {selectedEONETEvent.lng?.toFixed(3)}
                            </p>
                          </div>
                        </div>

                        {/* Threat message */}
                        <div className="flex items-start gap-2 bg-black/30 rounded-lg p-2">
                          <AlertTriangle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" style={{ color: meta.color }} />
                          <p className="text-[10px] text-gray-300 leading-relaxed">{meta.threat}</p>
                        </div>

                        {/* Category tag */}
                        <span className="self-start text-[9px] font-mono px-2 py-0.5 rounded-full border"
                          style={{ color: meta.color, borderColor: `${meta.color}40`, background: `${meta.color}15` }}>
                          {selectedEONETEvent.categoryId?.toUpperCase()}
                        </span>
                      </motion.div>
                    );
                  })()
                ) : (
                  <div className="bg-green-500/10 border border-green-500/20 rounded-xl p-4 flex flex-col items-center justify-center text-center gap-2 mt-4">
                    <ShieldCheck className="w-8 h-8 text-green-400" />
                    <h3 className="text-sm font-bold text-green-400 uppercase tracking-widest">Safe Zone Status</h3>
                    <p className="text-xs text-gray-400">No critical economic threats or damages predicted for this region.</p>
                  </div>
                )}

              </>
            )}

            {/* ── QR Code Zone Link — always shown once a location is set ── */}
            {zoneLat != null && zoneLng != null && (
              <div className="border-t border-white/10 pt-4">
                <QRPanel lat={zoneLat} lng={zoneLng} riskData={riskData} />
              </div>
            )}
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
