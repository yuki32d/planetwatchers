import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import os from 'os';
import { connectDB } from './db.js';
import zoneRouter from './routes/zone.js';

// ── Utility: Get all real LAN IPs (skips virtual/hotspot adapters) ────────
function getAllLanIPs() {
  const nets = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(nets)) {
    for (const iface of nets[name]) {
      if (iface.family !== 'IPv4' || iface.internal) continue;
      // Skip Windows Mobile Hotspot / Hosted Network (192.168.137.x)
      if (iface.address.startsWith('192.168.137.')) continue;
      ips.push(iface.address);
    }
  }
  return ips;
}

function getLanIP() {
  const ips = getAllLanIPs();
  // Prefer 10.x.x.x (typical corporate/home WiFi), then anything else
  return ips.find(ip => ip.startsWith('10.')) ||
         ips.find(ip => ip.startsWith('192.168.')) ||
         ips[0] ||
         'localhost';
}

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

// ── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({ origin: '*' }));
app.use(express.json());

// ── Routes ──────────────────────────────────────────────────────────────────
app.use('/api/zone', zoneRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

// Network info — returns real LAN IP so QR panel can build phone-reachable URLs
app.get('/api/network-info', (_req, res) => {
  const ip    = getLanIP();
  const allIPs = getAllLanIPs();
  const frontendPort = process.env.FRONTEND_PORT || 5173;
  res.json({
    ip,
    allIPs,
    apiPort:      PORT,
    frontendPort,
    mobileBase:   `http://${ip}:${frontendPort}/mobile`,
  });
});

// Mobile page redirect — so http://<LAN-IP>:4000/mobile?lat=X&lng=Y also works
app.get('/mobile', (req, res) => {
  const { lat, lng } = req.query;
  const ip   = getLanIP();
  const port = process.env.FRONTEND_PORT || 5173;
  res.redirect(`http://${ip}:${port}/mobile?lat=${lat}&lng=${lng}`);
});

// ── Start ────────────────────────────────────────────────────────────────────
connectDB().then(() => {
  // Bind to 0.0.0.0 so phones on the same WiFi can reach it
  app.listen(PORT, '0.0.0.0', () => {
    const ip = getLanIP();
    console.log(`\n🌍 Climate Risk API  → http://localhost:${PORT}`);
    console.log(`📱 Phone access      → http://${ip}:${PORT}`);
    console.log(`📡 Zone endpoint     → http://${ip}:${PORT}/api/zone`);
    console.log(`🔗 Network info      → http://${ip}:${PORT}/api/network-info\n`);
  });
});
