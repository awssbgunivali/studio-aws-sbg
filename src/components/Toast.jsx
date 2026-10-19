import { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast deve ser usado dentro de <ToastProvider>');
  return ctx;
}

const ICONS = { success: CheckCircle2, info: Info, error: AlertTriangle };
const TONE = { success: 'text-ui-success', info: 'text-ui-accent', error: 'text-ui-danger' };

// Avisos curtos no topo, logo abaixo da barra (sem cobrir a faixa de slides nem o canvas). `showToast` devolve o
// id, e `updateToast`/`dismissToast` permitem um aviso de progresso ("Exportando 3/8") que muda
// de texto e some quando termina, em vez de empilhar um aviso por etapa.
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const nextId = useRef(0);
  const timers = useRef({});

  const dismissToast = useCallback((id) => {
    clearTimeout(timers.current[id]);
    delete timers.current[id];
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const schedule = useCallback((id, ms) => {
    clearTimeout(timers.current[id]);
    if (ms) timers.current[id] = setTimeout(() => dismissToast(id), ms);
  }, [dismissToast]);

  // type: 'success' | 'info' | 'error'; persist: fica até ser atualizado/fechado (progresso)
  const showToast = useCallback((message, type = 'success', { persist = false } = {}) => {
    const id = nextId.current++;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    schedule(id, persist ? 0 : type === 'error' ? 6000 : 3500);
    return id;
  }, [schedule]);

  // Passar `type` encerra o progresso: o aviso ganha o tipo final e some sozinho
  const updateToast = useCallback((id, message, type) => {
    setToasts((prev) => prev.map((t) => (t.id === id ? { ...t, message, type: type ?? t.type } : t)));
    if (type) schedule(id, type === 'error' ? 6000 : 3500);
  }, [schedule]);

  const value = useMemo(() => ({ showToast, updateToast, dismissToast }), [showToast, updateToast, dismissToast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="fixed top-[4.25rem] left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 pointer-events-none w-[min(92vw,26rem)]"
        style={{ zIndex: 'var(--z-toast)' }}
      >
        {toasts.map((t) => {
          const Icon = ICONS[t.type] || Info;
          return (
            <div
              key={t.id}
              className="pointer-events-auto w-full flex items-center gap-3 pl-3.5 pr-2 py-2 rounded-xl bg-ui-2 border border-ui-line-strong text-ui-text text-[13px] leading-snug shadow-[0_10px_24px_-12px_oklch(0_0_0/0.8)]"
              style={{ animation: 'ui-pop 200ms cubic-bezier(0.22,1,0.36,1)' }}
            >
              <Icon className={`w-4 h-4 flex-shrink-0 ${TONE[t.type] || TONE.info}`} />
              <span className="flex-1 min-w-0 py-0.5">{t.message}</span>
              <button type="button" onClick={() => dismissToast(t.id)} aria-label="Fechar aviso" className="ui-icon-btn ui-icon-btn-sm flex-shrink-0">
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
