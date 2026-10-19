import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Mini sistema de grade do site do AWS Student Builder Groups (site-aws-sbg/src/components/grid), para a tela inicial do Studio:
// colunas de células quadradas (24 / 16 / 8 conforme a largura), blocos posicionados por coluna e tamanho em cada
// tamanho de tela ([celular, tablet, computador]) e alturas arredondadas para células inteiras.

const r3 = (v) => (Array.isArray(v) ? v : [v, v, v]);

/** Mede a largura do contêiner (sem a barra de rolagem) e define --k-cols / --k-cell nele */
export function useKitGrid() {
  const ref = useRef(null);
  const [cell, setCell] = useState(64);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const update = () => {
      const w = el.clientWidth;
      const cols = w >= 1280 ? 24 : w >= 768 ? 16 : 8;
      const c = w / cols;
      el.style.setProperty('--k-cols', String(cols));
      el.style.setProperty('--k-cell', `${c}px`);
      setCell((prev) => (Math.abs(prev - c) < 0.01 ? prev : c));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, cell];
}

/** Altura (e, com `width`, largura) do conteúdo arredondada para células inteiras */
export function useSnap(cell, { width = false } = {}) {
  const ref = useRef(null);
  const [size, setSize] = useState({ w: undefined, h: undefined });
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const snap = (v) => Math.max(1, Math.ceil((v - 0.5) / cell)) * cell;
    const update = () => setSize({ w: width ? snap(el.offsetWidth) : undefined, h: snap(el.offsetHeight) });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cell, width]);
  return [ref, size];
}

/** Bloco da grade: `c` coluna inicial (1 = primeira), `s` colunas, `rows` altura mínima em células, `show` por tamanho */
export function KCell({ c, s, rows, show = true, panel = false, className = '', style, children, as: Tag = 'div', ...rest }) {
  const [cs, cm, cl] = r3(c);
  const [ss, sm, sl] = r3(s);
  const [ds, dm, dl] = r3(show);
  const vars = {
    '--c-sm': cs, '--c-md': cm, '--c-lg': cl,
    '--s-sm': ss, '--s-md': sm, '--s-lg': sl,
    '--d-sm': ds ? 'block' : 'none', '--d-md': dm ? 'block' : 'none', '--d-lg': dl ? 'block' : 'none',
    ...(rows ? { '--rows': rows } : {}),
  };
  return (
    <Tag className={`kc ${panel ? 'kpanel' : ''} ${className}`} data-rows={rows ? '' : undefined} style={{ ...vars, ...style }} {...rest}>
      {children}
    </Tag>
  );
}

/** Linha vazia de largura total */
export const KSpacer = ({ rows = 1 }) => <KCell c={1} s={[8, 16, 24]} rows={rows} />;

/**
 * Texto sobre a grade, como os títulos do site: um painel liso do tamanho do texto (largura e altura em células
 * inteiras), com o texto centralizado na vertical. `s` é o máximo de colunas.
 */
export function KText({ c, s, cell, className = '', children, roomy = false }) {
  const [ref, size] = useSnap(cell, { width: true });
  const h = size.h === undefined ? undefined : size.h + (roomy ? cell : 0);
  return (
    <KCell c={c} s={s} style={{ minHeight: h }}>
      <div className="kpanel max-w-full flex flex-col justify-center" style={{ width: size.w, height: h }}>
        {/* Largura natural do texto (até as colunas do bloco), medida sem depender da largura do painel: senão,
            se a fonte carregar depois da primeira medida, o painel estreito faria o texto quebrar e "travar" pequeno */}
        <div ref={ref} className={`px-[calc(var(--k-cell)*0.3)] ${className}`} style={{ width: 'max-content', maxWidth: 'calc(var(--k-cell) * var(--s))' }}>{children}</div>
      </div>
    </KCell>
  );
}

/** Menu suspenso no estilo do site (lista em células); fecha no clique fora e no Esc */
export function useDropdown() {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const onDoc = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  return { ref, open, setOpen, toggle: () => setOpen((v) => !v) };
}
