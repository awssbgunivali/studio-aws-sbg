import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Crop, ImagePlus, Maximize, Minimize, Minus, Plus } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import ExportCard from '../canvas/ExportCard';
import ElementsOverlay from './ElementsOverlay';
import { DEFAULT_SHADE } from '../../data/compositions';
import { readImageFileAsDataURL } from '../../utils/image';

const ZOOM_STEPS = [0.1, 0.15, 0.25, 0.33, 0.5, 0.67, 0.75, 1, 1.25, 1.5, 2];
const PAD = 40;
// Espaço extra embaixo para a barra flutuante nunca cobrir o card
const TOOLBAR_SPACE = 64;

// Palco central: o card no tamanho real reduzido para caber ("Ajustar") ou num zoom fixo com
// rolagem, navegação entre slides, guia de corte do perfil do Instagram e tela cheia (para
// projetar a Tela de Espera direto do navegador). O `ref` expõe zoomIn/zoomOut/fit/fullscreen
// para os atalhos de teclado.
const CanvasStage = forwardRef(function CanvasStage(_, ref) {
  const { mode, slides, currentSlideIndex, setCurrentSlideIndex, currentSlide, updateSlideFields, setSelectedElementId } = useAppState();
  const { width: W, height: H } = MODES[mode].canvasSize;
  const isPost = mode === 'event' || mode === 'content';
  const stageRef = useRef(null);
  const rootRef = useRef(null);
  const [fit, setFit] = useState(0.3);
  const [zoom, setZoom] = useState('fit');
  const [fullscreen, setFullscreen] = useState(false);
  const [cropGuide, setCropGuide] = useState(false);
  const [dropping, setDropping] = useState(false);
  const canDrop = currentSlide?.type !== 'certificate';

  // Arrastar uma foto do computador para o palco = foto do slide atual
  const dropProps = canDrop ? {
    onDragOver: (e) => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); setDropping(true); } },
    onDragLeave: (e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropping(false); },
    onDrop: async (e) => {
      e.preventDefault();
      setDropping(false);
      const file = [...e.dataTransfer.files].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      const photo = await readImageFileAsDataURL(file, { maxDimension: 2200 });
      const layout = currentSlide.photo ? currentSlide.photoLayout || 'full' : mode === 'presentation' ? 'right' : 'full';
      updateSlideFields(currentSlide.photo ? { photo } : { photo, photoLayout: layout, photoShade: DEFAULT_SHADE[layout], photoX: 50, photoY: 50, photoZoom: 100 });
    },
  } : {};

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const recalc = () => {
      const pad = fullscreen ? 0 : PAD;
      const next = Math.min((el.clientWidth - pad * 2) / W, (el.clientHeight - pad * 2 - (fullscreen ? 0 : TOOLBAR_SPACE)) / H, 1);
      setFit(next > 0 ? next : 0.1);
    };
    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, [W, H, fullscreen]);

  useEffect(() => {
    const onChange = () => setFullscreen(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const scale = zoom === 'fit' || fullscreen ? fit : zoom;

  const stepZoom = (dir) => {
    const current = zoom === 'fit' ? fit : zoom;
    const next = dir > 0 ? ZOOM_STEPS.find((z) => z > current + 0.001) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.001);
    if (next) setZoom(next);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await rootRef.current?.requestFullscreen();
    } catch { /* navegador sem permissão para tela cheia */ }
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => stepZoom(1),
    zoomOut: () => stepZoom(-1),
    fit: () => setZoom('fit'),
    toggleFullscreen,
  }));

  const go = (d) => setCurrentSlideIndex((i) => Math.min(Math.max(i + d, 0), slides.length - 1));

  // Instagram mostra os posts 4:5 cortados em 3:4 na grade do perfil: marca as laterais que somem
  const cropSide = ((W - (H * 3) / 4) / 2) * scale;

  return (
    <div ref={rootRef} {...dropProps} className={`relative flex-1 min-w-0 min-h-0 flex flex-col ${fullscreen ? 'bg-black' : 'bg-ui-0'}`}>
      {dropping && (
        <div className="absolute inset-3 z-[var(--z-popover)] pointer-events-none rounded-2xl border-2 border-dashed border-ui-accent bg-ui-accent-soft flex items-center justify-center">
          <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-ui-1 text-[13px] font-semibold shadow-lg"><ImagePlus className="w-4 h-4 text-ui-accent" /> Solte para usar como foto deste slide</span>
        </div>
      )}
      <div ref={stageRef} className="flex-1 min-h-0 overflow-auto ui-scroll flex" onPointerDown={(e) => { if (!e.target.closest('[data-el-box]')) setSelectedElementId(null); }} onDoubleClick={(e) => { if (e.target === e.currentTarget) setZoom('fit'); }}>
        {/* margin:auto (e não place-items) para o card continuar rolável quando o zoom passa da tela */}
        <div className="m-auto" style={{ padding: fullscreen ? 0 : `${PAD}px ${PAD}px ${PAD + TOOLBAR_SPACE}px` }}>
          <div
            className="relative"
            style={{
              width: W * scale,
              height: H * scale,
              boxShadow: fullscreen ? 'none' : '0 0 0 1px oklch(1 0 0 / 0.06), 0 18px 40px -18px oklch(0 0 0 / 0.9)',
            }}
          >
            {/* --hl: linhas da grade com 1px NA TELA em qualquer zoom (ver HL em grid/gridStyle.js) */}
            <div
              style={{ width: W, height: H, transform: `scale(${scale})`, transformOrigin: 'top left', '--hl': `${Math.min(Math.max(1, 1 / scale), 6)}px` }}
              onPointerDown={(e) => { if (!e.target.closest('[data-el-box]')) setSelectedElementId(null); }}
            >
              <ExportCard />
              {!fullscreen && <ElementsOverlay scale={scale} />}
            </div>
            {cropGuide && isPost && !fullscreen && cropSide > 0 && (
              <div className="absolute inset-0 pointer-events-none" aria-hidden="true">
                <div className="absolute inset-y-0 left-0 bg-black/55 border-r border-dashed border-white/70" style={{ width: cropSide }} />
                <div className="absolute inset-y-0 right-0 bg-black/55 border-l border-dashed border-white/70" style={{ width: cropSide }} />
                <span className="absolute top-2 left-1/2 -translate-x-1/2 px-2 py-1 rounded-md bg-black/75 text-white text-[11px] font-medium whitespace-nowrap">
                  Área visível na grade do perfil (3:4)
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Barra flutuante do palco */}
      <div
        className={`absolute bottom-4 left-1/2 -translate-x-1/2 flex items-center gap-1 p-1 rounded-xl border border-ui-line-strong bg-ui-1/95 shadow-[0_8px_20px_-10px_oklch(0_0_0/0.8)] ${
          fullscreen ? 'opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity' : ''
        }`}
        style={{ zIndex: 'var(--z-sticky)' }}
      >
        {slides.length > 1 && (
          <>
            <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => go(-1)} disabled={currentSlideIndex === 0} aria-label="Slide anterior" title="Slide anterior (←)">
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-1 text-xs tabular-nums text-ui-muted font-[family-name:var(--font-ui-mono)] min-w-[3.25rem] text-center" aria-live="polite">
              {currentSlideIndex + 1} / {slides.length}
            </span>
            <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => go(1)} disabled={currentSlideIndex === slides.length - 1} aria-label="Próximo slide" title="Próximo slide (→)">
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="w-px h-5 bg-ui-line mx-1" />
          </>
        )}
        {!fullscreen && (
          <>
            <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => stepZoom(-1)} aria-label="Diminuir zoom" title="Diminuir zoom (−)">
              <Minus className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom('fit')}
              title="Ajustar à tela (0)"
              className="h-[1.875rem] px-2 rounded-md text-xs tabular-nums font-[family-name:var(--font-ui-mono)] text-ui-muted hover:bg-ui-2 hover:text-ui-text min-w-[3.5rem]"
            >
              {zoom === 'fit' ? 'Ajustar' : `${Math.round(scale * 100)}%`}
            </button>
            <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => stepZoom(1)} aria-label="Aumentar zoom" title="Aumentar zoom (+)">
              <Plus className="w-4 h-4" />
            </button>
            <span className="w-px h-5 bg-ui-line mx-1" />
            {isPost && (
              <button
                type="button"
                className="ui-icon-btn ui-icon-btn-sm"
                aria-pressed={cropGuide}
                onClick={() => setCropGuide((v) => !v)}
                aria-label="Guia de corte do perfil"
                title="Mostrar o que aparece na grade do perfil do Instagram (3:4)"
              >
                <Crop className="w-4 h-4" />
              </button>
            )}
          </>
        )}
        <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={toggleFullscreen} aria-label={fullscreen ? 'Sair da tela cheia' : 'Tela cheia'} title={fullscreen ? 'Sair da tela cheia (F)' : 'Tela cheia, para projetar (F)'}>
          {fullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
        </button>
      </div>
    </div>
  );
});

export default CanvasStage;
