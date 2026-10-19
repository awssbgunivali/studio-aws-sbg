import { useDeferredValue, useState } from 'react';
import { ChevronLeft, ChevronRight, Copy, GripVertical, Plus, Trash2 } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import { SLIDE_TYPES } from '../../data/slideTypes';
import Menu from '../ui/Menu';
import Icon from '../ui/Icon';
import SlideThumb from './SlideThumb';

const THUMB_H = 96;

// Faixa de slides na base do estúdio (como a linha do tempo de um editor): miniaturas reais,
// arrastar para reordenar, duplicar/excluir no hover e "Adicionar" com o tipo de slide.
export default function Filmstrip() {
  const { mode, slides, currentSlideIndex, setCurrentSlideIndex, addSlide, duplicateSlide, deleteSlide, reorderSlides, moveSlide, globalSettings, registerSlideNode } = useAppState();
  // Digitar no formulário não pode travar por causa de N miniaturas re-renderizando
  const deferredSlides = useDeferredValue(slides);
  const deferredSettings = useDeferredValue(globalSettings);
  const [dragFrom, setDragFrom] = useState(null);
  const [dropAt, setDropAt] = useState(null);
  const types = MODES[mode].slideTypes;
  // Cada item tem exatamente a largura da miniatura: rótulo trunca e os botões ficam em cima dela
  const { width: W, height: H } = MODES[mode].canvasSize;
  const thumbW = Math.round((W * THUMB_H) / H);

  const totalByType = {};
  deferredSlides.forEach((s) => { totalByType[s.type] = (totalByType[s.type] || 0) + 1; });
  const runningByType = {};

  const endDrag = () => { setDragFrom(null); setDropAt(null); };

  return (
    <section aria-label="Slides do projeto" className="flex items-stretch border-t border-ui-line bg-ui-1 h-[152px] flex-shrink-0">
      <div className="flex flex-col justify-center gap-2 px-3 border-r border-ui-line">
        <Menu
          side="top"
          renderTrigger={({ toggle, props }) => (
            <button type="button" onClick={toggle} {...props} className="ui-btn flex-col !h-auto py-3 px-4 gap-1.5 text-xs" title="Adicionar slide">
              <Plus className="w-5 h-5" />
              Adicionar
            </button>
          )}
        >
          <div className="ui-menu-heading">Tipo de slide</div>
          {types.map((type) => (
            <button key={type} type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={() => addSlide(type)}>
              <Icon name={SLIDE_TYPES[type].icon} className="w-4 h-4 text-ui-muted" /> {SLIDE_TYPES[type].label}
            </button>
          ))}
        </Menu>
      </div>

      <ol className="flex-1 flex items-center gap-3 px-4 overflow-x-auto ui-scroll" onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDropAt(null); }}>
        {deferredSlides.map((slide, index) => {
          runningByType[slide.type] = (runningByType[slide.type] || 0) + 1;
          const def = SLIDE_TYPES[slide.type] || { label: slide.type, icon: 'file' };
          const label = totalByType[slide.type] > 1 ? `${def.label} ${runningByType[slide.type]}` : def.label;
          const selected = index === currentSlideIndex;
          const showDropBefore = dropAt === index && dragFrom !== null && dragFrom !== index && dragFrom !== index - 1;
          const showDropAfter = dropAt === index + 1 && index === deferredSlides.length - 1 && dragFrom !== index;

          return (
            <li
              key={slide.id}
              className="relative flex-shrink-0 group"
              style={{ width: thumbW }}
              onDragOver={(e) => {
                if (dragFrom === null) return;
                e.preventDefault();
                const r = e.currentTarget.getBoundingClientRect();
                setDropAt(e.clientX < r.left + r.width / 2 ? index : index + 1);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragFrom !== null && dropAt !== null) {
                  const to = dropAt > dragFrom ? dropAt - 1 : dropAt;
                  reorderSlides(dragFrom, to);
                }
                endDrag();
              }}
            >
              {/* Onde o slide vai cair: barra roxa com um quadrado no topo, na altura da miniatura */}
              {showDropBefore && <span className="absolute -left-[8px] top-0 w-[3px] bg-ui-accent" style={{ height: THUMB_H }}><span className="absolute -left-[3px] -top-[3px] w-[9px] h-[9px] bg-ui-accent" /></span>}
              {showDropAfter && <span className="absolute -right-[8px] top-0 w-[3px] bg-ui-accent" style={{ height: THUMB_H }}><span className="absolute -left-[3px] -top-[3px] w-[9px] h-[9px] bg-ui-accent" /></span>}
              <button
                type="button"
                draggable
                onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(index)); setDragFrom(index); }}
                onDragEnd={endDrag}
                onClick={() => setCurrentSlideIndex(index)}
                aria-current={selected ? 'true' : undefined}
                aria-label={`Slide ${index + 1}: ${label}`}
                className={`block overflow-hidden outline-offset-4 transition-[box-shadow,opacity] duration-150 cursor-grab active:cursor-grabbing ${
                  selected ? 'shadow-[0_0_0_2px_var(--color-ui-accent)]' : 'shadow-[0_0_0_1px_var(--color-ui-line)] hover:shadow-[0_0_0_1px_var(--color-ui-line-strong)]'
                } ${dragFrom === index ? 'opacity-40' : ''}`}
              >
                <SlideThumb
                  mode={mode}
                  slides={deferredSlides}
                  slide={slide}
                  globalSettings={deferredSettings}
                 
                  height={THUMB_H}
                  register={registerSlideNode}
                />
              </button>
              <div className="mt-1.5 flex items-center gap-1.5 text-[11px] leading-none min-w-0" title={label}>
                <span className={`flex-shrink-0 font-[family-name:var(--font-ui-mono)] ${selected ? 'text-ui-accent' : 'text-ui-faint'}`}>{String(index + 1).padStart(2, '0')}</span>
                <span className={`min-w-0 truncate font-[family-name:var(--font-ui-mono)] ${selected ? 'text-ui-text' : 'text-ui-muted'}`}>{label}</span>
              </div>
              {/* Ações no hover: mover para os lados (alternativa ao arrastar), duplicar e excluir */}
              <span className="absolute top-1 left-1 w-6 h-6 inline-flex items-center justify-center bg-ui-1/90 text-ui-faint opacity-0 group-hover:opacity-100 pointer-events-none" aria-hidden="true" title="Arraste para reordenar"><GripVertical className="w-3.5 h-3.5" /></span>
              <div className="absolute bottom-7 left-1 right-1 flex justify-between opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                <button type="button" title="Mover para a esquerda" aria-label={`Mover slide ${index + 1} para a esquerda`} onClick={() => moveSlide(-1, index)} disabled={index === 0} className="w-6 h-6 inline-flex items-center justify-center bg-ui-1/90 text-ui-text hover:bg-ui-3 disabled:invisible">
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button type="button" title="Mover para a direita" aria-label={`Mover slide ${index + 1} para a direita`} onClick={() => moveSlide(1, index)} disabled={index === deferredSlides.length - 1} className="w-6 h-6 inline-flex items-center justify-center bg-ui-1/90 text-ui-text hover:bg-ui-3 disabled:invisible">
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="absolute top-1 right-1 flex gap-0.5 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                <button type="button" title="Duplicar" aria-label={`Duplicar slide ${index + 1}`} onClick={() => duplicateSlide(index)} className="w-6 h-6 inline-flex items-center justify-center rounded-md bg-ui-1/90 text-ui-text hover:bg-ui-3">
                  <Copy className="w-3.5 h-3.5" />
                </button>
                <button type="button" title="Excluir" aria-label={`Excluir slide ${index + 1}`} onClick={() => deleteSlide(index)} disabled={slides.length <= 1} className="w-6 h-6 inline-flex items-center justify-center rounded-md bg-ui-1/90 text-ui-danger hover:bg-ui-3 disabled:hidden">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
