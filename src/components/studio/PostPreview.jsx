import { useEffect, useId, useState } from 'react';
import { Bookmark, ChevronLeft, ChevronRight, Copy, Earth, FileText, Heart, MessageCircle, MessageSquare, Repeat2, Send, ThumbsUp } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MODES } from '../../data/modes';
import { useBase64 } from '../../hooks/useImage';
import { CHANNELS } from '../../lib/socialPosts';
import { Dialog } from '../ui/Dialog';
import { useToast } from '../Toast';
import { InstagramIcon, LinkedinIcon } from '../canvas/BrandIcons';
import SlideThumb from './SlideThumb';
import CaptionEditor from './CaptionEditor';
import { groupBrand } from '../../lib/groupBrand';

const FRAME_W = 340;

const PLATFORMS = {
  instagram: { label: 'Instagram', Icon: InstagramIcon, limit: CHANNELS.instagram.captionLimit, hint: 'Só as ~125 primeiras letras aparecem antes do “mais”: comece pelo mais importante.' },
  linkedin: { label: 'LinkedIn', Icon: LinkedinIcon, limit: CHANNELS.linkedin.captionLimit, hint: 'No LinkedIn, as ~3 primeiras linhas aparecem antes do “…mais”. O carrossel sai como documento (PDF), com as páginas passando para o lado.' },
};

