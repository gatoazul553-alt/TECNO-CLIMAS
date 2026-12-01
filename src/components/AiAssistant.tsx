import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { AssistantMessage, CalendarReminder, WeatherTelemetry } from '../types/climate';

const ASSISTANT_AVATAR = '/src/assets/images/assistant_avatar_1796123530364.jpg';

interface AiAssistantProps {
  weather: WeatherTelemetry | null;
  reminders: CalendarReminder[];
  initialPrompt?: string | null;
  onConsumeInitialPrompt: () => void;
}

const QUICK_PROMPTS = [
  '¿Qué ropa me recomiendas usar hoy en Santa Anita?',
  '¿Habrá lluvia o calor fuerte en las próximas horas?',
  '¿Qué precauciones tomo ante un sismo o alerta?',
  '¿Qué lugares techados recomiendas visitar hoy?',
];

export function AiAssistant({
  weather,
  reminders,
  initialPrompt,
  onConsumeInitialPrompt,
}: AiAssistantProps) {
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome-msg',
      role: 'assistant',
      content:
        'Hola, soy el asistente inteligente de Tecno Climas. Puedo responder cualquier consulta sobre el clima en Santa Anita, alertas de desastre, qué vestir hoy, rutas o cualquier otro tema.',
      timestampIso: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [avatarError, setAvatarError] = useState(false);
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || sending) return;

    const userMsg: AssistantMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestampIso: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setSending(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          history: nextHistory.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          weatherContext: weather,
          reminders,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'Error al consultar el asistente IA.');
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `ai-${Date.now()}`,
          role: 'assistant',
          content: data.reply,
          timestampIso: new Date().toISOString(),
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content:
            err instanceof Error
              ? err.message
              : 'No se pudo procesar tu consulta. Intenta nuevamente.',
          timestampIso: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  useEffect(() => {
    if (initialPrompt) {
      sendMessage(initialPrompt);
      onConsumeInitialPrompt();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, sending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage(input);
  };

  return (
    <div className="mx-auto max-w-4xl rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col h-[580px]">
      {/* Assistant Header */}
      <div className="flex items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 px-5 py-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-800 shrink-0">
            {!avatarError ? (
              <img
                src={ASSISTANT_AVATAR}
                alt="Emblema de Tecno Climas IA"
                referrerPolicy="no-referrer"
                onError={() => setAvatarError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-blue-600 text-xs font-bold text-white">
                IA
              </div>
            )}
          </div>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Asistente Tecno Climas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Conectado a Santa Anita, Lima · Respuestas abiertas y alertas
            </p>
          </div>
        </div>
      </div>

      {/* Quick Prompts Bar */}
      <div className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-5 py-2.5 flex items-center gap-2 overflow-x-auto">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={sending}
            onClick={() => sendMessage(q)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-blue-500 hover:text-blue-600 dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-5 space-y-4">
        {messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <div
              key={msg.id}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  isUser
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 text-slate-800 dark:text-slate-200'
                }`}
              >
                {msg.content}
              </div>
            </div>
          );
        })}

        {sending && (
          <div className="flex justify-start">
            <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70 px-4 py-3 text-xs text-slate-500 dark:text-slate-400">
              Analizando consulta...
            </div>
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={handleSubmit}
        className="border-t border-slate-100 dark:border-slate-800 p-4 flex items-center gap-3 bg-white dark:bg-slate-900"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Pregunta cualquier cosa sobre el clima, Santa Anita o el tema que necesites..."
          className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 px-4 py-2.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-blue-600 focus:outline-none"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          aria-label="Enviar consulta"
          className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span>Enviar</span>
        </button>
      </form>
    </div>
  );
}
