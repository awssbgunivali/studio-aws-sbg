import { BRAND_ICONS, iconUrl } from '../../data/brand';
import { useBrandAvailable } from '../../hooks/useBrandAvailable';

// Escolha do ícone oficial do kit (AWS Student Builder Group) que aparece no título do painel.
// Vazio = o ícone padrão do tipo de slide. Se a marca ainda não estiver no bucket, mostra só os nomes.
export default function IconField({ value, onChange, label = 'Ícone do título', defaultLabel = 'Padrão', hint, allowDefault = true }) {
  const available = useBrandAvailable();
  const item = (active) => `relative rounded-lg border text-[11px] font-medium transition-colors ${active ? 'bg-ui-accent-soft border-ui-accent text-ui-accent' : 'border-ui-line text-ui-muted hover:text-ui-text hover:border-ui-line-strong'}`;

  return (
    <div role="radiogroup" aria-label={label}>
      <span className="ui-label">{label}</span>
      <div className="grid grid-cols-4 gap-1.5">
        {allowDefault && <button type="button" role="radio" aria-checked={!value} className={`${item(!value)} h-12 px-1`} onClick={() => onChange('')}>{defaultLabel}</button>}
        {BRAND_ICONS.map((ic) => (
          <button key={ic.id} type="button" role="radio" aria-checked={value === ic.id} aria-label={ic.label} title={ic.label} className={`${item(value === ic.id)} h-12 flex items-center justify-center px-1`} onClick={() => onChange(ic.id)}>
            {available ? <img src={iconUrl(ic.id, value === ic.id ? 'mint' : 'white')} alt="" className="max-h-7 max-w-[70%] object-contain" /> : <span className="truncate">{ic.label}</span>}
          </button>
        ))}
      </div>
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}
