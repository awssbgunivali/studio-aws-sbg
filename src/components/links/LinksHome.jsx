import { useEffect, useState } from 'react';
import { ArrowRight, ExternalLink, Link2, Pencil, RefreshCw } from 'lucide-react';
import { KCell, KSpacer, KText } from '../studio/kitGrid';
import { linksUrl, groupLinks, linkStatus, listLinks } from '../../lib/links';

const MAIN_C = [1, 2, 3];
const MAIN_S = [8, 14, 20];
// Cards em 3 colunas no computador, 2 no tablet e 1 no celular (como os arquivos da tela inicial)
const cardPos = (i) => ({ c: [1, 2 + (i % 2) * 7, 3 + (i % 3) * 7], s: [8, 7, 6] });
const STATUS = {
  live: { text: 'No ar', color: '#00e582' },
  scheduled: { text: 'Agendado', color: '#ad5cff' },
  off: { text: 'Desligado', color: '#a3a8b3' },
  ended: { text: 'Encerrado', color: '#a3a8b3' },
};
const host = (url) => { try { return new URL(url).host.replace(/^www\./, ''); } catch { return url; } };

/**
 * Aba Links da tela inicial: um resumo da página de links (o que está no ar, agendado ou desligado, por grupo) antes de
 * entrar no editor, no mesmo padrão das outras abas. Clicar num link ou em "Editar links" abre o editor.
 */
export default function LinksHome({ cell, onEdit }) {
  const [links, setLinks] = useState(null);
  const [error, setError] = useState('');

  const load = () => {
    setError('');
    setLinks(null);
    listLinks().then(setLinks).catch((e) => { setLinks([]); setError(e.message); });
  };
  useEffect(load, []);

  const now = Date.now();
  const count = (st) => (links ?? []).filter((l) => linkStatus(l, now) === st).length;
  const groups = groupLinks(links ?? []);
  const note = (t) => <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3"><p className="k-muted text-[13px] max-w-2xl">{t}</p></KText>;

  return (
    <>
      <KText c={MAIN_C} s={[8, 12, 14]} cell={cell} roomy>
        <p className="k-cellh flex items-center k-eyebrow">Links</p>
        <h1 className="k-display">Página de links</h1>
        <p className="k-muted text-[15px] leading-relaxed max-w-xl pt-3">O "link na bio" do grupo: os links que aparecem na página pública, com horário para entrar e sair do ar.</p>
      </KText>
      <KSpacer />

      <KCell c={[1, 2, 3]} s={[8, 5, 5]} rows={1} panel>
        <button type="button" className="k-btn" onClick={() => onEdit()}>Editar links <Pencil className="w-4 h-4" /></button>
      </KCell>
      {linksUrl() && (
        <KCell c={[1, 7, 8]} s={[8, 6, 6]} rows={1} panel>
          <a className="k-btn k-btn-line" href={linksUrl()} target="_blank" rel="noopener noreferrer" title={linksUrl()}>
            <span className="truncate">{linksUrl().replace(/^https?:\/\//, '')}</span> <ExternalLink className="w-4 h-4 shrink-0" />
          </a>
        </KCell>
      )}
      <KCell c={[8, 15, 22]} s={1} rows={1} panel>
        <button type="button" className="k-cellbtn" onClick={load} aria-label="Atualizar" title="Atualizar"><RefreshCw className="w-4 h-4" /></button>
      </KCell>
      <KSpacer />

      {/* Resumo: quantos no ar, agendados e desligados */}
      {links && !error && links.length > 0 && ['live', 'scheduled', 'off'].map((st, k) => (
        <KCell key={st} c={[1 + (k % 2) * 4, 2 + k * 4, 3 + k * 4]} s={[4, 4, 4]} rows={2} panel>
          <div className="h-full flex flex-col justify-center px-[calc(var(--k-cell)*0.3)]">
            <span className="k-display" style={{ color: STATUS[st].color }}>{count(st) + (st === 'off' ? count('ended') : 0)}</span>
            <span className="k-label text-[12px] uppercase tracking-widest k-muted">{st === 'off' ? 'Desligados ou encerrados' : STATUS[st].text}</span>
          </div>
        </KCell>
      ))}
      {links && !error && links.length > 0 && <KSpacer />}

      {links === null && note('Carregando links…')}
      {error && note(`Não foi possível carregar os links: ${error}`)}
      {links && !error && links.length === 0 && note('Nenhum link ainda. Clique em "Editar links" para criar o primeiro.')}

      {groups.map((g) => (
        <GroupBlock key={g.label ?? '_'} cell={cell} label={g.label ?? 'Sem grupo'} count={g.items.length}>
          {g.items.map((l, j) => {
            const st = STATUS[linkStatus(l, now)];
            return (
              <KCell key={l.id} {...cardPos(j)} rows={2}>
                <button type="button" onClick={() => onEdit(l.id)} className="kpanel k-card group flex flex-col justify-start" style={{ '--accent': '#ad5cff' }} title={`Editar: ${l.title}`}>
                  <span className="flex k-cellh w-full">
                    <span className="k-cellw shrink-0 flex items-center justify-center k-icon"><Link2 className="w-[40%] h-[40%]" /></span>
                    <span className="k-title self-center flex-1 min-w-0 px-[calc(var(--k-cell)*0.3)] truncate">{l.title}</span>
                    <span className="k-cellw shrink-0 flex items-center justify-center"><ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
                  </span>
                  <span className="k-cellh w-full flex items-center gap-3 px-[calc(var(--k-cell)*0.3)] text-[12px]">
                    <span className="k-muted truncate min-w-0">{host(l.url)}</span>
                    <span className="ml-auto shrink-0 font-medium"><span aria-hidden="true" style={{ color: st.color }}>●</span> <span className="k-muted">{st.text}</span></span>
                  </span>
                </button>
              </KCell>
            );
          })}
        </GroupBlock>
      ))}
    </>
  );
}

function GroupBlock({ cell, label, count, children }) {
  return (
    <>
      <KText c={MAIN_C} s={[8, 7, 9]} cell={cell}><h2 className="k-title py-2">{label} · {count}</h2></KText>
      <KSpacer />
      {children}
      <KSpacer />
    </>
  );
}
