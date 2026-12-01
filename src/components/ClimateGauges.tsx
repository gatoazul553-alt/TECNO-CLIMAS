import { CloudRain, Flame, Snowflake } from 'lucide-react';

interface ClimateGaugesProps {
  heatPercent: number;
  coldPercent: number;
  rainPercent: number;
  hasRain: boolean;
  feelsLikeC: number;
  humidityPercent: number;
  precipitationMm: number;
}

interface ArcGaugeProps {
  label: string;
  percent: number;
  detail: string;
  statusText: string;
  strokeColor: string;
  trackClass: string;
  icon: React.ReactNode;
}

function ArcGauge({
  label,
  percent,
  detail,
  statusText,
  strokeColor,
  trackClass,
  icon,
}: ArcGaugeProps) {
  const radius = 38;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75; // 270-degree dial
  const clamped = Math.max(0, Math.min(100, percent));
  const dashOffset = arcLength - (clamped / 100) * arcLength;

  return (
    <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-center">
      <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
        {icon}
        <span>{label}</span>
      </div>

      <div className="relative my-2 flex h-28 w-28 items-center justify-center">
        <svg className="h-28 w-28 -rotate-[225deg]" viewBox="0 0 100 100" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            className={trackClass}
          />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            strokeWidth="7"
            strokeLinecap="round"
            stroke={strokeColor}
            strokeDasharray={`${arcLength} ${circumference}`}
            strokeDashoffset={dashOffset}
            style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.16, 1, 0.3, 1)' }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center pt-1">
          <span className="font-mono tabular-nums text-2xl font-semibold text-slate-900 dark:text-white">
            {clamped}%
          </span>
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {statusText}
          </span>
        </div>
      </div>

      <p className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">{detail}</p>
    </div>
  );
}

export function ClimateGauges({
  heatPercent,
  coldPercent,
  rainPercent,
  hasRain,
  feelsLikeC,
  humidityPercent,
  precipitationMm,
}: ClimateGaugesProps) {
  const heatLevel =
    heatPercent >= 70 ? 'Alto' : heatPercent >= 45 ? 'Templado' : 'Bajo';
  const coldLevel =
    coldPercent >= 65 ? 'Fresco' : coldPercent >= 35 ? 'Moderado' : 'Suave';
  const rainLevel = hasRain ? 'Con lluvia' : 'Sin lluvia';

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
      <ArcGauge
        label="Calor"
        percent={heatPercent}
        statusText={heatLevel}
        detail={`Sensación ${feelsLikeC.toFixed(1)}°C`}
        strokeColor="#EA580C"
        trackClass="stroke-slate-100 dark:stroke-slate-800"
        icon={<Flame className="h-3.5 w-3.5 text-orange-600 dark:text-orange-400" aria-hidden="true" />}
      />
      <ArcGauge
        label="Frío"
        percent={coldPercent}
        statusText={coldLevel}
        detail={`Humedad ${humidityPercent}%`}
        strokeColor="#0891B2"
        trackClass="stroke-slate-100 dark:stroke-slate-800"
        icon={<Snowflake className="h-3.5 w-3.5 text-cyan-600 dark:text-cyan-400" aria-hidden="true" />}
      />
      <ArcGauge
        label="Lluvia"
        percent={rainPercent}
        statusText={rainLevel}
        detail={`${precipitationMm.toFixed(1)} mm/h`}
        strokeColor="#2563EB"
        trackClass="stroke-slate-100 dark:stroke-slate-800"
        icon={<CloudRain className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />}
      />
    </div>
  );
}
