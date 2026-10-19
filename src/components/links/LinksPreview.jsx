import { createContext, useContext, useLayoutEffect, useRef, useState } from 'react';
import { ArrowUpRight, ClipboardList, Globe, Lock } from 'lucide-react';
import { BRAND_ICONS } from '../../data/brandIcons';
import { countdown, groupLinks, linkKind, publicView } from '../../lib/links';
import { groupBrand } from '../../lib/groupBrand';
import SbgIcon from '../SbgIcon';

// Réplica da página /links do site (site-aws-sbg/src/pages/Links.tsx), na mesma grade e cores,
// para ver o resultado antes de salvar e simular qualquer horário. Se mudar o visual lá, mude aqui.
// Regras da página: tudo em células inteiras (linha com descrição longa cresce uma célula inteira),
// conteúdo centralizado na altura quando cabe, e no computador nome/foto à esquerda e links à direita.
const C = { ink: '#161d26', hover: '#1d2631', line: '#2f3742', fg: '#ffffff', muted: '#a3a8b3', primary: '#ad5cff', magenta: '#ff57e9' };
const SANS = '"Amazon Ember Display", Inter, system-ui, sans-serif';
const MONO = '"Amazon Ember Mono", "IBM Plex Mono", ui-monospace, monospace';
const DAY = 86_400_000;

const DEVICES = {
  phone: { width: 390, height: 844, cols: 8, c: 1, s: 8, visit: 5, hero: 4, twoCols: false },
  desktop: { width: 1280, height: 800, cols: 24, c: 3, s: 20, visit: 4, hero: 5, twoCols: true },
};

// Medida da célula já com o zoom da prévia: um elemento de 1 célula serve de régua
const Probe = createContext(null);

/** Quantas células inteiras o elemento ocupa (mínimo `min`) */
function useCells(min = 1) {
  const probe = useContext(Probe);
  const ref = useRef(null);
  const [n, setN] = useState(min);
  useLayoutEffect(() => {
    const el = ref.current;
    const unitEl = probe?.current;
    if (!el || !unitEl) return;
    const fit = () => {
      const unit = unitEl.getBoundingClientRect().height;
      if (unit) setN(Math.max(min, Math.ceil(el.getBoundingClientRect().height / unit - 0.02)));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(unitEl);
    return () => ro.disconnect();
  }, [probe, min]);
  return [ref, n];
}

const cssUrl = (u) => `url("${u.replace(/["\\\n\r]/g, (c) => encodeURIComponent(c))}")`;
const httpOnly = (u) => (/^https?:\/\//i.test(u?.trim() ?? '') ? u.trim() : null);

function LinkIcon({ url }) {
  const kind = linkKind(url);
  if (kind === 'form') return <ClipboardList size={18} />;
  if (kind === 'web') return <Globe size={18} />;
  const [w, h, d] = BRAND_ICONS[kind];
  return <svg viewBox={`0 0 ${w} ${h}`} height={18} width={18 * (w / h)} fill="currentColor" aria-hidden="true"><path d={d} /></svg>;
}

function Row({ link, now, cell, px, selected, onSelect, phone }) {
  const [textRef, rows] = useCells();
  const startsIn = link.starts_at ? Date.parse(link.starts_at) - now : 0;
  const endsIn = link.ends_at ? Date.parse(link.ends_at) - now : Infinity;
  const locked = !link.live;
  const when = startsIn > DAY
    ? `Abre ${new Date(link.starts_at).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`
    : startsIn > 0 ? `Abre em ${countdown(startsIn)}` : 'Em breve';
  const hl = link.highlight && !locked;

  return (
    <button
      type="button"
      onClick={() => onSelect?.(link.id)}
      className="w-full text-left flex items-stretch transition-colors"
      style={{
        minHeight: rows * cell,
        color: locked ? C.muted : C.fg,
        outline: selected ? '2px solid var(--color-ui-accent)' : 'none',
        outlineOffset: -2,
        position: 'relative',
      }}
      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = C.hover; }}
      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
    >
      <span className="flex items-center justify-center flex-shrink-0" style={{ width: cell, backgroundColor: hl ? C.primary : 'transparent', color: hl ? C.ink : C.primary, boxShadow: hl ? 'none' : `inset -1px 0 0 ${C.line}` }}>
        {locked ? <Lock size={18} /> : <LinkIcon url={link.url} />}
      </span>
      <span ref={textRef} className="flex-1 min-w-0 self-center" style={{ padding: `8px ${px}px` }}>
        <span className="block font-medium" style={{ lineHeight: 1.375 }}>{link.title || 'Sem título'}</span>
        {link.description && <span className="block text-sm mt-0.5" style={{ color: C.muted, lineHeight: 1.375, textWrap: 'pretty' }}>{link.description}</span>}
      </span>
      {locked ? (
        <span className="flex-shrink-0 self-center text-right tabular-nums" style={{ paddingRight: px, fontFamily: MONO, fontSize: 12 }}>{when}</span>
      ) : (
        <>
          {!phone && endsIn < DAY && <span className="flex-shrink-0 self-center tabular-nums" style={{ fontFamily: MONO, fontSize: 12, color: C.magenta }}>Fecha em {countdown(endsIn)}</span>}
          <span className="flex items-center justify-center flex-shrink-0" style={{ width: cell, color: C.muted }}><ArrowUpRight size={18} /></span>
        </>
      )}
    </button>
  );
}

