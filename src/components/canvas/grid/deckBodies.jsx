import { Calendar, Globe, Mail, Quote } from 'lucide-react';
import { GithubIcon, LinkedinIcon } from '../BrandIcons';
import { useBase64, useBase64List } from '../../../hooks/useImage';
import { autoTitleSize } from '../../../utils/text';
import { HeaderIcon, MascotBlock, PanelHeader, pad } from './gridBodies';
import GridImages, { useImageBudget } from './GridImages';
import { HL, HL_NEG, MONO, eyebrowStyle, panelStyle, titleStyle } from './gridStyle';

// Slides de apresentação (16:9, 1920×1080, grade de 20 colunas = células de 96px). Mesmas
// peças do kit que os posts — células coloridas, painéis mesclados, títulos em mono —, mas com
// tipografia maior e pensada para ser lida de longe num projetor.

const lines = (text) => (text || '').split('\n').map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim());

/** "- item" ou item com recuo = subnível */
const parseItems = (text) => lines(text).map((l) => {
  const sub = /^(\s{2,}|\t|-\s)/.test(l);
  return { sub, text: l.replace(/^\s*-\s*/, '').trim() };
});

/** Faixa com ícone em célula colorida + texto mono (data, contato...) */
function Chip({ t, cell, u, hl, onHl, icon, children, accentIcon }) {
  return (
    <div data-snap-w className="inline-flex items-stretch shrink-0" style={{ height: cell, ...panelStyle(t) }}>
      <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: accentIcon ? 'transparent' : hl, color: accentIcon ? accentIcon : onHl }}>
        {icon}
      </span>
      <span className="self-center whitespace-nowrap" style={{ padding: `0 ${pad(cell)}px`, fontFamily: MONO, fontSize: Math.round(u * 0.3), color: t.fg }}>{children}</span>
    </div>
  );
}

