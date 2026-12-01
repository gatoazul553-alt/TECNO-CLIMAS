export interface HourlyForecastPoint {
  timeIso: string;
  hourLabel: string;
  tempC: number;
  feelsLikeC: number;
  rainPercent: number;
  heatPercent: number;
  coldPercent: number;
  conditionText: string;
  isDaytime: boolean;
}

export interface DailyForecastPoint {
  dateIso: string;
  dayLabel: string;
  maxTempC: number;
  minTempC: number;
  rainPercent: number;
  conditionText: string;
}

export interface DisasterAlert {
  id: string;
  title: string;
  eventType: string;
  severity: 'EXTREME' | 'SEVERE' | 'MODERATE' | 'MINOR' | 'UNKNOWN';
  urgency: string;
  areaName: string;
  description: string;
  instructions: string[];
  sourceName: string;
  sourceUrl: string;
  startTime?: string;
  expirationTime?: string;
  isSeismic?: boolean;
}

export interface SmartRecommendation {
  id: string;
  category: 'vestimenta' | 'movilidad' | 'salud' | 'hogar';
  title: string;
  action: string;
}

export interface WeatherTelemetry {
  locationName: string;
  coordinates: { lat: number; lng: number };
  timeZoneId: string;
  observedAtIso: string;
  isDaytime: boolean;
  temperatureC: number;
  feelsLikeC: number;
  humidityPercent: number;
  uvIndex: number;
  windKmh: number;
  cloudCoverPercent: number;
  conditionText: string;
  heatPercent: number;
  coldPercent: number;
  rainPercent: number;
  hasRain: boolean;
  precipitationMm: number;
  sourceProvider: 'google-weather' | 'open-meteo';
  alerts: DisasterAlert[];
  recommendations: SmartRecommendation[];
  hourly: HourlyForecastPoint[];
  daily: DailyForecastPoint[];
  quotaExceeded?: boolean;
}

export type BusinessWeatherImpact = 'optimal' | 'sheltered' | 'caution' | 'affected';

export interface SantaAnitaBusiness {
  id: string;
  name: string;
  address: string;
  location: { lat: number; lng: number };
  primaryType: string;
  primaryTypeLabel: string;
  businessStatus: string;
  openNow: boolean | null;
  openingHoursText: string[];
  rating?: number;
  userRatingCount?: number;
  googleMapsUri?: string;
  weatherImpact: BusinessWeatherImpact;
  weatherNote: string;
}

export interface CalendarReminder {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:MM
  category: 'clima' | 'personal' | 'trabajo' | 'urgente';
  notifyOnRain: boolean;
  completed: boolean;
  notified?: boolean;
}

export interface AppNotification {
  id: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'danger';
  timestampIso: string;
  read: boolean;
}

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestampIso: string;
}