/** Legenda com as hashtags destacadas, como nas redes */
function CaptionText({ text, tagColor }) {
  return text.split(/([#@][\p{L}\p{N}_]+(?:\.[\p{L}\p{N}_]+)*)/u).map((part, i) => (/^[#@]/.test(part) ? <span key={i} style={{ color: tagColor }}>{part}</span> : part));
}

// Como o post vai aparecer no feed do Instagram ou do LinkedIn: carrossel navegável dentro da
// moldura de cada rede, com a legenda. A legenda fica salva no projeto (globalSettings.caption) e
// pode ser gerada pela IA ou a partir dos slides, editada e copiada.
export default function PostPreview({ open, onClose }) {
  const { mode, slides, currentSlideIndex, globalSettings, updateGlobalSettings, projectTitle } = useAppState();
  const { showToast } = useToast();
  // Foto de perfil do preview: a imagem (logo) do primeiro slide, se tiver
  const avatarSrc = slides[0]?.elements?.find((e) => e.kind === 'image' && e.src)?.src;
  const avatarB64 = useBase64(avatarSrc);
  const [platform, setPlatform] = useState('instagram');
  const [index, setIndex] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const handleId = useId();
  const pageId = useId();
  const { width: W, height: H } = MODES[mode].canvasSize;
  const frameH = Math.round((FRAME_W * H) / W);

  useEffect(() => { if (open) { setIndex(currentSlideIndex); setExpanded(false); } }, [open, currentSlideIndex]);
  useEffect(() => setExpanded(false), [platform]);

  const caption = globalSettings.caption ?? '';
  const handle = (globalSettings.instagramHandle || groupBrand().instagram).replace(/^@/, '');
  const pageName = globalSettings.linkedinPageName || groupBrand().name;
  const setCaption = (v) => updateGlobalSettings({ caption: v });
  const p = PLATFORMS[platform];

  async function copy() {
    try {
      await navigator.clipboard.writeText(caption);
      showToast('Legenda copiada.');
    } catch {
      showToast('Não foi possível copiar. Selecione o texto e copie manualmente.', 'error');
    }
  }

  const go = (d) => setIndex((i) => Math.min(Math.max(i + d, 0), slides.length - 1));
  const slide = slides[Math.min(index, slides.length - 1)];
  const onKeyDown = (e) => { if (e.key === 'ArrowLeft') go(-1); if (e.key === 'ArrowRight') go(1); };
  const avatar = (className) => (
    <span className={`bg-[#161d26] flex items-center justify-center overflow-hidden flex-shrink-0 ${className}`}>
      {avatarB64 && <img src={avatarB64} alt="" className="w-[75%] object-contain" style={{ filter: slides[0]?.elements?.find((e) => e.kind === 'image' && e.src)?.invert ? 'brightness(0) invert(1)' : 'none' }} />}
    </span>
  );
  // O slide em si: mesma miniatura do Studio, com as linhas da grade engrossadas para aparecerem
  const slideView = slide && <SlideThumb key={slide.id} mode={mode} slides={slides} slide={slide} globalSettings={globalSettings} height={frameH} visibleLines />;
  const arrows = (light) => (
    <>
      {index > 0 && (
        <button type="button" onClick={() => go(-1)} aria-label="Slide anterior" className={`absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center shadow ${light ? 'bg-white/85 text-[#0f1419]' : 'bg-black/70 text-white'}`}>
          <ChevronLeft className="w-4 h-4" />
        </button>
      )}
      {index < slides.length - 1 && (
        <button type="button" onClick={() => go(1)} aria-label="Próximo slide" className={`absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full flex items-center justify-center shadow ${light ? 'bg-white/85 text-[#0f1419]' : 'bg-black/70 text-white'}`}>
          <ChevronRight className="w-4 h-4" />
        </button>
      )}
    </>
  );

  return (
    <Dialog open={open} onClose={onClose} title="Pré-visualizar post" description="Como o carrossel aparece no feed do Instagram e do LinkedIn, e a legenda para copiar." width="max-w-4xl" labelledBy="preview-title">
      <div className="grid md:grid-cols-[auto_1fr] gap-6 px-5 pb-5">
        <div className="flex flex-col items-center gap-3">
          <div className="ui-segmented" role="tablist" aria-label="Rede">
            {Object.entries(PLATFORMS).map(([id, pl]) => (
              <button key={id} type="button" role="tab" aria-selected={platform === id} onClick={() => setPlatform(id)}>
                <span className="flex w-3.5 h-3.5"><pl.Icon className="w-full h-full" /></span> {pl.label}
              </button>
            ))}
          </div>

          {platform === 'instagram' ? (
            <div className="rounded-xl overflow-hidden bg-white text-[#0f1419] shadow-[0_0_0_1px_oklch(1_0_0/0.08)]" style={{ width: FRAME_W }} onKeyDown={onKeyDown}>
              <div className="flex items-center gap-2.5 px-3 h-12">
                {avatar('w-8 h-8 rounded-full ring-2 ring-offset-1 ring-[#d62976]')}
                <span className="text-[13px] font-semibold">{handle}</span>
              </div>
              <div className="relative bg-[#161d26]" style={{ width: FRAME_W, height: frameH }}>
                {slideView}
                {arrows(true)}
                {slides.length > 1 && (
                  <span className="absolute top-3 right-3 px-2 py-0.5 rounded-full bg-black/60 text-white text-[11px] tabular-nums">{index + 1}/{slides.length}</span>
                )}
              </div>
              <div className="px-3 pt-2.5 pb-3">
                <div className="flex items-center gap-3.5 relative">
                  <Heart className="w-[22px] h-[22px]" aria-hidden="true" />
                  <MessageCircle className="w-[22px] h-[22px]" aria-hidden="true" />
                  <Send className="w-[22px] h-[22px]" aria-hidden="true" />
                  {slides.length > 1 && (
                    <span className="absolute left-1/2 -translate-x-1/2 flex gap-1" aria-hidden="true">
                      {slides.map((s, i) => <span key={s.id} className={`w-1.5 h-1.5 rounded-full ${i === index ? 'bg-[#0095f6]' : 'bg-[#c7c7c7]'}`} />)}
                    </span>
                  )}
                  <Bookmark className="w-[22px] h-[22px] ml-auto" aria-hidden="true" />
                </div>
                <p className={`mt-2 text-[13px] leading-snug whitespace-pre-line break-words ${expanded ? '' : 'line-clamp-2'}`}>
                  <span className="font-semibold mr-1.5">{handle}</span>
                  {caption ? <CaptionText text={caption} tagColor="#00376b" /> : <span className="text-[#737373]">Sua legenda aparece aqui.</span>}
                </p>
                {!expanded && caption.length > 90 && (
                  <button type="button" onClick={() => setExpanded(true)} className="text-[13px] text-[#737373]">mais</button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-lg overflow-hidden bg-white text-[#191919] shadow-[0_0_0_1px_oklch(1_0_0/0.08)]" style={{ width: FRAME_W }} onKeyDown={onKeyDown}>
              <div className="flex items-start gap-2 px-3 pt-3">
                {avatar('w-10 h-10 rounded')}
                <div className="min-w-0 leading-tight">
                  <p className="text-[13px] font-semibold truncate">{pageName}</p>
                  <p className="text-[11px] text-[#666] truncate">Página</p>
                  <p className="text-[11px] text-[#666] flex items-center gap-1">Agora • <Earth className="w-3 h-3" aria-label="Público" /></p>
                </div>
              </div>
              <div className="px-3 pt-2 pb-2">
                <p className={`text-[13px] leading-[1.45] whitespace-pre-line break-words ${expanded ? '' : 'line-clamp-3'}`}>
                  {caption ? <CaptionText text={caption} tagColor="#0a66c2" /> : <span className="text-[#666]">Sua legenda aparece aqui.</span>}
                </p>
                {!expanded && caption.length > 150 && (
                  <button type="button" onClick={() => setExpanded(true)} className="text-[13px] text-[#666] hover:text-[#0a66c2] hover:underline">…mais</button>
                )}
              </div>
              {/* Documento (PDF): é assim que o carrossel aparece no LinkedIn */}
              <div className="border-y border-[#e8e8e8]">
                <div className="flex items-center gap-2 px-3 h-9 bg-[#f3f2ef] text-[12px] text-[#191919]">
                  <FileText className="w-3.5 h-3.5 text-[#666] flex-shrink-0" aria-hidden="true" />
                  <span className="truncate font-semibold">{projectTitle || slides.find((s) => s.title?.trim())?.title || 'Documento'}</span>
                  <span className="text-[#666] flex-shrink-0">• {slides.length} {slides.length === 1 ? 'página' : 'páginas'}</span>
                </div>
                <div className="relative bg-[#161d26]" style={{ width: FRAME_W, height: frameH }}>
                  {slideView}
                  {arrows(false)}
                </div>
                <div className="flex items-center justify-center h-8 bg-[#f3f2ef] text-[11px] text-[#666] tabular-nums">{index + 1} / {slides.length}</div>
              </div>
              <div className="grid grid-cols-4 px-1 py-1 text-[12px] font-semibold text-[#666]">
                {[[ThumbsUp, 'Gostei'], [MessageSquare, 'Comentar'], [Repeat2, 'Compartilhar'], [Send, 'Enviar']].map(([Ico, l]) => (
                  <span key={l} className="flex flex-col items-center gap-0.5 py-1.5" aria-hidden="true"><Ico className="w-4 h-4" /> <span className="text-[10px]">{l}</span></span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Legenda */}
        <div className="flex flex-col gap-3 min-w-0">
          {platform === 'instagram' ? (
            <div>
              <label htmlFor={handleId} className="ui-label">Perfil exibido na prévia</label>
              <input id={handleId} className="ui-input" value={globalSettings.instagramHandle ?? ''} placeholder={groupBrand().instagram || '@seugrupo'} onChange={(e) => updateGlobalSettings({ instagramHandle: e.target.value })} />
            </div>
          ) : (
            <div>
              <label htmlFor={pageId} className="ui-label">Página exibida na prévia</label>
              <input id={pageId} className="ui-input" value={globalSettings.linkedinPageName ?? ''} placeholder={groupBrand().name} onChange={(e) => updateGlobalSettings({ linkedinPageName: e.target.value })} />
            </div>
          )}
          <CaptionEditor value={caption} onChange={setCaption} limit={p.limit} mode={mode} slides={slides} handle={handle} />
          <p className="ui-hint -mt-2">{p.hint} A mesma legenda vai para as duas redes.</p>
          <button type="button" className="ui-btn ui-btn-primary self-start" onClick={copy} disabled={!caption}>
            <Copy className="w-4 h-4" /> Copiar legenda
          </button>
        </div>
      </div>
    </Dialog>
  );
}
