import { useId, useState } from 'react';
import { AtSign, Pencil, Plus, X } from 'lucide-react';
import { loadMentions, removeMention, saveMention } from '../../lib/mentions';
import { useToast } from '../Toast';

const EMPTY = { name: '', instagram: '', linkedinName: '', linkedinOrgId: '' };
const ERRORS = {
  'invalid-handle': 'O @ do Instagram deve ter só letras, números, ponto e _ (sem espaço).',
  'invalid-org': 'O ID da página do LinkedIn é só números.',
  full: 'Lista cheia: remova algum perfil antes.',
  error: 'Não foi possível salvar neste navegador.',
};

// Marcar pessoas e páginas na legenda: um clique coloca o @ no texto, no ponto do cursor. A lista fica salva
// neste navegador. No LinkedIn, perfis com ID de página viram menção de verdade na hora de publicar.
export default function MentionBar({ onInsert, onChange }) {
  const { showToast } = useToast();
  const uid = useId();
  const [list, setList] = useState(() => loadMentions());
  const [editing, setEditing] = useState(null); // null = fechado; objeto = formulário aberto
  const set = (patch) => setEditing((e) => ({ ...e, ...patch }));

  const submit = (e) => {
    e.preventDefault();
    const r = saveMention(list, editing, editing.id || crypto.randomUUID());
    if (ERRORS[r.status]) { showToast(ERRORS[r.status], 'error'); return; }
    setList(r.list);
    setEditing(null);
    onChange?.(r.list);
  };
  const remove = (m) => { const next = removeMention(list, m.id); setList(next); onChange?.(next); if (editing?.id === m.id) setEditing(null); };

  return (
    <div className="mt-2 rounded-xl bg-ui-2 p-2.5">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="flex items-center gap-1 text-[11px] font-semibold text-ui-muted mr-1"><AtSign className="w-3.5 h-3.5" aria-hidden="true" /> Marcar</span>
        {list.map((m) => (
          <span key={m.id} className="group inline-flex items-center rounded-full bg-ui-3 text-[12px]">
            <button type="button" className="pl-2.5 pr-1.5 py-1 rounded-l-full hover:text-ui-accent" onClick={() => onInsert(m.instagram)} title={m.linkedinOrgId ? `${m.name}: marca no Instagram e no LinkedIn` : `${m.name}: marca só no Instagram`}>
              @{m.instagram}{m.linkedinOrgId && <span className="ml-1 text-[9px] font-semibold text-ui-faint">IG+LI</span>}
            </button>
            <button type="button" className="px-1 py-1 text-ui-faint hover:text-ui-accent" aria-label={`Editar ${m.name}`} onClick={() => setEditing({ ...EMPTY, ...m })}><Pencil className="w-3 h-3" /></button>
            <button type="button" className="pr-2 pl-0.5 py-1 rounded-r-full text-ui-faint hover:text-ui-danger" aria-label={`Remover ${m.name}`} onClick={() => remove(m)}><X className="w-3 h-3" /></button>
          </span>
        ))}
        {!editing && (
          <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm !px-2" onClick={() => setEditing({ ...EMPTY })}><Plus className="w-3.5 h-3.5" /> Novo perfil</button>
        )}
      </div>

      {list.length === 0 && !editing && (
        <p className="ui-hint !mt-1.5">Salve os perfis que você marca com frequência (parceiros, palestrantes) e coloque o @ na legenda com um clique. Também dá para só digitar @usuario no texto.</p>
      )}

      {editing && (
        <form className="mt-2.5 grid grid-cols-2 gap-2" onSubmit={submit}>
          <div>
            <label className="ui-label" htmlFor={`${uid}-n`}>Nome</label>
            <input id={`${uid}-n`} className="ui-input" value={editing.name} onChange={(e) => set({ name: e.target.value })} placeholder="AWS Brasil" maxLength={80} />
          </div>
          <div>
            <label className="ui-label" htmlFor={`${uid}-i`}>@ no Instagram</label>
            <input id={`${uid}-i`} className="ui-input" value={editing.instagram} onChange={(e) => set({ instagram: e.target.value })} placeholder="@awsbrasil" required autoFocus />
          </div>
          <div>
            <label className="ui-label" htmlFor={`${uid}-ln`}>Nome no LinkedIn (opcional)</label>
            <input id={`${uid}-ln`} className="ui-input" value={editing.linkedinName} onChange={(e) => set({ linkedinName: e.target.value })} placeholder="Igual ao da página" maxLength={100} />
          </div>
          <div>
            <label className="ui-label" htmlFor={`${uid}-lo`}>ID da página no LinkedIn (opcional)</label>
            <input id={`${uid}-lo`} className="ui-input" inputMode="numeric" value={editing.linkedinOrgId} onChange={(e) => set({ linkedinOrgId: e.target.value })} placeholder="2382910" />
          </div>
          <p className="ui-hint col-span-2 !mt-0">
            O ID é o número em <span className="tabular-nums">linkedin.com/company/<b>2382910</b>/admin</span> (só o administrador da página vê). Sem ele, o @ vale só no Instagram: o LinkedIn não marca por texto. Pessoas (não páginas) não dá para marcar pelo Studio no LinkedIn.
          </p>
          <div className="col-span-2 flex justify-end gap-2">
            <button type="button" className="ui-btn ui-btn-ghost ui-btn-sm" onClick={() => setEditing(null)}>Cancelar</button>
            <button type="submit" className="ui-btn ui-btn-primary ui-btn-sm">{editing.id ? 'Salvar' : 'Adicionar'}</button>
          </div>
        </form>
      )}
    </div>
  );
}

