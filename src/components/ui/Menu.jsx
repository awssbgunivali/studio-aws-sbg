import { useEffect, useRef, useState } from 'react';

// Menu suspenso: botão + lista, fecha no clique fora e no Esc. `renderTrigger` recebe
// { open, toggle, props } para o chamador desenhar o botão que quiser; `align`/`side` posicionam
// a lista (o contêiner não pode ter overflow escondido — por isso os menus ficam nas barras).
export default function Menu({ renderTrigger, children, align = 'left', side = 'bottom', className = '', menuClassName = '' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pos = [
    align === 'right' ? 'right-0' : 'left-0',
    side === 'top' ? 'bottom-full mb-2' : 'top-full mt-2',
  ].join(' ');

  return (
    <div ref={ref} className={`relative ${className}`}>
      {renderTrigger({ open, toggle: () => setOpen((v) => !v), props: { 'aria-haspopup': 'menu', 'aria-expanded': open } })}
      {open && (
        <div role="menu" className={`ui-menu ${pos} ${menuClassName}`} onClick={(e) => { if (e.target.closest('[data-close-menu]')) setOpen(false); }}>
          {typeof children === 'function' ? children({ close: () => setOpen(false) }) : children}
        </div>
      )}
    </div>
  );
}
