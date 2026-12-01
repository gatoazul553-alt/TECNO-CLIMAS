import { Bell, BellRing, CheckCheck, Send, X } from 'lucide-react';
import type { AppNotification } from '../types/climate';

interface NotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  notificationsEnabled: boolean;
  browserPermission: NotificationPermission | 'unsupported';
  onEnableNotifications: () => Promise<void>;
  onSendTestMessage: () => void;
  notifications: AppNotification[];
  onMarkAllRead: () => void;
}

export function NotificationDrawer({
  open,
  onClose,
  notificationsEnabled,
  browserPermission,
  onEnableNotifications,
  onSendTestMessage,
  notifications,
  onMarkAllRead,
}: NotificationDrawerProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-label="Centro de notificaciones"
        className="flex h-full w-full max-w-md flex-col bg-white dark:bg-slate-900 border-l border-slate-200 dark:border-slate-800 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2.5">
            {notificationsEnabled ? (
              <BellRing className="h-5 w-5 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            ) : (
              <Bell className="h-5 w-5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
            )}
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
              Notificaciones y alertas
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de notificaciones"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Subscription Controls */}
        <div className="border-b border-slate-100 dark:border-slate-800 p-5 space-y-3 bg-slate-50/70 dark:bg-slate-950/40">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Mensajes y avisos automáticos
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {notificationsEnabled
                  ? 'Activo para alertas de desastre, lluvia y calendario.'
                  : 'Actívalo para recibir avisos en tiempo real.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onEnableNotifications}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                notificationsEnabled
                  ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                  : 'bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {notificationsEnabled ? 'Activadas' : 'Activar ahora'}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Estado del navegador:{' '}
              {browserPermission === 'granted'
                ? 'Permitido'
                : browserPermission === 'denied'
                ? 'Bloqueado en navegador (avisos internos activos)'
                : browserPermission === 'unsupported'
                ? 'Solo avisos internos'
                : 'Pendiente'}
            </span>
            <button
              type="button"
              onClick={onSendTestMessage}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Enviar mensaje de prueba
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100 dark:border-slate-800">
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Mensajes recientes ({notifications.length})
          </span>
          {notifications.length > 0 && (
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
            >
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Marcar leídos
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No tienes mensajes aún. Activa las alertas o envía una prueba para ver cómo llegan.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 space-y-1 ${
                  !n.read ? 'bg-blue-50/40 dark:bg-blue-950/20' : ''
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`text-xs font-semibold ${
                      n.severity === 'danger'
                        ? 'text-red-600 dark:text-red-400'
                        : n.severity === 'warning'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-blue-600 dark:text-blue-400'
                    }`}
                  >
                    {n.title}
                  </span>
                  <span className="font-mono tabular-nums text-[11px] text-slate-400">
                    {new Intl.DateTimeFormat('es-PE', {
                      timeZone: 'America/Lima',
                      hour: '2-digit',
                      minute: '2-digit',
                    }).format(new Date(n.timestampIso))}
                  </span>
                </div>
                <p className="text-sm text-slate-700 dark:text-slate-300">{n.message}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
