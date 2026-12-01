import { useState } from 'react';
import {
  AlertTriangle,
  Compass,
  Droplets,
  Eye,
  RefreshCw,
  ShieldAlert,
  Shirt,
  Sun,
  Wind,
} from 'lucide-react';
import type { DisasterAlert, WeatherTelemetry } from '../types/climate';
import { ClimateGauges } from './ClimateGauges';

const DAY_IMAGE = '/src/assets/images/santa_anita_day_1796123528938.jpg';
const NIGHT_IMAGE = '/src/assets/images/santa_anita_night_1796123529322.jpg';
const RAIN_ILLUSTRATION = '/src/assets/images/weather_rain_illustration_1796123529385.jpg';

interface WeatherOverviewProps {
  weather: WeatherTelemetry | null;
  loading: boolean;
  error: string | null;
  effectiveDaytime: boolean;
  simulateDisaster: boolean;
  onToggleSimulateDisaster: () => void;
  onRefresh: () => void;
  onOpenAssistant: (prompt?: string) => void;
  onOpenMap: () => void;
}

const SIMULATED_ALERT: DisasterAlert = {
  id: 'sim-disaster-santa-anita',
  title: 'Simulación: Alerta por lluvias intensas y sismo preventivo',
  eventType: 'SEVERE_WEATHER_DRILL',
  severity: 'EXTREME',
  urgency: 'IMMEDIATE',
  areaName: 'Santa Anita · Ate · El Agustino (Lima Este)',
  description:
    'Modo de prueba activo: precipitación fuerte estimada (>15 mm/h) y protocolo preventivo ante emergencias en Lima Este.',
  instructions: [
    'Evita transitar por pasos a desnivel en Av. Carretera Central.',
    'Verifica tu mochila de emergencia y zonas seguras antes de salir.',
  ],
  sourceName: 'Protocolo Tecno Climas (Simulación)',
  sourceUrl: 'https://www.senamhi.gob.pe/',
};

