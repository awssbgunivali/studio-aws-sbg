import { useEffect, useState } from 'react';
import { addFavorite, loadFavorites, removeFavorite } from '../../lib/elementFavorites';
import { generateId } from '../../utils/id';
import { useToast } from '../Toast';
import { AlignCenterHorizontal, AlignCenterVertical, ArrowDown, ArrowUp, AlignCenter, AlignLeft, AlignRight, ArrowRight, Calendar, Copy, CopyPlus, Hash, ImagePlus, Minus, MousePointer2, Move, PawPrint, Plus, QrCode, Shapes, Square, Stamp, Star, Tag, Trash2, Type, X } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { BRAND_ICONS, ICON_COLORS } from '../../data/brand';
import { ARROW_DIRS, CHIP_ICONS, COMPONENTS, MAX_ELEMENTS, STEP, TEXT_SIZES, hasFixedHeight, isComponent, kindLabel } from '../../data/freeElements';
import { AWS_LOGO_URL } from '../../data/theme';
import { mascotUrl } from '../../lib/groupBrand';
import BrandLogoChips from './BrandLogoChips';
import IconField from '../fields/IconField';
import ImageField from '../fields/ImageField';
import SectionTitle from '../ui/SectionTitle';

const label = (el) => {
  if (el.kind in COMPONENTS || ['text', 'shape', 'qr', 'chip', 'badge', 'arrow', 'line'].includes(el.kind)) return kindLabel(el);
  if (el.kind === 'icon') return BRAND_ICONS.find((i) => i.id === el.icon)?.label ?? 'Ícone';
  return el.src === AWS_LOGO_URL || /\/logos\//.test(el.src || '') ? 'Logo' : 'Imagem';
};
const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

/** Número com − e +: confirma ao sair do campo ou com Enter (digitar "1," não briga com o valor) */
function NumField({ label: text, value, min, max, onCommit }) {
  const [draft, setDraft] = useState(fmt(value));
  useEffect(() => setDraft(fmt(value)), [value]);
  const commit = (v) => {
    const n = Number(String(v).replace(',', '.'));
    if (Number.isFinite(n)) onCommit(Math.min(Math.max(n, min), max));
    else setDraft(fmt(value));
  };
  const step = (dir) => commit(value + dir * STEP);
  return (
    <div>
      <span className="ui-label">{text}</span>
      <div className="flex items-center gap-1">
        <button type="button" className="ui-icon-btn ui-icon-btn-sm flex-shrink-0" onClick={() => step(-1)} aria-label={`Diminuir ${text}`} disabled={value <= min}><Minus className="w-3.5 h-3.5" /></button>
        <input
          className="ui-input !px-1 text-center tabular-nums"
          inputMode="decimal"
          value={draft}
          aria-label={text}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={() => commit(draft)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(draft); } e.stopPropagation(); }}
        />
        <button type="button" className="ui-icon-btn ui-icon-btn-sm flex-shrink-0" onClick={() => step(1)} aria-label={`Aumentar ${text}`} disabled={value >= max}><Plus className="w-3.5 h-3.5" /></button>
      </div>
    </div>
  );
}

function ColorChips({ value, onChange, autoHint = 'Combina com a cor de destaque do slide' }) {
  const chip = (active) => `h-7 min-w-7 px-2 rounded-md text-[11px] font-medium border transition-colors ${active ? 'border-ui-accent text-ui-accent bg-ui-accent-soft' : 'border-ui-line text-ui-muted hover:text-ui-text'}`;
  return (
    <div role="radiogroup" aria-label="Cor do ícone">
      <span className="ui-label">Cor</span>
      <div className="flex flex-wrap gap-1.5 items-center">
        <button type="button" role="radio" aria-checked={!value} className={chip(!value)} onClick={() => onChange('')} title={autoHint}>Auto</button>
        {ICON_COLORS.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value === c.id}
            aria-label={c.label}
            title={c.label}
            onClick={() => onChange(c.id)}
            className={`w-7 h-7 rounded-md ${value === c.id ? 'shadow-[0_0_0_2px_var(--color-ui-1),0_0_0_4px_var(--color-ui-accent)]' : 'shadow-[inset_0_0_0_1px_oklch(1_0_0/0.25)]'}`}
            style={{ backgroundColor: c.hex }}
          />
        ))}
      </div>
    </div>
  );
}

