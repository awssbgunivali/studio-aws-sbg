import { useId, useState } from 'react';
import { Grid3x3, Paintbrush } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { COMPOSITIONS, GRID_LINES, DEFAULT_THEME, GRADIENTS, GRID_SIZES, THEMES } from '../../data/theme';
import { GRID_COLS, GRID_PATTERNS } from '../../data/gridPatterns';
import MiniCard from './MiniCard';
import SectionTitle from '../ui/SectionTitle';

const solidThemes = Object.entries(THEMES).filter(([, t]) => !t.bgImage);
const gradientThemes = Object.entries(THEMES).filter(([, t]) => t.bgImage);

function Select({ label, value, options, onChange, hint }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="ui-label">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className="ui-input">
        {Object.entries(options).map(([key, o]) => <option key={key} value={key}>{o.label}</option>)}
      </select>
      {hint && <p className="ui-hint">{hint}</p>}
    </div>
  );
}

function Swatches({ title, list, value, onPick }) {
  return (
    <div>
      <span className="ui-label">{title}</span>
      <div className="grid grid-cols-9 gap-1.5" role="radiogroup" aria-label={title}>
        {list.map(([key, t]) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={t.label}
              title={t.label}
              onClick={() => onPick(key)}
              className={`aspect-[4/5] rounded-md transition-transform hover:scale-105 ${active ? 'shadow-[0_0_0_2px_var(--color-ui-1),0_0_0_4px_var(--color-ui-accent)]' : 'shadow-[inset_0_0_0_1px_oklch(1_0_0/0.14)]'}`}
              style={{ backgroundColor: t.bg, backgroundImage: t.bgImage }}
            />
          );
        })}
      </div>
    </div>
  );
}

// Composição em miniaturas: cada uma desenhada com a mesma regra do card (MiniCard)
// Composição: mostra só a escolhida; "Trocar" abre as 9 opções (que ocupavam meio painel o tempo todo)
function CompositionPicker({ value, gridLines, onChange }) {
  const [open, setOpen] = useState(false);
  const current = COMPOSITIONS[value] || Object.values(COMPOSITIONS)[0];
  return (
    <div>
      <span className="ui-label">Composição</span>
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="w-full flex items-center gap-3 p-1.5 pr-3 text-left shadow-[inset_0_0_0_1px_var(--color-ui-line)] hover:bg-ui-2 transition-colors">
        <span className="w-14 flex-shrink-0"><MiniCard composition={value} gridLines={gridLines} /></span>
        <span className="flex-1 min-w-0">
          <span className="block text-[13px] font-medium truncate">{current.label}</span>
          {current.hint && <span className="block text-[11px] text-ui-faint line-clamp-2">{current.hint}</span>}
        </span>
        <span className="text-[12px] text-ui-accent flex-shrink-0">{open ? 'Fechar' : 'Trocar'}</span>
      </button>
      {open && <div className="grid grid-cols-3 gap-2 mt-2" role="radiogroup" aria-label="Composição">
        {Object.entries(COMPOSITIONS).map(([key, c]) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              title={c.hint}
              onClick={() => { onChange(key); setOpen(false); }}
              className={`group flex flex-col gap-1.5 p-1.5 text-left transition-colors ${active ? 'bg-ui-accent-soft shadow-[inset_0_0_0_1.5px_var(--color-ui-accent)]' : 'hover:bg-ui-2 shadow-[inset_0_0_0_1px_var(--color-ui-line)]'}`}
            >
              <MiniCard composition={key} gridLines={gridLines} />
              <span className={`text-[11px] leading-tight font-medium line-clamp-2 text-left ${active ? 'text-ui-accent' : 'text-ui-muted group-hover:text-ui-text'}`}>{c.label}</span>
            </button>
          );
        })}
      </div>}
    </div>
  );
}

