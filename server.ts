import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SANTA_ANITA_COORDS = {
  lat: -12.0453,
  lng: -76.9717,
};

const GMP_ATTRIBUTION_ID = 'gmp_mcp_codeassist_v1_aistudio';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function clampPercent(val: number): number {
  return Math.max(0, Math.min(100, Math.round(val)));
}

function computeHeatPercent(tempC: number, feelsLikeC: number, uvIndex: number): number {
  const effective = tempC * 0.65 + feelsLikeC * 0.35 + Math.min(uvIndex, 10) * 0.25;
  // Calibrated for Lima coastal climate: 12°C -> ~12%, 20°C -> ~46%, 28°C -> ~82%, 33°C+ -> 100%
  return clampPercent(((effective - 10) / 23) * 100);
}

function computeColdPercent(tempC: number, feelsLikeC: number, humidity: number): number {
  const chillPenalty = humidity > 82 && tempC < 19 ? 8 : 0;
  const effective = tempC * 0.55 + feelsLikeC * 0.45 - chillPenalty * 0.2;
  // Calibrated: 28°C -> ~8%, 20°C -> ~42%, 13°C -> ~82%, 9°C -> 100%
  return clampPercent(((30 - effective) / 21) * 100);
}

function getLimaHour(): number {
  const limaTimeStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());
  const h = Number.parseInt(limaTimeStr, 10);
  return Number.isNaN(h) ? new Date().getHours() : h;
}

function translateConditionCode(raw: string | undefined): string {
  if (!raw) return 'Parcialmente nublado';
  const upper = raw.toUpperCase();
  const map: Record<string, string> = {
    CLEAR: 'Despejado',
    MOSTLY_CLEAR: 'Mayormente despejado',
    PARTLY_CLOUDY: 'Parcialmente nublado',
    MOSTLY_CLOUDY: 'Mayormente nublado',
    CLOUDY: 'Nublado',
    OVERCAST: 'Cubierto',
    LIGHT_RAIN: 'Lluvia ligera',
    RAIN: 'Lluvia',
    HEAVY_RAIN: 'Lluvia intensa',
    RAIN_SHOWERS: 'Chubascos',
    SCATTERED_SHOWERS: 'Llovizna dispersa',
    THUNDERSTORM: 'Tormenta eléctrica',
    FOG: 'Neblina',
    MIST: 'Garúa / Neblina',
    WINDY: 'Ventoso',
  };
  return map[upper] || raw;
}

function translateWmoCode(code: number): string {
  if (code === 0) return 'Despejado';
  if (code === 1 || code === 2) return 'Parcialmente nublado';
  if (code === 3) return 'Nublado';
  if (code === 45 || code === 48) return 'Neblina / Garúa';
  if (code >= 51 && code <= 57) return 'Llovizna';
  if (code >= 61 && code <= 67) return 'Lluvia';
  if (code >= 80 && code <= 82) return 'Chubascos';
  if (code >= 95) return 'Tormenta';
  return 'Nublado';
}