// Ícones e imagens livres do slide: colocados em qualquer coluna e linha da grade, no tamanho que quiser
// (em células, passos de meia célula). No palco também dá para arrastar e puxar os cantos.
export default function ElementsPanel() {
  const { elements, elementMetrics: m, selectedElementId, setSelectedElementId, addElement, updateElement, removeElement, duplicateElement, copyElementTo, reorderElement, slides, currentSlideIndex } = useAppState();
  const { showToast } = useToast();
  const [favorites, setFavorites] = useState(loadFavorites);
  const selected = elements.find((e) => e.id === selectedElementId) ?? null;
  const full = elements.length >= MAX_ELEMENTS;
  const item = (active) => `flex items-center gap-2 h-9 pl-2.5 pr-1 rounded-lg text-[12px] transition-colors ${active ? 'bg-ui-accent-soft text-ui-accent' : 'hover:bg-ui-2 text-ui-text'}`;

  return (
    <section className="ui-section" aria-label="Ícones e imagens livres">
      <div className="mb-3">
        <SectionTitle icon={Move}>Elementos do slide</SectionTitle>
        <p className="ui-hint !mt-1">Logo, texto, ícones, imagens, QR Code e blocos: coloque em qualquer coluna e linha da grade. Arraste no slide ou escreva a posição.</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('image', { src: AWS_LOGO_URL, invert: true, w: 2, h: 1, at: { x: 1, y: 1 } })} title="Logo da AWS (uma imagem como outra qualquer)"><Stamp className="w-4 h-4" /> Logo</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('icon')}><Shapes className="w-4 h-4" /> Ícone</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('image')}><ImagePlus className="w-4 h-4" /> Imagem</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('text')}><Type className="w-4 h-4" /> Texto</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('shape')}><Square className="w-4 h-4" /> Bloco</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('qr')}><QrCode className="w-4 h-4" /> QR Code</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('badge')} title="Etiqueta de cor cheia: NOVO, INSCRIÇÕES ABERTAS…"><Tag className="w-4 h-4" /> Selo</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('chip')} title="Data, local ou hora, como na capa"><Calendar className="w-4 h-4" /> <span className="truncate">Data</span></button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('arrow')}><ArrowRight className="w-4 h-4" /> Seta</button>
        <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('line')} title="Linha divisória"><span className="w-4 h-px bg-current" /> Linha</button>
        {mascotUrl() && <button type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full} onClick={() => addElement('image', { src: mascotUrl(), fit: 'contain', w: 4, h: 4 })} title="O mascote do grupo"><PawPrint className="w-4 h-4" /> Mascote</button>}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2" role="group" aria-label="Componentes do card">
        {Object.entries(COMPONENTS).map(([kind, c]) => {
          const has = elements.some((e) => e.kind === kind);
          return (
            <button key={kind} type="button" className="ui-btn !px-1.5 !gap-1.5 !text-[12.5px]" disabled={full || has} onClick={() => addElement(kind)} title={has ? `${c.label}: já está neste slide` : `Adicionar: ${c.label}`}>
              {kind === 'tags' ? <Hash className="w-3.5 h-3.5 flex-shrink-0" /> : <MousePointer2 className="w-3.5 h-3.5 flex-shrink-0" />} <span className="truncate">{kind === 'swipe' ? 'Deslize' : c.label}</span>
            </button>
          );
        })}
      </div>

      {favorites.length > 0 && (
        <div className="mt-3">
          <span className="ui-label">Favoritos</span>
          <ul className="flex flex-wrap gap-1.5" aria-label="Favoritos">
            {favorites.map((f) => (
              <li key={f.id} className="flex items-center rounded-md border border-ui-line bg-ui-2 text-[11px]">
                <button
                  type="button"
                  className="h-7 pl-1.5 pr-1 flex items-center gap-1.5 hover:text-ui-accent disabled:opacity-40"
                  disabled={full}
                  onClick={() => { const { id: _id, ...rest } = f; addElement(f.kind, rest); }}
                  title="Colocar no slide"
                >
                  {f.kind === 'image' && f.src ? <img src={f.src} alt="" className="w-5 h-5 object-contain rounded-sm" /> : null}
                  {label(f)}
                </button>
                <button type="button" className="h-7 w-6 flex items-center justify-center text-ui-faint hover:text-ui-danger" onClick={() => setFavorites((l) => removeFavorite(l, f.id))} aria-label={`Tirar ${label(f)} dos favoritos`}><X className="w-3 h-3" /></button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {elements.length > 0 && (
        <ul className="mt-3 flex flex-col gap-0.5" aria-label="Camadas (a de cima fica na frente)">
          {[...elements].reverse().map((el) => {
            const active = el.id === selectedElementId;
            return (
              <li key={el.id} className={item(active)}>
                <button type="button" className="flex-1 min-w-0 text-left truncate h-full" onClick={() => setSelectedElementId(active ? null : el.id)} aria-pressed={active}>
                  {label(el)} <span className="text-ui-faint tabular-nums">· C{fmt(el.x + 1)} L{fmt(el.y + 1)}</span>
                </button>
                {active && (
                  <span className="flex items-center">
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => reorderElement(el.id, 1)} aria-label="Trazer para a frente" title="Para a frente"><ArrowUp className="w-3.5 h-3.5" /></button>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => reorderElement(el.id, -1)} aria-label="Enviar para trás" title="Para trás"><ArrowDown className="w-3.5 h-3.5" /></button>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm" onClick={() => duplicateElement(el.id)} aria-label="Duplicar" title="Duplicar (Ctrl+D)" disabled={full}><Copy className="w-3.5 h-3.5" /></button>
                    <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" onClick={() => removeElement(el.id)} aria-label="Excluir" title="Excluir (Delete)"><Trash2 className="w-3.5 h-3.5" /></button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {selected && (
        <div className="mt-4 flex flex-col gap-3.5 pt-4 border-t border-ui-line">
          <div className="grid grid-cols-2 gap-x-3 gap-y-2.5">
            <NumField label="Coluna" value={selected.x + 1} min={1} max={m.cols} onCommit={(v) => updateElement(selected.id, { x: v - 1 })} />
            <NumField label="Linha" value={selected.y + 1} min={1} max={m.R} onCommit={(v) => updateElement(selected.id, { y: v - 1 })} />
            {!COMPONENTS[selected.kind]?.fixedW && <NumField label="Largura" value={selected.w} min={hasFixedHeight(selected) ? 2 : STEP} max={m.cols} onCommit={(v) => updateElement(selected.id, { w: v })} />}
            {!hasFixedHeight(selected) && <NumField label="Altura" value={selected.h} min={STEP} max={m.R} onCommit={(v) => updateElement(selected.id, { h: v })} />}
          </div>
          <div className="flex gap-2">
            <button type="button" className="ui-btn ui-btn-sm flex-1" onClick={() => updateElement(selected.id, { x: (m.cols - selected.w) / 2 })}><AlignCenterVertical className="w-3.5 h-3.5 flex-shrink-0" /> <span className="truncate">Centro horizontal</span></button>
            <button type="button" className="ui-btn ui-btn-sm flex-1" onClick={() => updateElement(selected.id, { y: (m.R - selected.h) / 2 })}><AlignCenterHorizontal className="w-3.5 h-3.5 flex-shrink-0" /> <span className="truncate">Centro vertical</span></button>
          </div>
          <button
            type="button"
            className="ui-btn ui-btn-sm"
            onClick={() => {
              const { list, status } = addFavorite(favorites, selected, generateId());
              setFavorites(list);
              showToast({ added: 'Salvo nos favoritos: use em qualquer projeto.', exists: 'Já está nos favoritos.', empty: 'Escolha a imagem antes de favoritar.', 'too-big': 'Imagem grande demais para guardar. Use uma da galeria ou da aba Marca.', full: 'Os favoritos estão cheios: tire algum.' }[status], status === 'added' ? 'success' : 'info');
            }}
          ><Star className="w-3.5 h-3.5 flex-shrink-0" /> Salvar nos favoritos</button>
          {slides.length > 1 && (
            <div className="flex flex-col gap-2">
              <button type="button" className="ui-btn ui-btn-sm" onClick={() => copyElementTo(selected.id, 'all')}><CopyPlus className="w-3.5 h-3.5 flex-shrink-0" /> Copiar para todos os slides</button>
              <label>
                <span className="sr-only">Copiar para o slide</span>
                <select className="ui-input" value="" onChange={(e) => e.target.value !== '' && copyElementTo(selected.id, Number(e.target.value))}>
                  <option value="">Copiar para o slide…</option>
                  {slides.map((s, i) => i !== currentSlideIndex && <option key={s.id} value={i}>Slide {i + 1}{s.title?.trim() ? ` · ${s.title.trim().slice(0, 28)}` : ''}</option>)}
                </select>
              </label>
            </div>
          )}
          <p className="ui-hint !mt-0">A grade deste formato tem {m.cols} colunas e {m.R} linhas. O elemento fica centralizado dentro do retângulo escolhido.</p>

          {isComponent(selected) ? (
            <p className="ui-hint !mt-0">
              {selected.kind === 'tags' && 'O texto vem do campo Rodapé/Hashtags deste slide. Se estiver cortado, aumente a largura.'}
              {selected.kind === 'counter' && 'O número vem da posição do slide no projeto.'}
              {selected.kind === 'swipe' && 'Vira “Salvar post” no slide de chamada final.'}
              {' '}A altura é sempre 1 célula.
            </p>
          ) : selected.kind === 'text' ? (
            <>
              <label>
                <span className="ui-label">Texto</span>
                <textarea className="ui-input" rows={3} value={selected.text ?? ''} maxLength={400} onChange={(e) => updateElement(selected.id, { text: e.target.value })} />
              </label>
              <div>
                <span className="ui-label">Tamanho</span>
                <div role="radiogroup" aria-label="Tamanho do texto" className="ui-segmented w-full">
                  {Object.entries(TEXT_SIZES).map(([key, s]) => (
                    <button key={key} type="button" role="radio" aria-checked={(selected.size || 'm') === key} aria-pressed={(selected.size || 'm') === key} onClick={() => updateElement(selected.id, { size: key })}>{s.label}</button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className="ui-label">Alinhamento</span>
                  <div role="radiogroup" aria-label="Alinhamento do texto" className="ui-segmented w-full">
                    {[['left', AlignLeft, 'À esquerda'], ['center', AlignCenter, 'Centralizado'], ['right', AlignRight, 'À direita']].map(([key, I, text]) => (
                      <button key={key} type="button" role="radio" aria-checked={(selected.align || 'left') === key} aria-pressed={(selected.align || 'left') === key} aria-label={text} title={text} onClick={() => updateElement(selected.id, { align: key })}><I className="w-4 h-4" /></button>
                    ))}
                  </div>
                </div>
                <div>
                  <span className="ui-label">Peso</span>
                  <div role="radiogroup" aria-label="Peso do texto" className="ui-segmented w-full">
                    <button type="button" role="radio" aria-checked={selected.weight !== 'bold'} aria-pressed={selected.weight !== 'bold'} onClick={() => updateElement(selected.id, { weight: 'normal' })}>Normal</button>
                    <button type="button" role="radio" aria-checked={selected.weight === 'bold'} aria-pressed={selected.weight === 'bold'} onClick={() => updateElement(selected.id, { weight: 'bold' })}>Negrito</button>
                  </div>
                </div>
              </div>
              <div role="radiogroup" aria-label="Fonte do texto" className="ui-segmented w-full">
                <button type="button" role="radio" aria-checked={selected.font !== 'theme'} aria-pressed={selected.font !== 'theme'} onClick={() => updateElement(selected.id, { font: 'mono' })}>Mono AWS</button>
                <button type="button" role="radio" aria-checked={selected.font === 'theme'} aria-pressed={selected.font === 'theme'} onClick={() => updateElement(selected.id, { font: 'theme' })}>Fonte do projeto</button>
              </div>
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} autoHint="Cor do texto do tema (clara no fundo escuro, escura no claro)" />
            </>
          ) : selected.kind === 'chip' || selected.kind === 'badge' ? (
            <>
              <label>
                <span className="ui-label">{selected.kind === 'badge' ? 'Texto do selo' : 'Texto'}</span>
                <input className="ui-input" value={selected.text ?? ''} maxLength={60} onChange={(e) => updateElement(selected.id, { text: e.target.value })} placeholder={selected.kind === 'badge' ? 'NOVO' : '15 OUT · 19h'} />
              </label>
              {selected.kind === 'chip' && (
                <label>
                  <span className="ui-label">Ícone</span>
                  <select className="ui-input" value={selected.icon ?? 'calendar'} onChange={(e) => updateElement(selected.id, { icon: e.target.value })}>
                    {Object.entries(CHIP_ICONS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                  </select>
                </label>
              )}
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} autoHint="Cor de destaque do slide" />
              <p className="ui-hint !mt-0">A altura é sempre 1 célula. Aumente a largura se o texto ficar cortado.</p>
            </>
          ) : selected.kind === 'arrow' ? (
            <>
              <label>
                <span className="ui-label">Direção</span>
                <select className="ui-input" value={selected.dir ?? 'right'} onChange={(e) => updateElement(selected.id, { dir: e.target.value })}>
                  {Object.entries(ARROW_DIRS).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
                </select>
              </label>
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} autoHint="Cor de destaque do slide" />
            </>
          ) : selected.kind === 'line' ? (
            <>
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} autoHint="Cor de destaque do slide" />
              <p className="ui-hint !mt-0">Mais larga que alta = linha horizontal; mais alta que larga = vertical.</p>
            </>
          ) : selected.kind === 'shape' ? (
            <>
              <div role="radiogroup" aria-label="Estilo do bloco" className="ui-segmented w-full">
                <button type="button" role="radio" aria-checked={selected.style !== 'outline'} aria-pressed={selected.style !== 'outline'} onClick={() => updateElement(selected.id, { style: 'solid' })}>Cheio</button>
                <button type="button" role="radio" aria-checked={selected.style === 'outline'} aria-pressed={selected.style === 'outline'} onClick={() => updateElement(selected.id, { style: 'outline' })}>Só contorno</button>
              </div>
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} autoHint="Cor de destaque do slide" />
            </>
          ) : selected.kind === 'qr' ? (
            <label>
              <span className="ui-label">Link do QR Code</span>
              <input className="ui-input" value={selected.url ?? ''} maxLength={300} placeholder="https://..." onChange={(e) => updateElement(selected.id, { url: e.target.value })} />
              <p className="ui-hint">Quem escanear abre esse endereço. Fica num quadrado branco para a câmera ler bem.</p>
            </label>
          ) : selected.kind === 'icon' ? (
            <>
              <IconField value={selected.icon} onChange={(v) => v && updateElement(selected.id, { icon: v })} allowDefault={false} label="Ícone" />
              <label className="flex items-center gap-2 text-[13px]">
                <input type="checkbox" className="ui-check" checked={Boolean(selected.boxed)} onChange={(e) => updateElement(selected.id, { boxed: e.target.checked })} />
                Em célula (quadrado colorido, como os ícones dos títulos)
              </label>
              <ColorChips value={selected.color} onChange={(v) => updateElement(selected.id, { color: v })} />
            </>
          ) : (
            <>
              <ImageField label="Imagem do elemento" value={selected.src} onChange={(v) => updateElement(selected.id, { src: v })} maxDimension={1400} />
              <div role="radiogroup" aria-label="Encaixe da imagem" className="ui-segmented w-full">
                <button type="button" role="radio" aria-checked={selected.fit !== 'cover'} aria-pressed={selected.fit !== 'cover'} onClick={() => updateElement(selected.id, { fit: 'contain' })}>Inteira</button>
                <button type="button" role="radio" aria-checked={selected.fit === 'cover'} aria-pressed={selected.fit === 'cover'} onClick={() => updateElement(selected.id, { fit: 'cover' })}>Preencher</button>
              </div>
              <label className="flex items-start gap-2.5 text-[12px] text-ui-muted cursor-pointer">
                <input type="checkbox" className="ui-check mt-px" checked={Boolean(selected.invert)} onChange={(e) => updateElement(selected.id, { invert: e.target.checked })} />
                <span>Branca em fundos escuros <span className="text-ui-faint">(para logos de uma cor só)</span></span>
              </label>
              <BrandLogoChips group="aws" url={selected.src} invert={selected.invert} onPick={({ url, invert }) => updateElement(selected.id, { src: url, invert })} />
              <label className="flex items-center gap-2.5 text-[12px] text-ui-muted cursor-pointer">
                <input type="checkbox" className="ui-check" checked={Boolean(selected.frame)} onChange={(e) => updateElement(selected.id, { frame: e.target.checked })} /> Moldura da grade (fundo e linha)
              </label>
            </>
          )}
        </div>
      )}
    </section>
  );
}
