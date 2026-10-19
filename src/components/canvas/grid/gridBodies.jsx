import { useEffect, useState } from 'react';
import { Calendar, Globe, Mail, MapPin } from 'lucide-react';
import PixelIcon from './PixelIcon';
import BrandIcon from '../BrandIcon';
import { iconColorOn } from '../../../data/brand';
import { InstagramIcon, LinkedinIcon, MeetupIcon, YoutubeIcon } from '../BrandIcons';
import { useBase64, useBase64List } from '../../../hooks/useImage';
import { EMPTY_IMAGE } from '../../../utils/image';
import { autoTitleSize } from '../../../utils/text';
import { normalizeSponsors } from '../../../utils/sponsors';
import { slideSponsors, useSiteSponsors } from '../../../lib/siteSponsors';
import GridImages, { useImageBudget } from './GridImages';
import { HL, HL_NEG, MONO, eyebrowStyle, panelStyle, titleStyle } from './gridStyle';

// Corpos dos slides no layout "Grade AWS SBG". Tudo mede em células (`cell`, em px): blocos
// com altura de 1 célula, painéis que o GridCard arredonda para múltiplos da célula
// (data-snap / data-snap-w) e ícones pixelados — os mesmos componentes visuais do site.
// Props comuns: t (tema: bg/fg/muted/line), cell, hl (cor de preenchimento de destaque) e
// onHl (cor do texto sobre ela).

export const pad = (cell) => Math.round(cell * 0.33);

/**
 * Ícone do cabeçalho do painel: o oficial do kit (slide.badgeIcon escolhe outro; `id` é o padrão do tipo
 * de slide), na cor que contrasta com o preenchimento. Sem o arquivo no bucket, volta ao desenho antigo.
 */
export function HeaderIcon({ id, pixel, slide, cell, onHl, size = 0.56 }) {
  const side = cell * size;
  return (
    <BrandIcon
      name={slide?.badgeIcon || id}
      color={iconColorOn(onHl)}
      style={{ width: side, height: side }}
      fallback={<PixelIcon name={pixel} color={onHl} style={{ width: cell * 0.5, height: cell * 0.5 }} />}
    />
  );
}

/** Faixa de cabeçalho de painel: célula quadrada colorida (número/ícone) + título */
export function PanelHeader({ t, cell, u, hl, onHl, badge, children }) {
  return (
    <div data-snap className="flex items-stretch" style={{ minHeight: cell, boxShadow: `inset 0 ${HL_NEG} 0 ${t.line}` }}>
      <span className="flex items-center justify-center shrink-0" style={{ width: cell, minHeight: cell, backgroundColor: hl, color: onHl, fontFamily: MONO, fontSize: Math.round(u * 0.32) }}>
        {badge}
      </span>
      <div className="flex-1 min-w-0 self-center" style={{ padding: `${Math.round(cell * 0.18)}px ${pad(cell)}px` }}>{children}</div>
    </div>
  );
}

/**
 * Mascote dentro do layout (capa, chamada final, slide final da apresentação): um bloco do fluxo, acima do título, com
 * altura em células inteiras. Fica no lugar dele e o texto se organiza em volta (em vez de um adesivo solto no canto).
 */
export function MascotBlock({ url, scale = 100, cell, p = 0 }) {
  const b64 = useBase64(url);
  if (!b64) return null;
  const n = Math.min(4, Math.max(1, Math.round(2 * ((scale ?? 100) / 100))));
  // A imagem ocupa ~70% do bloco, encostada em cima: sobra um respiro até o título (colado nele, pesava)
  return (
    <div data-snap className="flex items-start" style={{ height: n * cell, padding: `0 ${p}px` }}>
      <img src={b64} alt="" style={{ height: n * cell * 0.72, width: 'auto', objectFit: 'contain' }} />
    </div>
  );
}

/**
 * O título mono não pode passar da área de texto: com a foto ocupando metade da capa, uma palavra grande ("Serverless")
 * invadia a foto. Limita o tamanho para a maior palavra caber na largura que sobra (a letra mono tem ~0,6 do tamanho).
 */
