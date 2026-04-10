import axios from 'axios';

// USGS provides free live earthquake data (no API key required)
const USGS_URL = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson';

export const fetchLiveEarthquakes = async () => {
  try {
    const response = await axios.get(USGS_URL);
    // Return features array which contains the earthquake data
    return response.data.features;
  } catch (error) {
    console.error("Failed to fetch earthquakes:", error);
    return [];
  }
};

// Weather API - mocking if no API key is present for hackathon demo purposes
export const fetchWeather = async (lat, lon) => {
  const API_KEY = import.meta.env.VITE_OPENWEATHER_KEY;
  
  if (!API_KEY) {
    console.warn("No OpenWeather API key found. Using mock weather data for demo.");
    return generateMockWeather(lat, lon);
  }

  try {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${API_KEY}&units=metric`;
    const response = await axios.get(url);
    return response.data;
  } catch (error) {
    console.error("Failed to fetch real weather:", error);
    return generateMockWeather(lat, lon);
  }
};

// Generates somewhat realistic weather based on latitude to ensure the UI always works
function generateMockWeather(lat, lon) {
  // Hack: closer to equator (lat 0) = hotter
  const baseTemp = 35 - Math.abs(lat) * 0.4;
  const temp = baseTemp + (Math.random() * 10 - 5);
  const humidity = Math.floor(Math.random() * 60) + 20;
  
  return {
    coord: { lat, lon },
    main: {
      temp: parseFloat(temp.toFixed(1)),
      humidity: humidity,
      pressure: 1010 + Math.floor(Math.random() * 20 - 10)
    },
    wind: {
      speed: parseFloat((Math.random() * 15).toFixed(1))
    },
    weather: [
      { main: temp > 25 ? 'Clear' : 'Clouds', description: temp > 25 ? 'clear sky' : 'scattered clouds' }
    ],
    name: 'Selected Region'
  };
}
