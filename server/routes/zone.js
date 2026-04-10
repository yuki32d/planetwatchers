import express from 'express';
import axios from 'axios';
import mongoose from 'mongoose';
import ZoneReport from '../models/ZoneReport.js';

const router = express.Router();

// ── Helpers ──────────────────────────────────────────────────────────────────

function makeZoneId(lat, lng) {
  return `${parseFloat(lat).toFixed(3)}_${parseFloat(lng).toFixed(3)}`;
}

function clamp(v) { return Math.min(100, Math.max(0, v)); }

function calculateRisk(weather, nearbyEONET = [], nearbyQuakeCount = 0) {
  const { temp, humidity, pressure, windSpeed } = weather;

  let heatwaveRisk = temp > 35 ? 90 : temp > 30 ? 60 + (35 - temp) * 2 : temp > 25 ? 30 : Math.max(0, temp);
  let droughtRisk  = (temp > 28 && humidity < 30) ? 85 : (temp > 20 && humidity < 40) ? 50 : Math.max(0, 40 - humidity);
  let floodRisk    = (humidity > 85 && pressure < 1005) ? 80 : humidity > 70 ? 40 : Math.max(0, humidity - 40);
  let seismicRisk  = Math.min(100, nearbyQuakeCount * 25 + Math.floor(Math.random() * 10));

  // EONET-adjusted wildfire proximity
  const nearFires = nearbyEONET.filter(e => e.categoryId === 'wildfires');
  const wildfireProximity = Math.min(100, nearFires.length * 20 + (nearFires[0]?.magnitude > 5000 ? 30 : 0));

  // Noise
  heatwaveRisk = clamp(heatwaveRisk + (Math.random() * 10 - 5));
  droughtRisk  = clamp(droughtRisk  + (Math.random() * 10 - 5));
  floodRisk    = clamp(floodRisk    + (Math.random() * 10 - 5));

  const overallRisk = Math.max(heatwaveRisk, droughtRisk, floodRisk, seismicRisk, wildfireProximity);
  const isDamageProne = overallRisk >= 70;

// ── Real economics from World Bank + EM-DAT historical baselines ─────────────
// EM-DAT source: avg disaster damage as % of REGIONAL GDP at max severity
const DISASTER_COST_PCT = {
  flood:    0.08,  // 8%  — World Bank avg flood damage
  drought:  0.12,  // 12% — longer economic tail
  heatwave: 0.035, // 3.5%— mortality + energy costs
  seismic:  0.20,  // 20% — structural + infrastructure
  wildfire: 0.06,  // 6%  — NOAA avg wildfire cost
};

// Recovery time in days at max severity (scaled by riskFactor)
const DISASTER_RECOVERY_DAYS = {
  flood:    90,
  drought:  400,
  heatwave: 14,
  seismic:  540,
  wildfire: 180,
};

function calculateEconomics(overallRisk, risks, worldBankData) {
  const { heatwaveRisk, droughtRisk, floodRisk, seismicRisk, wildfireProximity } = risks;

  // Dominant disaster type
  const dominant = Object.entries({
    wildfire: wildfireProximity ?? 0,
    seismic:  seismicRisk,
    drought:  droughtRisk,
    flood:    floodRisk,
    heatwave: heatwaveRisk,
  }).sort(([, a], [, b]) => b - a)[0][0];

  // Zone fraction: ~1000 sq km out of avg 9.8M sq km nationally = ~0.0102%
  // Adjusted slightly by GDP per capita as a urbanisation proxy
  const gdpPC = worldBankData?.gdpPerCapita ?? 10000;
  const zoneFraction = gdpPC > 30000 ? 0.00015
                     : gdpPC > 10000 ? 0.00012
                     : gdpPC > 3000  ? 0.00010
                     :                 0.00008;

  const countryGDP_B = worldBankData?.countryGDP_B ?? 800;  // fallback: mid-income country
  const regionalGDP_B = countryGDP_B * zoneFraction;         // billions

  const damageRate  = DISASTER_COST_PCT[dominant]         ?? 0.05;
  const baseRecDays = DISASTER_RECOVERY_DAYS[dominant]    ?? 180;
  const riskFactor  = overallRisk / 100;

  const gdpDamage          = parseFloat((regionalGDP_B * damageRate * riskFactor).toFixed(3));
  const propertyDamageRatio = Math.min(90, Math.floor(damageRate * 100 * riskFactor * 1.5));
  const recoveryDays        = Math.max(7, Math.floor(baseRecDays * riskFactor));

  return {
    gdpDamage,
    propertyDamageRatio,
    recoveryDays,
    mitigatedGdpDamage:    parseFloat((gdpDamage * 0.35).toFixed(3)),
    mitigatedRecoveryDays: Math.max(3, Math.floor(recoveryDays * 0.30)),
    // Context shown in UI
    dominant,
    regionGDP_B:     parseFloat(regionalGDP_B.toFixed(2)),
    countryGDP_B:    parseFloat(countryGDP_B.toFixed(0)),
    countryName:     worldBankData?.countryName ?? 'Unknown',
    dataYear:        worldBankData?.year ?? 'N/A',
    dataSource:      worldBankData ? 'World Bank API' : 'Estimated',
  };
}

  const mitigations = [];
  if (heatwaveRisk > 75) { mitigations.push('Issue Level 3 Heat Advisory'); mitigations.push('Open community cooling centres'); }
  if (droughtRisk  > 75) { mitigations.push('Enforce water rationing (Stage 2)'); }
  if (floodRisk    > 75) { mitigations.push('Pre-deploy sandbags to flood-prone areas'); mitigations.push('Prepare evacuation routes'); }
  if (seismicRisk  > 40) { mitigations.push('Broadcast Tsunami/Aftershock SMS alerts'); }
  if (wildfireProximity > 40) { mitigations.push('Issue wildfire evacuation advisory'); mitigations.push('Activate aerial firefighting assets'); }
  if (mitigations.length === 0) mitigations.push('Conditions normal — continue standard monitoring.');

  // Economics are passed in separately after World Bank fetch
  return {
    heatwaveRisk:      Math.floor(heatwaveRisk),
    droughtRisk:       Math.floor(droughtRisk),
    floodRisk:         Math.floor(floodRisk),
    seismicRisk:       Math.floor(seismicRisk),
    wildfireProximity: Math.floor(wildfireProximity),
    overallRisk:       Math.floor(overallRisk),
    isDamageProne,
    mitigations,
  };
}

