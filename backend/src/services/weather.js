const FETCH_TIMEOUT_MS = 8000;
const WEATHER_CACHE_TTL_MS = 20 * 60 * 1000; // 20 minutes
const USER_AGENT = 'StartBunch/1.0';

const weatherCache = new Map();

async function searchCities(query) {
  const cleaned = String(query || '').trim();
  if (cleaned.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(cleaned)}&count=8&language=fr&format=json`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  });

  if (!res.ok) {
    throw new Error(`Erreur géocodage (${res.status})`);
  }

  const data = await res.json();
  const results = Array.isArray(data?.results) ? data.results : [];
  return results.map((item) => ({
    name: item.name,
    admin1: item.admin1 || '',
    country: item.country || '',
    country_code: item.country_code || '',
    latitude: Number(item.latitude),
    longitude: Number(item.longitude),
    timezone: item.timezone || ''
  }));
}

async function fetchWeather({ latitude, longitude, unit = 'celsius', forceRefresh = false }) {
  const lat = Number(latitude);
  const lon = Number(longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('Coordonnées géographiques invalides.');
  }

  const normalizedUnit = unit === 'fahrenheit' ? 'fahrenheit' : 'celsius';
  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)},${normalizedUnit}`;
  const cached = weatherCache.get(cacheKey);

  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < WEATHER_CACHE_TTL_MS) {
    return { ...cached.data, cached: true };
  }

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '5',
    temperature_unit: normalizedUnit,
    wind_speed_unit: normalizedUnit === 'fahrenheit' ? 'mph' : 'kmh'
  });

  const url = `https://api.open-meteo.com/v1/forecast?${params.toString()}`;
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS)
  });

  if (!res.ok) {
    throw new Error(`Impossible de récupérer la météo (${res.status})`);
  }

  const raw = await res.json();
  const current = raw?.current || {};
  const dailyRaw = raw?.daily || {};
  const dates = Array.isArray(dailyRaw.time) ? dailyRaw.time : [];

  const daily = dates.map((date, idx) => ({
    date,
    weather_code: Number(dailyRaw.weather_code?.[idx] ?? 0),
    temp_max: Number(dailyRaw.temperature_2m_max?.[idx] ?? 0),
    temp_min: Number(dailyRaw.temperature_2m_min?.[idx] ?? 0)
  }));

  const payload = {
    unit: normalizedUnit,
    wind_unit: normalizedUnit === 'fahrenheit' ? 'mph' : 'km/h',
    temp_unit: normalizedUnit === 'fahrenheit' ? '°F' : '°C',
    timezone: raw?.timezone || '',
    current: {
      temperature: Number(current.temperature_2m ?? 0),
      apparent_temperature: Number(current.apparent_temperature ?? 0),
      humidity: Number(current.relative_humidity_2m ?? 0),
      wind_speed: Number(current.wind_speed_10m ?? 0),
      weather_code: Number(current.weather_code ?? 0),
      is_day: Boolean(current.is_day)
    },
    daily,
    fetched_at: new Date().toISOString()
  };

  weatherCache.set(cacheKey, { data: payload, fetchedAt: Date.now() });
  return { ...payload, cached: false };
}

module.exports = {
  searchCities,
  fetchWeather
};
