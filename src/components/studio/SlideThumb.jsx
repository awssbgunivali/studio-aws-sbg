import { memo, useEffect, useRef } from 'react';
import GridCard from '../canvas/grid/GridCard';
import { MODES } from '../../data/modes';

// Miniatura "viva" de um slide: o card de verdade, no tamanho real, reduzido por CSS. Por ser o
// mesmo componente do canvas, a miniatura nunca mente — e o nó registrado aqui é o que a
// exportação captura (ver utils/download.js), sem precisar trocar o slide aberto.
function SlideThumb({ mode, slides, slide, globalSettings, height, register, visibleLines = false }) {
  const ref = useRef(null);
  const { width: W, height: H } = MODES[mode].canvasSize;
  const scale = height / H;

  useEffect(() => {
    register?.(slide.id, ref.current);
    return () => register?.(slide.id, null);
  }, [register, slide.id]);

  return (
    <div className="relative overflow-hidden pointer-events-none" style={{ width: W * scale, height }} aria-hidden="true">
      {/* visibleLines: engrossa as linhas para continuarem visíveis reduzidas (como no palco). Só
          nas prévias: a miniatura da faixa é a que a exportação captura e precisa da linha de 1px. */}
      <div style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left', ...(visibleLines ? { '--hl': `${Math.min(Math.max(1, 1 / scale), 6)}px` } : {}) }}>
        <GridCard mode={mode} slides={slides} slide={slide} globalSettings={globalSettings} exportCardRef={ref} />
      </div>
    </div>
  );
}

export default memo(SlideThumb);
