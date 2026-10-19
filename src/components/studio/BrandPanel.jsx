import { useState } from 'react';
import { Download } from 'lucide-react';
import { BRAND_BACKGROUNDS, BRAND_ICONS, BRAND_LOGOS, BRAND_VIDEOS, ICON_COLORS, brandUrl, iconUrl } from '../../data/brand';
import { useBrandAvailable } from '../../hooks/useBrandAvailable';

const LIGHT = 'bg-white';
const DARK = 'bg-[#161d26]';

// Aba "Marca" da galeria: os arquivos oficiais do bucket "brand" (logos, ícones nas 7 cores, fundos em
// degradê e vídeos de encerramento). Clicar usa o arquivo no campo de imagem aberto.
export default function BrandPanel({ onPick, current }) {
  const available = useBrandAvailable();
  const [color, setColor] = useState('mint');

  if (available === null) return <p className="py-12 text-center text-sm text-ui-muted">Conferindo os arquivos da marca…</p>;
  if (!available) {
    return (
      <p className="py-10 px-2 text-center text-sm text-ui-muted leading-relaxed">
        Os arquivos oficiais da marca ainda não estão no bucket <b>brand</b> do Supabase.<br />
        Rode a migration do bucket e o script <code className="font-[family-name:var(--font-ui-mono)] text-[12px]">upload-brand-assets.mjs</code> (passo a passo em docs/MARCA.md).
      </p>
    );
  }

  const tile = (active) => `group relative rounded-lg overflow-hidden transition-shadow ${active ? 'shadow-[0_0_0_2px_var(--color-ui-accent)]' : 'hover:shadow-[0_0_0_2px_var(--color-ui-line-strong)]'}`;
  const logos = BRAND_LOGOS.filter((l) => !l.label.includes('adapta'));

  return (
    <div className="flex flex-col gap-6">
      <section aria-labelledby="brand-logos">
        <h3 id="brand-logos" className="ui-label">Logos oficiais</h3>
        <ul className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {logos.map((l) => {
            const url = brandUrl(l.path);
            const onLight = l.id.endsWith('preta');
            return (
              <li key={l.id}>
                <button type="button" className={`${tile(current === url)} w-full h-20 flex items-center justify-center p-3 ${onLight ? LIGHT : DARK}`} onClick={() => onPick(url)} title={l.label} aria-label={`Usar: ${l.label}`}>
                  <img src={url} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />
                </button>
                <p className="mt-1 text-[11px] text-ui-muted truncate">{l.label}</p>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="brand-icons">
        <div className="flex items-center justify-between gap-3 flex-wrap mb-1.5">
          <h3 id="brand-icons" className="ui-label !mb-0">Ícones do kit</h3>
          <div role="radiogroup" aria-label="Cor do ícone" className="flex gap-1.5">
            {ICON_COLORS.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={c.label} title={c.label} onClick={() => setColor(c.id)} className={`w-6 h-6 rounded-md ${color === c.id ? 'shadow-[0_0_0_2px_var(--color-ui-1),0_0_0_4px_var(--color-ui-accent)]' : 'shadow-[inset_0_0_0_1px_oklch(1_0_0/0.25)]'}`} style={{ backgroundColor: c.hex }} />
            ))}
          </div>
        </div>
        <ul className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {BRAND_ICONS.map((ic) => {
            const url = iconUrl(ic.id, color);
            return (
              <li key={ic.id}>
                <button type="button" className={`${tile(current === url)} w-full aspect-square flex items-center justify-center p-3 ${color === 'grey-850' ? LIGHT : DARK}`} onClick={() => onPick(url)} title={ic.label} aria-label={`Usar: ${ic.label}`}>
                  <img src={url} alt="" loading="lazy" className="max-w-full max-h-full object-contain" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="brand-bg">
        <h3 id="brand-bg" className="ui-label">Fundos em degradê</h3>
        <ul className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {BRAND_BACKGROUNDS.map((b) => {
            const url = brandUrl(b.path);
            return (
              <li key={b.id}>
                <button type="button" className={`${tile(current === url)} w-full aspect-[9/16] bg-ui-2`} onClick={() => onPick(url)} title={b.label} aria-label={`Usar: ${b.label}`}>
                  <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" />
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="brand-video">
        <h3 id="brand-video" className="ui-label">Vídeos de encerramento (Reels e Stories, 9:16)</h3>
        <ul className="flex flex-wrap gap-2">
          {BRAND_VIDEOS.map((v) => (
            <li key={v.id}>
              <a href={brandUrl(v.path)} download className="ui-btn ui-btn-sm" target="_blank" rel="noopener noreferrer"><Download className="w-3.5 h-3.5" /> {v.label}</a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
