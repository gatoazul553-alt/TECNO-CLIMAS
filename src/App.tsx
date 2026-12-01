import { useCallback, useEffect, useMemo, useState } from 'react';
import { AiAssistant } from './components/AiAssistant';
import { Header, type ActiveTab } from './components/Header';
import { LocationTimeStrip, type ThemePreference } from './components/LocationTimeStrip';
import { NotificationDrawer } from './components/NotificationDrawer';
import { SantaAnitaMap } from './components/SantaAnitaMap';
import { SmartCalendar } from './components/SmartCalendar';
import { WeatherOverview } from './components/WeatherOverview';
import type {
  AppNotification,
  CalendarReminder,
  WeatherTelemetry,
} from './types/climate';

const STORAGE_REMINDERS_KEY = 'tecnoclimas_reminders_v1';
const STORAGE_NOTIF_ENABLED_KEY = 'tecnoclimas_notif_enabled_v1';
const STORAGE_NOTIF_LIST_KEY = 'tecnoclimas_notif_list_v1';

function getInitialLimaDaytime(): boolean {
  const hourStr = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    hour: 'numeric',
    hour12: false,
  }).format(new Date());
  const h = Number.parseInt(hourStr, 10);
  return h >= 6 && h < 18;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('panel');
  const [weather, setWeather] = useState<WeatherTelemetry | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [themePreference, setThemePreference] = useState<ThemePreference>('auto');
  const [simulateDisaster, setSimulateDisaster] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [notificationsEnabled, setNotificationsEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_NOTIF_ENABLED_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [notifications, setNotifications] = useState<AppNotification[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_NOTIF_LIST_KEY);
      return raw ? (JSON.parse(raw) as AppNotification[]) : [];
    } catch {
      return [];
    }
  });
  const [toastMessage, setToastMessage] = useState<{ title: string; message: string } | null>(null);

  const [reminders, setReminders] = useState<CalendarReminder[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_REMINDERS_KEY);
      if (raw) return JSON.parse(raw) as CalendarReminder[];
    } catch {
      // ignore
    }
    const todayLima = new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'America/Lima',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    return [
      {
        id: 'default-1',
        title: 'Revisar pronóstico de lluvia antes de salir',
        date: todayLima,
        time: '08:00',
        category: 'clima',
        notifyOnRain: true,
        completed: false,
      },
    ];
  });

  const [assistantInitialPrompt, setAssistantInitialPrompt] = useState<string | null>(null);

  const browserPermission: NotificationPermission | 'unsupported' =
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported';

  // Listen for Google Maps Platform Demo Key quota exceeded events
  useEffect(() => {
    const onQuota = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  // Persist reminders and notifications
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_REMINDERS_KEY, JSON.stringify(reminders));
    } catch {
      // ignore
    }
  }, [reminders]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTIF_ENABLED_KEY, String(notificationsEnabled));
    } catch {
      // ignore
    }
  }, [notificationsEnabled]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_NOTIF_LIST_KEY, JSON.stringify(notifications.slice(0, 30)));
    } catch {
      // ignore
    }
  }, [notifications]);

  const dispatchAppNotification = useCallback(
    (title: string, message: string, severity: AppNotification['severity'] = 'info', forceBrowser = false) => {
      const item: AppNotification = {
        id: `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title,
        message,
        severity,
        timestampIso: new Date().toISOString(),
        read: false,
      };
      setNotifications((prev) => [item, ...prev].slice(0, 30));
      setToastMessage({ title, message });

      if (
        (notificationsEnabled || forceBrowser) &&
        typeof window !== 'undefined' &&
        'Notification' in window &&
        Notification.permission === 'granted'
      ) {
        try {
          new Notification(`Tecno Climas · ${title}`, { body: message });
        } catch {
          // ignore notification error in restricted iframes
        }
      }
    },
    [notificationsEnabled]
  );

  // Auto-hide toast after 4.5s
  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const fetchWeather = useCallback(async () => {
    setLoadingWeather(true);
    setWeatherError(null);
    try {
      const res = await fetch('/api/weather');
      const data = await res.json();
      if (data?.quotaExceeded) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
      if (!res.ok) {
        throw new Error(data?.error || 'Error al obtener datos meteorológicos.');
      }
      setWeather(data as WeatherTelemetry);
    } catch (err) {
      setWeatherError(err instanceof Error ? err.message : 'Error de red.');
    } finally {
      setLoadingWeather(false);
    }
  }, []);

  useEffect(() => {
    fetchWeather();
    const interval = window.setInterval(fetchWeather, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [fetchWeather]);

  // Day/Night theme synchronization
  const effectiveDaytime = useMemo(() => {
    if (themePreference === 'day') return true;
    if (themePreference === 'night') return false;
    return weather ? weather.isDaytime : getInitialLimaDaytime();
  }, [themePreference, weather]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', !effectiveDaytime);
  }, [effectiveDaytime]);

  // Check calendar reminders against Lima time every 30s when notifications are enabled
  useEffect(() => {
    if (!notificationsEnabled) return;
    const checkReminders = () => {
      const nowDate = new Intl.DateTimeFormat('sv-SE', {
        timeZone: 'America/Lima',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).format(new Date());

      const nowTime = new Intl.DateTimeFormat('es-PE', {
        timeZone: 'America/Lima',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date());

      setReminders((prev) => {
        let changed = false;
        const next = prev.map((r) => {
          if (!r.completed && !r.notified && r.date === nowDate && r.time === nowTime) {
            changed = true;
            dispatchAppNotification(
              'Recordatorio de calendario',
              `${r.title} (${r.time} · Santa Anita)`,
              'info'
            );
            return { ...r, notified: true };
          }
          return r;
        });
        return changed ? next : prev;
      });
    };

    checkReminders();
    const id = window.setInterval(checkReminders, 30000);
    return () => window.clearInterval(id);
  }, [notificationsEnabled, dispatchAppNotification]);

  const handleEnableNotifications = async () => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      try {
        await Notification.requestPermission();
      } catch {
        // ignore if blocked by iframe policy
      }
    }
    const nextState = !notificationsEnabled;
    setNotificationsEnabled(nextState);
    if (nextState) {
      dispatchAppNotification(
        'Notificaciones activadas',
        `Recibirás alertas de lluvia, desastres y recordatorios en Santa Anita (${
          weather ? `${weather.temperatureC.toFixed(1)}°C` : 'en línea'
        }).`,
        'info',
        true
      );
    }
  };

  const handleToggleSimulateDisaster = () => {
    const next = !simulateDisaster;
    setSimulateDisaster(next);
    if (next) {
      dispatchAppNotification(
        'Alerta de desastre (Simulación)',
        'Precipitación extrema y protocolo sísmico activo en Santa Anita, Lima.',
        'danger'
      );
    }
  };

  const handleAddReminder = (data: Omit<CalendarReminder, 'id' | 'completed'>) => {
    const created: CalendarReminder = {
      ...data,
      id: `rem-${Date.now()}`,
      completed: false,
    };
    setReminders((prev) => [created, ...prev]);

    if (notificationsEnabled) {
      dispatchAppNotification(
        'Recordatorio programado',
        `${created.title} · ${created.date} a las ${created.time}`,
        'info'
      );
    }
  };

  const handleToggleReminder = (id: string) => {
    setReminders((prev) =>
      prev.map((r) => (r.id === id ? { ...r, completed: !r.completed } : r))
    );
  };

  const handleDeleteReminder = (id: string) => {
    setReminders((prev) => prev.filter((r) => r.id !== id));
  };

  const handleOpenAssistant = (prompt?: string) => {
    if (prompt) setAssistantInitialPrompt(prompt);
    setActiveTab('asistente');
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F7FA] dark:bg-[#090E1A] text-slate-900 dark:text-slate-100 transition-colors duration-200">
      {/* Required Google Maps Platform Demo Key Quota Banner */}
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        notificationsEnabled={notificationsEnabled}
        unreadCount={unreadCount}
        onOpenNotifications={() => setDrawerOpen(true)}
      />

      <LocationTimeStrip
        isDaytime={effectiveDaytime}
        temperatureC={weather?.temperatureC}
        conditionText={weather?.conditionText}
        themePreference={themePreference}
        onChangeThemePreference={setThemePreference}
      />

      <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === 'panel' && (
          <WeatherOverview
            weather={weather}
            loading={loadingWeather}
            error={weatherError}
            effectiveDaytime={effectiveDaytime}
            simulateDisaster={simulateDisaster}
            onToggleSimulateDisaster={handleToggleSimulateDisaster}
            onRefresh={fetchWeather}
            onOpenAssistant={handleOpenAssistant}
            onOpenMap={() => setActiveTab('mapa')}
          />
        )}

        {activeTab === 'mapa' && (
          <SantaAnitaMap weather={weather} simulateDisaster={simulateDisaster} />
        )}

        {activeTab === 'calendario' && (
          <SmartCalendar
            weather={weather}
            reminders={reminders}
            onAddReminder={handleAddReminder}
            onToggleReminder={handleToggleReminder}
            onDeleteReminder={handleDeleteReminder}
            onTriggerTestNotification={(title, body) =>
              dispatchAppNotification(title, body, 'info', true)
            }
          />
        )}

        {activeTab === 'asistente' && (
          <AiAssistant
            weather={weather}
            reminders={reminders}
            initialPrompt={assistantInitialPrompt}
            onConsumeInitialPrompt={() => setAssistantInitialPrompt(null)}
          />
        )}
      </main>

      <footer className="border-t border-slate-200/70 dark:border-slate-800/70 bg-white/60 dark:bg-slate-950/60 py-4 px-4 sm:px-6">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Tecno Climas · Santa Anita, Lima, Perú</span>
          <span>
            Mapas bajo{' '}
            <a
              href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
              target="_blank"
              rel="noopener noreferrer"
              className="underline hover:text-slate-800 dark:hover:text-slate-200"
            >
              Condiciones de Google Maps
            </a>
          </span>
        </div>
      </footer>

      <NotificationDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        notificationsEnabled={notificationsEnabled}
        browserPermission={browserPermission}
        onEnableNotifications={handleEnableNotifications}
        onSendTestMessage={() =>
          dispatchAppNotification(
            'Reporte instantáneo Tecno Climas',
            `Santa Anita ahora: ${
              weather ? `${weather.temperatureC.toFixed(1)}°C, lluvia ${weather.rainPercent}%` : 'Monitoreo activo'
            }.`,
            'info',
            true
          )
        }
        notifications={notifications}
        onMarkAllRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
        }
      />

      {/* In-app transient toast */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3 shadow-lg"
        >
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            {toastMessage.title}
          </p>
          <p className="mt-0.5 text-sm text-slate-800 dark:text-slate-200">
            {toastMessage.message}
          </p>
        </div>
      )}
    </div>
  );
}
