import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { MODES } from '../../../data/modes';
import { DEFAULT_THEME, GRADIENTS, THEMES, gradientForAccent, resolveFontFamily } from '../../../data/theme';
import { patternPieces, patternTones, placePieces, resolvePattern } from '../../../data/gridPatterns';
import { DEFAULT_SHADE, compositionRect, contentArea, contentTop, photoRect } from '../../../data/compositions';
import { useBase64, usePixelated } from '../../../hooks/useImage';
import { GridAgendaBody, GridClubBody, GridContentBody, HeaderIcon, GridCoverBody, GridSpeakerBody, GridMeetupBody, GridSponsorsBody, GridWaitingBody } from './gridBodies';
import { DECK_BODIES } from './deckBodies';
import { CertificateBody } from './certificateBody';
import FreeElements from './FreeElements';
import { gridPieces } from '../../../data/gridClear';
import { gridMetrics } from '../../../utils/gridMetrics';
import { cellsCovered, elementsOf, isComponent } from '../../../data/freeElements';
import { HL, INK, MONO, panelStyle, readableOn } from './gridStyle';

const GRID_BODIES = {
  cover: GridCoverBody,
  backcover: GridCoverBody,
  content: GridContentBody,
  speaker: GridSpeakerBody,
  agenda: GridAgendaBody,
  sponsors: GridSponsorsBody,
  club: GridClubBody,
  waiting: GridWaitingBody,
  meetup: GridMeetupBody,
  ...DECK_BODIES,
  certificate: CertificateBody,
};

const MIN_FIT = 0.6;
const FIT_STEP = 0.08;

/**
 * Elementos "de borda": logo (imagem), contador, hashtags e "Deslize" nas 3 primeiras ou 3 últimas linhas. O
 * conteúdo não passa por cima deles; ícones soltos não contam (podem ficar atrás do texto), menos os marcados com
 * `reserve` (os que o Claude coloca pelo MCP: eles ficam na faixa de cima ou de baixo e o texto desvia).
 */
const edgeElements = (elements) => elements.filter((e) => e.kind !== 'icon' || e.reserve);

/** Linhas livres para o conteúdo: a área da composição, abaixo dos elementos de cima e acima dos de baixo */
function freeRows(area, elements, rows) {
  let { yMin, yMax } = area;
  edgeElements(elements).forEach((e) => {
    if (e.y + e.h <= 3) yMin = Math.max(yMin, Math.ceil(e.y + e.h - 0.02));
    else if (e.y >= rows - 3) yMax = Math.min(yMax, Math.floor(e.y + 0.02));
  });
  return { ...area, yMin, yMax };
}