function Brand({ cell, px, panel }) {
  const [ref, rows] = useCells(2);
  return (
    <div className="flex items-stretch" style={{ ...panel, minHeight: rows * cell }}>
      <span className="flex items-center justify-center flex-shrink-0" style={{ width: 2 * cell, backgroundColor: C.primary }}><SbgIcon size={cell * 1.1} color={C.ink} /></span>
      <div className="flex-1 min-w-0 self-center">
        <div ref={ref} className="flex flex-col justify-center" style={{ padding: `8px ${px}px`, minHeight: 2 * cell }}>
          <p style={{ fontFamily: MONO, fontWeight: 500, fontSize: 18, lineHeight: 1.35 }}>{groupBrand().name}</p>
          <p className="text-sm mt-1" style={{ color: C.muted, lineHeight: 1.375 }}>Eventos, materiais e comunidade num lugar só.</p>
        </div>
      </div>
    </div>
  );
}

function Visit({ cell, width, panel }) {
  return (
    <div className="flex items-center justify-center gap-2 whitespace-nowrap" style={{ ...panel, marginTop: cell, width: width * cell, height: cell, fontFamily: MONO, fontSize: 14 }}>
      <SbgIcon size={16} color={C.primary} /> Visitar o site <ArrowUpRight size={15} />
    </div>
  );
}

/** Página renderizada no tamanho real do aparelho e reduzida (zoom) para caber na área disponível */
export default function LinksPreview({ links, now, device = 'phone', selectedId, onSelect, page }) {
  const d = DEVICES[device];
  const cell = d.width / d.cols;
  const px = Math.round(cell * 0.3);
  const boxRef = useRef(null);
  const probeRef = useRef(null);
  const [zoom, setZoom] = useState(1);

  useLayoutEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => setZoom(Math.min(1, (el.clientWidth - 2) / d.width, device === 'phone' ? (el.clientHeight - 2) / d.height : 1));
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [d.width, d.height, device]);

  return (
    <div ref={boxRef} className="w-full h-full flex items-start justify-center overflow-hidden">
      <div
        className="relative overflow-y-auto no-scrollbar rounded-[14px] shadow-[0_0_0_1px_var(--color-ui-line-strong),0_24px_48px_-16px_oklch(0_0_0/0.8)]"
        style={{ zoom, width: d.width, height: d.height, ...pageBackground(page, cell) }}
      >
        <span ref={probeRef} aria-hidden="true" className="absolute left-0 top-0 w-px pointer-events-none" style={{ height: cell }} />
        <Probe.Provider value={probeRef}>
          <Page key={device} d={d} cell={cell} px={px} links={links} now={now} device={device} selectedId={selectedId} onSelect={onSelect} page={page} />
        </Probe.Provider>
      </div>
    </div>
  );
}

