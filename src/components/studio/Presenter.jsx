import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, NotebookText, X } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import SlideThumb from './SlideThumb';

const fmtTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

// Modo Apresentar: slides em tela cheia com o próprio card (sem exportar nada). Teclado:
// → / Espaço / PageDown avançam, ← / PageUp voltam, Home/End, N mostra as notas do
// apresentador, B deixa a tela preta, Esc sai. Clique no slide também avança.
export default function Presenter({ onClose }) {
  const { mode, slides, currentSlideIndex, setCurrentSlideIndex, globalSettings } = useAppState();
  const rootRef = useRef(null);
  const [index, setIndex] = useState(currentSlideIndex);
  const [notes, setNotes] = useState(false);
  const [black, setBlack] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [viewport, setViewport] = useState({ w: window.innerWidth, h: window.innerHeight });
  const { width: W, height: H } = MODES[mode].canvasSize;

  const close = useCallback(() => {
    setCurrentSlideIndex(index);
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    onClose();
  }, [index, onClose, setCurrentSlideIndex]);

  const go = useCallback((d) => { setBlack(false); setIndex((i) => Math.min(Math.max(i + d, 0), slides.length - 1)); }, [slides.length]);

  useEffect(() => {
    rootRef.current?.requestFullscreen?.().catch(() => {});
    const onResize = () => setViewport({ w: window.innerWidth, h: window.innerHeight });
    const onFs = () => { if (!document.fullscreenElement) close(); };
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFs);
    return () => { clearInterval(timer); window.removeEventListener('resize', onResize); document.removeEventListener('fullscreenchange', onFs); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const k = e.key;
      if (['ArrowRight', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); go(1); }
      else if (['ArrowLeft', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); go(-1); }
      else if (k === 'Home') { e.preventDefault(); setIndex(0); }
      else if (k === 'End') { e.preventDefault(); setIndex(slides.length - 1); }
      else if (k === 'n' || k === 'N') setNotes((v) => !v);
      else if (k === 'b' || k === 'B' || k === '.') setBlack((v) => !v);
      else if (k === 'Escape') { e.preventDefault(); close(); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [go, close, slides.length]);

  const slide = slides[index];
  const notesH = notes ? Math.round(viewport.h * 0.26) : 0;
  const availH = viewport.h - notesH;
  const h = Math.floor(Math.min(availH, (viewport.w * H) / W));

  return (
    <div ref={rootRef} data-presenter className="fixed inset-0 bg-black flex flex-col text-white select-none" style={{ zIndex: 'var(--z-modal)' }} role="dialog" aria-label="Apresentação em tela cheia">
      <div className="flex-1 min-h-0 flex items-center justify-center cursor-pointer" onClick={() => go(1)}>
        {slide && !black && <SlideThumb key={slide.id} mode={mode} slides={slides} slide={slide} globalSettings={globalSettings} height={h} />}
      </div>

      {notes && (
        <div className="flex-shrink-0 bg-[#0f141b] border-t border-white/10 px-8 py-4 overflow-y-auto" style={{ height: notesH }}>
          <p className="text-xs uppercase tracking-widest text-white/50 mb-2">Notas · slide {index + 1}</p>
          <p className="text-lg leading-relaxed whitespace-pre-wrap text-white/90">{slide?.notes?.trim() || 'Sem notas neste slide.'}</p>
        </div>
      )}

      {/* Barra de controle: aparece ao passar o mouse na parte de baixo */}
      <div className="absolute bottom-0 inset-x-0 h-20 flex items-end justify-center pb-4 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity" style={{ bottom: notesH }}>
        <div className="flex items-center gap-1 p-1 rounded-xl bg-black/80 border border-white/15">
          <button type="button" className="w-9 h-9 rounded-lg hover:bg-white/10 inline-flex items-center justify-center" onClick={() => go(-1)} aria-label="Slide anterior"><ChevronLeft className="w-4 h-4" /></button>
          <span className="px-2 text-sm tabular-nums font-[family-name:var(--font-ui-mono)]">{index + 1} / {slides.length}</span>
          <button type="button" className="w-9 h-9 rounded-lg hover:bg-white/10 inline-flex items-center justify-center" onClick={() => go(1)} aria-label="Próximo slide"><ChevronRight className="w-4 h-4" /></button>
          <span className="w-px h-5 bg-white/20 mx-1" />
          <span className="px-2 text-sm tabular-nums font-[family-name:var(--font-ui-mono)] text-white/70" title="Tempo de apresentação">{fmtTime(elapsed)}</span>
          <button type="button" className={`w-9 h-9 rounded-lg inline-flex items-center justify-center ${notes ? 'bg-white/15' : 'hover:bg-white/10'}`} onClick={() => setNotes((v) => !v)} aria-pressed={notes} aria-label="Notas do apresentador" title="Notas (N)">
            <NotebookText className="w-4 h-4" />
          </button>
          <button type="button" className="w-9 h-9 rounded-lg hover:bg-white/10 inline-flex items-center justify-center" onClick={close} aria-label="Sair da apresentação" title="Sair (Esc)"><X className="w-4 h-4" /></button>
        </div>
      </div>

      <div className="absolute left-0 h-[3px] bg-ui-accent transition-[width] duration-300" style={{ bottom: notesH, width: `${((index + 1) / slides.length) * 100}%` }} aria-hidden="true" />
    </div>
  );
}