function buildRecommendations(params: {
  isDaytime: boolean;
  heatPercent: number;
  coldPercent: number;
  rainPercent: number;
  uvIndex: number;
  humidity: number;
  alertsCount: number;
}) {
  const recs: Array<{
    id: string;
    category: 'vestimenta' | 'movilidad' | 'salud' | 'hogar';
    title: string;
    action: string;
  }> = [];

  if (params.alertsCount > 0) {
    recs.push({
      id: 'rec-alert',
      category: 'movilidad',
      title: 'Protocolo preventivo activo',
      action: 'Revisa rutas seguras en Santa Anita y ten mochila de emergencia lista.',
    });
  }

  if (params.rainPercent >= 45) {
    recs.push({
      id: 'rec-rain',
      category: 'vestimenta',
      title: 'Impermeable indispensable',
      action: 'Calzado antideslizante y chaqueta impermeable por alta probabilidad de lluvia.',
    });
  } else if (params.coldPercent >= 58) {
    recs.push({
      id: 'rec-cold',
      category: 'vestimenta',
      title: 'Abrigo térmico ligero',
      action: params.isDaytime
        ? 'Usa casaca cortaviento sobre polo de algodón por brisa fresca en Santa Anita.'
        : 'Noche fría y húmeda: chompa cerrada o casaca térmica al salir.',
    });
  } else if (params.heatPercent >= 68) {
    recs.push({
      id: 'rec-heat',
      category: 'vestimenta',
      title: 'Prendas frescas y transpirables',
      action: 'Ropa clara de algodón y gorra ligera para evitar bochorno urbano.',
    });
  } else {
    recs.push({
      id: 'rec-mild',
      category: 'vestimenta',
      title: 'Capas versátiles',
      action: params.isDaytime
        ? 'Camisa ligera con chaqueta delgada para sombra o cambio vespertino.'
        : 'Cortaviento ligero recomendado para la noche en el distrito.',
    });
  }

  if (params.isDaytime) {
    recs.push({
      id: 'rec-uv',
      category: 'salud',
      title: params.uvIndex >= 6 ? `Protección solar FPS 50+ (UV ${params.uvIndex})` : 'Hidratación constante',
      action:
        params.uvIndex >= 6
          ? 'Evita exposición directa entre 11:00 y 15:00 en avenidas abiertas.'
          : 'Lleva agua contigo; la radiación de Lima atraviesa nubes delgadas.',
    });
  } else {
    recs.push({
      id: 'rec-night',
      category: 'movilidad',
      title: 'Visibilidad y tránsito nocturno',
      action:
        params.humidity >= 80
          ? 'Humedad nocturna alta; calzada puede estar resbaladiza en Av. Nicolás Ayllón.'
          : 'Buenas condiciones nocturnas para desplazamientos en Santa Anita.',
    });
  }

  recs.push({
    id: 'rec-home',
    category: 'hogar',
    title: params.humidity >= 78 ? 'Ventilación controlada' : 'Ventilación natural',
    action:
      params.humidity >= 78
        ? 'Cierra ventanas al anochecer para reducir humedad interior.'
        : 'Aprovecha la circulación de aire natural durante esta franja horaria.',
  });

  return recs.slice(0, 3);
}

async function fetchSeismicAlerts(lat: number, lng: number) {
  try {
    const startDate = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString().split('T')[0];
    const url = new URL('https://earthquake.usgs.gov/fdsnws/event/1/query');
    url.searchParams.set('format', 'geojson');
    url.searchParams.set('starttime', startDate);
    url.searchParams.set('latitude', String(lat));
    url.searchParams.set('longitude', String(lng));
    url.searchParams.set('maxradiuskm', '220');
    url.searchParams.set('minmagnitude', '4.3');
    url.searchParams.set('limit', '3');

    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(4500) });
    if (!res.ok) return [];
    const data = (await res.json()) as {
      features?: Array<{
        id: string;
        properties?: { mag?: number; place?: string; time?: number; url?: string };
      }>;
    };

    return (data.features ?? []).map((f) => {
      const mag = f.properties?.mag ?? 4.5;
      const severity: 'EXTREME' | 'SEVERE' | 'MODERATE' =
        mag >= 6.0 ? 'EXTREME' : mag >= 5.0 ? 'SEVERE' : 'MODERATE';
      return {
        id: `usgs-${f.id}`,
        title: `Actividad sísmica M${mag.toFixed(1)} detectada en la región Lima`,
        eventType: 'EARTHQUAKE',
        severity,
        urgency: 'IMMEDIATE',
        areaName: f.properties?.place || 'Región Lima Metropolitana',
        description: `Sismo de magnitud ${mag.toFixed(1)} registrado dentro de 220 km de Santa Anita en las últimas 48 horas.`,
        instructions: [
          'Verifica rutas de evacuación y zonas seguras en tu vivienda o local.',
          'Ten a mano linterna, agua y botiquín ante posibles réplicas.',
        ],
        sourceName: 'USGS Earthquake Hazards Program',
        sourceUrl: f.properties?.url || 'https://earthquake.usgs.gov/',
        startTime: f.properties?.time ? new Date(f.properties.time).toISOString() : undefined,
        isSeismic: true,
      };
    });
  } catch {
    return [];
  }
}

