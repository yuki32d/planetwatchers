// The Mock AI Engine for the Hackathon
// Simulates a complex ML model by applying logic rules to real-time data

export const calculateRisks = (weatherData, nearbyEarthquakesCount = 0) => {
    if (!weatherData || !weatherData.main) return null;
  
    const temp = weatherData.main.temp;
    const humidity = weatherData.main.humidity;
    const windSpeed = weatherData.wind.speed;
    const lat = weatherData.coord.lat;
  
    // 1. Heatwave Risk
    let heatwaveRisk = 0;
    if (temp > 35) heatwaveRisk = 90;
    else if (temp > 30) heatwaveRisk = 60 + (35 - temp) * 2;
    else if (temp > 25) heatwaveRisk = 30;
    else heatwaveRisk = Math.max(0, temp); // baseline low
  
    // 2. Drought Risk
    let droughtRisk = 0;
    if (temp > 28 && humidity < 30) droughtRisk = 85;
    else if (temp > 20 && humidity < 40) droughtRisk = 50;
    else droughtRisk = Math.max(0, 40 - humidity); // baseline based on lack of moisture
  
    // 3. Flood Risk
    let floodRisk = 0;
    const pressure = weatherData.main.pressure;
    if (humidity > 85 && pressure < 1005) floodRisk = 80;
    else if (humidity > 70) floodRisk = 40;
    else floodRisk = Math.max(0, humidity - 40); // baseline
  
    // Add noise for variation
    heatwaveRisk = clamp(heatwaveRisk + (Math.random() * 10 - 5));
    droughtRisk = clamp(droughtRisk + (Math.random() * 10 - 5));
    floodRisk = clamp(floodRisk + (Math.random() * 10 - 5));
    const seismicRisk = Math.min(100, nearbyEarthquakesCount * 25 + Math.floor(Math.random() * 10));

    // Combine max risk
    const maxRiskScore = Math.max(heatwaveRisk, droughtRisk, floodRisk, seismicRisk);
  
    // Generate Mitigation Actions
    const mitigations = generateMitigations(heatwaveRisk, droughtRisk, floodRisk, nearbyEarthquakesCount);
  
    // Simulate Economic Data (Heavily weighted towards urban areas, roughly simulated by latitude)
    // Absolute lat < 50 is typically more populated
    const urbanDensityMultipler = Math.abs(lat) < 50 ? 2.5 : 0.8; 
    
    // Calculate simulated GDP damage (in Billions)
    const gdpDamage = parseFloat(((maxRiskScore / 100) * 14.5 * urbanDensityMultipler).toFixed(2));
    
    // Property Damage Ratio %
    const propertyDamageRatio = Math.floor((maxRiskScore * 0.45));
    
    // Recovery Time (Days)
    const recoveryDays = Math.floor((maxRiskScore * urbanDensityMultipler) * 1.5);

    return {
      heatwaveRisk: Math.floor(heatwaveRisk),
      droughtRisk: Math.floor(droughtRisk),
      floodRisk: Math.floor(floodRisk),
      seismicRisk: Math.floor(seismicRisk),
      isDamageProne: maxRiskScore >= 70,
      mitigations,
      economics: {
        gdpDamage,
        propertyDamageRatio,
        recoveryDays,
        mitigatedGdpDamage: (gdpDamage * 0.3).toFixed(2), // 70% reduction with swift action
        mitigatedRecoveryDays: Math.floor(recoveryDays * 0.25) // 75% faster recovery
      }
    };
  };
  
  function clamp(val) {
    return Math.min(100, Math.max(0, val));
  }
  
  function generateMitigations(heatwave, drought, flood, seismicCount) {
    const actions = [];
    
    if (heatwave > 75) {
      actions.push("Issue Level 3 Heat Advisory");
      actions.push("Open community cooling centers");
      actions.push("Deploy mobile water units to high-density areas");
    }
  
    if (drought > 75) {
      actions.push("Enforce strict water rationing (Stage 2)");
      actions.push("Increase agricultural subsidy mapping");
    }
  
    if (flood > 75) {
      actions.push("Pre-deploy sandbags to flood-prone zip codes");
      actions.push("Prepare Highway 101 evacuation route");
    }
  
    if (seismicCount > 0) {
      actions.push("Broadcast Tsunami/Aftershock SMS alerts");
      actions.push("Dispatch structural inspection drones");
    }
  
    if (actions.length === 0) {
      actions.push("Conditions normal. Continue standard monitoring.");
    }
  
    return actions;
  }
