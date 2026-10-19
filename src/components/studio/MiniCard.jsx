import { compositionRect, contentArea, photoRect } from '../../data/compositions';

// Miniatura de um card 12×12 desenhada com as MESMAS funções do card de verdade
// (src/data/compositions.js): o que aparece aqui é o que vai sair no slide.
const N = 12;
const K = 3;

export default function MiniCard({ composition = 'open', photoLayout = null, photoSize = 'third', gridLines = 'lines', className = '' }) {
  const photo = photoLayout ? photoRect(photoLayout, photoSize, N, N) : null;
  const area = contentArea({ cols: N, rows: N, photo, layout: photoLayout, hasBottom: true });
  const avail = area.yMax - area.yMin;
  const top = K <= avail ? area.yMin + Math.floor((avail - K) / 2) : Math.floor((N - K) / 2);
  const panel = compositionRect(composition, area, top, K);
  const textW = Math.max(1, area.cx1 - area.cx0 - 1);
  const grid = [];
  if (gridLines !== 'none') {
    for (let i = 1; i < N; i++) {
      if (gridLines === 'dots' || gridLines === 'cross') {
        for (let j = 1; j < N; j++) grid.push(<circle key={`${i}-${j}`} cx={i} cy={j} r={0.12} className="fill-ui-faint" />);
      } else {
        grid.push(<line key={`v${i}`} x1={i} y1={0} x2={i} y2={N} />, <line key={`h${i}`} x1={0} y1={i} x2={N} y2={i} />);
      }
    }
  }
  return (
    <svg viewBox={`0 0 ${N} ${N}`} className={`block w-full h-auto rounded-[5px] bg-ui-0 ${className}`} aria-hidden="true">
      <g className="stroke-ui-line-strong" strokeWidth={0.06}>{grid}</g>
      {photo && (
        <g>
          <rect x={photo.x} y={photo.y} width={photo.w} height={photo.h} className="fill-ui-accent" opacity={0.35} />
          <path d={`M${photo.x + photo.w * 0.2} ${photo.y + photo.h * 0.75} l${photo.w * 0.25} ${-photo.h * 0.3} l${photo.w * 0.18} ${photo.h * 0.18} l${photo.w * 0.14} ${-photo.h * 0.12} l${photo.w * 0.03} ${photo.h * 0.24}z`} className="fill-ui-accent" opacity={0.7} />
        </g>
      )}
      {panel && <rect x={panel.x} y={panel.y} width={panel.w} height={panel.h} className="fill-ui-3 stroke-ui-line-strong" strokeWidth={0.08} />}
      <rect x={area.cx0 + 0.4} y={top + 0.3} width={textW * 0.8} height={0.7} rx={0.1} className="fill-ui-text" />
      <rect x={area.cx0 + 0.4} y={top + 1.4} width={textW * 0.95} height={0.35} rx={0.1} className="fill-ui-muted" />
      <rect x={area.cx0 + 0.4} y={top + 2.05} width={textW * 0.6} height={0.35} rx={0.1} className="fill-ui-muted" />
    </svg>
  );
}
