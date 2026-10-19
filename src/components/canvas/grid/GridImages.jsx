import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { EMPTY_IMAGE } from '../../../utils/image';
import { HL } from './gridStyle';
import { layoutImages } from './imageLayout';

// Imagens encaixadas na grade menor: cada célula do card tem 4 quadradinhos (2x2, meia célula de
// lado). A faixa das imagens começa numa linha da grade e mostra os quadradinhos; cada imagem ocupa
// um número inteiro deles (no mínimo 2x2 = 1 célula, na proporção da imagem), centralizada na faixa.
// Onde a imagem está, a grade some (fica liso); aumentar o tamanho aumenta a área lisa em volta.

/** Proporção (largura/altura) de cada imagem, lida quando ela carrega */
function useAspects(srcs) {
  const [aspects, setAspects] = useState({});
  const key = srcs.join('\n');
  useEffect(() => {
    let alive = true;
    srcs.forEach((src) => {
      if (!src || aspects[src]) return;
      const img = new Image();
      img.onload = () => { if (alive) setAspects((a) => ({ ...a, [src]: img.naturalWidth / img.naturalHeight || 1 })); };
      img.src = src;
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return srcs.map((s) => aspects[s] || 1);
}

/**
 * Altura máxima das imagens (em quadradinhos) para o corpo caber no card: as linhas livres menos o
 * que já está ocupado (cabeçalho, texto medido...) e a margem da faixa. Nunca menos que 2 (1 célula).
 */
export function useImageBudget(availRows, usedRows, cap, cell) {
  const ref = useRef(null);
  const [measured, setMeasured] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) { setMeasured(0); return; }
    const fit = () => setMeasured(Math.ceil(el.offsetHeight / cell - 0.02));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [cell]);
  const budget = availRows ? (availRows - usedRows - measured) * 2 - 2 : cap;
  return [ref, Math.max(2, Math.min(cap, budget))];
}

/** Linhas da faixa: células inteiras + quadradinhos (meia célula) mais fracos; pontos no estilo "pontos" */
function stripBackground(style, t, cell) {
  if (style === 'none') return {};
  const sub = cell / 2;
  if (style === 'dots') {
    const mark = t.dark ? 'rgba(255,255,255,0.32)' : 'rgba(22,29,38,0.3)';
    const r = Math.max(1.5, cell * 0.025);
    return { backgroundImage: `radial-gradient(circle, ${mark} ${r}px, transparent ${r + 0.6}px)`, backgroundSize: `${sub}px ${sub}px`, backgroundPosition: `${-sub / 2}px ${-sub / 2}px` };
  }
  const line = (c) => `linear-gradient(to right, ${c} ${HL}, transparent ${HL}), linear-gradient(to bottom, ${c} ${HL}, transparent ${HL})`;
  const faint = `color-mix(in srgb, ${t.line} 50%, transparent)`;
  return {
    backgroundImage: `${line(t.line)}, ${line(faint)}`,
    backgroundSize: `${cell}px ${cell}px, ${cell}px ${cell}px, ${sub}px ${sub}px, ${sub}px ${sub}px`,
  };
}

/**
 * @param images   imagens (Base64/URL)
 * @param cols     largura da faixa em células inteiras
 * @param baseSub  altura de cada imagem a 100%, em quadradinhos
 * @param maxSub   altura máxima, em quadradinhos
 * @param scale    tamanho escolhido no painel (1 = 100%)
 * @param align    'center' | 'flex-start' | 'flex-end'
 */
export default function GridImages({ images, t, cell, cols, baseSub, maxSub, scale = 1, align = 'center', gridLines = 'lines', stretch = false }) {
  const sub = cell / 2;
  const aspects = useAspects(images);
  const { items, heightSub } = layoutImages({ aspects, colsSub: cols * 2, baseSub, maxSub, scale, align });

  // Esticada (ao lado do texto), a faixa pode ficar mais alta que as imagens: centraliza em
  // quadradinhos inteiros medindo a altura real (sempre um número inteiro de células)
  const ref = useRef(null);
  const [boxSub, setBoxSub] = useState(heightSub);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setBoxSub(Math.max(heightSub, Math.round(el.offsetHeight / sub)));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [heightSub, sub]);
  const dy = Math.floor((boxSub - heightSub) / 2);

  return (
    <div
      ref={ref}
      className="relative"
      // Sem data-snap: a altura já é de células inteiras (e o GridCard apagaria o minHeight ao medir)
      style={{ width: cols * cell, minHeight: heightSub * sub, alignSelf: stretch ? 'stretch' : undefined, flexShrink: 0, ...stripBackground(gridLines, t, cell) }}
    >
      {items.map((it, i) => (
        <div
          key={i}
          className="absolute flex items-center justify-center"
          style={{
            left: it.x * sub,
            top: (it.y + dy) * sub,
            width: it.w * sub,
            height: it.h * sub,
            backgroundColor: t.panel,
            boxShadow: `inset 0 0 0 ${HL} ${t.line}`,
            padding: Math.round(sub * 0.18),
          }}
        >
          <img src={images[i] || EMPTY_IMAGE} alt="" className="block w-full h-full" style={{ objectFit: 'contain' }} />
        </div>
      ))}
    </div>
  );
}
