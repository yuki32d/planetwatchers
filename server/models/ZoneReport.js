import mongoose from 'mongoose';

const zoneReportSchema = new mongoose.Schema({
  // Zone identity
  zoneId: { type: String, required: true, index: true },
  lat:    { type: Number, required: true },
  lng:    { type: Number, required: true },

  // Risk scores (0–100)
  riskData: {
    heatwaveRisk:      Number,
    droughtRisk:       Number,
    floodRisk:         Number,
    seismicRisk:       Number,
    wildfireProximity: Number,
    overallRisk:       Number,
    isDamageProne:     Boolean,
    mitigations:       [String],
    economics: {
      gdpDamage:             Number,
      propertyDamageRatio:   Number,
      recoveryDays:          Number,
      mitigatedGdpDamage:    Number,
      mitigatedRecoveryDays: Number,
    },
  },

  // Weather snapshot
  weatherData: {
    temp:      Number,
    humidity:  Number,
    pressure:  Number,
    windSpeed: Number,
    condition: String,
    city:      String,
  },

  // Nearby NASA EONET events (trimmed)
  nearbyEvents: [{
    id:            String,
    title:         String,
    categoryId:    String,
    magnitude:     Number,
    magnitudeUnit: String,
    lat:           Number,
    lng:           Number,
  }],

  // Metadata — TTL: auto-delete after 7 days
  createdAt: { type: Date, default: Date.now, expires: 604800 },
  source:    { type: String, default: 'live' },
});

const ZoneReport = mongoose.model('ZoneReport', zoneReportSchema);
export default ZoneReport;
