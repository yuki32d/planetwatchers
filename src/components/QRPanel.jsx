import React, { useState, useEffect } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { motion, AnimatePresence } from 'framer-motion';
import { QrCode, Copy, Check, Smartphone, ExternalLink, Wifi, ChevronDown } from 'lucide-react';

export default function QRPanel({ lat, lng, riskData }) {
  const [networkInfo, setNetworkInfo] = useState(null);
  const [selectedIP, setSelectedIP]   = useState(null);
  const [copied, setCopied]           = useState(false);

  // Fetch real LAN IPs from backend — 3s timeout, no spinner blocking QR
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3000);

    fetch('/api/network-info', { signal: controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (!data) return;
        setNetworkInfo(data);
        setSelectedIP(data.ip); // best IP chosen by server
      })
      .catch(() => { /* falls back to window.location.hostname */ })
      .finally(() => clearTimeout(timer));

    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  if (lat == null || lng == null) return null;

  // Build URL — uses best detected IP, or the current browser hostname as fallback
  const host     = selectedIP || window.location.hostname;
  const port     = networkInfo?.frontendPort || window.location.port || 5173;
  const qrUrl    = `http://${host}:${port}/mobile?lat=${lat.toFixed(5)}&lng=${lng.toFixed(5)}`;
  const allIPs   = networkInfo?.allIPs || [];

  const riskLevel = riskData?.overallRisk ?? 0;
  const riskColor = riskLevel >= 70 ? '#ef4444' : riskLevel >= 40 ? '#f97316' : '#22c55e';

  const handleCopy = () => {
    navigator.clipboard.writeText(qrUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-3"
    >
      {/* Header */}
      <div className="flex items-center gap-2">
        <QrCode className="w-4 h-4 text-blue-400" />
        <span className="text-xs font-black uppercase tracking-widest text-white">Scan on Mobile</span>
      </div>

      {/* IP selector — shown if multiple IPs detected */}
      {allIPs.length > 1 ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-[9px] text-gray-400 uppercase tracking-widest font-bold">Select your WiFi IP</p>
          <div className="flex gap-2 flex-wrap">
            {allIPs.map(ip => (
              <button
                key={ip}
                onClick={() => setSelectedIP(ip)}
                className={`text-[10px] font-mono px-3 py-1.5 rounded-xl border transition cursor-pointer ${
                  selectedIP === ip
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-white/5 border-white/10 text-gray-400 hover:border-white/30'
                }`}
              >
                {ip}
              </button>
            ))}
          </div>
        </div>
      ) : (
        // Single IP badge
        <div className="flex items-center gap-2 bg-green-500/10 border border-green-500/20 rounded-xl px-3 py-2">
          <Wifi className="w-3.5 h-3.5 text-green-400 flex-shrink-0" />
          <div className="min-w-0">
            <p className="text-[10px] font-mono text-green-300 truncate">
              {host}:{port}
            </p>
            <p className="text-[9px] text-green-600 mt-0.5">Phone must be on same WiFi</p>
          </div>
        </div>
      )}

      {/* QR Code — always rendered, updates when IP changes */}
      <div className="bg-white rounded-2xl p-4 flex flex-col items-center gap-2 relative">
        <div
          className="absolute top-3 right-3 text-[10px] font-bold font-mono px-2 py-0.5 rounded-full"
          style={{ background: `${riskColor}20`, color: riskColor, border: `1px solid ${riskColor}40` }}
        >
          {riskLevel}% RISK
        </div>

        <QRCodeSVG
          value={qrUrl}
          size={168}
          level="M"
          includeMargin={false}
          fgColor="#0f172a"
          bgColor="#ffffff"
        />

        <p className="text-[9px] font-mono text-gray-400 text-center">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </p>
      </div>

      {/* Instruction */}
      {allIPs.length > 1 && (
        <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
          <Wifi className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-[10px] text-amber-200 leading-relaxed">
            Multiple network adapters detected.{' '}
            <strong>Try each IP</strong> until your phone loads the page. Use theIP that matches your phone's WiFi network.
          </p>
        </div>
      )}

      <div className="flex items-start gap-2 bg-blue-500/10 border border-blue-500/20 rounded-xl p-3">
        <Smartphone className="w-4 h-4 text-blue-400 flex-shrink-0 mt-0.5" />
        <p className="text-[10px] text-blue-200 leading-relaxed">
          Point your phone camera at the QR. Phone must be on the <strong>same WiFi</strong> as this PC.
        </p>
      </div>

      {/* URL row */}
      <div className="flex gap-2">
        <div className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 font-mono text-[9px] text-gray-400 truncate leading-5">
          {qrUrl}
        </div>
        <button
          onClick={handleCopy}
          title="Copy link"
          className="flex-shrink-0 bg-white/10 hover:bg-blue-600 border border-white/10 px-3 py-2 rounded-xl transition cursor-pointer"
        >
          <AnimatePresence mode="wait">
            {copied
              ? <motion.div key="chk" initial={{ scale: 0 }} animate={{ scale: 1 }}><Check className="w-3.5 h-3.5 text-green-400" /></motion.div>
              : <motion.div key="cpy" initial={{ scale: 0 }} animate={{ scale: 1 }}><Copy className="w-3.5 h-3.5 text-gray-300" /></motion.div>
            }
          </AnimatePresence>
        </button>
        <a
          href={qrUrl}
          target="_blank"
          rel="noopener noreferrer"
          title="Open in new tab"
          className="flex-shrink-0 bg-white/10 hover:bg-blue-600 border border-white/10 px-3 py-2 rounded-xl transition flex items-center"
        >
          <ExternalLink className="w-3.5 h-3.5 text-gray-300" />
        </a>
      </div>
    </motion.div>
  );
}