// Fundo como no site: grade por cima da foto escurecida. A foto fica parada (como o fixed do site)
// e a grade rola junto com o conteúdo.
function pageBackground(page, cell) {
  const lines = `linear-gradient(to right, ${C.line} 1px, transparent 1px), linear-gradient(to bottom, ${C.line} 1px, transparent 1px)`;
  const bg = httpOnly(page?.background_url);
  if (!bg) return { backgroundColor: C.ink, backgroundImage: lines, backgroundSize: `${cell}px ${cell}px`, backgroundAttachment: 'local' };
  return {
    backgroundColor: C.ink,
    backgroundImage: `${lines}, linear-gradient(rgb(22 29 38 / 0.82), rgb(22 29 38 / 0.82)), ${cssUrl(bg)}`,
    backgroundSize: `${cell}px ${cell}px, ${cell}px ${cell}px, cover, cover`,
    backgroundPosition: '0 0, 0 0, center, center',
    backgroundAttachment: 'local, local, scroll, scroll',
  };
}

function Page({ d, cell, px, links, now, device, selectedId, onSelect, page }) {
  const [contentRef, contentRows] = useCells();
  const screenRows = Math.floor(d.height / cell);
  const pt = Math.max(1, Math.floor((screenRows - contentRows) / 2));
  const pb = Math.max(1, screenRows - contentRows - pt);
  const groups = groupLinks(publicView(links, now));
  const hero = httpOnly(page?.hero_url);
  const panel = { backgroundColor: C.ink, boxShadow: `inset 1px 1px 0 ${C.line}` };
  const block = (x, y, w, h, color, fromBottom) => (
    <span aria-hidden="true" className="absolute" style={{ left: x * cell, [fromBottom ? 'bottom' : 'top']: y * cell, width: w * cell, height: h * cell, backgroundColor: color }} />
  );

  return (
    <div className="relative overflow-hidden" style={{ height: (pt + contentRows + pb) * cell, paddingTop: pt * cell, color: C.fg, fontFamily: SANS, fontSize: 16 }}>
      {device === 'desktop' && <>{block(22, 1, 2, 2, C.magenta)}{block(22, 3, 1, 1, C.magenta)}{block(0, 1, 1, 1, C.primary, true)}{block(1, 0, 1, 1, C.primary, true)}</>}
      {device === 'phone' && block(7, 0, 1, 1, C.magenta, true)}

      <div ref={contentRef} className="relative flex items-start" style={{ marginLeft: (d.c - 1) * cell, width: d.s * cell, flexDirection: d.twoCols ? 'row' : 'column', alignItems: d.twoCols ? 'flex-start' : 'stretch' }}>
        <div style={{ width: d.twoCols ? 9 * cell : '100%', flexShrink: 0 }}>
          <Brand cell={cell} px={px} panel={panel} />
          {hero && (
            <div style={{ ...panel, height: d.hero * cell, overflow: 'hidden' }}>
              <img src={hero} alt="" className="w-full h-full object-cover" />
            </div>
          )}
          {d.twoCols && <Visit cell={cell} width={d.visit} panel={panel} />}
        </div>

        <div style={{ width: d.twoCols ? 10 * cell : '100%', marginLeft: d.twoCols ? cell : 0 }}>
          {groups.length === 0 && (
            <div className="text-sm flex items-center" style={{ ...panel, marginTop: d.twoCols ? 0 : cell, minHeight: cell, padding: `0 ${px}px`, color: C.muted }}>Nenhum link no ar agora. Volte mais tarde!</div>
          )}

          {groups.map((g) => (
            <div key={g.label ?? '_'}>
              <div className="flex items-end" style={{ height: cell, padding: `0 ${px}px 8px` }}>
                <span style={{ fontFamily: MONO, fontSize: 12, fontWeight: 500, letterSpacing: '0.2em', textTransform: 'uppercase', color: C.primary }}>{g.label ?? 'Links'}</span>
              </div>
              <div style={panel}>
                {g.items.map((link, i) => (
                  <div key={link.id} style={{ boxShadow: i ? `inset 0 1px 0 ${C.line}` : 'none' }}>
                    <Row link={link} now={now} cell={cell} px={px} phone={device === 'phone'} selected={link.id === selectedId} onSelect={onSelect} />
                  </div>
                ))}
              </div>
            </div>
          ))}

          {!d.twoCols && <Visit cell={cell} width={d.visit} panel={panel} />}
        </div>
      </div>
    </div>
  );
}
