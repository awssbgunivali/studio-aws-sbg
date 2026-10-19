import { Plus } from 'lucide-react';
import ImageField from './ImageField';
import { normalizeSponsors } from '../../utils/sponsors';
import { siteSponsorsFor, useSiteSponsors } from '../../lib/siteSponsors';

// Apoiadores do slide: os cadastrados no painel do site entram sozinhos (é só deixar ligado) e dá para somar
// logos avulsas, cada uma com upload e tamanho próprios (as proporções variam muito).
export default function SponsorsField({ slide, sponsors, onChange, onFromSiteChange }) {
  const list = normalizeSponsors(sponsors);
  const site = useSiteSponsors();
  // Mesma regra de slideSponsors: slides antigos, com logos à mão, não passam a puxar do site sozinhos
  const eventIds = Array.isArray(slide?.sponsorIds) ? slide.sponsorIds : [];
  const shown = siteSponsorsFor(slide || {}, site);
  const fromSite = slide?.sponsorsFromSite ?? list.filter((s) => s.url).length === 0;

  function updateAt(i, patch) {
    const next = list.slice();
    next[i] = { ...next[i], ...patch };
    onChange(next);
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="p-3 rounded-lg bg-ui-0/60 border border-ui-line">
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" className="ui-check mt-0.5" checked={fromSite} onChange={(e) => onFromSiteChange(e.target.checked)} />
          <span className="min-w-0">
            <span className="block text-[13px] font-semibold">Apoiadores cadastrados no site</span>
            <span className="block text-[11px] text-ui-muted leading-snug mt-0.5">
              {eventIds.length
                ? 'Os apoiadores vinculados ao evento no Dashboard (Evento do site). Mudou no Dashboard? Use “Evento do site” de novo.'
                : 'Quem for cadastrado em Apoiadores no Dashboard (e marcado “nos posts”) entra aqui sozinho, sem editar o post.'}
            </span>
          </span>
        </label>
        {fromSite && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {shown.length === 0 && <span className="text-[11px] text-ui-faint">Nenhum apoiador no site ainda (ou a tabela não foi criada).</span>}
            {shown.map((s) => (
              <span key={s.url} className="inline-flex items-center gap-1.5 rounded-full bg-ui-3 pl-1 pr-2.5 py-0.5 text-[11px]" title={s.name}>
                <span className="w-5 h-5 rounded-full flex items-center justify-center overflow-hidden" style={{ backgroundColor: s.bg || '#fff' }}><img src={s.url} alt="" className="max-w-[80%] max-h-[80%] object-contain" /></span>
                {s.name}
              </span>
            ))}
          </div>
        )}
      </div>

      <div>
        <span className="ui-label">{fromSite ? 'Logos adicionais' : 'Logos dos apoiadores'}</span>
        <div className="flex flex-col gap-3">
          {list.map((sponsor, i) => (
            <div key={i} className="p-3 rounded-lg bg-ui-0/60 border border-ui-line">
              <ImageField
                label={`Apoiador ${i + 1}`}
                value={sponsor.url}
                onChange={(val) => updateAt(i, { url: val })}
                onRemove={() => onChange(list.filter((_, idx) => idx !== i))}
                scale={sponsor.scale}
                onScaleChange={(val) => updateAt(i, { scale: val })}
              />
            </div>
          ))}
        </div>
        <button type="button" onClick={() => onChange([...list, { url: '', scale: 100 }])} className="ui-btn w-full mt-2 border-dashed">
          <Plus className="w-4 h-4" /> Adicionar apoiador
        </button>
      </div>
    </div>
  );
}
