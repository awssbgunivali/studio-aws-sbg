import { ArrowRight, Bookmark, Hash } from 'lucide-react';
import { MONO, panelStyle } from './gridStyle';

// Contador, hashtags e "Deslize": componentes do card. Cada um preenche a caixa (em células) do elemento livre
// que o posiciona (ver data/freeElements.js, COMPONENTS), com a altura de 1 célula.

/** "01 / 04" em duas células: a atual preenchida, o total em painel */
export function GridCounter({ t, u, hl, onHl, current, total }) {
  const cellStyle = { width: '50%', height: '100%', fontFamily: MONO, fontSize: Math.round(u * 0.3) };
  return (
    <div className="flex w-full h-full">
      <span className="flex items-center justify-center" style={{ ...cellStyle, backgroundColor: hl, color: onHl }}>{current > 0 ? String(current).padStart(2, '0') : '--'}</span>
      <span className="flex items-center justify-center" style={{ ...cellStyle, ...panelStyle(t), color: t.muted, marginLeft: -1 }}>/{String(total).padStart(2, '0')}</span>
    </div>
  );
}

/** Hashtags como o .badge/.eyebrow do site: célula com o ícone de # + texto mono num painel (texto longo vira "…") */
export function GridTags({ t, cell, u, hl, onHl, text }) {
  const tags = (text || '').replace(/#/g, '').trim().split(/\s+/).filter(Boolean).join(' · ');
  if (!tags) return null;
  return (
    <div className="flex items-stretch w-full h-full" style={panelStyle(t)}>
      <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl }}>
        <Hash color={onHl} style={{ width: u * 0.34, height: u * 0.34 }} />
      </span>
      <span className="flex-1 min-w-0 flex items-center justify-center" style={{ padding: `0 ${Math.round(u * 0.2)}px` }}>
        <span className="truncate whitespace-nowrap" style={{ fontFamily: MONO, fontSize: Math.round(u * 0.24), letterSpacing: '0.04em', color: t.fg }}>{tags}</span>
      </span>
    </div>
  );
}

/** "Deslize →" como o botão em bloco (.gbtn) do site: 1 célula de altura, texto mono */
export function GridSwipe({ u, hl, onHl, isBackcover }) {
  const Icon = isBackcover ? Bookmark : ArrowRight;
  return (
    <div
      className="flex items-center justify-center w-full h-full"
      style={{ gap: u * 0.3, padding: `0 ${Math.round(u * 0.2)}px`, backgroundColor: hl, color: onHl, fontFamily: MONO, fontSize: Math.round(u * 0.24), fontWeight: 500, letterSpacing: '0.12em', textTransform: 'uppercase', whiteSpace: 'nowrap', overflow: 'hidden' }}
    >
      {isBackcover ? 'Salvar post' : 'Deslize'}
      <Icon style={{ width: u * 0.3, height: u * 0.3, flexShrink: 0 }} color={onHl} />
    </div>
  );
}
