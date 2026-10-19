import BrandIcon from '../BrandIcon';
import PixelIcon from './PixelIcon';
import { useBase64 } from '../../../hooks/useImage';
import { EMPTY_IMAGE } from '../../../utils/image';
import { ICON_COLORS, PIXEL_FALLBACK, iconColorOn } from '../../../data/brand';
import { Calendar, Clock, MapPin, Users } from 'lucide-react';
import { ArrowDown, ArrowDownLeft, ArrowDownRight, ArrowLeft, ArrowRight, ArrowUp, ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { TEXT_SIZES, drawnRect, elementIconColor, isComponent } from '../../../data/freeElements';
import { HL, MONO, panelStyle, readableOn } from './gridStyle';
import { GridCounter, GridSwipe, GridTags } from './GridComponents';

// Ícones e imagens livres do slide (ver data/freeElements.js): cada um ocupa um retângulo da grade
// (posição e tamanho em células, em passos de meia célula) e fica centralizado nele. A ordem do array é a
// das camadas. Mesmo componente do palco, das miniaturas e da exportação.

function IconElement({ el, color }) {
  const pixel = PIXEL_FALLBACK[el.icon];
  const hex = ICON_COLORS.find((c) => c.id === color)?.hex ?? '#ffffff';
  return (
    <BrandIcon
      name={el.icon}
      color={color}
      style={{ width: '100%', height: '100%' }}
      fallback={pixel ? <PixelIcon name={pixel} color={hex} style={{ width: '100%', height: '100%' }} /> : null}
    />
  );
}

/**
 * Ícone em célula (el.boxed): o ícone do kit dentro de um quadrado da cor de destaque, como os ícones dos títulos e das
 * datas do kit. Solto no canto, o desenho em pixel parecia "quebrado"; dentro da célula fica intencional.
 */
function BoxedIconElement({ el, hl }) {
  const fill = ICON_COLORS.find((c) => c.id === el.color)?.hex ?? hl;
  return (
    <div className="w-full h-full flex items-center justify-center" style={{ backgroundColor: fill }}>
      <div style={{ width: '52%', height: '52%' }}><IconElement el={el} color={iconColorOn(readableOn(fill))} /></div>
    </div>
  );
}

function ImageElement({ el, cell, t }) {
  const src = useBase64(el.src);
  const framed = Boolean(el.frame);
  return (
    <div className="w-full h-full flex items-center justify-center" style={framed ? { ...panelStyle(t), padding: Math.round(cell * 0.15) } : undefined}>
      {el.src ? (
        <img
          src={src || EMPTY_IMAGE}
          alt=""
          className="block w-full h-full"
          // "Branca em fundos escuros": para logos de uma cor só
          style={{ objectFit: el.fit === 'cover' ? 'cover' : 'contain', filter: el.invert && t.dark ? 'brightness(0) invert(1)' : 'none' }}
        />
      ) : null}
    </div>
  );
}

const hexOf = (id) => ICON_COLORS.find((c) => c.id === id)?.hex;

// Texto livre: o que a pessoa escrever, no tamanho (P a GG, em fração da célula), peso, alinhamento e cor escolhidos.
// Fica centralizado na vertical na caixa; o que passar dela é cortado.
function TextElement({ el, cell, t }) {
  const align = el.align === 'center' ? 'center' : el.align === 'right' ? 'flex-end' : 'flex-start';
  return (
    <div className="w-full h-full flex items-center overflow-hidden" style={{ justifyContent: align, padding: `0 ${Math.round(cell * 0.12)}px` }}>
      <span
        style={{
          fontFamily: el.font === 'theme' ? 'inherit' : MONO,
          fontSize: Math.round(cell * (TEXT_SIZES[el.size]?.size ?? TEXT_SIZES.m.size)),
          fontWeight: el.weight === 'bold' ? 700 : 400,
          lineHeight: 1.25,
          textAlign: el.align || 'left',
          color: hexOf(el.color) ?? t.fg,
          whiteSpace: 'pre-wrap',
          overflowWrap: 'anywhere',
          maxHeight: '100%',
          overflow: 'hidden',
        }}
      >
        {el.text}
      </span>
    </div>
  );
}

// Bloco colorido (cheio ou só contorno), como os blocos decorativos do kit
function ShapeElement({ el, accent }) {
  const color = hexOf(el.color) ?? accent;
  return <div className="w-full h-full" style={el.style === 'outline' ? { boxShadow: `inset 0 0 0 calc(${HL} * 3) ${color}` } : { background: color }} />;
}

const CHIP_ICON = { calendar: Calendar, pin: MapPin, clock: Clock, people: Users };
const ARROWS = { right: ArrowRight, left: ArrowLeft, up: ArrowUp, down: ArrowDown, 'up-right': ArrowUpRight, 'down-right': ArrowDownRight, 'up-left': ArrowUpLeft, 'down-left': ArrowDownLeft };

// Chip de data/local/hora: célula colorida com o ícone + texto mono num painel (como a data e o local da capa)
function ChipElement({ el, cell, t, context }) {
  const { hl, u } = context;
  const fill = hexOf(el.color) ?? hl;
  const Icon = CHIP_ICON[el.icon];
  return (
    <div className="flex items-stretch w-full h-full" style={panelStyle(t)}>
      {Icon && (
        <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: fill, color: readableOn(fill) }}>
          <Icon style={{ width: cell * 0.36, height: cell * 0.36 }} />
        </span>
      )}
      <span className="flex-1 min-w-0 flex items-center justify-center" style={{ padding: `0 ${Math.round(u * 0.2)}px` }}>
        <span className="truncate whitespace-nowrap" style={{ fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{el.text}</span>
      </span>
    </div>
  );
}

// Selo: etiqueta de cor cheia com texto mono em maiúsculas ("NOVO", "INSCRIÇÕES ABERTAS")
function BadgeElement({ el, context }) {
  const { hl, u } = context;
  const fill = hexOf(el.color) ?? hl;
  return (
    <div className="flex items-center justify-center w-full h-full overflow-hidden" style={{ backgroundColor: fill, color: readableOn(fill), padding: `0 ${Math.round(u * 0.2)}px` }}>
      <span className="truncate whitespace-nowrap" style={{ fontFamily: MONO, fontSize: Math.round(u * 0.24), fontWeight: 500, letterSpacing: '0.12em', textTransform: 'uppercase' }}>{el.text}</span>
    </div>
  );
}

// Seta apontando para uma das 8 direções, na cor escolhida
function ArrowElement({ el, accent }) {
  const Arrow = ARROWS[el.dir] || ArrowRight;
  return (
    <div className="w-full h-full flex items-center justify-center" style={{ color: hexOf(el.color) ?? accent }}>
      <Arrow style={{ width: '100%', height: '100%' }} strokeWidth={1.75} />
    </div>
  );
}

// Linha divisória: horizontal se o elemento é mais largo que alto, vertical no contrário, no meio da caixa
function LineElement({ el, accent }) {
  const color = hexOf(el.color) ?? accent;
  const horizontal = el.w >= el.h;
  return (
    <div className="w-full h-full flex items-center justify-center">
      <div style={horizontal ? { width: '100%', height: `calc(${HL} * 3)`, background: color } : { height: '100%', width: `calc(${HL} * 3)`, background: color }} />
    </div>
  );
}

// QR Code de um link, em quadrado branco (lido por qualquer câmera)
function QrElement({ el }) {
  const url = (el.url || '').trim();
  const src = useBase64(url ? `https://api.qrserver.com/v1/create-qr-code/?size=480x480&margin=0&data=${encodeURIComponent(url)}` : '');
  return (
    <div className="w-full h-full flex items-center justify-center" style={{ background: '#ffffff', padding: '8%' }}>
      {src ? <img src={src} alt="" className="block w-full h-full object-contain" /> : null}
    </div>
  );
}

// `context`: o que os componentes precisam do slide (número, hashtags, "Salvar post"...) e as cores do card
function ComponentElement({ el, cell, t, context }) {
  const { slide, position, total, isBackcover, hl, onHl, u } = context;
  if (el.kind === 'counter') return <GridCounter t={t} u={u} hl={hl} onHl={onHl} current={position} total={total} />;
  if (el.kind === 'tags') return <GridTags t={t} cell={cell} u={u} hl={hl} onHl={onHl} text={slide.tags} />;
  return <GridSwipe u={u} hl={hl} onHl={onHl} isBackcover={isBackcover} />;
}

export default function FreeElements({ elements, cell, t, accent, context }) {
  return elements.map((el) => {
    const d = drawnRect(el); // os de meia célula ficam no centro da célula, entre os quatro quadradinhos
    return (
      <div
        key={el.id}
        data-free-element={el.id}
        className="absolute"
        style={{ left: d.x * cell, top: d.y * cell, width: d.w * cell, height: d.h * cell, zIndex: 8 }}
      >
        {isComponent(el)
          ? <ComponentElement el={el} cell={cell} t={t} context={context} />
          : el.kind === 'icon'
            ? (el.boxed ? <BoxedIconElement el={el} hl={context.hl} /> : <IconElement el={el} color={elementIconColor(el.color, accent, t.dark)} />)
            : el.kind === 'text'
              ? <TextElement el={el} cell={cell} t={t} />
              : el.kind === 'shape'
                ? <ShapeElement el={el} accent={accent} />
                : el.kind === 'qr'
                  ? <QrElement el={el} />
                  : el.kind === 'chip'
                    ? <ChipElement el={el} cell={cell} t={t} context={context} />
                    : el.kind === 'badge'
                      ? <BadgeElement el={el} context={context} />
                      : el.kind === 'arrow'
                        ? <ArrowElement el={el} accent={accent} />
                        : el.kind === 'line'
                          ? <LineElement el={el} accent={accent} />
                          : <ImageElement el={el} cell={cell} t={t} />}
      </div>
    );
  });
}