export function fitTitleToWidth(title, size, contentCols, cell) {
  if (!contentCols || !title) return size;
  const longest = Math.max(...String(title).split(/\s+/).map((w) => w.length), 1);
  const room = contentCols * cell - 2 * pad(cell);
  return Math.max(Math.round(cell * 0.3), Math.min(size, Math.floor(room / (longest * 0.62))));
}

/** Capa e Chamada Final: título mono grande, texto e (na capa de evento) data/local em células */
export function GridCoverBody({ slide, t, cell, u, hl, onHl, accent, contentCols }) {
  const size = fitTitleToWidth(slide.title, autoTitleSize(slide.title, Math.round(u * 0.95)), contentCols, cell);
  const isCover = slide.type === 'cover';
  const date = isCover ? slide.date?.trim() : '';
  const location = isCover ? slide.location?.trim() : '';
  const p = pad(cell);

  return (
    <div>
      {slide.mascotUrl && <MascotBlock url={slide.mascotUrl} scale={slide.mascotScale} cell={cell} p={p} />}
      {slide.title?.trim() && (
        <h1 data-snap style={{ ...titleStyle(t, size, cell), padding: `0 ${p}px`, whiteSpace: 'pre-line' }}>
          {slide.title}
        </h1>
      )}
      {slide.content?.trim() && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.2)}px ${p}px` }}>
          <p className="whitespace-pre-wrap" style={{ fontSize: Math.round(u * 0.38), lineHeight: 1.5, color: t.muted }}>{slide.content}</p>
        </div>
      )}
      {(date || location) && (
        // Data e local lado a lado; se o local não couber, ele desce para a linha de baixo inteiro
        <div className="flex flex-wrap" style={{ marginTop: cell }}>
          {date && (
            <div data-snap-w className="shrink-0 flex items-stretch" style={{ height: cell, ...panelStyle(t) }}>
              <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl, color: onHl }}>
                <Calendar style={{ width: cell * 0.36, height: cell * 0.36 }} />
              </span>
              <span className="self-center whitespace-nowrap" style={{ padding: `0 ${p}px`, fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{slide.date}</span>
            </div>
          )}
          {location && (
            <div className="flex items-stretch" style={{ flex: '1 0 auto', height: cell, ...panelStyle(t) }}>
              <span className="flex items-center justify-center shrink-0" style={{ width: cell, color: t.colored ? t.fg : accent }}>
                <MapPin style={{ width: cell * 0.36, height: cell * 0.36 }} />
              </span>
              <span className="self-center whitespace-nowrap" style={{ paddingRight: p, fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{slide.location}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Tópico do modo Conteúdo: painel com número em célula colorida, título mono, texto e imagens.
 * As imagens ficam numa faixa própria encaixada na grade menor (ver GridImages): embaixo do texto,
 * em cima, ou numa coluna à direita (metade do painel, em células inteiras).
 */
export function GridContentBody({ slide, t, cell, u, hl, onHl, index, contentCols, gridLines, availRows }) {
  const images = useBase64List(slide.imageUrl);
  const hasImage = images.length > 0;
  const scale = (slide.imageScale || 100) / 100;
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.5));
  const p = pad(cell);
  const horizontal = hasImage && slide.variant === 'horizontal';
  const imageTop = hasImage && slide.variant === 'image-top';
  const text = slide.content?.trim();
  const imageCols = horizontal ? Math.ceil(contentCols / 2) : contentCols;
  // Ao lado do texto só o cabeçalho conta; empilhada, o texto medido também
  const [textRef, maxSub] = useImageBudget(availRows, 1, horizontal ? 18 : 14, cell);

  const strip = hasImage && (
    <GridImages
      images={images}
      t={t}
      cell={cell}
      cols={imageCols}
      baseSub={horizontal ? 8 : imageTop ? 6 : 5}
      maxSub={maxSub}
      scale={scale}
      align={slide.imageAlign || 'center'}
      gridLines={gridLines}
      stretch={horizontal}
    />
  );
  const textBlock = text && (
    <div data-snap ref={horizontal ? undefined : textRef} style={{ padding: p, flex: horizontal ? 1 : undefined, minWidth: 0 }}>
      <p className="whitespace-pre-wrap" style={{ fontSize: Math.round(u * (horizontal ? 0.34 : 0.36)), lineHeight: 1.5, color: t.fg }}>{slide.content}</p>
    </div>
  );

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={slide.badgeIcon ? <HeaderIcon slide={slide} id="bolt" pixel="bolt" cell={cell} onHl={onHl} /> : String(index || 1).padStart(2, '0')}>
        {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
      </PanelHeader>
      {horizontal ? (
        <div data-snap className="flex items-stretch">
          {textBlock || <div style={{ flex: 1 }} />}
          {strip}
        </div>
      ) : (
        <>
          {imageTop && strip}
          {textBlock}
          {!imageTop && strip}
        </>
      )}
    </div>
  );
}

/** Palestrante: foto quadrada em N×N células, rótulo em célula colorida e a fala em mono */
export function GridSpeakerBody({ slide, t, cell, u, hl, onHl, accent }) {
  const imgB64 = useBase64(slide.speakerImg);
  const n = Math.min(5, Math.max(2, Math.round(3 * ((slide.speakerImgScale ?? 100) / 100))));
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.42));
  const p = pad(cell);

  return (
    <div>
      <div data-snap className="flex items-stretch" style={panelStyle(t)}>
        <div className="shrink-0" style={{ width: n * cell }}>
          <div style={{ width: n * cell, height: n * cell, backgroundColor: t.alt }}>
            {imgB64 && <img src={imgB64} alt="" className="w-full h-full object-cover" />}
          </div>
          <div className="flex items-center" style={{ height: cell, padding: `0 ${p}px`, backgroundColor: hl, color: onHl, ...eyebrowStyle(onHl, u) }}>
            Palestrante
          </div>
        </div>
        <div className="flex-1 min-w-0 flex flex-col justify-center" style={{ padding: p, boxShadow: `inset ${HL} 0 0 ${t.line}` }}>
          {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.3 }}>&ldquo;{slide.title}&rdquo;</h2>}
          <h3 className="font-bold" style={{ fontSize: Math.round(u * 0.36), color: t.fg, marginTop: Math.round(cell * 0.35) }}>{slide.speakerName}</h3>
          <p style={{ fontSize: Math.round(u * 0.26), color: t.muted, marginTop: 4 }}>{slide.speakerRole}</p>
        </div>
      </div>
      {slide.speakerLinkedin?.trim() && (
        <div data-snap-w className="inline-flex items-stretch" style={{ height: cell, ...panelStyle(t), marginTop: -1 }}>
          <span className="flex items-center justify-center" style={{ width: cell }}>
            <span className="flex" style={{ width: cell * 0.34, height: cell * 0.34 }}>
              <LinkedinIcon className="w-full h-full" color={t.colored ? t.fg : accent} />
            </span>
          </span>
          <span className="self-center" style={{ paddingRight: p, fontFamily: MONO, fontSize: Math.round(u * 0.25), color: t.fg }}>{slide.speakerLinkedin}</span>
        </div>
      )}
    </div>
  );
}

/** Agenda: cada item é uma linha de 1 célula (horário em mono + atividade), como uma tabela na grade */
export function GridAgendaBody({ slide, t, cell, u, hl, onHl }) {
  const items = (slide.agendaText || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.indexOf(' - ');
      return idx === -1 ? { time: '', desc: line } : { time: line.slice(0, idx).trim(), desc: line.slice(idx + 3).trim() };
    });
  const dense = items.length > 8;
  const rowH = dense ? Math.round(cell * 0.66) : cell;
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.46));
  const p = pad(cell);

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={<HeaderIcon slide={slide} id="clock" pixel="clock" cell={cell} onHl={onHl} />}>
        {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
      </PanelHeader>
      {items.map((it, i) => (
        <div key={i} className="flex items-stretch" style={{ minHeight: rowH, boxShadow: i > 0 ? `inset 0 ${HL} 0 ${t.line}` : 'none' }}>
          <span
            className="shrink-0 flex items-center"
            style={{
              width: cell * 2,
              padding: `0 ${p}px`,
              fontFamily: MONO,
              fontSize: Math.round(u * (dense ? 0.22 : 0.27)),
              color: t.fg,
              backgroundColor: i % 2 === 0 ? t.alt : 'transparent',
              boxShadow: `inset ${HL_NEG} 0 0 ${t.line}`,
            }}
          >
            {it.time}
          </span>
          <span className="flex-1 self-center font-bold" style={{ padding: `${Math.round(cell * 0.12)}px ${p}px`, fontSize: Math.round(u * (dense ? 0.24 : 0.3)), lineHeight: 1.3, color: t.fg }}>
            {it.desc}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Um bloco de apoiador: cada logo carrega por conta própria, então o bloco já aparece enquanto a imagem chega */
function SponsorTile({ sponsor, width, height, cell, line }) {
  const b64 = useBase64(sponsor.url);
  const s = (sponsor.scale ?? 100) / 100;
  return (
    <div
      className="flex items-center justify-center"
      style={{ width, height, backgroundColor: sponsor.bg || '#ffffff', boxShadow: `inset 0 0 0 ${HL} ${line}`, padding: Math.round(cell * 0.2) }}
    >
      <img src={b64 || EMPTY_IMAGE} alt={sponsor.name || ''} className="object-contain" style={{ maxWidth: `${80 * s}%`, maxHeight: `${80 * s}%` }} />
    </div>
  );
}

/**
 * Banner do Student Community Day (horizontal, 1200x685): chamada, título, subtítulo, data e local, destaques em
 * "etiquetas" e a faixa de apoiadores. Tudo em células, como os outros banners.
 */
function MeetupMascot({ url, cell, t }) {
  const b64 = useBase64(url);
  if (!b64) return null;
  return (
    <div className="shrink-0 flex items-center justify-center" style={{ width: cell, height: cell, ...panelStyle(t) }}>
      <img src={b64} alt="" style={{ width: '86%', height: '86%', objectFit: 'contain' }} />
    </div>
  );
}

export function GridMeetupBody({ slide, t, cell, u, hl, onHl, accent }) {
  const siteSponsors = useSiteSponsors();
  const sponsors = slide.showSponsors === false ? [] : slideSponsors(slide, normalizeSponsors(slide.sponsors), siteSponsors);
  const p = pad(cell);
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.8));
  const date = slide.date?.trim();
  const location = slide.location?.trim();
  const chips = (slide.highlights || '').split('\n').map((h) => h.trim()).filter(Boolean).slice(0, 6);

  return (
    <div>
      {slide.kicker?.trim() && (
        <div data-snap data-snap-w className="inline-flex items-stretch" style={{ height: cell, ...panelStyle(t) }}>
          <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl }}>
            <HeaderIcon slide={slide} id="teams" pixel="people" cell={cell} onHl={onHl} />
          </span>
          <span className="self-center whitespace-nowrap" style={{ padding: `0 ${p}px`, ...eyebrowStyle(t.fg, u * 1.4) }}>{slide.kicker}</span>
        </div>
      )}
      {slide.title?.trim() && (
        <h1 data-snap style={{ ...titleStyle(t, titleSize, cell), padding: `0 ${p}px`, whiteSpace: 'pre-line' }}>{slide.title}</h1>
      )}
      {slide.content?.trim() && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.12)}px ${p}px` }}>
          <p className="whitespace-pre-wrap" style={{ fontSize: Math.round(u * 0.3), lineHeight: 1.4, color: t.muted }}>{slide.content}</p>
        </div>
      )}
      {(date || location) && (
        <div className="flex flex-wrap">
          {date && (
            <div data-snap-w className="shrink-0 flex items-stretch" style={{ height: cell, ...panelStyle(t) }}>
              <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl, color: onHl }}>
                <Calendar style={{ width: cell * 0.36, height: cell * 0.36 }} />
              </span>
              <span className="self-center whitespace-nowrap" style={{ padding: `0 ${p}px`, fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{slide.date}</span>
            </div>
          )}
          {location && (
            <div data-snap-w className="shrink-0 flex items-stretch" style={{ height: cell, ...panelStyle(t) }}>
              <span className="flex items-center justify-center shrink-0" style={{ width: cell, color: t.colored ? t.fg : accent }}>
                <MapPin style={{ width: cell * 0.36, height: cell * 0.36 }} />
              </span>
              <span className="self-center whitespace-nowrap" style={{ paddingRight: p, fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{slide.location}</span>
            </div>
          )}
          {/* Mascote no fim da linha de data e local: entra sem ocupar outra linha do banner (que é baixinho) */}
          {slide.mascotUrl && <MeetupMascot url={slide.mascotUrl} cell={cell} t={t} />}
        </div>
      )}
      {chips.length > 0 && (
        <div className="flex flex-wrap">
          {chips.map((c) => (
            <span key={c} data-snap-w className="shrink-0 flex items-center whitespace-nowrap" style={{ height: cell, padding: `0 ${p}px`, fontFamily: MONO, fontSize: Math.round(u * 0.24), color: t.fg, ...panelStyle(t) }}>{c}</span>
          ))}
        </div>
      )}
      {sponsors.length > 0 && (
        <div data-snap className="flex flex-wrap">
          {sponsors.map((sp, i) => (
            <SponsorTile key={sp.id || sp.url || i} sponsor={sp} width={2 * cell} height={cell} cell={cell} line={t.line} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Apoiadores: logos em blocos brancos de células inteiras, alinhados à grade */
export function GridSponsorsBody({ slide, t, cell, u, hl, onHl }) {
  const siteSponsors = useSiteSponsors();
  const sponsors = slideSponsors(slide, normalizeSponsors(slide.sponsors), siteSponsors);
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.46));
  const p = pad(cell);
  const n = sponsors.length;

  // Quantos por linha e o tamanho de cada bloco (em células)
  const perRow = n <= 2 ? Math.max(n, 1) : n === 3 ? 3 : n === 4 ? 2 : n <= 6 ? 3 : 5;
  const tw = perRow <= 2 ? 4 : perRow === 3 ? 3 : 2;
  const th = perRow === 5 ? 1 : 2;

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={<HeaderIcon slide={slide} id="teams" pixel="people" cell={cell} onHl={onHl} />}>
        {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
      </PanelHeader>
      {slide.content?.trim() && (
        <div data-snap className="flex items-center" style={{ padding: `${Math.round(cell * 0.2)}px ${p}px` }}>
          <p style={{ fontSize: Math.round(u * 0.27), lineHeight: 1.45, color: t.muted }}>{slide.content}</p>
        </div>
      )}
      {n > 0 && (
        // Sempre centralizado: o conjunto de blocos fica no meio do painel e cada linha (inclusive a última, mais curta) também
        <div data-snap className="flex flex-wrap justify-center" style={{ width: perRow * tw * cell, maxWidth: '100%', marginLeft: 'auto', marginRight: 'auto', paddingTop: cell / 2, paddingBottom: cell / 2 }}>
          {sponsors.map((sp, i) => (
            <SponsorTile key={sp.id || sp.url || i} sponsor={sp} width={tw * cell} height={th * cell} cell={cell} line={t.line} />
          ))}
        </div>
      )}
    </div>
  );
}

/** Ícone de marca num quadrado do tamanho pedido (os SVGs de BrandIcons só aceitam className) */
function BrandBox({ Icon, size, color }) {
  return (
    <span className="flex shrink-0" style={{ width: size, height: size }}>
      <Icon className="w-full h-full" color={color} />
    </span>
  );
}

/**
 * Banner do Clube (A4, para imprimir): identidade com o mascote, chamada, destaques em
 * células, QR code num painel e as redes no rodapé — tudo empilhado na grade.
 */
export function GridClubBody({ slide, t, cell, u, hl, onHl, accent }) {
  const p = pad(cell);
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.8));
  const highlights = (slide.highlights || '').split('\n').map((h) => h.trim()).filter(Boolean);
  const siteUrl = slide.siteUrl?.trim() || '';
  const qrUrl =
    slide.qrCodeImage?.trim() ||
    (siteUrl ? `https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(siteUrl)}` : '');
  const qrB64 = useBase64(qrUrl);
  const mascotB64 = useBase64(slide.mascotUrl);
  const mascotCells = Math.min(3, Math.max(1, Math.round(2 * ((slide.mascotScale ?? 100) / 100))));
  const qrCells = Math.min(4, Math.max(2, Math.round(3 * ((slide.qrCodeScale ?? 100) / 100))));
  const iconColor = t.colored ? t.fg : accent;
  // Site primeiro (é o destino principal); o https:// sai do texto impresso, que fica mais limpo
  const socials = [
    { Icon: Globe, value: (slide.website || '').replace(/^https?:\/\//i, '').replace(/\/$/, ''), lucide: true },
    { Icon: InstagramIcon, value: slide.instagram },
    { Icon: LinkedinIcon, value: slide.linkedin },
    { Icon: YoutubeIcon, value: slide.youtube },
    { Icon: MeetupIcon, value: slide.meetup },
    { Icon: Mail, value: slide.email, lucide: true },
  ].filter((x) => x.value?.trim());
  const hasIdentity = mascotB64 || slide.communityLabel?.trim() || slide.organizationName?.trim() || slide.organizationUnit?.trim();

  return (
    <div>
      {hasIdentity && (
        <div data-snap className="flex items-stretch" style={panelStyle(t)}>
          {mascotB64 && (
            <div className="shrink-0 flex items-center justify-center" style={{ width: mascotCells * cell, height: mascotCells * cell, boxShadow: `inset ${HL_NEG} 0 0 ${t.line}` }}>
              <img src={mascotB64} alt="" className="object-contain" style={{ width: '86%', height: '86%' }} />
            </div>
          )}
          <div className="flex-1 min-w-0 self-center" style={{ padding: p }}>
            {slide.communityLabel?.trim() && <div style={eyebrowStyle(t.colored ? t.fg : accent, u)}>{slide.communityLabel}</div>}
            {slide.organizationName?.trim() && (
              <div style={{ ...titleStyle(t, Math.round(u * 0.46), cell), lineHeight: 1.2, marginTop: 8 }}>{slide.organizationName}</div>
            )}
            {slide.organizationUnit?.trim() && (
              <div style={{ fontFamily: MONO, fontSize: Math.round(u * 0.26), color: t.muted, marginTop: 4, letterSpacing: '0.1em' }}>{slide.organizationUnit}</div>
            )}
          </div>
        </div>
      )}

      {slide.title?.trim() && (
        <h1 data-snap style={{ ...titleStyle(t, titleSize, cell), padding: `${Math.round(cell * 0.25)}px ${p}px 0`, whiteSpace: 'pre-line' }}>{slide.title}</h1>
      )}
      {slide.content?.trim() && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.1)}px ${p}px ${Math.round(cell * 0.15)}px` }}>
          <p style={{ fontSize: Math.round(u * 0.34), lineHeight: 1.5, color: t.muted }}>{slide.content}</p>
        </div>
      )}

      {highlights.length > 0 && (
        <div className="flex">
          {highlights.map((h, i) => (
            <div key={h} className="flex-1 min-w-0 flex items-center gap-3" style={{ height: cell, padding: `0 ${p}px`, ...panelStyle(t), marginLeft: i ? -1 : 0 }}>
              <span className="shrink-0" style={{ width: u * 0.16, height: u * 0.16, backgroundColor: hl }} />
              <span className="font-bold" style={{ fontSize: Math.round(u * 0.26), lineHeight: 1.2, color: t.fg }}>{h}</span>
            </div>
          ))}
        </div>
      )}

      {qrB64 && (
        <div data-snap className="flex items-stretch" style={{ ...panelStyle(t), marginTop: -1 }}>
          <div className="shrink-0 flex items-center justify-center" style={{ width: qrCells * cell, height: qrCells * cell, backgroundColor: '#ffffff', boxShadow: `inset 0 0 0 ${HL} ${t.line}` }}>
            <img src={qrB64} alt="" className="object-contain" style={{ width: '82%', height: '82%' }} />
          </div>
          <div className="flex-1 min-w-0 flex flex-col justify-center" style={{ padding: p }}>
            <div style={eyebrowStyle(t.colored ? t.fg : accent, u)}>Escaneie e acesse</div>
            {siteUrl && <div className="break-all" style={{ fontFamily: MONO, fontSize: Math.round(u * 0.3), color: t.fg, marginTop: 10 }}>{siteUrl}</div>}
          </div>
        </div>
      )}

      {socials.length > 0 && (
        <div data-snap style={{ ...panelStyle(t), marginTop: -1 }}>
          <div className="flex items-center" style={{ height: cell / 2, padding: `0 ${p}px`, backgroundColor: hl, ...eyebrowStyle(onHl, u) }}>
            Conecte-se com o clube
          </div>
          <div className="grid grid-cols-2" style={{ padding: `${Math.round(cell * 0.15)}px ${p}px` }}>
            {socials.map(({ Icon, value, lucide }, i) => (
              <div key={i} className="flex items-center gap-3 min-w-0" style={{ height: cell / 2 }}>
                {lucide ? <Icon color={iconColor} style={{ width: u * 0.3, height: u * 0.3 }} /> : <BrandBox Icon={Icon} size={u * 0.3} color={iconColor} />}
                <span className="truncate font-semibold" style={{ fontSize: Math.round(u * 0.24), color: t.fg }}>{value}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// Tela de Espera (telão 16:9): mascote, título mono centralizado, mensagens que alternam
// sozinhas a cada 5s no preview/tela cheia (o JPG exportado captura a mensagem do momento)
// e data/local numa faixa de células.
const WAITING_MESSAGE_ROTATION_MS = 5000;

export function GridWaitingBody({ slide, t, cell, u, hl, onHl }) {
  const titleSize = autoTitleSize(slide.title, Math.round(cell * 0.9));
  const mascotB64 = useBase64(slide.mascotUrl);
  const mascotCells = Math.min(4, Math.max(1, Math.round(2 * ((slide.mascotScale ?? 100) / 100))));
  const meta = [slide.date, slide.location].filter((v) => v?.trim()).join(' • ');
  const messages = (slide.content || '').split('\n').map((m) => m.trim()).filter(Boolean);
  const [messageIndex, setMessageIndex] = useState(0);

  useEffect(() => {
    setMessageIndex(0);
    if (messages.length <= 1) return;
    const id = window.setInterval(() => setMessageIndex((prev) => (prev + 1) % messages.length), WAITING_MESSAGE_ROTATION_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slide.content]);

  return (
    <div className="flex flex-col items-center text-center">
      {mascotB64 && (
        <div data-snap className="flex items-center justify-center" style={{ width: mascotCells * cell, height: mascotCells * cell }}>
          <img src={mascotB64} alt="" className="object-contain animate-float-soft" style={{ width: '90%', height: '90%' }} />
        </div>
      )}
      {slide.title?.trim() && <h1 data-snap style={{ ...titleStyle(t, titleSize, cell), whiteSpace: 'pre-line' }}>{slide.title}</h1>}
      {messages.length > 0 && (
        <div data-snap className="flex items-center justify-center" style={{ minHeight: cell }}>
          <p style={{ fontSize: Math.round(u * 0.46), lineHeight: 1.3, color: t.muted }}>{messages[messageIndex]}</p>
        </div>
      )}
      {meta && (
        <div data-snap-w className="inline-flex items-stretch" style={{ height: cell, ...panelStyle(t) }}>
          <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl, color: onHl }}>
            <Calendar style={{ width: cell * 0.34, height: cell * 0.34 }} />
          </span>
          <span className="self-center whitespace-nowrap" style={{ padding: `0 ${pad(cell)}px`, fontFamily: MONO, fontSize: Math.round(u * 0.34), color: t.fg }}>{meta}</span>
        </div>
      )}
    </div>
  );
}
