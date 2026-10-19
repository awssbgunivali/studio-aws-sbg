import { BRAND_LOGOS, brandUrl } from '../../data/brand';
import { useBrandAvailable } from '../../hooks/useBrandAvailable';

// Atalhos para as logos oficiais do bucket "brand". "Adapta ao fundo" usa a versão preta com a inversão
// ligada (branca nos fundos escuros, preta nos claros); as outras são fixas.
export default function BrandLogoChips({ group, url, invert, onPick }) {
  const available = useBrandAvailable();
  if (!available) return null;
  const short = (l) => (l.label.includes('adapta') ? 'Adapta ao fundo' : l.label.endsWith('branca') ? 'Branca' : 'Preta');
  return (
    <div role="group" aria-label="Logos oficiais">
      <span className="ui-label">Logos oficiais</span>
      <div className="flex flex-wrap gap-1.5">
        {BRAND_LOGOS.filter((l) => l.group === group).map((l) => {
          const active = url === brandUrl(l.path) && Boolean(invert) === l.invert;
          return (
            <button
              key={l.id}
              type="button"
              aria-pressed={active}
              onClick={() => onPick({ url: brandUrl(l.path), invert: l.invert })}
              className={`h-8 px-3 rounded-lg text-[12px] font-medium border transition-colors ${active ? 'bg-ui-accent-soft border-ui-accent text-ui-accent' : 'border-ui-line text-ui-muted hover:text-ui-text hover:border-ui-line-strong'}`}
            >
              {short(l)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
