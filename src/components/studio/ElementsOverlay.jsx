import { useRef, useState } from 'react';
import { useAppState } from '../../state/AppStateContext';
import { COMPONENTS, clampElement, drawnRect, hasFixedHeight, kindLabel, resizeFromCorner } from '../../data/freeElements';

const CORNERS = [
  ['nw', 'left-0 top-0', 'nwse-resize'],
  ['ne', 'right-0 top-0', 'nesw-resize'],
  ['sw', 'left-0 bottom-0', 'nesw-resize'],
  ['se', 'right-0 bottom-0', 'nwse-resize'],
];

const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

// Camada de edição por cima do card, só no palco (nunca na miniatura nem na exportação): clique para
// selecionar, arraste para mover e puxe um canto para mudar o tamanho. Tudo encaixa na grade, em passos de
// meia célula. Fica no mesmo espaço do card (reduzido pelo zoom), por isso as medidas são em pixels do card.
export default function ElementsOverlay({ scale }) {
  const { elements, elementMetrics: m, selectedElementId, setSelectedElementId, updateElement } = useAppState();
  const drag = useRef(null);
  const [hover, setHover] = useState(null);
  const [live, setLive] = useState(false);
  const px = (n) => n / scale; // espessuras e alças com o mesmo tamanho na tela, em qualquer zoom

  const begin = (e, el, how) => {
    if (e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    // Tira o foco de um campo do painel: senão as setas e o Delete continuam indo para o texto dele
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    setSelectedElementId(el.id);
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: el.id, how, x0: e.clientX, y0: e.clientY, orig: { x: el.x, y: el.y, w: el.w, h: el.h }, last: null };
    setLive(true);
  };

  const move = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = (e.clientX - d.x0) / scale / m.cell;
    const dy = (e.clientY - d.y0) / scale / m.cell;
    const next = d.how === 'move'
      ? clampElement({ ...d.orig, x: d.orig.x + dx, y: d.orig.y + dy }, m)
      : resizeFromCorner(d.orig, d.how, dx, dy, m);
    const key = `${next.x}|${next.y}|${next.w}|${next.h}`;
    if (key === d.last) return; // continua na mesma célula: nada a atualizar
    d.last = key;
    updateElement(d.id, { x: next.x, y: next.y, w: next.w, h: next.h });
  };

  const end = () => { drag.current = null; setLive(false); };

  return (
    <div className="absolute inset-0" style={{ pointerEvents: 'none', zIndex: 30 }}>
      {elements.map((el) => {
        const selected = el.id === selectedElementId;
        const showLabel = selected || (live && drag.current?.id === el.id);
        return (
          <div
            key={el.id}
            data-el-box={el.id}
            role="button"
            tabIndex={-1}
            aria-label={`${kindLabel(el)}: coluna ${fmt(el.x + 1)}, linha ${fmt(el.y + 1)}`}
            onPointerDown={(e) => begin(e, el, 'move')}
            onPointerMove={move}
            onPointerUp={end}
            onPointerCancel={end}
            onPointerEnter={() => setHover(el.id)}
            onPointerLeave={() => setHover((h) => (h === el.id ? null : h))}
            className="absolute"
            style={{
              left: drawnRect(el).x * m.cell,
              top: drawnRect(el).y * m.cell,
              width: el.w * m.cell,
              height: el.h * m.cell,
              pointerEvents: 'auto',
              cursor: 'move',
              touchAction: 'none',
              outline: selected ? `${px(2)}px solid var(--color-ui-accent)` : hover === el.id ? `${px(1.5)}px dashed var(--color-ui-accent)` : 'none',
              outlineOffset: px(1),
            }}
          >
            {selected && CORNERS.filter(([corner]) => !hasFixedHeight(el) || (!COMPONENTS[el.kind]?.fixedW && corner[0] === 'n')).map(([corner, place, cursor]) => (
              <span
                key={corner}
                data-el-box={el.id}
                onPointerDown={(e) => begin(e, el, corner)}
                onPointerMove={move}
                onPointerUp={end}
                onPointerCancel={end}
                className={`absolute ${place}`}
                style={{
                  width: px(11),
                  height: px(11),
                  transform: `translate(${corner.includes('w') ? '-50%' : '50%'}, ${corner.includes('n') ? '-50%' : '50%'})`,
                  background: 'var(--color-ui-1)',
                  border: `${px(2)}px solid var(--color-ui-accent)`,
                  borderRadius: px(2),
                  cursor,
                  touchAction: 'none',
                }}
              />
            ))}
            {showLabel && (
              <span
                className="absolute left-0 whitespace-nowrap rounded font-[family-name:var(--font-ui-mono)] bg-ui-accent text-ui-accent-ink"
                style={{
                  [el.y < 1.5 ? 'top' : 'bottom']: '100%',
                  marginTop: el.y < 1.5 ? px(6) : 0,
                  marginBottom: el.y < 1.5 ? 0 : px(6),
                  fontSize: px(11),
                  padding: `${px(2)}px ${px(6)}px`,
                  lineHeight: 1.2,
                  pointerEvents: 'none',
                }}
              >
                Coluna {fmt(el.x + 1)} · Linha {fmt(el.y + 1)} · {fmt(el.w)}×{fmt(el.h)}
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}
