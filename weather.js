/* One line of forecast for one day, from Open-Meteo.com (free, no account, CC BY 4.0).
   Used by the app and by sw.js, which asks for it at the moment a brief arrives. Only a rough spot
   (about 1 km) and a date are sent. */
self.forecast = async (place, day) => {
  const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
  try {
    const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=' + place.lat + '&longitude=' + place.lon + '&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max&timezone=auto&start_date=' + day + '&end_date=' + day, { signal: stop.signal });
    if (!r.ok) return '';
    const d = (await r.json()).daily, [code, max, min, rain, wind] = ['weather_code', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_probability_max', 'wind_speed_10m_max'].map(k => d[k] && d[k][0]);
    if (!Number.isFinite(max) || !Number.isFinite(min)) return '';
    const sky = { 0: 'Sunny', 1: 'Mostly sunny', 2: 'Partly cloudy', 3: 'Cloudy', 45: 'Foggy', 48: 'Foggy', 61: 'Light rain', 63: 'Rain', 65: 'Heavy rain', 66: 'Icy rain', 67: 'Icy rain', 80: 'Light showers', 81: 'Showers', 82: 'Heavy showers', 85: 'Snow showers', 86: 'Snow showers', 95: 'Storms', 96: 'Storms and hail', 99: 'Storms and hail' }[code] || (code >= 51 && code <= 57 ? 'Drizzle' : code >= 71 && code <= 77 ? 'Snow' : 'Forecast');
    return (max >= 35 && code <= 3 ? 'Hot and ' + sky.toLowerCase() : sky) + ', ' + Math.round(min) + ' to ' + Math.round(max) + '°' + (rain >= 20 ? ', ' + Math.round(rain) + '% chance of rain' : '') + (wind >= 40 ? ', windy' : '');
  } catch (e) { return ''; } finally { clearTimeout(t); }
};