/** Capa da palestra: evento em destaque, título grande, subtítulo e quem apresenta */
export function DeckTitleBody({ slide, t, cell, u, hl, onHl, accent }) {
  const photo = useBase64(slide.speakerImg);
  const p = pad(cell);
  const size = autoTitleSize(slide.title, Math.round(u * 1.15));
  const hasSpeaker = slide.speakerName?.trim();

  return (
    <div>
      {slide.event?.trim() && <div data-snap style={{ ...eyebrowStyle(t.colored ? t.fg : accent, u * 1.2), padding: `0 ${p}px ${Math.round(cell * 0.2)}px` }}>{slide.event}</div>}
      {slide.title?.trim() && <h1 data-snap style={{ ...titleStyle(t, size, cell), padding: `0 ${p}px`, whiteSpace: 'pre-line', maxWidth: cell * 15 }}>{slide.title}</h1>}
      {slide.content?.trim() && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.2)}px ${p}px`, maxWidth: cell * 14 }}>
          <p style={{ fontSize: Math.round(u * 0.46), lineHeight: 1.45, color: t.muted }}>{slide.content}</p>
        </div>
      )}
      {(hasSpeaker || slide.date?.trim()) && (
        <div className="flex flex-wrap" style={{ marginTop: cell }}>
          {hasSpeaker && (
            <div data-snap-w className="inline-flex items-stretch shrink-0" style={{ ...panelStyle(t) }}>
              <span className="shrink-0 flex items-center justify-center" style={{ width: cell, height: cell, backgroundColor: photo ? t.alt : hl }}>
                {photo ? <img src={photo} alt="" className="w-full h-full object-cover" /> : <HeaderIcon id="teams" pixel="people" cell={cell} onHl={onHl} />}
              </span>
              <span className="self-center" style={{ padding: `0 ${p}px` }}>
                <span className="block font-bold" style={{ fontSize: Math.round(u * 0.34), color: t.fg, lineHeight: 1.15 }}>{slide.speakerName}</span>
                {slide.speakerRole?.trim() && <span className="block" style={{ fontSize: Math.round(u * 0.24), color: t.muted, marginTop: 2 }}>{slide.speakerRole}</span>}
              </span>
            </div>
          )}
          {slide.date?.trim() && (
            <Chip t={t} cell={cell} u={u} hl={hl} onHl={onHl} accentIcon={t.colored ? t.fg : accent} icon={<Calendar style={{ width: cell * 0.36, height: cell * 0.36 }} />}>
              {slide.date}
            </Chip>
          )}
        </div>
      )}
    </div>
  );
}

/** Seção: número grande em bloco de 2×2 células + nome da seção */
export function DeckSectionBody({ slide, slides = [], t, cell, u, hl, onHl }) {
  const n = slides.filter((s) => s.type === 'deck-section').indexOf(slide) + 1 || 1;
  const size = autoTitleSize(slide.title, Math.round(u * 0.95));
  return (
    <div data-snap className="flex items-stretch" style={panelStyle(t)}>
      <span className="shrink-0 flex items-center justify-center" style={{ width: cell * 2, minHeight: cell * 2, backgroundColor: hl, color: onHl, fontFamily: MONO, fontSize: Math.round(cell * 0.9) }}>
        {String(n).padStart(2, '0')}
      </span>
      <div className="flex-1 min-w-0 self-center" style={{ padding: `${Math.round(cell * 0.25)}px ${pad(cell)}px` }}>
        {slide.title?.trim() && <h1 style={{ ...titleStyle(t, size, cell), whiteSpace: 'pre-line' }}>{slide.title}</h1>}
        {slide.content?.trim() && <p style={{ fontSize: Math.round(u * 0.4), lineHeight: 1.4, color: t.muted, marginTop: 8 }}>{slide.content}</p>}
      </div>
    </div>
  );
}

/** Tópicos: cada item é uma linha da grade, com marcador (ou número) em célula */
export function DeckBulletsBody({ slide, t, cell, u, hl, onHl }) {
  const items = parseItems(slide.items);
  const dense = items.length > 6;
  const rowH = dense ? Math.round(cell * 0.75) : cell;
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.6));
  const p = pad(cell);
  let count = 0;

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={<HeaderIcon slide={slide} id="bolt" pixel="bolt" cell={cell} onHl={onHl} />}>
        {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
      </PanelHeader>
      {items.map((it, i) => {
        if (!it.sub) count += 1;
        return (
          <div key={i} className="flex items-stretch" style={{ minHeight: it.sub ? Math.round(rowH * 0.8) : rowH, boxShadow: i > 0 && !it.sub ? `inset 0 ${HL} 0 ${t.line}` : 'none' }}>
            <span className="shrink-0 flex items-center justify-center" style={{ width: cell, boxShadow: `inset ${HL_NEG} 0 0 ${t.line}` }}>
              {!it.sub && (slide.numbered
                ? <span style={{ fontFamily: MONO, fontSize: Math.round(u * 0.3), color: t.fg }}>{String(count).padStart(2, '0')}</span>
                : <span style={{ width: u * 0.18, height: u * 0.18, backgroundColor: hl }} />)}
            </span>
            <span
              className="flex-1 self-center"
              style={{
                padding: `${Math.round(cell * 0.12)}px ${p}px`,
                paddingLeft: it.sub ? p + cell * 0.5 : p,
                fontSize: Math.round(u * (it.sub ? 0.32 : dense ? 0.36 : 0.42)),
                fontWeight: it.sub ? 400 : 600,
                lineHeight: 1.3,
                color: it.sub ? t.muted : t.fg,
              }}
            >
              {it.sub && <span style={{ color: t.muted, marginRight: 12 }}>–</span>}
              {it.text}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Imagem (diagrama, print, foto): empilhada sob o título ou ao lado de um texto */
export function DeckImageBody({ slide, t, cell, u, hl, onHl, contentCols, gridLines, availRows }) {
  const images = useBase64List(slide.imageUrl);
  const scale = (slide.imageScale || 100) / 100;
  const side = slide.variant === 'side' && slide.content?.trim();
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.6));
  const p = pad(cell);
  const imageCols = side ? Math.ceil(contentCols * 0.56) : contentCols;
  // Cabeçalho + legenda (medida) ficam fora do espaço das imagens
  const [captionRef, maxSub] = useImageBudget(availRows, 1, side ? 20 : 18, cell);

  // Imagens encaixadas na grade menor (ver GridImages); ao lado do texto, numa coluna de células inteiras
  const strip = images.length > 0 ? (
    <GridImages images={images} t={t} cell={cell} cols={imageCols} baseSub={side ? 12 : 10} maxSub={maxSub} scale={scale} gridLines={gridLines} stretch={!!side} />
  ) : (
    <div className="flex items-center justify-center" style={{ width: side ? imageCols * cell : '100%', height: cell * 3, backgroundColor: t.alt, color: t.muted, fontFamily: MONO, fontSize: Math.round(u * 0.26) }}>
      Adicione uma imagem no painel
    </div>
  );

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={<HeaderIcon slide={slide} id="bolt" pixel="bolt" cell={cell} onHl={onHl} />}>
        {slide.title?.trim() && <h2 style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
      </PanelHeader>
      {side ? (
        <div data-snap className="flex items-stretch">
          <div data-snap style={{ flex: 1, minWidth: 0, padding: p }}>
            <p className="whitespace-pre-wrap" style={{ fontSize: Math.round(u * 0.4), lineHeight: 1.45, color: t.fg }}>{slide.content}</p>
          </div>
          {strip}
        </div>
      ) : strip}
      {slide.caption?.trim() && (
        <div data-snap ref={captionRef} className="flex items-center justify-center" style={{ padding: `${Math.round(cell * 0.2)}px ${p}px` }}>
          <p style={{ fontSize: Math.round(u * 0.28), color: t.muted, fontFamily: MONO, textAlign: 'center' }}>{slide.caption}</p>
        </div>
      )}
    </div>
  );
}

/** Código: bloco escuro com números de linha, legível mesmo no tema claro */
export function DeckCodeBody({ slide, t, cell, u, hl, onHl }) {
  const code = (slide.code || '').replace(/\t/g, '  ').replace(/\n+$/, '');
  const codeLines = code.split('\n');
  const long = codeLines.length > 12;
  const fs = Math.round(u * (long ? 0.26 : 0.32));
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.6));

  return (
    <div data-snap style={panelStyle(t)}>
      <PanelHeader t={t} cell={cell} u={u} hl={hl} onHl={onHl} badge={<HeaderIcon slide={slide} id="bracket-smile" pixel="terminal" cell={cell} onHl={onHl} />}>
        <div className="flex items-center gap-6">
          {slide.title?.trim() && <h2 className="flex-1 min-w-0" style={{ ...titleStyle(t, titleSize, cell), lineHeight: 1.2 }}>{slide.title}</h2>}
          {slide.language?.trim() && <span className="shrink-0" style={{ ...eyebrowStyle(t.muted, u), fontSize: Math.round(u * 0.22) }}>{slide.language}</span>}
        </div>
      </PanelHeader>
      <div data-snap style={{ backgroundColor: '#0f141b', padding: `${Math.round(cell * 0.3)}px ${pad(cell)}px` }}>
        <pre style={{ margin: 0, fontFamily: MONO, fontSize: fs, lineHeight: 1.55, color: '#e6edf3', whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
          {codeLines.map((l, i) => (
            <div key={i} className="flex">
              <span className="shrink-0 select-none text-right" style={{ width: fs * 2.2, marginRight: fs, color: '#5b6573' }}>{i + 1}</span>
              <span className="flex-1 min-w-0">{l || ' '}</span>
            </div>
          ))}
        </pre>
      </div>
      {slide.content?.trim() && (
        <div data-snap style={{ padding: `${Math.round(cell * 0.2)}px ${pad(cell)}px` }}>
          <p style={{ fontSize: Math.round(u * 0.34), lineHeight: 1.4, color: t.muted }}>{slide.content}</p>
        </div>
      )}
    </div>
  );
}

/** Comparação: duas colunas lado a lado, a da direita em destaque */
export function DeckCompareBody({ slide, t, cell, u, hl, onHl }) {
  const titleSize = autoTitleSize(slide.title, Math.round(u * 0.6));
  const p = pad(cell);
  const Column = ({ title, items, strong }) => (
    <div className="flex-1 min-w-0" style={{ ...panelStyle(t), marginLeft: strong ? -1 : 0 }}>
      <div className="flex items-center" style={{ height: cell, padding: `0 ${p}px`, backgroundColor: strong ? hl : t.alt, color: strong ? onHl : t.fg, fontFamily: MONO, fontSize: Math.round(u * 0.34), boxShadow: `inset 0 ${HL_NEG} 0 ${t.line}` }}>
        {title}
      </div>
      {parseItems(items).map((it, i) => (
        <div key={i} className="flex items-center gap-4" style={{ minHeight: Math.round(cell * 0.85), padding: `${Math.round(cell * 0.1)}px ${p}px`, boxShadow: i > 0 ? `inset 0 ${HL} 0 ${t.line}` : 'none' }}>
          <span className="shrink-0" style={{ width: u * 0.14, height: u * 0.14, backgroundColor: strong ? hl : t.muted }} />
          <span style={{ fontSize: Math.round(u * 0.36), lineHeight: 1.3, color: t.fg, fontWeight: strong ? 600 : 400 }}>{it.text}</span>
        </div>
      ))}
    </div>
  );

  return (
    <div>
      {slide.title?.trim() && <h2 data-snap style={{ ...titleStyle(t, titleSize, cell), padding: `0 ${p}px ${Math.round(cell * 0.3)}px` }}>{slide.title}</h2>}
      <div data-snap className="flex items-stretch">
        <Column title={slide.leftTitle} items={slide.leftItems} />
        <Column title={slide.rightTitle} items={slide.rightItems} strong />
      </div>
    </div>
  );
}

/** Destaque: uma frase grande (citação, número, ideia-chave) e a fonte */
export function DeckQuoteBody({ slide, t, cell, u, hl, onHl }) {
  const size = autoTitleSize(slide.title, Math.round(u * 0.9));
  return (
    <div style={{ padding: `0 ${cell}px` }}>
      {/* Aspas numa célula colorida: na fonte mono o caractere “ parecia "//" */}
      <div data-snap className="flex items-center justify-center" style={{ width: cell, height: cell, backgroundColor: hl, marginBottom: Math.round(cell * 0.35) }}>
        <Quote color={onHl} fill={onHl} style={{ width: cell * 0.42, height: cell * 0.42 }} />
      </div>
      {slide.title?.trim() && <p data-snap style={{ ...titleStyle(t, size, cell), whiteSpace: 'pre-line' }}>{slide.title}</p>}
      {slide.content?.trim() && (
        <div data-snap className="flex items-center gap-4" style={{ marginTop: Math.round(cell * 0.4) }}>
          <span style={{ width: cell * 0.6, height: 4, backgroundColor: hl }} />
          <span style={{ fontSize: Math.round(u * 0.36), color: t.muted }}>{slide.content}</span>
        </div>
      )}
    </div>
  );
}

/** Encerramento: agradecimento, contatos em células e QR opcional */
export function DeckEndBody({ slide, t, cell, u, hl, onHl, accent }) {
  const qrUrl = slide.qrLink?.trim() ? `https://api.qrserver.com/v1/create-qr-code/?size=360x360&data=${encodeURIComponent(slide.qrLink.trim())}` : '';
  const qrB64 = useBase64(qrUrl);
  const size = autoTitleSize(slide.title, Math.round(u * 1.2));
  const iconColor = t.colored ? t.fg : accent;
  const is = { width: cell * 0.36, height: cell * 0.36 };
  const clean = (v) => (v || '').trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
  const contacts = [
    { v: clean(slide.linkedin), icon: <span className="flex" style={is}><LinkedinIcon className="w-full h-full" color={iconColor} /></span> },
    { v: clean(slide.github), icon: <span className="flex" style={is}><GithubIcon className="w-full h-full" color={iconColor} /></span> },
    { v: clean(slide.email), icon: <Mail color={iconColor} style={is} /> },
    { v: clean(slide.website), icon: <Globe color={iconColor} style={is} /> },
  ].filter((c) => c.v);
  const p = pad(cell);

  return (
    <div className="flex items-end gap-0">
      <div className="flex-1 min-w-0">
        {slide.mascotUrl && <MascotBlock url={slide.mascotUrl} scale={slide.mascotScale} cell={cell} p={p} />}
        {slide.title?.trim() && <h1 data-snap style={{ ...titleStyle(t, size, cell), padding: `0 ${p}px`, whiteSpace: 'pre-line' }}>{slide.title}</h1>}
        {slide.content?.trim() && (
          <div data-snap style={{ padding: `${Math.round(cell * 0.2)}px ${p}px` }}>
            <p style={{ fontSize: Math.round(u * 0.46), lineHeight: 1.4, color: t.muted }}>{slide.content}</p>
          </div>
        )}
        {contacts.length > 0 && (
          <div className="grid grid-cols-2" style={{ marginTop: cell * 0.5, maxWidth: cell * 13 }}>
            {contacts.map((c, i) => (
              <div key={i} className="flex items-stretch min-w-0" style={{ height: cell, ...panelStyle(t), marginTop: i > 1 ? -1 : 0, marginLeft: i % 2 ? -1 : 0 }}>
                <span className="flex items-center justify-center shrink-0" style={{ width: cell }}>{c.icon}</span>
                <span className="self-center truncate" style={{ paddingRight: p, fontFamily: MONO, fontSize: Math.round(u * 0.27), color: t.fg }}>{c.v}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {qrB64 && (
        <div className="shrink-0" style={{ ...panelStyle(t) }}>
          <div className="flex items-center justify-center" style={{ width: cell * 3, height: cell * 3, backgroundColor: '#ffffff' }}>
            <img src={qrB64} alt="" style={{ width: '84%', height: '84%' }} />
          </div>
          <div className="flex items-center justify-center" style={{ height: cell * 0.6, backgroundColor: hl, ...eyebrowStyle(onHl, u) }}>Slides e links</div>
        </div>
      )}
    </div>
  );
}

export const DECK_BODIES = {
  'deck-title': DeckTitleBody,
  'deck-section': DeckSectionBody,
  'deck-bullets': DeckBulletsBody,
  'deck-image': DeckImageBody,
  'deck-code': DeckCodeBody,
  'deck-compare': DeckCompareBody,
  'deck-quote': DeckQuoteBody,
  'deck-end': DeckEndBody,
};
