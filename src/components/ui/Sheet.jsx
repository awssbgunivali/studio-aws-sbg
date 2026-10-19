import { X } from 'lucide-react';

// Painel como "gaveta" de baixo nas telas menores (no desktop os painéis ficam fixos nas laterais)
export default function Sheet({ title, onClose, children }) {
  return (
    <div className="fixed inset-0 flex flex-col justify-end" style={{ zIndex: 'var(--z-sheet)' }}>
      <button type="button" aria-label="Fechar painel" className="absolute inset-0 bg-[oklch(0.1_0.01_255/0.6)]" style={{ animation: 'ui-fade 160ms' }} onClick={onClose} />
      <div role="dialog" aria-label={title} className="relative max-h-[78vh] flex flex-col rounded-t-2xl bg-ui-1 border-t border-ui-line-strong" style={{ animation: 'ui-toast-in 220ms cubic-bezier(0.22,1,0.36,1)' }}>
        <div className="flex items-center justify-between px-4 py-2 border-b border-ui-line">
          <span className="text-[13px] font-semibold">{title}</span>
          <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={onClose} aria-label="Fechar"><X className="w-4 h-4" /></button>
        </div>
        <div className="overflow-y-auto ui-scroll">{children}</div>
      </div>
    </div>
  );
}
