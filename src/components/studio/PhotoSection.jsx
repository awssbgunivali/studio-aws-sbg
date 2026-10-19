import { useRef } from 'react';
import { Copy, ImagePlus, RotateCcw } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { DEFAULT_SHADE, PHOTO_FILTERS, PHOTO_LAYOUTS, PHOTO_SIZES } from '../../data/compositions';
import { useBase64 } from '../../hooks/useImage';
import ImageField from '../fields/ImageField';
import MiniCard from './MiniCard';
import SectionTitle from '../ui/SectionTitle';

// Campos da foto de cada slide (o GridCard lê daqui). "Aplicar em todos" copia estes campos.
export const PHOTO_FIELDS = ['photo', 'photoLayout', 'photoSize', 'photoFit', 'photoX', 'photoY', 'photoZoom', 'photoFilter', 'photoShade', 'photoGrid'];

const SPLIT = new Set(['left', 'right', 'top', 'bottom']);

function Segmented({ label, value, options, onChange }) {
  return (
    <div>
      <span className="ui-label">{label}</span>
      <div className="ui-segmented w-full" role="radiogroup" aria-label={label}>
        {Object.entries(options).map(([key, o]) => (
          <button key={key} type="button" role="radio" aria-checked={value === key} aria-pressed={value === key} onClick={() => onChange(key)} className="!px-1 !text-[11px]">
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Slider({ label, value, min, max, onChange, reset, suffix = '%' }) {
  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="ui-label">{label}</span>
        <button type="button" onClick={() => onChange(reset)} title={`Voltar para ${reset}${suffix}`} className="mb-1.5 text-[11px] tabular-nums font-[family-name:var(--font-ui-mono)] text-ui-muted hover:text-ui-text">
          {value}{suffix}
        </button>
      </div>
      <input type="range" min={min} max={max} value={value} onChange={(e) => onChange(Number(e.target.value))} className="ui-range" aria-label={label} />
    </div>
  );
}

// Clique ou arraste na miniatura para escolher o ponto da foto que fica sempre visível
function FocusPicker({ src, x, y, onChange }) {
  const ref = useRef(null);
  const move = (e) => {
    const r = ref.current.getBoundingClientRect();
    const nx = Math.round(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
    const ny = Math.round(Math.min(100, Math.max(0, ((e.clientY - r.top) / r.height) * 100)));
    onChange(nx, ny);
  };
  const key = (e) => {
    const step = e.shiftKey ? 10 : 2;
    const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (!d) return;
    e.preventDefault();
    onChange(Math.min(100, Math.max(0, x + d[0])), Math.min(100, Math.max(0, y + d[1])));
  };
  return (
    <div>
      <span className="ui-label">Ponto de foco</span>
      <div className="flex justify-center rounded-lg bg-ui-0 p-2 shadow-[inset_0_0_0_1px_var(--color-ui-line)]">
        <div
          ref={ref}
          role="slider"
          tabIndex={0}
          aria-label="Ponto de foco da foto"
          aria-valuetext={`${x}% na horizontal, ${y}% na vertical`}
          aria-valuenow={x}
          onKeyDown={key}
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); move(e); }}
          onPointerMove={(e) => { if (e.buttons) move(e); }}
          className="relative inline-block cursor-crosshair touch-none select-none rounded overflow-hidden"
        >
          {src ? <img src={src} alt="" draggable={false} className="block max-h-36 max-w-full" /> : <div className="w-40 h-24" />}
          <span className="absolute w-5 h-5 -ml-2.5 -mt-2.5 rounded-full border-2 border-white shadow-[0_0_0_1.5px_rgba(0,0,0,0.6)] pointer-events-none" style={{ left: `${x}%`, top: `${y}%` }} />
        </div>
      </div>
      <p className="ui-hint">A parte da foto que nunca é cortada. Clique, arraste ou use as setas.</p>
    </div>
  );
}

export default function PhotoSection() {
  const { mode, slides, currentSlide: slide, updateSlideFields, updateAllSlides } = useAppState();
  const preview = useBase64(slide.photo);
  const has = Boolean(slide.photo?.trim());
  const layout = slide.photoLayout || 'full';
  const set = (patch) => updateSlideFields(patch);

  const setPhoto = (photo) => {
    // Primeira foto do slide: começa no fundo inteiro (na apresentação, à direita) com escurecimento
    if (!has && photo) {
      const first = mode === 'presentation' ? 'right' : 'full';
      set({ photo, photoLayout: first, photoShade: DEFAULT_SHADE[first], photoX: 50, photoY: 50, photoZoom: 100 });
    } else set({ photo });
  };

  const applyAll = () => {
    const patch = Object.fromEntries(PHOTO_FIELDS.map((k) => [k, slide[k]]));
    updateAllSlides(patch);
  };

  return (
    <section className="ui-section">
      <div className="flex items-center justify-between gap-2 mb-3">
        <SectionTitle icon={ImagePlus}>Foto</SectionTitle>
        {has && slides.length > 1 && (
          <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={applyAll} title="Usar esta foto (e os ajustes) em todos os slides">
            <Copy className="w-3.5 h-3.5" /> Em todos
          </button>
        )}
      </div>
      <div className="flex flex-col gap-3.5">
        <ImageField
          label="Imagem"
          value={slide.photo}
          onChange={setPhoto}
          onRemove={has ? () => set({ photo: '' }) : undefined}
          gallery
          maxDimension={2200}
          hint={has ? undefined : 'Foto de fundo, de lado ou em faixa. Também dá para arrastar a foto direto para o card.'}
        />

        {has && (
          <>
            <div>
              <span className="ui-label">Posição</span>
              <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Posição da foto">
                {Object.entries(PHOTO_LAYOUTS).map(([key, l]) => {
                  const active = layout === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => set({ photoLayout: key, photoShade: DEFAULT_SHADE[key] })}
                      className={`group flex flex-col gap-1.5 p-1.5 rounded-lg transition-colors ${active ? 'bg-ui-accent-soft shadow-[inset_0_0_0_1.5px_var(--color-ui-accent)]' : 'hover:bg-ui-2 shadow-[inset_0_0_0_1px_var(--color-ui-line)]'}`}
                    >
                      <MiniCard photoLayout={key} photoSize={slide.photoSize} />
                      <span className={`text-[11px] leading-tight font-medium line-clamp-2 text-left ${active ? 'text-ui-accent' : 'text-ui-muted group-hover:text-ui-text'}`}>{l.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {SPLIT.has(layout) && (
              <Segmented label="Tamanho da foto" value={slide.photoSize || 'third'} options={PHOTO_SIZES} onChange={(photoSize) => set({ photoSize })} />
            )}

            <Segmented label="Ajuste" value={slide.photoFit || 'cover'} options={{ cover: { label: 'Preencher' }, contain: { label: 'Mostrar inteira' } }} onChange={(photoFit) => set({ photoFit })} />

            <FocusPicker src={preview} x={slide.photoX ?? 50} y={slide.photoY ?? 50} onChange={(photoX, photoY) => set({ photoX, photoY })} />

            <Slider label="Zoom" value={slide.photoZoom ?? 100} min={100} max={300} reset={100} onChange={(photoZoom) => set({ photoZoom })} />

            <Segmented label="Filtro" value={slide.photoFilter || 'none'} options={PHOTO_FILTERS} onChange={(photoFilter) => set({ photoFilter })} />

            <Slider
              label="Escurecer"
              value={slide.photoShade ?? DEFAULT_SHADE[layout]}
              min={0}
              max={90}
              reset={DEFAULT_SHADE[layout]}
              onChange={(photoShade) => set({ photoShade })}
            />

            <label className="flex items-center gap-2.5 text-xs text-ui-muted cursor-pointer">
              <input type="checkbox" className="ui-check" checked={slide.photoGrid !== false} onChange={(e) => set({ photoGrid: e.target.checked })} />
              Linhas da grade por cima da foto
            </label>

            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm self-start !px-2" onClick={() => set({ photoX: 50, photoY: 50, photoZoom: 100, photoFilter: 'none', photoFit: 'cover', photoShade: DEFAULT_SHADE[layout], photoGrid: true })}>
              <RotateCcw className="w-3.5 h-3.5" /> Restaurar ajustes
            </button>
          </>
        )}
      </div>
    </section>
  );
}
