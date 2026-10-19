import { useMemo, useState } from 'react';
import { LayoutTemplate } from 'lucide-react';
import { TEMPLATES } from '../../data/templates';
import { MODES } from '../../data/modes';
import { useAppState } from '../../state/AppStateContext';
import { Dialog } from '../ui/Dialog';
import SlideThumb from './SlideThumb';

const PREVIEW_H = 190;

// Galeria de templates com prévia real (a capa do template renderizada pelo próprio GridCard, com o
// tema/composição dele e a SUA logo e fonte). Mostra só os templates do formato em que você está
// (conteúdo vê os de conteúdo, apresentação os de apresentação...). Ao usar um, o seu texto e as suas
// imagens continuam: o template muda o visual (a troca de formato fica no seletor da barra).
export default function TemplateGallery({ open, onClose }) {
  const { applyTemplate, globalSettings, allowedModes, mode, hasWork } = useAppState();
  const [keepContent, setKeepContent] = useState(true);

  const previews = useMemo(
    () =>
      open
        ? TEMPLATES.filter((t) => t.mode === mode && allowedModes.includes(t.mode)).map((t) => {
            const slides = t.getSlides(t.mode);
            return {
              t,
              slides,
              settings: { ...globalSettings, theme: t.theme, composition: t.composition || 'open', gridLines: t.gridLines || 'lines', pattern: t.pattern || 'auto', gridSize: t.gridSize || 'compact' },
            };
          })
        : [],
    // Só recalcula ao abrir (ou ao trocar de formato): a prévia não precisa acompanhar cada ajuste do projeto
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [open, mode],
  );

  const shown = previews;

  return (
    <Dialog open={open} onClose={onClose} title={`Templates · ${MODES[mode].label}`} description="Modelos de visual para este formato: tema, grade e cores. Para outro formato, troque no seletor da barra." width="max-w-5xl" labelledBy="templates-title">
      {hasWork && (
        <div className="px-5 pb-2 sticky top-0 bg-ui-1" style={{ zIndex: 'var(--z-sticky)' }}>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" className="ui-check mt-0.5" checked={keepContent} onChange={(e) => setKeepContent(e.target.checked)} />
            <span className="text-[13px]">
              Manter o meu texto e as minhas imagens
              <span className="block text-[11px] text-ui-muted">Só o visual muda. Desmarque para trocar também pelos slides de exemplo do template.</span>
            </span>
          </label>
        </div>
      )}
      <ul className="grid gap-4 p-5 pt-3 grid-cols-[repeat(auto-fill,minmax(13rem,1fr))]">
        {shown.map(({ t, slides, settings }) => (
          <li key={t.key}>
            <button
              type="button"
              onClick={async () => { if (await applyTemplate(t, { keepContent })) onClose(); }}
              className="group w-full text-left rounded-xl p-2 -m-2 hover:bg-ui-2 transition-colors"
            >
              <div className="h-[190px] rounded-lg bg-ui-0 flex items-center justify-center overflow-hidden shadow-[inset_0_0_0_1px_var(--color-ui-line)] group-hover:shadow-[inset_0_0_0_1px_var(--color-ui-line-strong)]">
                <SlideThumb mode={t.mode} slides={slides} slide={slides[0]} globalSettings={settings} height={t.mode === 'waiting' || t.mode === 'presentation' || t.mode === 'meetup' ? PREVIEW_H * 0.55 : PREVIEW_H - 16} />
              </div>
              <div className="mt-2.5 px-0.5">
                <div className="flex items-center gap-2">
                  <span className="text-[13px] font-semibold truncate">{t.label}</span>
                  <span className="ml-auto flex-shrink-0 text-[11px] text-ui-faint">{slides.length} {slides.length === 1 ? 'slide' : 'slides'}</span>
                </div>
                <p className="mt-1 text-xs leading-snug text-ui-muted line-clamp-2">{t.description}</p>
              </div>
            </button>
          </li>
        ))}
      </ul>
      {!shown.length && (
        <div className="p-10 text-center text-sm text-ui-muted"><LayoutTemplate className="w-6 h-6 mx-auto mb-2 text-ui-faint" />Nenhum template para este formato.</div>
      )}
    </Dialog>
  );
}