// O card exportável. Um único design, o do kit AWS Builder Center / site do AWS Student Builder Groups:
// fundo com a grade de células (sólido ou degradê do kit), elementos livres (logo, contador, hashtags,
// ícones e imagens, em qualquer célula), conteúdo encaixado nas linhas da grade, um painel mesclado opcional (composição)
// e blocos decorativos (src/data/gridPatterns.js) só onde há espaço livre.
export default function GridCard({ mode, slides, slide, globalSettings, exportCardRef }) {
  const { width: W, height: H } = MODES[mode].canvasSize;
  const isDeck = mode === 'presentation';
  // Banners e apresentação têm colunas fixas (célula inteira); os posts usam o tamanho escolhido
  // `R` conta também a última linha parcial (quando a altura não é múltipla da célula)
  const { cols, cell, rows, R } = gridMetrics(mode, globalSettings.gridSize);
  // Unidade da tipografia: acompanha a célula, mas não cresce junto nas células grandes do kit
  const u = Math.min(cell, 90);

  const t = THEMES[globalSettings.theme] || THEMES[DEFAULT_THEME];
  const accent = slide.color || '#AD5CFF';
  // Preenchimento de destaque: a cor do slide, ou tinta nos fundos coloridos/degradês (como no site)
  const hl = t.colored ? INK : accent;
  const onHl = readableOn(hl);
  const fontFamily = resolveFontFamily(globalSettings);
  const gradient = GRADIENTS[globalSettings.blockGradient]?.css ?? GRADIENTS[gradientForAccent(accent)].css;

  const isCover = slide.type === 'cover' || slide.type === 'deck-title';
  const isBackcover = slide.type === 'backcover' || slide.type === 'deck-end';

  const eventTitle = mode === 'event' ? slides.find((s) => s.type === 'cover')?.title?.trim() : '';
  const showEventTitle = Boolean(eventTitle) && !isCover && !isBackcover;
  // Contador: tópicos no modo Conteúdo; na apresentação, a posição do slide no deck inteiro
  const numbered = isDeck ? slides : slides.filter((s) => s.type === 'content');
  const position = numbered.indexOf(slide) + 1;

  // Ícones, imagens, logo, contador, hashtags e "Deslize": elementos livres do slide
  // Contador, hashtags e "Deslize" ficam dentro da margem de 1 célula em qualquer grade: nascem posicionados para a
  // grade padrão (12 colunas) e, na grade "Kit" (9, células maiores), ficavam cortados na borda de baixo e da direita
  const placed = elementsOf(slide, { cols, R }).map((e) => (isComponent(e)
    ? { ...e, x: Math.max(1, Math.min(e.x, cols - 1 - e.w)), y: Math.max(1, Math.min(e.y, rows - 1 - e.h)) }
    : e));
  // Na grade menor, as hashtags (largas) encostavam no "Deslize" da mesma linha: elas encolhem até ele (mín. 2 células)
  const elements = placed.map((e) => {
    if (e.kind !== 'tags') return e;
    const next = placed.filter((o) => o !== e && isComponent(o) && o.y < e.y + e.h && e.y < o.y + o.h && o.x > e.x).sort((a, b) => a.x - b.x)[0];
    return next && e.x + e.w > next.x ? { ...e, w: Math.max(2, next.x - e.x) } : e;
  });

  // ---- Foto do slide: o texto fica na área que sobra (ver src/data/compositions.js)
  const photoLayout = slide.photoLayout || 'full';
  const photo = slide.photo?.trim() ? photoRect(photoLayout, slide.photoSize, cols, rows, R) : null;
  const hasBottom = edgeElements(elements).some((e) => e.y + e.h > rows - 3);
  const area = contentArea({ cols, rows, R, photo, layout: photoLayout, hasBottom });
  const contentCols = area.cx1 - area.cx0;

  // ---- Encaixe na grade: mede o conteúdo, arredonda alturas/larguras para células inteiras e
  // centraliza em linhas inteiras; guarda o que está ocupado para os blocos decorativos.
  const contentRef = useRef(null);
  const [layout, setLayout] = useState({ top: 2 * cell, k: 0, occupied: [], text: [] });
  // Texto do conteúdo um pouco menor quando não cabe entre os elementos de borda (ex.: logo grande no topo):
  // o conteúdo nunca passa por cima do logo; ele desce e, se faltar espaço, a letra diminui.
  const [fit, setFit] = useState(1);
  // Linhas que o conteúdo ocupa no tamanho cheio (medido quando fit = 1)
  const fullRowsRef = useRef(0);
  // Mudou o slide, o logo ou o design: volta ao tamanho normal e reduz de novo só se precisar
  useLayoutEffect(() => { setFit(1); }, [slide, globalSettings]);

  const measure = ({ adjustFit = false } = {}) => {
    const root = contentRef.current;
    const card = exportCardRef.current;
    if (!root || !card) return;
    const snapPx = (px) => `${Math.ceil(px / cell - 0.02) * cell}px`;

    const widths = [...card.querySelectorAll('[data-snap-w]')];
    widths.forEach((el) => { el.style.minWidth = ''; });
    widths.forEach((el) => { el.style.minWidth = snapPx(el.offsetWidth); });

    // Filhos antes dos pais: o pai arredonda já contando os filhos arredondados
    const snaps = [...root.querySelectorAll('[data-snap]')];
    // Blocos de texto (folhas): o texto fica centralizado na vertical nas linhas que o bloco ocupa (como no site)
    const leaves = snaps.filter((el) => !el.querySelector('[data-snap]') && el.textContent.trim());
    leaves.forEach((el) => {
      if (el.dataset.centered || getComputedStyle(el).display !== 'block') return;
      el.dataset.centered = '1';
      Object.assign(el.style, { display: 'flex', flexDirection: 'column', justifyContent: 'center' });
    });
    snaps.forEach((el) => { el.style.minHeight = ''; });
    root.style.minHeight = '';
    snaps.reverse().forEach((el) => { el.style.minHeight = snapPx(el.offsetHeight); });

    const k = Math.ceil(root.offsetHeight / cell - 0.02);
    root.style.minHeight = `${k * cell}px`;
    // Entre os cantos de cima e os de baixo (medidos de verdade: um logo ampliado ocupa várias
    // linhas), fora da foto. Se não couber nem com a letra reduzida, usa o card todo.
    const free = freeRows(area, elements, rows);
    const avail = free.yMax - free.yMin;
    // Decide pelo tamanho com que o conteúdo está DESENHADO (data-fit no próprio bloco), não pelo do
    // render em andamento: a medição às vezes acontece antes da tela atualizar, e reduzir a partir do
    // valor novo encolhia a letra além do necessário
    const shown = Number(root.dataset.fit) || 1;
    // Só reduz a letra quando quem tira o espaço é um canto ampliado (ex.: logo grande): se o
    // conteúdo já não cabia na área normal no tamanho cheio (banner do clube, texto longo), ele
    // ocupa o card como sempre, sem letra miúda
    if (shown === 1) fullRowsRef.current = k;
    const crowdedByCorners = fullRowsRef.current <= area.yMax - area.yMin;
    if (adjustFit && crowdedByCorners && k > avail && shown > MIN_FIT) setFit(Math.max(MIN_FIT, Math.round((shown - FIT_STEP) * 100) / 100));
    const topRow = contentTop(free, rows, k);
    const top = topRow * cell;

    const occupied = [{ x: area.cx0, y: topRow, w: contentCols, h: k }];

    // A grade some atrás do texto: em cada bloco, as linhas dele × a largura do texto (com uma folguinha), em
    // células inteiras. Medido em relação ao próprio conteúdo, que fica a partir da linha `topRow`.
    const rootBox = root.getBoundingClientRect();
    const zoom = rootBox.width / root.offsetWidth || 1;
    const padX = cell * 0.1;
    // A largura é a do que aparece de verdade (texto, imagens, ícones e o que tiver data-clear, como a linha da
    // assinatura), e não a das caixas de dentro: um título dentro do bloco ocupa a largura toda, o texto dele não.
    const visibleBox = (el) => {
      let left = Infinity;
      let right = -Infinity;
      const add = (b) => { if (b.width) { left = Math.min(left, b.left); right = Math.max(right, b.right); } };
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent.trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        add(range.getBoundingClientRect());
      }
      el.querySelectorAll('img, svg, [data-clear]').forEach((c) => add(c.getBoundingClientRect()));
      return right > left ? { left, right, width: right - left } : { width: 0 };
    };
    const text = leaves.map((el) => {
      const tr = visibleBox(el);
      if (!tr.width) return null;
      const er = el.getBoundingClientRect();
      const left = area.cx0 * cell + (tr.left - rootBox.left) / zoom - padX;
      const right = area.cx0 * cell + (tr.right - rootBox.left) / zoom + padX;
      const top = (er.top - rootBox.top) / zoom;
      const bottom = (er.bottom - rootBox.top) / zoom;
      const x = Math.max(0, Math.floor(left / cell + 0.02));
      const y = topRow + Math.floor(top / cell + 0.02);
      return { x, y, w: Math.max(1, Math.ceil(right / cell - 0.02) - x), h: Math.max(1, topRow + Math.ceil(bottom / cell - 0.02) - y) };
    }).filter(Boolean);

    setLayout((prev) => {
      const next = { top, k, occupied, text };
      return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
    });
  };
  const measureRef = useRef(measure);
  measureRef.current = measure;

  // Posiciona já (sem piscar) e decide se precisa reduzir a letra no quadro seguinte: medido na
  // mesma hora, o navegador às vezes ainda devolvia o tamanho antigo e a letra encolhia demais
  useLayoutEffect(() => {
    measureRef.current();
    const frame = requestAnimationFrame(() => measureRef.current({ adjustFit: true }));
    return () => cancelAnimationFrame(frame);
  });
  useEffect(() => {
    let frame = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => measureRef.current({ adjustFit: true }));
    });
    const el = contentRef.current;
    if (el) ro.observe(el);
    // Imagem do conteúdo que termina de carregar (logo do certificado, assinatura...) muda a largura sem mudar a
    // altura do bloco: mede de novo para a grade sumir atrás dela também (load não sobe, só na captura)
    const onLoad = (e) => { if (e.target instanceof HTMLImageElement) measureRef.current(); };
    el?.addEventListener('load', onLoad, true);
    document.fonts?.ready.then(() => measureRef.current());
    return () => { ro.disconnect(); cancelAnimationFrame(frame); el?.removeEventListener('load', onLoad, true); };
  }, []);

  // ---- Composição: painel mesclado (esconde as linhas da grade) atrás do conteúdo, como nas
  // páginas do kit. Com foto de lado ou em faixa, o painel fica só na parte sem foto.
  const topRow = Math.round(layout.top / cell);
  const merged = compositionRect(globalSettings.composition, area, topRow, layout.k);

  // ---- Blocos decorativos
  const patternName = resolvePattern(globalSettings.pattern, slide, slides.indexOf(slide));
  const tones = patternTones(t, accent);
  // Elementos livres: os blocos decorativos desviam deles (de contador, hashtags e "Deslize" com 1 célula de folga,
  // porque um bloco colado neles parece parte deles)
  const blocked = [...layout.occupied, merged, photo, ...elements.map((e) => {
    const r = cellsCovered(e);
    return isComponent(e) ? { x: r.x - 1, y: r.y - 1, w: r.w + 2, h: r.h + 2 } : r;
  })].filter(Boolean);
  const pieces = placePieces(patternPieces(patternName, cols, rows, slide.id), cols, rows, blocked);

  const Body = GRID_BODIES[slide.type] || GridContentBody;
  const uc = u * fit;

  return (
    <div
      ref={exportCardRef}
      className="sbg-card relative"
      style={{ width: W, height: H, boxSizing: 'border-box', overflow: 'hidden', backgroundColor: t.bg, backgroundImage: t.bgImage, color: t.fg, fontFamily }}
    >
      {photo && <GridPhoto rect={photo} cell={cell} slide={slide} layout={photoLayout} t={t} accent={accent} />}

      {/* A grade some atrás do texto e dos elementos livres (logo, hashtags, ícone, imagem...): fica o fundo liso */}
      <GridBackdrop layers={gridLayers(globalSettings.gridLines, t, cell)} outline={globalSettings.gridLines === 'fine' || !globalSettings.gridLines || globalSettings.gridLines === 'lines'} lineColor={t.line} hidden={[...(layout.text || []), ...elements.map(cellsCovered)]} cols={cols} R={R} cell={cell} />

      {merged && (
        <div
          className="absolute"
          style={{ left: merged.x * cell, top: merged.y * cell, width: merged.w * cell, height: merged.h * cell, zIndex: 1, ...panelStyle(t) }}
        />
      )}

      {pieces.map((p, i) => (
        <div
          key={i}
          className="absolute flex items-center justify-center"
          style={{
            left: p.x * cell,
            top: p.y * cell,
            width: p.w * cell,
            height: p.h * cell,
            zIndex: 2,
            opacity: p.opacity,
            // As peças "face" (rostinho pixelado) viram bloco sólido: o ícone solto parecia defeito,
            // e o site do SBG também deixou de usar os rostinhos
            background: p.kind === 'gradient' ? gradient : tones[p.tone],
          }}
        >
        </div>
      ))}

      <FreeElements
        elements={elements}
        cell={cell}
        t={t}
        accent={accent}
        context={{ slide, position, total: numbered.length, isBackcover, hl, onHl, u }}
      />

      <div ref={contentRef} data-fit={fit} style={{ position: 'absolute', left: area.cx0 * cell, width: contentCols * cell, top: layout.top, zIndex: 5 }}>
        {showEventTitle && (
          // Nome do evento: se passar da largura da área de conteúdo (que já deixa 1 quadrado de margem
          // nas bordas), quebra em mais linhas. A altura sobe de quadrado em quadrado (data-snap) e o
          // texto fica colado no ícone, à esquerda.
          <div data-snap data-snap-w className="flex items-stretch" style={{ minHeight: cell, maxWidth: '100%', width: 'fit-content', ...panelStyle(t) }}>
            <span className="flex items-center justify-center shrink-0" style={{ width: cell, backgroundColor: hl }}>
              <HeaderIcon id="bolt" pixel="bolt" cell={cell} onHl={onHl} size={0.56 * fit} />
            </span>
            <span className="self-center min-w-0" style={{ padding: `${Math.round(uc * 0.12)}px ${Math.round(uc * 0.33)}px`, fontFamily: MONO, fontSize: Math.round(uc * 0.3), lineHeight: 1.3, color: t.fg, overflowWrap: 'anywhere', textWrap: 'balance' }}>
              {eventTitle}
            </span>
          </div>
        )}
        <Body slide={slide} slides={slides} t={t} cell={cell} u={uc} hl={hl} onHl={onHl} accent={accent} index={position} contentCols={contentCols} gridLines={globalSettings.gridLines || 'lines'} availRows={area.yMax - area.yMin - (showEventTitle ? 1 : 0)} />
      </div>
    </div>
  );
}

