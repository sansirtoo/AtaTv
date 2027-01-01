import { CitySearchResult, WeatherData } from '../types/launcher';

const CACHE_KEY = 'solis_tv_weather_cache_v1';

export async function fetchLiveWeather(
  city: string,
  lat: number,
  lon: number
): Promise<WeatherData> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${encodeURIComponent(lat)}` +
    `&longitude=${encodeURIComponent(lon)}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min` +
    `&timezone=auto&forecast_days=4`;

  try {
    const res = await fetch(url);
    if (!res.ok) {
      throw new Error(`Weather API status ${res.status}`);
    }
    const json = await res.json();
    const current = json.current || {};
    const dailyRaw = json.daily || {};
    const dates: string[] = dailyRaw.time || [];
    const daily = dates.slice(1, 4).map((dateIso, idx) => ({
      dateIso,
      tempMax: Math.round(dailyRaw.temperature_2m_max?.[idx + 1] ?? 0),
      tempMin: Math.round(dailyRaw.temperature_2m_min?.[idx + 1] ?? 0),
      weatherCode: Number(dailyRaw.weather_code?.[idx + 1] ?? 0),
    }));

    const data: WeatherData = {
      city,
      temperature: Math.round(current.temperature_2m ?? 20),
      apparentTemperature: Math.round(current.apparent_temperature ?? 20),
      humidity: Math.round(current.relative_humidity_2m ?? 40),
      windSpeed: Math.round(current.wind_speed_10m ?? 8),
      weatherCode: Number(current.weather_code ?? 0),
      isDay: current.is_day === 1,
      fetchedAt: Date.now(),
      daily,
    };

    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota
    }
    return data;
  } catch (err) {
    try {
      const cached = localStorage.getItem(CACHE_KEY);
      if (cached) {
        return JSON.parse(cached) as WeatherData;
      }
    } catch {
      // ignore parse failure
    }
    throw err;
  }
}

export async function searchWeatherCities(
  query: string,
  lang: 'fa' | 'en'
): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed
  )}&count=6&language=${lang}&format=json`;
  const res = await fetch(url);
  if (!res.ok) return [];
  const json = await res.json();
  const results = Array.isArray(json.results) ? json.results : [];
  return results.map((item: Record<string, unknown>) => ({
    name: String(item.name || ''),
    country: String(item.country || ''),
    latitude: Number(item.latitude || 0),
    longitude: Number(item.longitude || 0),
  }));
}

export function describeWeatherCode(
  code: number,
  lang: 'fa' | 'en'
): { label: string; kind: 'sun' | 'cloud' | 'rain' | 'snow' | 'storm' | 'fog' } {
  if (code === 0) {
    return { label: lang === 'fa' ? 'صاف' : 'Clear Sky', kind: 'sun' };
  }
  if (code <= 3) {
    return { label: lang === 'fa' ? 'نیمه‌ابری' : 'Partly Cloudy', kind: 'cloud' };
  }
  if (code === 45 || code === 48) {
    return { label: lang === 'fa' ? 'مه‌آلود' : 'Foggy', kind: 'fog' };
  }
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: lang === 'fa' ? 'بارانی' : 'Rain', kind: 'rain' };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) {
    return { label: lang === 'fa' ? 'برفی' : 'Snow', kind: 'snow' };
  }
  if (code >= 95) {
    return { label: lang === 'fa' ? 'رعدوبرق' : 'Thunderstorm', kind: 'storm' };
  }
  return { label: lang === 'fa' ? 'ابری' : 'Overcast', kind: 'cloud' };
}
