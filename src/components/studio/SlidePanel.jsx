import { useEffect, useId, useState } from 'react';
import {
  Award, Bookmark, CalendarClock, Code, Columns2, Copy, Flag, Handshake, Hash, Image, Images, ListChecks, NotebookPen, PaintBucket, Palette, PenLine, Presentation, Send, Shapes, Share2, Smile, Sparkles, Trash2, Type, UserRound, Users,
} from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { SLIDE_TYPES } from '../../data/slideTypes';
import ImageField from '../fields/ImageField';
import MultiImageField from '../fields/MultiImageField';
import SponsorsField from '../fields/SponsorsField';
import ColorField from '../fields/ColorField';
import Icon from '../ui/Icon';
import PhotoSection from './PhotoSection';
import IconField from '../fields/IconField';
import ElementsPanel from './ElementsPanel';
import TypographySection from './TypographySection';
import SectionTitle from '../ui/SectionTitle';
import { CERTIFICATE_BADGE_POSITIONS, CERTIFICATE_BADGES } from '../../utils/certificates';
import { groupBrand, mascotUrl } from '../../lib/groupBrand';

function TextField({ label, value, onChange, textarea = false, rows = 4, hint, ...rest }) {
  const id = useId();
  const Cmp = textarea ? 'textarea' : 'input';
  return (
    <div>
      <label htmlFor={id} className="ui-label">{label}</label>
      <Cmp id={id} {...(textarea ? { rows } : { type: 'text' })} value={value || ''} onChange={(e) => onChange(e.target.value)} className="ui-input" {...rest} />
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}

function SelectField({ label, value, onChange, options }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="ui-label">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="ui-input">
        {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

// Bloco do painel: título sempre com ícone (mesmo padrão de SectionTitle, usado nos outros painéis)
function Section({ title, icon, children, action }) {
  return (
    <section className="ui-section">
      <div className="flex items-center justify-between gap-2 mb-3">
        <SectionTitle icon={icon}>{title}</SectionTitle>
        {action}
      </div>
      <div className="flex flex-col gap-3.5">{children}</div>
    </section>
  );
}

// Slides cujo painel tem um quadrado de ícone ao lado do título
// Slides com lugar para o mascote no layout
const MASCOT_TYPES = new Set(['club', 'waiting', 'backcover', 'deck-end', 'meetup']);
const HEADER_ICON_TYPES = new Set(['content', 'agenda', 'sponsors', 'deck-bullets', 'deck-image', 'deck-code']);

const WITH_TITLE_AND_TEXT = new Set(['cover', 'content', 'backcover', 'club', 'waiting', 'meetup']);

// Painel esquerdo: o conteúdo do slide selecionado. Os campos mudam conforme o tipo de slide
// (SLIDE_TYPES); o visual do projeto inteiro fica no painel da direita (DesignPanel).
export default function SlidePanel({ onOpenCertificates }) {
  const { mode, slides, currentSlideIndex, currentSlide: slide, updateSlideField, updateSlideFields, updateAllSlides, duplicateSlide, deleteSlide, elements, selectedElementId } = useAppState();
  // Duas abas: o conteúdo do slide (textos, foto, cor, rodapé) e os elementos livres (logo, ícones, imagens...)
  const [tab, setTab] = useState('content');
  // Clicou num elemento no slide: abre a aba dele
  useEffect(() => { if (selectedElementId) setTab('elements'); }, [selectedElementId]);
  if (!slide) return null;

  const def = SLIDE_TYPES[slide.type];
  const set = (field) => (v) => updateSlideField(field, v);
  const sameColorEverywhere = slides.every((s) => s.color === slide.color);
  const sameTagsEverywhere = slides.every((s) => (s.tags || '') === (slide.tags || ''));

  return (
    <div className="flex flex-col">
      <header className="flex items-center gap-3 px-4 h-14 border-b border-ui-line sticky top-0 bg-ui-1" style={{ zIndex: 'var(--z-sticky)' }}>
        <span className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ backgroundColor: slide.color, color: '#161D26' }}>
          <Icon name={def?.icon} className="w-4 h-4" />
        </span>
        <div className="flex-1 min-w-0">
          <h2 className="text-[13px] font-semibold truncate">{def?.label || slide.type}</h2>
          <p className="text-[11px] text-ui-faint tabular-nums">Slide {currentSlideIndex + 1} de {slides.length}</p>
        </div>
        <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => duplicateSlide()} aria-label="Duplicar slide" title="Duplicar slide (Ctrl+D)">
          <Copy className="w-4 h-4" />
        </button>
        <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" onClick={() => deleteSlide()} disabled={slides.length <= 1} aria-label="Excluir slide" title="Excluir slide (Delete)">
          <Trash2 className="w-4 h-4" />
        </button>
      </header>

      <div className="grid grid-cols-2 border-b border-ui-line sticky top-14 bg-ui-1" style={{ zIndex: 'var(--z-sticky)' }} role="tablist" aria-label="Painel do slide">
        {[['content', 'Conteúdo'], ['elements', `Elementos · ${elements.length}`]].map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => setTab(key)}
            className={`relative h-11 font-[family-name:var(--font-ui-mono)] text-[12.8px] tracking-[0.02em] transition-colors ${tab === key ? 'text-ui-accent' : 'text-ui-muted hover:text-ui-text hover:bg-ui-2'} ${key === 'elements' ? 'shadow-[inset_1px_0_0_var(--color-ui-line)]' : ''}`}
          >
            {label}
            {tab === key && <span className="absolute left-0 right-0 bottom-0 h-[3px] bg-ui-accent" />}
          </button>
        ))}
      </div>

      {tab === 'elements' && <ElementsPanel />}

      {tab === 'content' && <>
      {slide.type === 'certificate' && (
        <>
          <Section title="Certificado" icon={Award}>
            <div className="grid grid-cols-2 gap-3">
              <SelectField
                label="Logo"
                value={slide.badge || 'none'}
                onChange={set('badge')}
                options={Object.entries(CERTIFICATE_BADGES).map(([value, b]) => [value, b.label])}
              />
              {(slide.badge || 'none') !== 'none' && (
                <SelectField label="Posição da logo" value={slide.badgePosition || 'footer'} onChange={set('badgePosition')} options={Object.entries(CERTIFICATE_BADGE_POSITIONS)} />
              )}
            </div>
            <TextField label="Tipo" value={slide.kicker} onChange={set('kicker')} placeholder="Certificado de participação" />
            <TextField label="Evento" value={slide.title} onChange={set('title')} hint="Entra no lugar de {evento} no texto." />
            <TextField
              label="Texto"
              value={slide.content}
              onChange={set('content')}
              textarea
              rows={4}
              hint="Vem depois de “Certificamos que <nome>”. Campos: {evento}, {data}, {local}, {horas}. Trecho com campo vazio some sozinho."
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Data" value={slide.date} onChange={set('date')} placeholder="12 de novembro de 2026" />
              <TextField label="Carga horária" value={slide.hours} onChange={set('hours')} placeholder="2 horas" />
            </div>
            <TextField label="Local" value={slide.location} onChange={set('location')} />
          </Section>
          <Section title="Assinaturas" icon={PenLine}>
            {[1, 2].map((n) => (
              <div key={n} className="flex flex-col gap-3 p-3 rounded-lg bg-ui-0/60 border border-ui-line">
                <div className="grid grid-cols-2 gap-3">
                  <TextField label={`Nome ${n}`} value={slide[`signer${n}Name`]} onChange={set(`signer${n}Name`)} placeholder={n === 1 ? 'Quem assina' : 'Opcional'} />
                  <TextField label="Cargo" value={slide[`signer${n}Role`]} onChange={set(`signer${n}Role`)} />
                </div>
                <ImageField
                  label="Assinatura (PNG sem fundo, opcional)"
                  value={slide[`signer${n}Img`]}
                  onChange={set(`signer${n}Img`)}
                  onRemove={slide[`signer${n}Img`] ? () => updateSlideField(`signer${n}Img`, '') : undefined}
                />
              </div>
            ))}
          </Section>
          <Section title="Participantes" icon={Users}>
            <TextField label="Nome na prévia" value={slide.previewName} onChange={set('previewName')} hint="Só para ver como fica; cada PDF sai com o nome da pessoa." />
            <p className="text-xs text-ui-muted">
              {(slide.recipients ?? []).length} participante{(slide.recipients ?? []).length === 1 ? '' : 's'} na lista · {(slide.recipients ?? []).filter((r) => r.status === 'sent').length} enviado(s)
            </p>
            <button type="button" className="ui-btn ui-btn-primary" onClick={onOpenCertificates}><Send className="w-4 h-4" /> Participantes e envio</button>
          </Section>
        </>
      )}

      {slide.type === 'deck-title' && (
        <>
          <Section title="Palestra" icon={Presentation}>
            <TextField label="Evento" value={slide.event} onChange={set('event')} placeholder={`Meetup ${groupBrand().name}`} />
            <TextField label="Título" value={slide.title} onChange={set('title')} textarea rows={2} />
            <TextField label="Subtítulo" value={slide.content} onChange={set('content')} textarea rows={3} />
            <TextField label="Data (opcional)" value={slide.date} onChange={set('date')} placeholder="15 OUT 2026" />
          </Section>
          <Section title="Quem apresenta" icon={UserRound}>
            <TextField label="Nome" value={slide.speakerName} onChange={set('speakerName')} />
            <TextField label="Cargo / empresa" value={slide.speakerRole} onChange={set('speakerRole')} />
            <ImageField label="Foto (opcional)" value={slide.speakerImg} onChange={set('speakerImg')} onRemove={slide.speakerImg ? () => updateSlideField('speakerImg', '') : undefined} />
          </Section>
        </>
      )}

      {(slide.type === 'deck-section' || slide.type === 'deck-quote') && (
        <Section title={slide.type === 'deck-section' ? 'Seção' : 'Destaque'} icon={slide.type === 'deck-section' ? Bookmark : Sparkles}>
          <TextField label={slide.type === 'deck-section' ? 'Nome da seção' : 'Frase'} value={slide.title} onChange={set('title')} textarea rows={3} />
          <TextField label={slide.type === 'deck-section' ? 'Descrição (opcional)' : 'Autor ou fonte'} value={slide.content} onChange={set('content')} />
        </Section>
      )}

      {slide.type === 'deck-bullets' && (
        <Section title="Tópicos" icon={ListChecks}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <TextField label="Itens" value={slide.items} onChange={set('items')} textarea rows={8} hint={'Um por linha. Comece com "- " para um subitem.'} />
          <label className="flex items-center gap-2.5 text-xs text-ui-muted cursor-pointer">
            <input type="checkbox" className="ui-check" checked={!!slide.numbered} onChange={(e) => updateSlideField('numbered', e.target.checked)} />
            Numerar os itens (01, 02, 03…)
          </label>
        </Section>
      )}

      {slide.type === 'deck-image' && (
        <Section title="Imagem" icon={Image}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <MultiImageField value={slide.imageUrl} onChange={set('imageUrl')} />
          <div>
            <span className="ui-label">Tamanho · {slide.imageScale}%</span>
            <input type="range" min="30" max="200" value={slide.imageScale} onChange={(e) => updateSlideField('imageScale', Number(e.target.value))} className="ui-range" aria-label="Tamanho da imagem" />
          </div>
          <SelectField label="Disposição" value={slide.variant} onChange={set('variant')} options={[['stack', 'Imagem sob o título'], ['side', 'Texto à esquerda, imagem à direita']]} />
          {slide.variant === 'side' && <TextField label="Texto" value={slide.content} onChange={set('content')} textarea rows={4} />}
          <TextField label="Legenda (opcional)" value={slide.caption} onChange={set('caption')} placeholder="Fonte: documentação da AWS" />
        </Section>
      )}

      {slide.type === 'deck-code' && (
        <Section title="Código" icon={Code}>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <TextField label="Título" value={slide.title} onChange={set('title')} />
            <TextField label="Linguagem" value={slide.language} onChange={set('language')} placeholder="Python" />
          </div>
          <TextField
            label="Código"
            value={slide.code}
            onChange={set('code')}
            textarea
            rows={10}
            spellCheck={false}
            hint="Até ~12 linhas ficam bem legíveis no projetor."
            className="ui-input font-[family-name:var(--font-ui-mono)] !text-xs whitespace-pre"
            onKeyDown={(e) => {
              // Tab insere 2 espaços em vez de sair do campo
              if (e.key !== 'Tab') return;
              e.preventDefault();
              const el = e.currentTarget;
              const { selectionStart: a, selectionEnd: b, value } = el;
              updateSlideField('code', `${value.slice(0, a)}  ${value.slice(b)}`);
              requestAnimationFrame(() => { el.selectionStart = el.selectionEnd = a + 2; });
            }}
          />
          <TextField label="Explicação (opcional)" value={slide.content} onChange={set('content')} />
        </Section>
      )}

      {slide.type === 'deck-compare' && (
        <Section title="Comparação" icon={Columns2}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Coluna da esquerda" value={slide.leftTitle} onChange={set('leftTitle')} />
            <TextField label="Coluna da direita" value={slide.rightTitle} onChange={set('rightTitle')} />
            <TextField label="Itens" value={slide.leftItems} onChange={set('leftItems')} textarea rows={5} />
            <TextField label="Itens" value={slide.rightItems} onChange={set('rightItems')} textarea rows={5} />
          </div>
          <p className="ui-hint !mt-0">A coluna da direita fica em destaque. Um item por linha.</p>
        </Section>
      )}

      {slide.type === 'deck-end' && (
        <Section title="Encerramento" icon={Flag}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <TextField label="Texto" value={slide.content} onChange={set('content')} />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="LinkedIn" value={slide.linkedin} onChange={set('linkedin')} placeholder="/in/seu-nome" />
            <TextField label="GitHub" value={slide.github} onChange={set('github')} placeholder="github.com/voce" />
            <TextField label="E-mail" value={slide.email} onChange={set('email')} />
            <TextField label="Site" value={slide.website} onChange={set('website')} />
          </div>
          <TextField label="Link do QR Code (opcional)" value={slide.qrLink} onChange={set('qrLink')} placeholder="https://..." hint="Ex.: link dos slides, do repositório ou de um formulário de feedback." />
        </Section>
      )}

      {slide.type === 'speaker' && (
        <Section title="Palestra" icon={Presentation}>
          <TextField label="Tema da palestra" value={slide.title} onChange={set('title')} />
          <TextField label="Nome" value={slide.speakerName} onChange={set('speakerName')} />
          <TextField label="Cargo / empresa" value={slide.speakerRole} onChange={set('speakerRole')} />
          <ImageField label="Foto" value={slide.speakerImg} onChange={set('speakerImg')} scale={slide.speakerImgScale} onScaleChange={set('speakerImgScale')} hint="Foto quadrada, com o rosto centralizado, fica melhor." />
          <TextField label="LinkedIn (opcional)" value={slide.speakerLinkedin} onChange={set('speakerLinkedin')} placeholder="/in/nome-do-palestrante" hint="Aparece abaixo do card." />
        </Section>
      )}

      {slide.type === 'agenda' && (
        <Section title="Programação" icon={CalendarClock}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <TextField
            label="Itens"
            value={slide.agendaText}
            onChange={set('agendaText')}
            textarea
            rows={7}
            hint={'Uma linha por item, no formato "19:00 - Descrição".'}
            className="ui-input font-[family-name:var(--font-ui-mono)] !text-xs"
          />
        </Section>
      )}

      {slide.type === 'sponsors' && (
        <Section title="Apoiadores" icon={Handshake}>
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <TextField label="Subtítulo" value={slide.content} onChange={set('content')} />
          <SponsorsField slide={slide} sponsors={slide.sponsors} onChange={(v) => updateSlideFields({ sponsors: v })} onFromSiteChange={(v) => updateSlideFields({ sponsorsFromSite: v })} />
        </Section>
      )}

      {WITH_TITLE_AND_TEXT.has(slide.type) && (
        <Section title="Texto" icon={Type}>
          {slide.type === 'club' && (
            <>
              <TextField label="Rótulo da comunidade" value={slide.communityLabel} onChange={set('communityLabel')} />
              <div className="grid grid-cols-2 gap-3">
                <TextField label="Organização" value={slide.organizationName} onChange={set('organizationName')} />
                <TextField label="Unidade" value={slide.organizationUnit} onChange={set('organizationUnit')} />
              </div>
            </>
          )}
          {slide.type === 'meetup' && <TextField label="Chamada (acima do título)" value={slide.kicker} onChange={set('kicker')} />}
          <TextField label="Título" value={slide.title} onChange={set('title')} />
          <TextField
            label={slide.type === 'waiting' ? 'Mensagens de espera' : slide.type === 'meetup' ? 'Subtítulo' : 'Texto'}
            value={slide.content}
            onChange={set('content')}
            textarea
            rows={slide.type === 'meetup' ? 3 : 5}
            hint={slide.type === 'waiting' ? 'Uma por linha. No telão elas alternam sozinhas a cada 5 segundos.' : undefined}
          />
          {((slide.type === 'cover' && mode === 'event') || slide.type === 'waiting' || slide.type === 'meetup') && (
            <div className="grid grid-cols-2 gap-3">
              <TextField label="Data / horário" value={slide.date} onChange={set('date')} />
              <TextField label="Local" value={slide.location} onChange={set('location')} />
            </div>
          )}
          {(slide.type === 'club' || slide.type === 'meetup') && <TextField label="Destaques" value={slide.highlights} onChange={set('highlights')} textarea rows={3} hint="Um por linha (até 6 etiquetas no banner)." />}
        </Section>
      )}

      {slide.type === 'meetup' && (
        <Section title="Apoiadores no banner" icon={Handshake}>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" className="ui-check mt-0.5" checked={slide.showSponsors !== false} onChange={(e) => updateSlideField('showSponsors', e.target.checked)} />
            <span className="text-[13px]">Mostrar a faixa de apoiadores</span>
          </label>
          {slide.showSponsors !== false && (
            <SponsorsField slide={slide} sponsors={slide.sponsors} onChange={(v) => updateSlideFields({ sponsors: v })} onFromSiteChange={(v) => updateSlideFields({ sponsorsFromSite: v })} />
          )}
        </Section>
      )}

      {MASCOT_TYPES.has(slide.type) && (
        <Section title="Mascote" icon={Smile}>
          {/* Um clique para o mascote do grupo (cadastrado no painel do site); ele entra no lugar dele no layout (acima do título, ou no fim da linha de data no Meetup) */}
          {!slide.mascotUrl && mascotUrl() && (
            <button type="button" className="ui-btn ui-btn-sm self-start" onClick={() => updateSlideField('mascotUrl', mascotUrl())}><Smile className="w-3.5 h-3.5" /> Usar {groupBrand().mascotName ? `o ${groupBrand().mascotName}` : 'o mascote'}</button>
          )}
          <ImageField label="Imagem" value={slide.mascotUrl} onChange={set('mascotUrl')} onRemove={slide.mascotUrl ? () => updateSlideField('mascotUrl', '') : undefined} scale={slide.type === 'meetup' ? undefined : slide.mascotScale} onScaleChange={slide.type === 'meetup' ? undefined : set('mascotScale')} />
        </Section>
      )}

      {slide.type === 'content' && (
        <Section title="Imagens" icon={Images}>
          <SelectField
            label="Disposição"
            value={slide.variant}
            onChange={set('variant')}
            options={[['vertical', 'Texto em cima, imagem embaixo'], ['horizontal', 'Texto à esquerda, imagem à direita'], ['image-top', 'Imagem em cima, texto embaixo']]}
          />
          <MultiImageField value={slide.imageUrl} onChange={set('imageUrl')} />
          <div className="grid grid-cols-2 gap-3">
            <div>
              <span className="ui-label">Tamanho · {slide.imageScale}%</span>
              <input type="range" min="30" max="500" value={slide.imageScale} onChange={(e) => updateSlideField('imageScale', Number(e.target.value))} className="ui-range h-9" aria-label="Tamanho das imagens" />
            </div>
            <SelectField label="Alinhamento" value={slide.imageAlign} onChange={set('imageAlign')} options={[['center', 'Centro'], ['flex-start', 'Início'], ['flex-end', 'Fim']]} />
          </div>
        </Section>
      )}

      {slide.type === 'club' && (
        <Section title="Site e redes" icon={Share2}>
          <TextField label="Link do QR Code" value={slide.siteUrl} onChange={set('siteUrl')} hint="Para onde o QR leva (ex.: seu Linktree). Aparece ao lado do QR." />
          <ImageField
            label="QR Code (opcional)"
            value={slide.qrCodeImage}
            onChange={set('qrCodeImage')}
            onRemove={slide.qrCodeImage ? () => updateSlideField('qrCodeImage', '') : undefined}
            hint="Vazio = gerado automaticamente a partir da URL do site."
          />
          <div>
            <span className="ui-label">Tamanho do QR · {slide.qrCodeScale ?? 100}%</span>
            <input type="range" min="40" max="250" value={slide.qrCodeScale ?? 100} onChange={(e) => updateSlideField('qrCodeScale', Number(e.target.value))} className="ui-range" aria-label="Tamanho do QR Code" />
          </div>
          <TextField label="Site" value={slide.website} onChange={set('website')} placeholder="www.seusite.com.br" hint="Aparece com um ícone de globo em “Conecte-se com o clube”." />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Instagram" value={slide.instagram} onChange={set('instagram')} placeholder="@usuario" />
            <TextField label="LinkedIn" value={slide.linkedin} onChange={set('linkedin')} placeholder="/company/..." />
            <TextField label="YouTube" value={slide.youtube} onChange={set('youtube')} placeholder="@canal" />
            <TextField label="Meetup" value={slide.meetup} onChange={set('meetup')} placeholder="nome-do-grupo" />
          </div>
          <TextField label="E-mail" value={slide.email} onChange={set('email')} placeholder="contato@clube.com" type="email" />
        </Section>
      )}

      {HEADER_ICON_TYPES.has(slide.type) && (
        <Section title="Ícone do título" icon={Shapes}>
          <IconField
            value={slide.badgeIcon}
            onChange={set('badgeIcon')}
            defaultLabel={slide.type === 'content' ? 'Número' : 'Padrão'}
            label="Ícone oficial do kit"
            hint="Os ícones do AWS Student Builder Group, na cor que combina com o destaque."
          />
        </Section>
      )}

      {slide.type !== 'certificate' && <PhotoSection />}

      <Section
        title="Cor de destaque"
        icon={Palette}
        action={
          slides.length > 1 && !sameColorEverywhere ? (
            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={() => updateAllSlides({ color: slide.color })} title="Usar esta cor em todos os slides">
              <PaintBucket className="w-3.5 h-3.5" /> Em todos
            </button>
          ) : null
        }
      >
        <ColorField label="Cor" value={slide.color} onChange={set('color')} />
      </Section>

      {slide.type.startsWith('deck-') && (
        <Section title="Notas do apresentador" icon={NotebookPen}>
          <TextField label="Notas" value={slide.notes} onChange={set('notes')} textarea rows={4} placeholder="O que falar neste slide…" hint="Não aparecem no slide: só no modo Apresentar (tecla N) e no PowerPoint exportado." />
        </Section>
      )}

      {slide.type !== 'club' && slide.type !== 'certificate' && (
        <Section
          title="Rodapé"
          icon={Hash}
          action={
            slides.length > 1 && !sameTagsEverywhere ? (
              <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={() => updateAllSlides({ tags: slide.tags })} title="Usar estas hashtags em todos os slides">
                <Hash className="w-3.5 h-3.5" /> Em todos
              </button>
            ) : null
          }
        >
          <TextField
            label={slide.type.startsWith('deck-') ? 'Rodapé' : 'Hashtags'}
            value={slide.tags}
            onChange={set('tags')}
            placeholder="#AWS #Cloud"
            hint="Aparecem no componente Hashtags (aba Elementos), que dá para colocar em qualquer lugar do slide."
          />

        </Section>
      )}
      <TypographySection />
      </>}
    </div>
  );
}
