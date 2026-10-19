import { Check, ChevronDown, Folder, FolderInput } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import Menu from '../ui/Menu';

// Projeto (pasta) a que o arquivo aberto pertence: mostra o nome e deixa mover para outro projeto ou tirar dele.
// Os projetos são criados na tela inicial.
export default function FolderChip() {
  const { folders, folderId, foldersAvailable, moveToFolder } = useAppState();
  if (!foldersAvailable || folders === null || (folders.length === 0 && !folderId)) return null;
  const current = folders.find((f) => f.id === folderId);
  return (
    <Menu
      menuClassName="w-64"
      renderTrigger={({ toggle, props }) => (
        <button type="button" onClick={toggle} {...props} className="inline-flex items-center gap-1 h-4 max-w-[7rem] text-[11px] text-ui-muted hover:text-ui-text min-w-0" title={current ? `Projeto: ${current.name} (clique para mudar)` : 'Arquivo solto: clique para colocar num projeto'}>
          <Folder className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
          <span className="truncate">{current ? current.name : 'Sem projeto'}</span>
          <ChevronDown className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
        </button>
      )}
    >
      <p className="px-2.5 py-1 text-[11px] text-ui-faint">Mover este arquivo para o projeto</p>
      {folders.map((f) => (
        <button key={f.id} type="button" role="menuitemradio" aria-checked={f.id === folderId} data-close-menu className="ui-menu-item" onClick={() => f.id !== folderId && moveToFolder(f.id)}>
          <Folder className="w-4 h-4 text-ui-muted flex-shrink-0" /> <span className="truncate">{f.name}</span>{f.id === folderId && <Check className="w-4 h-4 ml-auto text-ui-accent" />}
        </button>
      ))}
      {folderId && (
        <>
          <div className="ui-menu-sep" />
          <button type="button" role="menuitem" data-close-menu className="ui-menu-item" onClick={() => moveToFolder(null)}><FolderInput className="w-4 h-4 text-ui-muted" /> Tirar do projeto</button>
        </>
      )}
    </Menu>
  );
}
