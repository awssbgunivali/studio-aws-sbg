import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { MAX_TITLE } from '../../utils/projectTitle';

// Nome do projeto, editável na barra de cima. Vazio = volta a usar o primeiro título dos slides.
// É o nome que aparece na tela inicial e em "Projetos na nuvem", e o do arquivo exportado.
export default function ProjectTitle() {
  const { projectTitle, globalSettings, updateGlobalSettings } = useAppState();
  const custom = globalSettings.projectTitle?.trim() || '';
  const [draft, setDraft] = useState(projectTitle);
  const [editing, setEditing] = useState(false);
  useEffect(() => { if (!editing) setDraft(projectTitle); }, [projectTitle, editing]);

  const commit = () => {
    setEditing(false);
    const next = draft.replace(/\s+/g, ' ').trim();
    if (next === projectTitle) return; // nada mudou (sem nome próprio, continua automático)
    updateGlobalSettings({ projectTitle: next }); // vazio = volta ao título do primeiro slide
  };

  return (
    <label className="group relative flex items-center min-w-0 max-w-[16rem] flex-1 sm:flex-none sm:w-56">
      <span className="sr-only">Nome do projeto</span>
      <input
        value={editing ? draft : projectTitle}
        maxLength={MAX_TITLE}
        onFocus={() => { setDraft(projectTitle); setEditing(true); }}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
          if (e.key === 'Escape') { setDraft(projectTitle); e.currentTarget.blur(); }
          e.stopPropagation(); // as teclas do editor (setas, Delete…) não valem enquanto digita
        }}
        placeholder="Nome do projeto"
        title={custom ? 'Nome do projeto (apague para voltar a usar o título do primeiro slide)' : 'Nome do projeto: por enquanto é o título do primeiro slide. Clique para escrever o seu.'}
        className="w-full h-8 rounded-md bg-transparent px-2 pr-6 text-[13px] font-medium truncate border border-transparent hover:border-ui-line focus:border-ui-accent focus:bg-ui-2 outline-none"
      />
      <Pencil className="w-3 h-3 absolute right-2 text-ui-faint pointer-events-none group-focus-within:hidden" aria-hidden="true" />
    </label>
  );
}