async function fetchWeatherData(lat, lng) {
  const API_KEY = process.env.VITE_OPENWEATHER_KEY;
  if (API_KEY) {
    try {
      const { data } = await axios.get(
        `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${API_KEY}&units=metric`,
        { timeout: 5000 }
      );
      return {
        lat:         data.coord.lat,
        lng:         data.coord.lon,
        temp:        data.main.temp,
        humidity:    data.main.humidity,
        pressure:    data.main.pressure,
        windSpeed:   data.wind.speed,
        condition:   data.weather[0]?.main ?? 'Unknown',
        city:        data.name || `${lat.toFixed(2)}, ${lng.toFixed(2)}`,
        countryCode: data.sys?.country ?? null,   // ← ISO-2 country code
      };
    } catch (e) { /* fall through to mock */ }
  }
  // Mock weather
  const baseTemp = 35 - Math.abs(lat) * 0.4;
  return {
    lat, lng,
    temp:        parseFloat((baseTemp + (Math.random() * 10 - 5)).toFixed(1)),
    humidity:    Math.floor(Math.random() * 60) + 20,
    pressure:    1010 + Math.floor(Math.random() * 20 - 10),
    windSpeed:   parseFloat((Math.random() * 15).toFixed(1)),
    condition:   'Clear',
    city:        `Zone ${lat.toFixed(2)}, ${lng.toFixed(2)}`,
    countryCode: null,
  };
}