/**
 * Fundo com a grade, sem ela onde há texto ou elemento livre. Em vez de uma máscara CSS (que se perdia na
 * exportação em PNG/JPG), a grade é desenhada só nos pedaços que sobram, cada um alinhado às células, mais as
 * linhas finas do contorno das áreas limpas.
 */
function GridBackdrop({ layers, outline, lineColor, hidden, cols, R, cell }) {
  const pieces = gridPieces(hidden, { cols, R });
  const full = (box, key) => (
    <div key={key} className="absolute overflow-hidden" style={{ left: box.x * cell, top: box.y * cell, width: box.w * cell, height: box.h * cell }}>
      {layers.map((style, i) => <div key={i} className="absolute inset-0" style={style} />)}
    </div>
  );
  if (!pieces) {
    return <div className="absolute inset-0" style={{ zIndex: 0 }}>{layers.map((style, i) => <div key={i} className="absolute inset-0" style={style} />)}</div>;
  }
  return (
    <div className="absolute inset-0" style={{ zIndex: 0 }}>
      {pieces.grid.map((r, i) => full(r, `g${i}`))}
      {outline && pieces.top.map((r, i) => <div key={`t${i}`} className="absolute" style={{ left: r.x * cell, top: r.y * cell, width: r.w * cell, height: HL, background: lineColor }} />)}
      {outline && pieces.left.map((r, i) => <div key={`l${i}`} className="absolute" style={{ left: r.x * cell, top: r.y * cell, width: HL, height: r.h * cell, background: lineColor }} />)}
    </div>
  );
}

