import { useEffect, useState } from 'react';
import { MapPin, Moon, Sun } from 'lucide-react';

export type ThemePreference = 'auto' | 'day' | 'night';

interface LocationTimeStripProps {
  isDaytime: boolean;
  temperatureC?: number;
  conditionText?: string;
  themePreference: ThemePreference;
  onChangeThemePreference: (pref: ThemePreference) => void;
}

export function LocationTimeStrip({
  isDaytime,
  temperatureC,
  conditionText,
  themePreference,
  onChangeThemePreference,
}: LocationTimeStripProps) {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const limaTime = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(now);

  const limaDate = new Intl.DateTimeFormat('es-PE', {
    timeZone: 'America/Lima',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(now);

  return (
    <div className="border-b border-slate-200/70 dark:border-slate-800/70 bg-slate-50/80 dark:bg-slate-900/60">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2.5">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white">
            <MapPin className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            Santa Anita, Lima
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="font-mono tabular-nums font-medium text-slate-800 dark:text-slate-200">
            {limaTime}
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="capitalize text-slate-500 dark:text-slate-400">{limaDate}</span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            {isDaytime ? (
              <Sun className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-indigo-400 shrink-0" aria-hidden="true" />
            )}
            <span>{isDaytime ? 'De día' : 'De noche'}</span>
          </span>
          {typeof temperatureC === 'number' && (
            <>
              <span aria-hidden="true" className="hidden sm:inline text-slate-300 dark:text-slate-700">·</span>
              <span className="hidden sm:inline font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                {temperatureC.toFixed(1)}°C
              </span>
            </>
          )}
          {conditionText && (
            <>
              <span aria-hidden="true" className="hidden lg:inline text-slate-300 dark:text-slate-700">·</span>
              <span className="hidden lg:inline text-slate-500 dark:text-slate-400">{conditionText}</span>
            </>
          )}
        </div>

        {/* Interactive Day/Night Atmosphere Selector */}
        <div
          role="group"
          aria-label="Modo día o noche"
          className="inline-flex items-center gap-1 rounded-lg bg-slate-200/70 dark:bg-slate-800 p-0.5"
        >
          {(
            [
              { id: 'auto', label: 'Auto' },
              { id: 'day', label: 'Día' },
              { id: 'night', label: 'Noche' },
            ] as const
          ).map((opt) => {
            const active = themePreference === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => onChangeThemePreference(opt.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
