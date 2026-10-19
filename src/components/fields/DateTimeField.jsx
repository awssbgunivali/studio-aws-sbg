import { useEffect, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { fromLocalInput, toLocalInput } from '../../lib/links';

// Data e hora no formato brasileiro (DD/MM/AAAA e HH:MM, 24h). O <input type="datetime-local">
// nativo segue o idioma do NAVEGADOR (num Chrome em inglês: MM/DD/AAAA, 07:00 PM). Entra e sai ISO.

const digits = (s, max) => s.replace(/\D/g, '').slice(0, max);
const maskDate = (s) => { const v = digits(s, 8); return [v.slice(0, 2), v.slice(2, 4), v.slice(4)].filter(Boolean).join('/'); };
const maskTime = (s) => { const v = digits(s, 4); return v.length > 2 ? `${v.slice(0, 2)}:${v.slice(2)}` : v; };

/** 'DD/MM/AAAA' -> 'AAAA-MM-DD' (null se incompleta ou inexistente, ex.: 31/02) */
export function brToIso(br) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br);
  if (!m) return null;
  const [d, mo, y] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(y, mo - 1, d);
  return date.getFullYear() === y && date.getMonth() === mo - 1 && date.getDate() === d ? `${m[3]}-${m[2]}-${m[1]}` : null;
}
export const validTime = (t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

const split = (iso) => {
  const local = toLocalInput(iso); // 'AAAA-MM-DDTHH:MM'
  if (!local) return { date: '', time: '' };
  const [ymd, hm] = local.split('T');
  const [y, m, d] = ymd.split('-');
  return { date: `${d}/${m}/${y}`, time: hm };
};

export default function DateTimeField({ id, value, onChange, label, className = 'ui-input', invalid }) {
  const [parts, setParts] = useState(() => split(value));
  const nativeRef = useRef(null);

  // Valor trocado de fora (outro link, calendário, "Limpar")
  useEffect(() => {
    const current = brToIso(parts.date) && validTime(parts.time) ? fromLocalInput(`${brToIso(parts.date)}T${parts.time}`) : null;
    if ((value || null) !== current) setParts(split(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const update = (next) => {
    setParts(next);
    const ymd = brToIso(next.date);
    if (ymd && validTime(next.time || '')) onChange(fromLocalInput(`${ymd}T${next.time}`));
    else if (ymd && !next.time) onChange(fromLocalInput(`${ymd}T00:00`));
    else if (!next.date && !next.time) onChange(null);
  };

  return (
    <div className="flex gap-1.5 relative flex-1 min-w-0">
      <input
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="DD/MM/AAAA"
        aria-label={label ? `${label}: data` : undefined}
        aria-invalid={invalid || (parts.date && !brToIso(parts.date)) || undefined}
        value={parts.date}
        onChange={(e) => update({ ...parts, date: maskDate(e.target.value) })}
        className={`${className} flex-1 min-w-0 font-[family-name:var(--font-ui-mono)] !text-[12px]`}
      />
      <input
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="HH:MM"
        aria-label={label ? `${label}: hora` : undefined}
        aria-invalid={(parts.time && !validTime(parts.time)) || undefined}
        value={parts.time}
        onChange={(e) => update({ ...parts, time: maskTime(e.target.value) })}
        className={`${className} !w-[4.6rem] flex-shrink-0 font-[family-name:var(--font-ui-mono)] !text-[12px]`}
      />
      <button type="button" className="ui-icon-btn flex-shrink-0" tabIndex={-1} aria-hidden="true" title="Calendário" onClick={() => nativeRef.current?.showPicker?.()}>
        <CalendarDays className="w-4 h-4" />
      </button>
      {/* Só para abrir o calendário do navegador */}
      <input
        ref={nativeRef}
        type="datetime-local"
        tabIndex={-1}
        aria-hidden="true"
        value={toLocalInput(value)}
        onChange={(e) => { const iso = fromLocalInput(e.target.value); setParts(split(iso)); onChange(iso); }}
        className="absolute right-0 bottom-0 w-px h-px opacity-0 pointer-events-none"
      />
    </div>
  );
}