/** Linhas da grade: linhas (o padrão do kit), linhas finas, pontos ou cruzes nas interseções */
function gridLayers(style, t, cell) {
  const lines = `linear-gradient(to right, ${t.line} ${HL}, transparent ${HL}), linear-gradient(to bottom, ${t.line} ${HL}, transparent ${HL})`;
  const size = (c) => `${c}px ${c}px`;
  const mark = t.dark ? 'rgba(255,255,255,0.32)' : 'rgba(22,29,38,0.3)';
  const half = -cell / 2;
  switch (style) {
    case 'none':
      return [];
    case 'fine':
      return [{ backgroundImage: lines, backgroundSize: size(cell) }, { backgroundImage: lines, backgroundSize: size(cell / 2), opacity: 0.45 }];
    case 'dots': {
      const r = Math.max(2, cell * 0.035);
      return [{ backgroundImage: `radial-gradient(circle, ${mark} ${r}px, transparent ${r + 0.6}px)`, backgroundSize: size(cell), backgroundPosition: `${half}px ${half}px` }];
    }
    case 'cross': {
      const c = cell / 2;
      const a = cell * 0.12;
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${cell}' height='${cell}'><path d='M${c - a} ${c}H${c + a}M${c} ${c - a}V${c + a}' stroke='${mark}' stroke-width='${Math.max(1.5, cell * 0.02)}' fill='none'/></svg>`;
      return [{ backgroundImage: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, backgroundSize: size(cell), backgroundPosition: `${half}px ${half}px` }];
    }
    default:
      return [{ backgroundImage: lines, backgroundSize: size(cell) }];
  }
}