async function fetchGoogleWeather(lat: number, lng: number, apiKey: string) {
  const headers = {
    'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
  };

  const currentUrl = new URL('https://weather.googleapis.com/v1/currentConditions:lookup');
  currentUrl.searchParams.set('key', apiKey);
  currentUrl.searchParams.set('location.latitude', String(lat));
  currentUrl.searchParams.set('location.longitude', String(lng));

  const hourlyUrl = new URL('https://weather.googleapis.com/v1/forecast/hours:lookup');
  hourlyUrl.searchParams.set('key', apiKey);
  hourlyUrl.searchParams.set('location.latitude', String(lat));
  hourlyUrl.searchParams.set('location.longitude', String(lng));
  hourlyUrl.searchParams.set('hours', '24');

  const alertsUrl = new URL('https://weather.googleapis.com/v1/publicAlerts:lookup');
  alertsUrl.searchParams.set('key', apiKey);
  alertsUrl.searchParams.set('location.latitude', String(lat));
  alertsUrl.searchParams.set('location.longitude', String(lng));
  alertsUrl.searchParams.set('languageCode', 'es');

  const [currRes, hourRes, alertRes] = await Promise.all([
    fetch(currentUrl.toString(), { headers, signal: AbortSignal.timeout(6000) }),
    fetch(hourlyUrl.toString(), { headers, signal: AbortSignal.timeout(6000) }),
    fetch(alertsUrl.toString(), { headers, signal: AbortSignal.timeout(6000) }),
  ]);

  if (currRes.status === 429 || hourRes.status === 429 || alertRes.status === 429) {
    return { quotaExceeded: true as const };
  }

  if (!currRes.ok) {
    const errText = await currRes.text().catch(() => '');
    if (errText.includes('RESOURCE_EXHAUSTED')) {
      return { quotaExceeded: true as const };
    }
    return null;
  }

  const currData = (await currRes.json()) as Record<string, any>;
  const hourData = hourRes.ok ? ((await hourRes.json()) as Record<string, any>) : { forecastHours: [] };
  const alertData = alertRes.ok ? ((await alertRes.json()) as Record<string, any>) : { weatherAlerts: [] };

  const tempC = Number(currData.temperature?.degrees ?? 20);
  const feelsLikeC = Number(currData.feelsLikeTemperature?.degrees ?? tempC);
  const humidityPercent = Number(currData.relativeHumidity ?? 75);
  const uvIndex = Number(currData.uvIndex ?? 3);
  const windKmh = Number(currData.wind?.speed?.value ?? 12);
  const cloudCoverPercent = Number(currData.cloudCover ?? 40);
  const rainPercent = clampPercent(Number(currData.precipitation?.probability?.percent ?? 10));
  const precipitationMm = Number(currData.precipitation?.qpf?.quantity ?? 0);
  const isDaytime =
    typeof currData.isDaytime === 'boolean' ? currData.isDaytime : getLimaHour() >= 6 && getLimaHour() < 18;

  const heatPercent = computeHeatPercent(tempC, feelsLikeC, uvIndex);
  const coldPercent = computeColdPercent(tempC, feelsLikeC, humidityPercent);

  const googleAlerts = (alertData.weatherAlerts ?? []).map((a: any) => ({
    id: a.alertId || `gmp-alert-${Math.random().toString(36).slice(2)}`,
    title: a.alertTitle?.text || 'Alerta meteorológica oficial',
    eventType: a.eventType || 'WEATHER_ALERT',
    severity: (a.severity || 'MODERATE') as 'EXTREME' | 'SEVERE' | 'MODERATE' | 'MINOR' | 'UNKNOWN',
    urgency: a.urgency || 'EXPECTED',
    areaName: a.areaName || 'Santa Anita, Lima',
    description: a.description || 'Alerta emitida por la autoridad meteorológica.',
    instructions: Array.isArray(a.instruction) ? a.instruction : [],
    sourceName: a.dataSource?.name || 'Autoridad Meteorológica',
    sourceUrl: a.dataSource?.authorityUri || 'https://www.senamhi.gob.pe/',
    startTime: a.startTime,
    expirationTime: a.expirationTime,
  }));

  const hourly = (hourData.forecastHours ?? []).slice(0, 12).map((h: any) => {
    const hTemp = Number(h.temperature?.degrees ?? tempC);
    const hFeels = Number(h.feelsLikeTemperature?.degrees ?? hTemp);
    const hUv = Number(h.uvIndex ?? 2);
    const hHum = Number(h.relativeHumidity ?? humidityPercent);
    const hRain = clampPercent(Number(h.precipitation?.probability?.percent ?? 0));
    const displayHour = h.displayDateTime?.hours;
    const hourLabel =
      typeof displayHour === 'number'
        ? `${String(displayHour).padStart(2, '0')}:00`
        : new Intl.DateTimeFormat('es-PE', {
            timeZone: 'America/Lima',
            hour: '2-digit',
            minute: '2-digit',
            hour12: false,
          }).format(new Date(h.interval?.startTime ?? Date.now()));

    return {
      timeIso: h.interval?.startTime || new Date().toISOString(),
      hourLabel,
      tempC: Math.round(hTemp * 10) / 10,
      feelsLikeC: Math.round(hFeels * 10) / 10,
      rainPercent: hRain,
      heatPercent: computeHeatPercent(hTemp, hFeels, hUv),
      coldPercent: computeColdPercent(hTemp, hFeels, hHum),
      conditionText: translateConditionCode(h.weatherCondition?.type),
      isDaytime: Boolean(h.isDaytime),
    };
  });

  // Also grab daily summary from Open-Meteo for the 7-day calendar forecast
  const daily = await fetchOpenMeteoDailyOnly(lat, lng);

  return {
    quotaExceeded: false as const,
    data: {
      locationName: 'Santa Anita, Lima',
      coordinates: { lat, lng },
      timeZoneId: currData.timeZone?.id || 'America/Lima',
      observedAtIso: currData.currentTime || new Date().toISOString(),
      isDaytime,
      temperatureC: Math.round(tempC * 10) / 10,
      feelsLikeC: Math.round(feelsLikeC * 10) / 10,
      humidityPercent,
      uvIndex,
      windKmh: Math.round(windKmh),
      cloudCoverPercent,
      conditionText: translateConditionCode(currData.weatherCondition?.type),
      heatPercent,
      coldPercent,
      rainPercent,
      hasRain: rainPercent >= 35 || precipitationMm > 0,
      precipitationMm,
      sourceProvider: 'google-weather' as const,
      googleAlerts,
      hourly,
      daily,
    },
  };
}

