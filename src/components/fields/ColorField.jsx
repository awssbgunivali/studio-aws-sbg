import { PALETTE } from '../../data/theme';

// Cor de destaque do slide: atalhos com as cores do kit + seletor livre (hex).
export default function ColorField({ label, value, onChange, hint }) {
  const isHex = /^#[0-9a-f]{6}$/i.test(value || '');
  return (
    <div>
      <span className="ui-label">{label}</span>
      <div className="flex flex-wrap gap-1.5 mb-2" role="radiogroup" aria-label={label}>
        {PALETTE.map((c) => {
          const active = (value || '').toUpperCase() === c.toUpperCase();
          return (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={c}
              title={c}
              onClick={() => onChange(c)}
              className={`w-6 h-6 rounded-md transition-transform hover:scale-110 ${active ? 'shadow-[0_0_0_2px_var(--color-ui-1),0_0_0_4px_var(--color-ui-accent)]' : 'shadow-[inset_0_0_0_1px_oklch(1_0_0/0.14)]'}`}
              style={{ backgroundColor: c }}
            />
          );
        })}
      </div>
      <div className="flex items-center gap-2">
        <label className="relative w-9 h-9 rounded-lg overflow-hidden flex-shrink-0 shadow-[inset_0_0_0_1px_oklch(1_0_0/0.14)] cursor-pointer" style={{ backgroundColor: isHex ? value : '#000' }} title="Escolher qualquer cor">
          <input type="color" value={isHex ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} className="absolute inset-0 opacity-0 cursor-pointer" aria-label="Seletor de cor" />
        </label>
        <input
          type="text"
          value={value || ''}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
          aria-label={`${label} (hex)`}
          aria-invalid={!isHex}
          className="ui-input font-[family-name:var(--font-ui-mono)] uppercase"
        />
      </div>
      {!isHex && <p className="ui-hint !text-ui-danger">Use o formato #RRGGBB.</p>}
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}