// ── World Bank: national GDP + GDP per capita ─────────────────────────────
async function fetchWorldBankData(countryCode) {
  if (!countryCode) return null;
  try {
    const [gdpRes, pcRes] = await Promise.all([
      axios.get(
        `https://api.worldbank.org/v2/country/${countryCode}/indicator/NY.GDP.MKTP.CD?format=json&mrv=1&per_page=1`,
        { timeout: 6000 }
      ),
      axios.get(
        `https://api.worldbank.org/v2/country/${countryCode}/indicator/NY.GDP.PCAP.CD?format=json&mrv=1&per_page=1`,
        { timeout: 6000 }
      ),
    ]);

    const gdpUSD    = gdpRes.data[1]?.[0]?.value ?? null;
    const gdpPC     = pcRes.data[1]?.[0]?.value  ?? null;
    const name      = gdpRes.data[1]?.[0]?.country?.value ?? countryCode;
    const year      = gdpRes.data[1]?.[0]?.date  ?? 'Latest';

    if (!gdpUSD) return null;

    return {
      countryGDP_B: gdpUSD / 1e9,      // convert to billions
      gdpPerCapita: gdpPC,
      countryName:  name,
      year,
    };
  } catch (e) {
    console.warn('[WorldBank] fetch failed:', e.message);
    return null;
  }
}

async function fetchNearbyEONETEvents(lat, lng, radiusDeg = 12) {
  try {
    const { data } = await axios.get(
      `https://eonet.gsfc.nasa.gov/api/v3/events?days=20&status=open&limit=200`,
      { timeout: 8000 }
    );
    return data.events
      .filter(ev => {
        const g = ev.geometry.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
        if (!g) return false;
        const dist = Math.sqrt(Math.pow(g.coordinates[1] - lat, 2) + Math.pow(g.coordinates[0] - lng, 2));
        return dist <= radiusDeg;
      })
      .slice(0, 10)
      .map(ev => {
        const g = ev.geometry.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
        return {
          id:            ev.id,
          title:         ev.title,
          categoryId:    ev.categories[0]?.id ?? 'unknown',
          magnitude:     g.magnitudeValue,
          magnitudeUnit: g.magnitudeUnit,
          lat:           g.coordinates[1],
          lng:           g.coordinates[0],
        };
      });
  } catch (e) {
    return [];
  }
}

// ── GET /api/zone?lat=X&lng=Y ─────────────────────────────────────────────
router.get('/', async (req, res) => {
  const lat = parseFloat(req.query.lat);
  const lng = parseFloat(req.query.lng);

  if (isNaN(lat) || isNaN(lng)) {
    return res.status(400).json({ error: 'lat and lng are required numeric query params' });
  }

  const zoneId = makeZoneId(lat, lng);

  // Check MongoDB cache (if connected)
  if (mongoose.connection.readyState === 1) {
    try {
      const cached = await ZoneReport.findOne({ zoneId })
        .sort({ createdAt: -1 })
        .where('createdAt').gt(new Date(Date.now() - 10 * 60 * 1000)); // 10-min cache

      if (cached) {
        return res.json({ source: 'cache', zoneId, ...cached.toObject() });
      }
    } catch (e) { /* ignore cache errors */ }
  }

  // Fresh computation
  const [weatherData, nearbyEvents] = await Promise.all([
    fetchWeatherData(lat, lng),
    fetchNearbyEONETEvents(lat, lng),
  ]);

  // Fetch real World Bank GDP for the detected country
  const worldBankData = await fetchWorldBankData(weatherData.countryCode);

  const riskScores = calculateRisk(weatherData, nearbyEvents);
  const economics  = calculateEconomics(riskScores.overallRisk, riskScores, worldBankData);
  const riskData  = { ...riskScores, isDamageProne: riskScores.overallRisk >= 70, economics };

  const report = {
    zoneId,
    lat,
    lng,
    riskData,
    weatherData,
    nearbyEvents,
    source: 'live',
    createdAt: new Date().toISOString(),
  };

  // Persist to MongoDB (non-blocking)
  if (mongoose.connection.readyState === 1) {
    ZoneReport.create(report).catch(() => {});
  }

  res.json(report);
});

// ── GET /api/zone/history — last 20 zone reports ─────────────────────────
router.get('/history', async (req, res) => {
  if (mongoose.connection.readyState !== 1) {
    return res.json({ reports: [], message: 'MongoDB not connected' });
  }
  const reports = await ZoneReport.find()
    .sort({ createdAt: -1 })
    .limit(20)
    .select('zoneId lat lng riskData.overallRisk createdAt');
  res.json({ reports });
});

export default router;
