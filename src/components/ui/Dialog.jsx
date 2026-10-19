import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

// Modal acessível em cima do <dialog> nativo: foco preso, Esc fecha, fundo escurecido.
export function Dialog({ open, onClose, title, description, children, footer, width = 'max-w-md', labelledBy }) {
  const ref = useRef(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); onClose?.(); }}
      onClick={(e) => { if (e.target === ref.current) onClose?.(); }}
      aria-labelledby={labelledBy}
      className={`m-auto w-[calc(100vw-2rem)] ${width} max-h-[85vh] p-0 rounded-2xl bg-ui-1 text-ui-text border border-ui-line-strong shadow-[0_24px_48px_-16px_oklch(0_0_0/0.8)] backdrop:bg-[oklch(0.1_0.01_255/0.72)] open:flex flex-col overflow-hidden`}
      style={{ animation: open ? 'ui-pop 180ms cubic-bezier(0.22,1,0.36,1)' : undefined }}
    >
      {open && (
        <>
          {title && (
            <header className="flex items-start gap-3 px-5 pt-5 pb-3">
              <div className="flex-1 min-w-0">
                <h2 id={labelledBy} className="text-[15px] font-semibold text-balance">{title}</h2>
                {description && <p className="mt-1 text-[13px] leading-relaxed text-ui-muted text-pretty">{description}</p>}
              </div>
              <button type="button" onClick={onClose} aria-label="Fechar" className="ui-icon-btn ui-icon-btn-sm -mr-1.5 -mt-1">
                <X className="w-4 h-4" />
              </button>
            </header>
          )}
          <div className="flex-1 min-h-0 overflow-y-auto ui-scroll">{children}</div>
          {footer && <footer className="flex justify-end gap-2 px-5 py-4 border-t border-ui-line">{footer}</footer>}
        </>
      )}
    </dialog>
  );
}

const ConfirmContext = createContext(null);

export function useConfirm() {
  const ctx = useContext(ConfirmContext);
  if (!ctx) throw new Error('useConfirm deve ser usado dentro de <ConfirmProvider>');
  return ctx;
}

// `await confirm({ title, description, confirmLabel, danger })` → true/false. Substitui o
// window.confirm (feio, bloqueante e sem contexto) por um diálogo no visual do estúdio.
export function ConfirmProvider({ children }) {
  const [state, setState] = useState(null);
  const resolver = useRef(null);

  const confirm = useCallback((opts) => new Promise((resolve) => {
    resolver.current = resolve;
    setState(opts);
  }), []);

  const close = (result) => {
    resolver.current?.(result);
    resolver.current = null;
    setState(null);
  };

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <Dialog
        open={!!state}
        onClose={() => close(false)}
        title={state?.title}
        description={state?.description}
        labelledBy="confirm-title"
        footer={
          <>
            <button type="button" className="ui-btn ui-btn-ghost" onClick={() => close(false)}>Cancelar</button>
            <button
              type="button"
              autoFocus
              className={`ui-btn ${state?.danger ? 'bg-ui-danger text-ui-accent-ink border-transparent hover:opacity-90' : 'ui-btn-primary'}`}
              onClick={() => close(true)}
            >
              {state?.confirmLabel || 'Continuar'}
            </button>
          </>
        }
      />
    </ConfirmContext.Provider>
  );
}
