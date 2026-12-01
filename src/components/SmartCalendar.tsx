import { useMemo, useState } from 'react';
import {
  BellRing,
  Calendar as CalendarIcon,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudRain,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CalendarReminder, WeatherTelemetry } from '../types/climate';

interface SmartCalendarProps {
  weather: WeatherTelemetry | null;
  reminders: CalendarReminder[];
  onAddReminder: (reminder: Omit<CalendarReminder, 'id' | 'completed'>) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onTriggerTestNotification: (title: string, body: string) => void;
}

const WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];

function toIsoDate(year: number, monthZeroBased: number, day: number): string {
  return `${year}-${String(monthZeroBased + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function SmartCalendar({
  weather,
  reminders,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onTriggerTestNotification,
}: SmartCalendarProps) {
  const todayIso = useMemo(() => {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }, []);

  const [viewDate, setViewDate] = useState(() => {
    const [y, m] = todayIso.split('-').map(Number);
    return { year: y, month: m - 1 };
  });
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const [title, setTitle] = useState('');
  const [time, setTime] = useState('09:00');
  const [category, setCategory] = useState<CalendarReminder['category']>('clima');
  const [notifyOnRain, setNotifyOnRain] = useState(true);

  const dailyWeatherByDate = useMemo(() => {
    const lookup: Record<string, { maxTempC: number; minTempC: number; rainPercent: number; conditionText: string }> = {};
    for (const d of weather?.daily ?? []) {
      lookup[d.dateIso] = d;
    }
    return lookup;
  }, [weather?.daily]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewDate.year, viewDate.month, 1);
    const daysInMonth = new Date(viewDate.year, viewDate.month + 1, 0).getDate();
    // Monday = 0 ... Sunday = 6
    const startOffset = (firstDay.getDay() + 6) % 7;

    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < startOffset; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({ day: d, iso: toIsoDate(viewDate.year, viewDate.month, d) });
    }
    return cells;
  }, [viewDate]);

  const monthTitle = useMemo(() => {
    return new Intl.DateTimeFormat('es-PE', { month: 'long', year: 'numeric' }).format(
      new Date(viewDate.year, viewDate.month, 15)
    );
  }, [viewDate]);

  const selectedDayWeather = dailyWeatherByDate[selectedDate];
  const selectedDayReminders = reminders.filter((r) => r.date === selectedDate);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) return;
    onAddReminder({
      title: trimmed,
      date: selectedDate,
      time,
      category,
      notifyOnRain,
    });
    setTitle('');
  };

  const prevMonth = () => {
    setViewDate((prev) =>
      prev.month === 0 ? { year: prev.year - 1, month: 11 } : { year: prev.year, month: prev.month - 1 }
    );
  };

  const nextMonth = () => {
    setViewDate((prev) =>
      prev.month === 11 ? { year: prev.year + 1, month: 0 } : { year: prev.year, month: prev.month + 1 }
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: Interactive Monthly Grid with Weather Outlook */}
      <section className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
        <div className="flex items-center justify-between gap-4 mb-5">
          <div>
            <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-white capitalize">
              {monthTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Calendario inteligente · Santa Anita, Lima
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prevMonth}
              aria-label="Mes anterior"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={nextMonth}
              aria-label="Mes siguiente"
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.day || !cell.iso) {
              return <div key={`empty-${idx}`} className="h-16 sm:h-20" />;
            }
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayIso;
            const dayForecast = dailyWeatherByDate[cell.iso];
            const dayReminders = reminders.filter((r) => r.date === cell.iso);

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => setSelectedDate(cell.iso!)}
                className={`relative flex h-16 sm:h-20 flex-col items-start justify-between rounded-xl border p-2 text-left transition-colors ${
                  isSelected
                    ? 'border-blue-600 bg-blue-50/70 dark:border-blue-400 dark:bg-blue-950/35'
                    : isToday
                    ? 'border-slate-400 dark:border-slate-600 bg-slate-50 dark:bg-slate-800/50'
                    : 'border-slate-100 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`font-mono tabular-nums text-xs font-semibold ${
                      isSelected
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-slate-900 dark:text-slate-100'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {dayReminders.length > 0 && (
                    <span className="font-mono tabular-nums text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                      {dayReminders.length} rec.
                    </span>
                  )}
                </div>

                {dayForecast && (
                  <div className="w-full space-y-0.5">
                    <span className="block font-mono tabular-nums text-[10px] text-slate-600 dark:text-slate-300">
                      {Math.round(dayForecast.maxTempC)}° / {Math.round(dayForecast.minTempC)}°
                    </span>
                    <span className="block font-mono tabular-nums text-[10px] text-blue-600 dark:text-blue-400">
                      {dayForecast.rainPercent}% ll.
                    </span>
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Right: Add Reminder & Day Schedule */}
      <section className="lg:col-span-5 space-y-5">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                Agregar recordatorio
              </h3>
              <p className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                Fecha seleccionada: {selectedDate}
              </p>
            </div>
            {selectedDayWeather && (
              <div className="text-right text-xs">
                <p className="font-semibold text-slate-800 dark:text-slate-200">
                  {selectedDayWeather.conditionText}
                </p>
                <p className="font-mono tabular-nums text-blue-600 dark:text-blue-400">
                  Lluvia {selectedDayWeather.rainPercent}%
                </p>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
            <div>
              <label
                htmlFor="reminder-title"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Recordatorio
              </label>
              <input
                id="reminder-title"
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Llevar paraguas o revisar ruta en Santa Anita"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="reminder-time"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Hora
                </label>
                <input
                  id="reminder-time"
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 font-mono text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reminder-category"
                  className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
                >
                  Categoría
                </label>
                <select
                  id="reminder-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CalendarReminder['category'])}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white focus:border-blue-600 focus:outline-none"
                >
                  <option value="clima">Clima</option>
                  <option value="personal">Personal</option>
                  <option value="trabajo">Trabajo</option>
                  <option value="urgente">Urgente</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={notifyOnRain}
                onChange={(e) => setNotifyOnRain(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
              />
              <CloudRain className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Alertarme si aumenta la probabilidad de lluvia ese día</span>
            </label>

            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Guardar en calendario
            </button>
          </form>
        </div>

        {/* Reminders List for Selected Date */}
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              Recordatorios del {selectedDate}
            </h3>
            <span className="font-mono tabular-nums text-xs text-slate-500">
              {selectedDayReminders.length}
            </span>
          </div>

          {selectedDayReminders.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              No hay recordatorios para esta fecha. Agrega uno arriba para recibir avisos inteligentes.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {selectedDayReminders.map((item) => (
                <div key={item.id} className="py-3 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onToggleReminder(item.id)}
                    className="flex items-start gap-2.5 text-left min-w-0"
                  >
                    <span
                      className={`mt-0.5 flex h-4 w-4 items-center justify-center rounded border shrink-0 ${
                        item.completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 dark:border-slate-600'
                      }`}
                    >
                      {item.completed && <Check className="h-3 w-3" aria-hidden="true" />}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          item.completed
                            ? 'line-through text-slate-400 dark:text-slate-500'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {item.time} · {item.category}
                        {item.notifyOnRain ? ' · Aviso lluvia' : ''}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onTriggerTestNotification(
                          `Recordatorio: ${item.title}`,
                          `Programado para ${item.date} a las ${item.time} en Santa Anita.`
                        )
                      }
                      title="Enviar aviso ahora"
                      aria-label="Enviar aviso ahora"
                      className="rounded p-1.5 text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                    >
                      <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(item.id)}
                      title="Eliminar recordatorio"
                      aria-label="Eliminar recordatorio"
                      className="rounded p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