async function fetchOpenMeteoDailyOnly(lat: number, lng: number) {
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(lat));
    url.searchParams.set('longitude', String(lng));
    url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max');
    url.searchParams.set('timezone', 'America/Lima');
    url.searchParams.set('forecast_days', '14');
    const res = await fetch(url.toString(), { signal: AbortSignal.timeout(5000) });
    if (!res.ok) return [];
    const json = (await res.json()) as any;
    const times: string[] = json.daily?.time ?? [];
    return times.map((d: string, i: number) => ({
      dateIso: d,
      dayLabel: new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric' }).format(
        new Date(`${d}T12:00:00-05:00`)
      ),
      maxTempC: Math.round((json.daily?.temperature_2m_max?.[i] ?? 23) * 10) / 10,
      minTempC: Math.round((json.daily?.temperature_2m_min?.[i] ?? 16) * 10) / 10,
      rainPercent: clampPercent(json.daily?.precipitation_probability_max?.[i] ?? 10),
      conditionText: translateWmoCode(json.daily?.weather_code?.[i] ?? 2),
    }));
  } catch {
    return [];
  }
}

async function fetchOpenMeteoWeather(lat: number, lng: number) {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.searchParams.set('latitude', String(lat));
  url.searchParams.set('longitude', String(lng));
  url.searchParams.set(
    'current',
    'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,cloud_cover,wind_speed_10m'
  );
  url.searchParams.set(
    'hourly',
    'temperature_2m,apparent_temperature,relative_humidity_2m,precipitation_probability,weather_code,uv_index,is_day'
  );
  url.searchParams.set(
    'daily',
    'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max'
  );
  url.searchParams.set('timezone', 'America/Lima');
  url.searchParams.set('forecast_days', '14');

  const res = await fetch(url.toString(), { signal: AbortSignal.timeout(7000) });
  if (!res.ok) {
    throw new Error(`No se pudo obtener el clima en tiempo real (${res.status}).`);
  }
  const json = (await res.json()) as any;

  const curr = json.current ?? {};
  const tempC = Number(curr.temperature_2m ?? 20);
  const feelsLikeC = Number(curr.apparent_temperature ?? tempC);
  const humidityPercent = Number(curr.relative_humidity_2m ?? 75);
  const windKmh = Number(curr.wind_speed_10m ?? 12);
  const cloudCoverPercent = Number(curr.cloud_cover ?? 45);
  const precipitationMm = Number(curr.precipitation ?? 0);
  const isDaytime = curr.is_day === 1;

  // Match current Lima hour in hourly arrays
  const hourlyTimes: string[] = json.hourly?.time ?? [];
  const nowHourPrefix = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
  })
    .format(new Date())
    .replace(' ', 'T');

  let startIndex = hourlyTimes.findIndex((t) => t.startsWith(nowHourPrefix));
  if (startIndex < 0) startIndex = 0;

  const uvIndex = Math.round(Number(json.hourly?.uv_index?.[startIndex] ?? (isDaytime ? 5 : 0)));
  const rainPercent = clampPercent(
    Number(json.hourly?.precipitation_probability?.[startIndex] ?? (precipitationMm > 0 ? 75 : 12))
  );

  const heatPercent = computeHeatPercent(tempC, feelsLikeC, uvIndex);
  const coldPercent = computeColdPercent(tempC, feelsLikeC, humidityPercent);

  const hourly = hourlyTimes.slice(startIndex, startIndex + 12).map((t, offset) => {
    const idx = startIndex + offset;
    const hTemp = Number(json.hourly?.temperature_2m?.[idx] ?? tempC);
    const hFeels = Number(json.hourly?.apparent_temperature?.[idx] ?? hTemp);
    const hHum = Number(json.hourly?.relative_humidity_2m?.[idx] ?? humidityPercent);
    const hUv = Number(json.hourly?.uv_index?.[idx] ?? 0);
    const hRain = clampPercent(Number(json.hourly?.precipitation_probability?.[idx] ?? 0));
    const hourLabel = t.slice(11, 16);
    return {
      timeIso: `${t}:00-05:00`,
      hourLabel,
      tempC: Math.round(hTemp * 10) / 10,
      feelsLikeC: Math.round(hFeels * 10) / 10,
      rainPercent: hRain,
      heatPercent: computeHeatPercent(hTemp, hFeels, hUv),
      coldPercent: computeColdPercent(hTemp, hFeels, hHum),
      conditionText: translateWmoCode(json.hourly?.weather_code?.[idx] ?? 2),
      isDaytime: json.hourly?.is_day?.[idx] === 1,
    };
  });

  const dailyTimes: string[] = json.daily?.time ?? [];
  const daily = dailyTimes.map((d, i) => ({
    dateIso: d,
    dayLabel: new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric' }).format(
      new Date(`${d}T12:00:00-05:00`)
    ),
    maxTempC: Math.round((json.daily?.temperature_2m_max?.[i] ?? 23) * 10) / 10,
    minTempC: Math.round((json.daily?.temperature_2m_min?.[i] ?? 16) * 10) / 10,
    rainPercent: clampPercent(json.daily?.precipitation_probability_max?.[i] ?? 10),
    conditionText: translateWmoCode(json.daily?.weather_code?.[i] ?? 2),
  }));

  return {
    locationName: 'Santa Anita, Lima',
    coordinates: { lat, lng },
    timeZoneId: 'America/Lima',
    observedAtIso: new Date().toISOString(),
    isDaytime,
    temperatureC: Math.round(tempC * 10) / 10,
    feelsLikeC: Math.round(feelsLikeC * 10) / 10,
    humidityPercent,
    uvIndex,
    windKmh: Math.round(windKmh),
    cloudCoverPercent,
    conditionText: translateWmoCode(Number(curr.weather_code ?? 2)),
    heatPercent,
    coldPercent,
    rainPercent,
    hasRain: rainPercent >= 35 || precipitationMm > 0,
    precipitationMm,
    sourceProvider: 'open-meteo' as const,
    googleAlerts: [],
    hourly,
    daily,
  };
}