const PHOTO_CSS_FILTER = { mono: 'grayscale(1) contrast(1.08)', tint: 'grayscale(1) contrast(1.15)', contrast: 'contrast(1.2) saturate(1.35)' };

/**
 * Foto do slide encaixada em células inteiras. Foco (photoX/Y) e zoom recortam a foto; filtros
 * e o escurecimento (camada da cor do fundo) ajudam o texto por cima a ficar legível.
 */
function GridPhoto({ rect, cell, slide, layout, t, accent }) {
  const b64 = useBase64(slide.photo);
  const filter = slide.photoFilter || 'none';
  // Pixel: 4 "pixels" por célula, para os blocos da foto conversarem com a grade
  const pixel = usePixelated(b64, rect.w * 4, filter === 'pixel');
  const src = filter === 'pixel' ? pixel : b64;
  const x = slide.photoX ?? 50;
  const y = slide.photoY ?? 50;
  const zoom = (slide.photoZoom ?? 100) / 100;
  const shade = slide.photoShade ?? DEFAULT_SHADE[layout] ?? 0;
  return (
    <div
      className="absolute overflow-hidden"
      style={{ left: rect.x * cell, top: rect.y * cell, width: rect.w * cell, height: rect.h * cell, zIndex: slide.photoGrid === false ? 1 : 0, backgroundColor: t.alt }}
    >
      {src && (
        <img
          src={src}
          alt=""
          style={{
            display: 'block',
            width: '100%',
            height: '100%',
            objectFit: slide.photoFit === 'contain' ? 'contain' : 'cover',
            objectPosition: `${x}% ${y}%`,
            transform: zoom !== 1 ? `scale(${zoom})` : undefined,
            transformOrigin: `${x}% ${y}%`,
            filter: PHOTO_CSS_FILTER[filter],
          }}
        />
      )}
      {filter === 'tint' && <div className="absolute inset-0" style={{ backgroundColor: accent, opacity: 0.5 }} />}
      {shade > 0 && <div className="absolute inset-0" style={{ backgroundColor: t.bg, opacity: shade / 100 }} />}
    </div>
  );
}