export function WeatherOverview({
  weather,
  loading,
  error,
  effectiveDaytime,
  simulateDisaster,
  onToggleSimulateDisaster,
  onRefresh,
  onOpenAssistant,
  onOpenMap,
}: WeatherOverviewProps) {
  const [heroImgError, setHeroImgError] = useState(false);
  const [rainImgError, setRainImgError] = useState(false);

  if (loading && !weather) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
          <div className="lg:col-span-7 h-72 rounded-2xl bg-slate-200 dark:bg-slate-800" />
        </div>
        <div className="h-44 rounded-2xl bg-slate-200 dark:bg-slate-800" />
      </div>
    );
  }

  if (error && !weather) {
    return (
      <div className="rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-slate-900 p-8 text-center">
        <AlertTriangle className="mx-auto h-8 w-8 text-red-600 dark:text-red-400" aria-hidden="true" />
        <h2 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
          No pudimos cargar el clima de Santa Anita
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{error}</p>
        <button
          type="button"
          onClick={onRefresh}
          className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Reintentar
        </button>
      </div>
    );
  }

  if (!weather) return null;

  const activeAlerts = simulateDisaster
    ? [SIMULATED_ALERT, ...weather.alerts]
    : weather.alerts;

  const heroImageSrc = effectiveDaytime ? DAY_IMAGE : NIGHT_IMAGE;

  const categoryIcon = (cat: string) => {
    switch (cat) {
      case 'vestimenta':
        return <Shirt className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />;
      case 'salud':
        return <Sun className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />;
      case 'movilidad':
        return <Compass className="h-4 w-4 text-cyan-600 dark:text-cyan-400 shrink-0" aria-hidden="true" />;
      default:
        return <Eye className="h-4 w-4 text-slate-600 dark:text-slate-400 shrink-0" aria-hidden="true" />;
    }
  };

  return (
    <div className="space-y-8">
      {/* Disaster / Severe Weather Alert Section */}
      {activeAlerts.length > 0 ? (
        <section
          aria-label="Alertas de desastre activas"
          className="rounded-2xl border border-red-300 dark:border-red-900/80 bg-red-50/90 dark:bg-red-950/35 p-5"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert
                className="mt-0.5 h-5 w-5 text-red-600 dark:text-red-400 shrink-0"
                aria-hidden="true"
              />
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-300">
                  <span>Alerta de desastre activa</span>
                  <span aria-hidden="true">·</span>
                  <span>Severidad: {activeAlerts[0].severity}</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeAlerts[0].areaName}</span>
                </div>
                <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                  {activeAlerts[0].title}
                </h2>
                <p className="text-sm text-slate-700 dark:text-slate-300 max-w-3xl">
                  {activeAlerts[0].description}
                </p>
                {activeAlerts[0].instructions.length > 0 && (
                  <p className="text-xs font-medium text-red-800 dark:text-red-200">
                    Acción recomendada: {activeAlerts[0].instructions[0]}
                  </p>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Fuente:{' '}
                  <a
                    href={activeAlerts[0].sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline hover:text-slate-900 dark:hover:text-white"
                  >
                    {activeAlerts[0].sourceName}
                  </a>
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() =>
                  onOpenAssistant(
                    `Hay una alerta activa (${activeAlerts[0].title}). ¿Qué precauciones debo tomar en Santa Anita?`
                  )
                }
                className="rounded-lg bg-red-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors whitespace-nowrap"
              >
                Consultar guía IA
              </button>
              {simulateDisaster && (
                <button
                  type="button"
                  onClick={onToggleSimulateDisaster}
                  className="rounded-lg border border-red-300 dark:border-red-800 px-3 py-2 text-xs font-medium text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors whitespace-nowrap"
                >
                  Finalizar prueba
                </button>
              )}
            </div>
          </div>
        </section>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 py-3">
          <div className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
            <ShieldAlert className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>
              Sin alertas de desastre activas en Santa Anita · Monitoreo sísmico y climático continuo
            </span>
          </div>
          <button
            type="button"
            onClick={onToggleSimulateDisaster}
            className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Simular alerta de desastre
          </button>
        </div>
      )}

      {/* Hero Split: Illustrated Scene + Precision Percentage Gauges */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Santa Anita Day/Night Illustration Card */}
        <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-900 min-h-[300px]">
          {!heroImgError ? (
            <img
              src={heroImageSrc}
              alt={
                effectiveDaytime
                  ? 'Ilustración tecnológica de Santa Anita, Lima de día'
                  : 'Ilustración tecnológica de Santa Anita, Lima de noche'
              }
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div
              className={`absolute inset-0 ${
                effectiveDaytime
                  ? 'bg-gradient-to-br from-sky-600 via-blue-700 to-slate-900'
                  : 'bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950'
              }`}
            />
          )}

          {/* Measured contrast scrim */}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/20" />

          <div className="relative z-10 flex h-full flex-col justify-between p-6 text-white">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-200">
              <span>Santa Anita, Lima · {effectiveDaytime ? 'Horario diurno' : 'Horario nocturno'}</span>
              <button
                type="button"
                onClick={onRefresh}
                aria-label="Actualizar clima"
                className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2.5 py-1 text-xs text-white backdrop-blur-sm hover:bg-white/25 transition-colors"
              >
                <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
                Actualizar
              </button>
            </div>

            <div className="mt-10 space-y-2">
              <div className="flex items-baseline gap-3">
                <span className="font-display font-mono tabular-nums text-5xl font-bold tracking-tight">
                  {weather.temperatureC.toFixed(1)}°C
                </span>
                <span className="text-base font-medium text-slate-200">
                  {weather.conditionText}
                </span>
              </div>
              <p className="text-xs text-slate-300">
                Sensación térmica {weather.feelsLikeC.toFixed(1)}°C ·{' '}
                {weather.hasRain ? 'Lluvia probable' : 'Sin precipitaciones activas'}
              </p>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenMap}
                  className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2 text-xs font-semibold text-slate-900 hover:bg-slate-100 transition-colors"
                >
                  Ver locales abiertos en Santa Anita
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 3 Percentage Gauges + Atmospheric Telemetry Row */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-4">
          <ClimateGauges
            heatPercent={weather.heatPercent}
            coldPercent={weather.coldPercent}
            rainPercent={weather.rainPercent}
            hasRain={weather.hasRain}
            feelsLikeC={weather.feelsLikeC}
            humidityPercent={weather.humidityPercent}
            precipitationMm={weather.precipitationMm}
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Índice UV</span>
              </div>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                {weather.uvIndex}
              </p>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Wind className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Viento</span>
              </div>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                {weather.windKmh} km/h
              </p>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Humedad</span>
              </div>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                {weather.humidityPercent}%
              </p>
            </div>
            <div className="space-y-0.5">
              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Nubosidad</span>
              </div>
              <p className="font-mono tabular-nums text-lg font-semibold text-slate-900 dark:text-white">
                {weather.cloudCoverPercent}%
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Recommendations + Visual Meteorological Illustration */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white text-balance">
                Recomendaciones inteligentes para este momento
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {effectiveDaytime ? 'Modo Día' : 'Modo Noche'}
              </span>
            </div>

            <div className="mt-5 divide-y divide-slate-100 dark:divide-slate-800">
              {weather.recommendations.map((rec) => (
                <div key={rec.id} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                  <div className="mt-0.5">{categoryIcon(rec.category)}</div>
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                      {rec.title}
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">
                      {rec.action}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              ¿Necesitas un consejo personalizado para salir en Santa Anita?
            </span>
            <button
              type="button"
              onClick={() => onOpenAssistant('¿Qué me recomiendas hacer y vestir hoy en Santa Anita?')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
            >
              Preguntar al Asistente IA
            </button>
          </div>
        </div>

        <div className="lg:col-span-5 relative overflow-hidden rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-900 min-h-[240px]">
          {!rainImgError ? (
            <img
              src={RAIN_ILLUSTRATION}
              alt="Ilustración de análisis de lluvia y presión atmosférica"
              referrerPolicy="no-referrer"
              onError={() => setRainImgError(true)}
              className="absolute inset-0 h-full w-full object-cover"
            />
          ) : (
            <div className="absolute inset-0 bg-gradient-to-br from-blue-900 to-slate-950" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/40 to-transparent" />
          <div className="relative z-10 flex h-full flex-col justify-end p-6 text-white">
            <p className="text-xs font-medium text-blue-200">
              Estado de precipitación · Santa Anita
            </p>
            <h3 className="mt-1 font-display text-2xl font-semibold">
              {weather.hasRain
                ? `Lluvia prevista (${weather.rainPercent}%)`
                : `Sin lluvia (${weather.rainPercent}%)`}
            </h3>
            <p className="mt-1 text-xs text-slate-300">
              {weather.hasRain
                ? 'Prioriza locales techados en el mapa interactivo.'
                : 'Condición estable para actividades al aire libre y movilidad.'}
            </p>
          </div>
        </div>
      </section>

      {/* Hourly Forecast Strip (Next 12 hours) */}
      {weather.hourly.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Evolución por hora (próximas 12 h)
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Temperatura · Probabilidad de lluvia
            </span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-12 gap-2.5">
            {weather.hourly.slice(0, 12).map((h) => (
              <div
                key={h.timeIso}
                className="flex flex-col items-center justify-between rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/50 px-2 py-3 text-center"
              >
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {h.hourLabel}
                </span>
                <span className="my-2 font-mono tabular-nums text-base font-semibold text-slate-900 dark:text-white">
                  {Math.round(h.tempC)}°
                </span>
                <div className="w-full px-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-blue-600 dark:bg-blue-400"
                      style={{ width: `${Math.max(4, h.rainPercent)}%` }}
                    />
                  </div>
                  <span className="mt-1 block font-mono tabular-nums text-[11px] text-blue-600 dark:text-blue-400">
                    {h.rainPercent}%
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