function evaluateBusinessWeatherImpact(
  primaryType: string,
  openNow: boolean | null,
  rainPercent: number,
  heatPercent: number,
  hasSevereAlert: boolean
): { weatherImpact: 'optimal' | 'sheltered' | 'caution' | 'affected'; weatherNote: string } {
  const outdoorTypes = ['park', 'plaza', 'tourist_attraction', 'playground', 'sports_complex', 'market'];
  const shelteredTypes = ['shopping_mall', 'supermarket', 'pharmacy', 'hospital', 'cafe', 'restaurant', 'bank', 'store'];

  const isOutdoor = outdoorTypes.some((t) => primaryType.includes(t));
  const isSheltered = shelteredTypes.some((t) => primaryType.includes(t));

  if (hasSevereAlert) {
    if (isOutdoor) {
      return { weatherImpact: 'affected', weatherNote: 'Riesgo al aire libre por alerta vigente' };
    }
    return { weatherImpact: 'caution', weatherNote: 'Operación con precaución por alerta activa' };
  }

  if (openNow === false) {
    return { weatherImpact: 'affected', weatherNote: 'Local cerrado en este horario' };
  }

  if (rainPercent >= 55) {
    if (isOutdoor) {
      return { weatherImpact: 'affected', weatherNote: 'Actividad limitada por lluvia probable' };
    }
    if (isSheltered) {
      return { weatherImpact: 'sheltered', weatherNote: 'Espacio techado ideal ante lluvia' };
    }
    return { weatherImpact: 'caution', weatherNote: 'Lleva paraguas para ingresar' };
  }

  if (heatPercent >= 75 && isOutdoor) {
    return { weatherImpact: 'caution', weatherNote: 'Alta sensación térmica en zona abierta' };
  }

  if (isSheltered) {
    return { weatherImpact: 'optimal', weatherNote: 'Clima favorable y ambiente confortable' };
  }

  return { weatherImpact: 'optimal', weatherNote: 'Condiciones climáticas óptimas' };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/weather', async (req, res) => {
    try {
      const latParam = Number.parseFloat(String(req.query.lat ?? SANTA_ANITA_COORDS.lat));
      const lngParam = Number.parseFloat(String(req.query.lng ?? SANTA_ANITA_COORDS.lng));
      const lat = Number.isFinite(latParam) ? latParam : SANTA_ANITA_COORDS.lat;
      const lng = Number.isFinite(lngParam) ? lngParam : SANTA_ANITA_COORDS.lng;

      const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
      let baseWeather: any = null;
      let quotaExceeded = false;

      if (mapsKey) {
        const gmpResult = await fetchGoogleWeather(lat, lng, mapsKey);
        if (gmpResult && gmpResult.quotaExceeded) {
          quotaExceeded = true;
        } else if (gmpResult && !gmpResult.quotaExceeded) {
          baseWeather = gmpResult.data;
        }
      }

      if (!baseWeather) {
        baseWeather = await fetchOpenMeteoWeather(lat, lng);
      }

      const seismicAlerts = await fetchSeismicAlerts(lat, lng);
      const meteorologicalAlerts = [];

      if (baseWeather.rainPercent >= 75 || baseWeather.precipitationMm >= 8) {
        meteorologicalAlerts.push({
          id: 'local-heavy-rain',
          title: 'Alerta por precipitación intensa en Lima Este',
          eventType: 'HEAVY_RAIN',
          severity: 'SEVERE' as const,
          urgency: 'IMMEDIATE',
          areaName: 'Santa Anita, Lima',
          description: `Probabilidad de lluvia del ${baseWeather.rainPercent}% con riesgo de acumulación en vías principales.`,
          instructions: ['Evita zonas propensas a aniegos en Av. Los Ruiseñores y Carretera Central.'],
          sourceName: 'Monitor Tecno Climas',
          sourceUrl: 'https://www.senamhi.gob.pe/',
        });
      }

      if (baseWeather.heatPercent >= 88) {
        meteorologicalAlerts.push({
          id: 'local-extreme-heat',
          title: 'Alerta térmica por calor elevado',
          eventType: 'EXTREME_HEAT',
          severity: 'MODERATE' as const,
          urgency: 'EXPECTED',
          areaName: 'Santa Anita, Lima',
          description: `Índice de calor en ${baseWeather.heatPercent}% (${baseWeather.temperatureC}°C).`,
          instructions: ['Hidrátate cada 30 minutos y evita actividad física intensa al sol.'],
          sourceName: 'Monitor Tecno Climas',
          sourceUrl: 'https://www.senamhi.gob.pe/',
        });
      }

      const alerts = [...(baseWeather.googleAlerts ?? []), ...seismicAlerts, ...meteorologicalAlerts];
      const recommendations = buildRecommendations({
        isDaytime: baseWeather.isDaytime,
        heatPercent: baseWeather.heatPercent,
        coldPercent: baseWeather.coldPercent,
        rainPercent: baseWeather.rainPercent,
        uvIndex: baseWeather.uvIndex,
        humidity: baseWeather.humidityPercent,
        alertsCount: alerts.length,
      });

      res.json({
        ...baseWeather,
        alerts,
        recommendations,
        quotaExceeded,
      });
    } catch (err) {
      console.error('Error in /api/weather:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Error al consultar datos climáticos.',
      });
    }
  });

  app.post('/api/places/santa-anita', async (req, res) => {
    try {
      const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
      if (!mapsKey) {
        res.status(500).json({ error: 'Clave de Google Maps no configurada en el servidor.' });
        return;
      }

      const {
        lat = SANTA_ANITA_COORDS.lat,
        lng = SANTA_ANITA_COORDS.lng,
        category = 'all',
        rainPercent = 10,
        heatPercent = 40,
        hasSevereAlert = false,
      } = req.body ?? {};

      const categoryTypesMap: Record<string, string[]> = {
        all: ['restaurant', 'cafe', 'pharmacy', 'supermarket', 'shopping_mall', 'bank', 'park', 'store'],
        food: ['restaurant', 'cafe', 'bakery'],
        health: ['pharmacy', 'hospital', 'drugstore'],
        shopping: ['supermarket', 'shopping_mall', 'store'],
        parks: ['park', 'plaza'],
      };

      const includedTypes = categoryTypesMap[String(category)] || categoryTypesMap.all;

      const fieldMask = [
        'places.id',
        'places.displayName',
        'places.formattedAddress',
        'places.shortFormattedAddress',
        'places.location',
        'places.primaryType',
        'places.primaryTypeDisplayName',
        'places.businessStatus',
        'places.currentOpeningHours',
        'places.rating',
        'places.userRatingCount',
        'places.googleMapsUri',
      ].join(',');

      const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': mapsKey,
          'X-Goog-Maps-Solution-ID': GMP_ATTRIBUTION_ID,
          'X-Goog-FieldMask': fieldMask,
        },
        body: JSON.stringify({
          includedTypes,
          maxResultCount: 18,
          rankPreference: 'DISTANCE',
          languageCode: 'es',
          regionCode: 'PE',
          locationRestriction: {
            circle: {
              center: { latitude: Number(lat), longitude: Number(lng) },
              radius: 2200.0,
            },
          },
        }),
        signal: AbortSignal.timeout(8000),
      });

      const rawText = await response.text();
      let parsed: any = {};
      try {
        parsed = JSON.parse(rawText);
      } catch {
        parsed = {};
      }

      if (response.status === 429 || parsed?.error?.status === 'RESOURCE_EXHAUSTED') {
        res.status(429).json({
          quotaExceeded: true,
          error: 'Se alcanzó la cuota diaria de Google Maps Platform.',
          places: [],
        });
        return;
      }

      if (!response.ok) {
        res.status(response.status).json({
          error: parsed?.error?.message || 'Error al consultar negocios en Santa Anita.',
          places: [],
        });
        return;
      }

      const places = (parsed.places ?? []).map((p: any) => {
        const primaryType = p.primaryType || 'store';
        const openNow =
          typeof p.currentOpeningHours?.openNow === 'boolean' ? p.currentOpeningHours.openNow : null;
        const impact = evaluateBusinessWeatherImpact(
          primaryType,
          openNow,
          Number(rainPercent),
          Number(heatPercent),
          Boolean(hasSevereAlert)
        );

        return {
          id: p.id,
          name: p.displayName?.text || 'Negocio en Santa Anita',
          address: p.shortFormattedAddress || p.formattedAddress || 'Santa Anita, Lima',
          location: {
            lat: p.location?.latitude ?? SANTA_ANITA_COORDS.lat,
            lng: p.location?.longitude ?? SANTA_ANITA_COORDS.lng,
          },
          primaryType,
          primaryTypeLabel: p.primaryTypeDisplayName?.text || 'Comercio local',
          businessStatus: p.businessStatus || 'OPERATIONAL',
          openNow,
          openingHoursText: p.currentOpeningHours?.weekdayDescriptions ?? [],
          rating: p.rating,
          userRatingCount: p.userRatingCount,
          googleMapsUri: p.googleMapsUri,
          weatherImpact: impact.weatherImpact,
          weatherNote: impact.weatherNote,
        };
      });

      res.json({ places });
    } catch (err) {
      console.error('Error in /api/places/santa-anita:', err);
      res.status(500).json({
        error: err instanceof Error ? err.message : 'Error al consultar Places API.',
        places: [],
      });
    }
  });

  app.post('/api/assistant', async (req, res) => {
    try {
      const ai = getAiClient();
      if (!ai) {
        res.status(500).json({
          error: 'El servicio de asistente IA no está configurado en el servidor.',
        });
        return;
      }

      const { message, history = [], weatherContext, reminders = [] } = req.body ?? {};
      if (!message || typeof message !== 'string') {
        res.status(400).json({ error: 'Mensaje inválido.' });
        return;
      }

      const limaNow = new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        dateStyle: 'full',
        timeStyle: 'short',
      }).format(new Date());

      const contextSummary = weatherContext
        ? `Datos en tiempo real de Santa Anita, Lima (${limaNow}):
- Temperatura: ${weatherContext.temperatureC}°C (sensación ${weatherContext.feelsLikeC}°C)
- Estado: ${weatherContext.isDaytime ? 'De Día' : 'De Noche'} · ${weatherContext.conditionText}
- Porcentaje de calor: ${weatherContext.heatPercent}%
- Porcentaje de frío: ${weatherContext.coldPercent}%
- Porcentaje de lluvia: ${weatherContext.rainPercent}% (${weatherContext.hasRain ? 'Con probabilidad/presencia de lluvia' : 'Sin lluvia'})
- Humedad: ${weatherContext.humidityPercent}% · UV: ${weatherContext.uvIndex} · Viento: ${weatherContext.windKmh} km/h
- Alertas activas: ${weatherContext.alerts?.length ? weatherContext.alerts.map((a: any) => `${a.title} (${a.severity})`).join('; ') : 'Ninguna alerta crítica activa'}`
        : `Hora actual en Santa Anita, Lima: ${limaNow}`;

      const remindersSummary =
        Array.isArray(reminders) && reminders.length > 0
          ? `Recordatorios del usuario en calendario: ${reminders
              .slice(0, 8)
              .map((r: any) => `${r.date} ${r.time}: ${r.title}`)
              .join(' | ')}`
          : 'Sin recordatorios próximos registrados.';

      const systemInstruction = `Eres el asistente inteligente de Tecno Climas para Santa Anita, Lima, Perú.
Puedes responder cualquier pregunta del usuario (clima, vestimenta, rutas en Santa Anita, prevención ante desastres o sismos, productividad, agenda o consultas generales de cualquier tema).
Reglas de estilo:
- Responde siempre en español claro, directo y tecnológico, sin muros largos de texto (máximo 3-5 líneas o viñetas breves salvo que pidan explicación profunda).
- Usa los datos en tiempo real de Santa Anita cuando la pregunta tenga relación con el clima, la hora, negocios, alertas o recordatorios.
- No inventes alertas falsas.

${contextSummary}
${remindersSummary}`;

      const formattedHistory = Array.isArray(history)
        ? history.slice(-8).map((item: { role: string; content: string }) => ({
            role: item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: String(item.content || '') }],
          }))
        : [];

      const contents = [
        ...formattedHistory,
        { role: 'user', parts: [{ text: message }] },
      ];

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
        },
      });

      res.json({
        reply: response.text ?? 'No pude generar una respuesta en este momento.',
      });
    } catch (err: any) {
      console.error('Error in /api/assistant:', err);
      const status = err?.status === 403 || err?.status === 400 ? err.status : 500;
      res.status(status).json({
        error:
          err?.message ||
          'No se pudo conectar con el asistente IA. Verifica la configuración en Settings > Secrets.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Tecno Climas server listening on http://localhost:${PORT}`);
  });
}

startServer();