// Desenho de cada estilo de linha (3x3 células), para o botão não depender só do texto
function GridLinesGlyph({ kind }) {
  const at = [2, 10, 18];
  return (
    <svg viewBox="0 0 20 20" className="w-5 h-5" aria-hidden="true" fill="currentColor" stroke="currentColor">
      {kind === 'none' && <rect x="2" y="2" width="16" height="16" rx="1.5" fill="none" strokeWidth="1" strokeDasharray="2 2" opacity="0.6" />}
      {(kind === 'lines' || kind === 'fine') && at.map((v) => (
        <g key={v} strokeWidth={kind === 'fine' ? 0.6 : 1.2} opacity={kind === 'fine' ? 0.55 : 1}>
          <line x1={v} y1="2" x2={v} y2="18" />
          <line x1="2" y1={v} x2="18" y2={v} />
        </g>
      ))}
      {kind === 'dots' && at.flatMap((x) => at.map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="1.3" stroke="none" />))}
      {kind === 'cross' && at.flatMap((x) => at.map((y) => (
        <g key={`${x}-${y}`} strokeWidth="1">
          <line x1={x - 1.8} y1={y} x2={x + 1.8} y2={y} />
          <line x1={x} y1={y - 1.8} x2={x} y2={y + 1.8} />
        </g>
      )))}
    </svg>
  );
}

function GridLinesPicker({ value, onChange }) {
  return (
    <div>
      <span className="ui-label">Linhas da grade</span>
      <div className="grid grid-cols-5 gap-1 p-[3px] rounded-[0.625rem] bg-ui-0 border border-ui-line" role="radiogroup" aria-label="Linhas da grade">
        {Object.entries(GRID_LINES).map(([key, l]) => {
          const active = value === key;
          return (
            <button
              key={key}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => onChange(key)}
              className={`min-w-0 flex flex-col items-center justify-center gap-1 py-1.5 px-0.5 rounded-[0.4375rem] text-[11px] font-semibold leading-tight text-center transition-colors ${
                active ? 'bg-ui-3 text-ui-text' : 'text-ui-muted hover:text-ui-text'
              }`}
            >
              <GridLinesGlyph kind={key} />
              {l.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function StyleTab() {
  const { mode, globalSettings: g, updateGlobalSettings } = useAppState();
  const theme = THEMES[g.theme] || THEMES[DEFAULT_THEME];

  return (
    <>
      <section className="ui-section flex flex-col gap-4">
        <div className="flex items-baseline justify-between">
          <SectionTitle icon={Paintbrush}>Fundo</SectionTitle>
          <span className="text-[11px] text-ui-faint truncate ml-2">{theme.label}</span>
        </div>
        <Swatches title="Cores do site" list={solidThemes} value={g.theme} onPick={(theme) => updateGlobalSettings({ theme })} />
        <Swatches title="Degradês do kit" list={gradientThemes} value={g.theme} onPick={(theme) => updateGlobalSettings({ theme })} />
      </section>
      <section className="ui-section flex flex-col gap-3.5">
        <SectionTitle icon={Grid3x3}>Grade e blocos</SectionTitle>
        <CompositionPicker value={g.composition} gridLines={g.gridLines} onChange={(v) => updateGlobalSettings({ composition: v })} />
        <GridLinesPicker value={g.gridLines || 'lines'} onChange={(v) => updateGlobalSettings({ gridLines: v })} />
        {!GRID_COLS[mode] && <Select label="Tamanho da grade" value={g.gridSize} options={GRID_SIZES} onChange={(v) => updateGlobalSettings({ gridSize: v })} />}
        <Select label="Padrão de blocos" value={g.pattern} options={GRID_PATTERNS} onChange={(v) => updateGlobalSettings({ pattern: v })} />
        <Select
          label="Degradê dos blocos"
          value={g.blockGradient}
          options={{ auto: { label: 'Automático (pela cor de destaque)' }, ...GRADIENTS }}
          onChange={(v) => updateGlobalSettings({ blockGradient: v })}
          hint="Os blocos decorativos só aparecem onde não cobrem o conteúdo."
        />
      </section>
    </>
  );
}

// Painel direito: o visual do projeto inteiro (vale para todos os slides)
export default function DesignPanel() {
  return (
    <div className="flex flex-col">
      <div className="px-4 h-14 flex items-center border-b border-ui-line sticky top-0 bg-ui-1" style={{ zIndex: 'var(--z-sticky)' }}>
        <h2 className="text-[13px] font-semibold">Estilo do projeto</h2>
      </div>
      <StyleTab />
    </div>
  );
}
