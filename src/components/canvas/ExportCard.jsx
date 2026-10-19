import { useAppState } from '../../state/AppStateContext';
import GridCard from './grid/GridCard';

// O card exportável, no tamanho do modo atual (ver MODES[mode].canvasSize). O app tem um único
// design — a grade do kit AWS Builder Center / site do AWS Student Builder Groups — desenhado pelo
// GridCard (components/canvas/grid/). `exportCardRef` (do contexto) é o nó capturado pelo
// html-to-image.
export default function ExportCard() {
  const { mode, slides, currentSlide: slide, globalSettings, exportCardRef } = useAppState();
  if (!slide) return null;
  return <GridCard mode={mode} slides={slides} slide={slide} globalSettings={globalSettings} exportCardRef={exportCardRef} />;
}
