import { useEffect, useState } from 'react';
import { CloudUpload, FolderOpen, Loader2, Lock, Trash2 } from 'lucide-react';
import { useAppState } from '../../state/AppStateContext';
import { TRASH_DAYS, deleteCloudProject, listCloudProjects, trashAvailable } from '../../lib/cloudProjects';
import { MODES } from '../../data/modes';
import { Dialog, useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';
import Icon from '../ui/Icon';
import { groupBrand } from '../../lib/groupBrand';

const when = (iso) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

// "Meus projetos": o que está salvo na nuvem (Supabase), para continuar em outro computador.
// Privado: cada pessoa vê só os próprios projetos — nem líder nem core team veem os dos outros
// (garantido no banco, RLS de studio_projects).
export default function CloudProjects({ open, onClose }) {
  const { profile, cloudId, cloudBusy, cloudSavedAt, autoCloud, saveToCloud, openCloudProject, projectTitle, allowedModes } = useAppState();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const [rows, setRows] = useState(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);

  const refresh = async () => {
    setError('');
    try {
      setRows(await listCloudProjects());
    } catch (e) {
      setRows([]);
      setError(e.message);
    }
  };

  useEffect(() => { if (open) { setRows(null); setSelected(new Set()); refresh(); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggle = (id) => setSelected((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

  // Limpeza em lote (ex.: rascunhos criados ao testar formatos): o projeto aberto agora não entra
  async function removeSelected() {
    const ids = [...selected].filter((id) => id !== cloudId);
    if (!ids.length) return;
    const ok = await confirm({ title: `Excluir ${ids.length} ${ids.length === 1 ? 'arquivo' : 'arquivos'}?`, description: trashAvailable() ? `Vão para a lixeira por ${TRASH_DAYS} dias (restaure pela tela inicial).` : 'Essa ação não pode ser desfeita. Os arquivos enviados para o painel do site desses projetos também saem da lista.', confirmLabel: trashAvailable() ? 'Mover para a lixeira' : 'Excluir', danger: !trashAvailable() });
    if (!ok) return;
    setDeleting(true);
    const failed = [];
    for (const id of ids) {
      try { await deleteCloudProject(id); } catch { failed.push(id); }
    }
    setDeleting(false);
    setSelected(new Set(failed));
    setRows((r) => r.filter((x) => !ids.includes(x.id) || failed.includes(x.id)));
    showToast(failed.length ? `${ids.length - failed.length} excluídos; ${failed.length} não puderam ser excluídos.` : `${ids.length} ${ids.length === 1 ? 'projeto excluído' : 'projetos excluídos'}.`, failed.length ? 'error' : 'success');
  }

  async function remove(row) {
    const ok = await confirm({
      title: `Excluir "${row.title}"?`,
      description: trashAvailable() ? `Vai para a lixeira por ${TRASH_DAYS} dias (restaure pela tela inicial). O que está aberto no editor não é apagado.` : 'Essa ação não pode ser desfeita. O que está aberto no editor não é apagado.',
      confirmLabel: trashAvailable() ? 'Mover para a lixeira' : 'Excluir',
      danger: !trashAvailable(),
    });
    if (!ok) return;
    try {
      await deleteCloudProject(row.id);
      setRows((r) => r.filter((x) => x.id !== row.id));
      showToast(trashAvailable() ? 'Movido para a lixeira.' : 'Arquivo excluído da nuvem.');
    } catch (e) {
      showToast(`Não foi possível excluir: ${e.message}`, 'error');
    }
  }

  // O banco já só devolve os projetos da própria pessoa; o filtro por dono é só redundância
  const visible = (rows ?? []).filter((r) => allowedModes.includes(r.mode) && r.owner_id === profile?.id);

  return (
    <Dialog open={open} onClose={onClose} title="Arquivos na nuvem" description={`Salvos na sua conta, no grupo ${groupBrand().name}: abra em qualquer computador.`} width="max-w-2xl" labelledBy="cloud-title">
      <div className="px-5 pb-3">
        <div className="flex items-center gap-3 p-3 rounded-xl bg-ui-2 border border-ui-line">
          <div className="flex-1 min-w-0">
            <p className="text-[13px] font-semibold truncate">{projectTitle}</p>
            <p className="text-[11px] text-ui-faint">
              Aberto agora · {cloudId ? `na nuvem${cloudSavedAt ? `, salvo às ${cloudSavedAt.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : ''}` : 'ainda não está na nuvem'}
              {autoCloud ? ' · salvamento automático ligado' : ''}
            </p>
          </div>
          <button type="button" className="ui-btn ui-btn-primary" disabled={cloudBusy} onClick={async () => { await saveToCloud(); refresh(); }}>
            {cloudBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <CloudUpload className="w-4 h-4" />}
            {cloudId ? 'Salvar agora' : 'Salvar na nuvem'}
          </button>
        </div>
      </div>

      <p className="px-5 pb-1 flex items-center gap-1.5 text-[11px] text-ui-faint">
        <Lock className="w-3 h-3" /> Privado: só você vê estes projetos. Nem o líder nem o core team têm acesso.
      </p>

      <div className="px-5 pb-5">
        {visible.length > 1 && (
          <div className="flex items-center gap-3 py-2 border-b border-ui-line">
            <label className="flex items-center gap-2 text-[12px] text-ui-muted cursor-pointer">
              <input
                type="checkbox"
                className="ui-check"
                checked={visible.filter((r) => r.id !== cloudId).every((r) => selected.has(r.id)) && selected.size > 0}
                onChange={(e) => setSelected(e.target.checked ? new Set(visible.filter((r) => r.id !== cloudId).map((r) => r.id)) : new Set())}
              />
              Selecionar todos
            </label>
            {selected.size > 0 && (
              <button type="button" className="ui-btn ui-btn-danger ui-btn-sm ml-auto" onClick={removeSelected} disabled={deleting}>
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />} Excluir {selected.size}
              </button>
            )}
          </div>
        )}
        {rows === null && <div className="py-10 flex justify-center text-ui-muted"><Loader2 className="w-5 h-5 animate-spin" aria-label="Carregando" /></div>}
        {error && <p className="py-6 text-sm text-ui-danger" role="alert">Não foi possível carregar: {error}</p>}
        {rows && !error && visible.length === 0 && (
          <p className="py-10 text-center text-sm text-ui-muted">
            Nada salvo ainda. Use “Salvar na nuvem” acima (Ctrl+S).
          </p>
        )}
        <ul className="divide-y divide-ui-line">
          {visible.map((r) => {
            return (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                {visible.length > 1 && (
                  <input
                    type="checkbox"
                    className="ui-check"
                    checked={selected.has(r.id)}
                    onChange={() => toggle(r.id)}
                    disabled={r.id === cloudId}
                    aria-label={`Selecionar ${r.title}`}
                    title={r.id === cloudId ? 'É o projeto aberto agora' : undefined}
                  />
                )}
                <span className="w-8 h-8 rounded-lg bg-ui-2 flex items-center justify-center text-ui-muted flex-shrink-0"><Icon name={MODES[r.mode]?.icon} className="w-4 h-4" /></span>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-medium truncate">{r.title}{r.id === cloudId && <span className="ml-2 text-[11px] text-ui-accent">aberto</span>}</p>
                  <p className="text-[11px] text-ui-faint truncate">
                    {MODES[r.mode]?.label} · {when(r.updated_at)}
                  </p>
                </div>
                <button type="button" className="ui-btn ui-btn-sm" onClick={async () => { if (await openCloudProject(r.id)) onClose(); }}>
                  <FolderOpen className="w-3.5 h-3.5" /> Abrir
                </button>
                <button type="button" className="ui-icon-btn ui-icon-btn-sm hover:!text-ui-danger" onClick={() => remove(r)} aria-label={`Excluir ${r.title}`} title="Excluir">
                  <Trash2 className="w-4 h-4" />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </Dialog>
  );
}
