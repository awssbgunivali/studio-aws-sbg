import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, FileUp, House, RotateCcw, Folder, FolderInput, FolderPlus, Layers, Link2, Loader2, MoreHorizontal, Plus, RefreshCw, Search, SquareKanban, Trash2 } from 'lucide-react';
import { listTasks, tasksAvailable } from '../../lib/tasks';
import { useAppState } from '../../state/AppStateContext';
import { useAuth } from '../../state/AuthContext';
import { TRASH_DAYS, deleteCloudProject, APPROVAL, approvalAvailable, fetchPeople, listCloudProjects, teamAvailable, listTrash, moveCloudProject, purgeCloudProject, purgeOldTrash, restoreCloudProject, trashAvailable } from '../../lib/cloudProjects';
import { ROLE_LABELS } from '../../lib/access';
import { MODES } from '../../data/modes';
import { relativeTime } from '../../utils/projectTitle';
import { useConfirm } from '../ui/Dialog';
import { useToast } from '../Toast';
import Icon from '../ui/Icon';
import AccountMenu from './AccountMenu';
import { KCell, KSpacer, KText, useDropdown, useKitGrid } from './kitGrid';
import TasksBoard from '../tasks/TasksBoard';
import LinksHome from '../links/LinksHome';
import { groupBrand } from '../../lib/groupBrand';

// Tela inicial do Studio com o mesmo sistema de grade do site do AWS Student Builder Groups: células de 1/24 da largura (16 no
// tablet, 8 no celular), a grade rolando junto com o conteúdo, cabeçalho de 1 célula, conteúdo da coluna 3 à 22 e
// cards iguais aos do site (ícone na célula do canto superior esquerdo, título, seta; a cor do formato no hover).
//   Projetos = pastas que reúnem arquivos de formatos diferentes (o carrossel, a tela de espera e o banner do mesmo
//   evento). Arquivos = um post, um banner, uma apresentação...

const ACCENT = { event: '#ff57e9', content: '#ad5cff', club: '#ff9900', waiting: '#42b4ff', presentation: '#00e582', certificate: '#ff9900', meetup: '#ff57e9' };
const MAIN_C = [1, 2, 3];
const MAIN_S = [8, 14, 20];
// Cards em 3 colunas no computador (6 células + 1 de espaço), 2 no tablet e 1 no celular, como no site
const cardPos = (i) => ({ c: [1, 2 + (i % 2) * 7, 3 + (i % 3) * 7], s: [8, 7, 6] });

function Header({ workspace, onWorkspace, section, onSection }) {
  const { profile, access } = useAuth();
  const menu = useDropdown();
  const first = profile?.name && !profile.name.includes('@') ? profile.name.split(' ')[0] : profile?.email;
  const initials = (profile?.name || '?').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  // Abas como a navegação do site: Início, Criação (arquivos), Projetos (pastas) e, para líder/core, Tarefas e Links.
  // Todas abrem uma tela aqui; o editor (do arquivo ou dos links) vem depois, ao escolher o que editar.
  const tabs = [
    { key: 'hub', label: 'Início', icon: House, active: workspace === 'studio' && section === 'hub', go: () => { onWorkspace?.('studio'); onSection('hub'); } },
    { key: 'files', label: 'Criação', icon: Layers, active: workspace === 'studio' && section === 'files', go: () => { onWorkspace?.('studio'); onSection('files'); } },
    { key: 'projects', label: 'Projetos', icon: Folder, active: workspace === 'studio' && section === 'projects', go: () => { onWorkspace?.('studio'); onSection('projects'); } },
    ...(access.full ? [
      { key: 'tasks', label: 'Tarefas', icon: SquareKanban, active: workspace === 'studio' && section === 'tasks', go: () => { onWorkspace?.('studio'); onSection('tasks'); } },
      { key: 'links', label: 'Links', icon: Link2, active: workspace === 'studio' && section === 'links', go: () => { onWorkspace?.('studio'); onSection('links'); } },
    ] : []),
  ];
  const n = tabs.length;
  const atHub = workspace === 'studio' && section === 'hub';
  const goHub = () => { onWorkspace?.('studio'); onSection('hub'); };
  return (
    <header className="kit-sec sticky top-0 z-30 shadow-[0_1px_0_var(--k-line)]">
      {/* Logo e nome levam ao Início (o hub), como no site */}
      <KCell c={1} s={1} rows={1} panel>
        <button type="button" onClick={goHub} aria-pressed={atHub} aria-label="Início do Studio" title="Início" className="k-cellbtn group hover:[--k-fill:var(--k-hover)]" style={{ color: 'var(--k-primary)' }}><Layers className="w-[45%] h-[45%] transition-transform duration-500 motion-reduce:transition-none group-hover:rotate-90" /></button>
      </KCell>
      <KCell c={2} s={[1, Math.max(1, 11 - 2 * n), 21 - 2 * n - 1]} rows={1} panel show={[false, n < 5, true]}>
        <button type="button" onClick={goHub} className="w-full h-full flex items-center px-4 k-label text-[14px] tracking-[0.02em] text-white whitespace-nowrap overflow-hidden hover:[--k-fill:var(--k-hover)]" title="Início">
          <span className="hidden xl:inline">AWS Student Builder Group</span><span className="xl:hidden">AWS SBG</span>
          <span className="ml-2" style={{ color: 'var(--k-primary)' }}>{groupBrand().short}</span><span className="k-muted ml-2">· Estúdio</span>
        </button>
      </KCell>
      {tabs.map((t, i) => (
        <KCell key={t.key} c={[2 + i, 13 - 2 * (n - i), 22 - 2 * (n - i)]} s={[1, 2, 2]} rows={1} panel>
          <button type="button" onClick={t.go} aria-pressed={t.active} className="k-cellbtn relative gap-2 k-label text-[0.8rem] tracking-[0.02em] hover:[--k-fill:var(--k-hover)]" style={{ color: t.active ? 'var(--k-primary)' : '#e5e7eb' }} title={t.label}>
            <t.icon className="w-4 h-4 md:hidden" /> <span className="hidden md:inline">{t.label}</span>
            {t.active && <span className="absolute left-0 right-0 bottom-0 h-[3px]" style={{ background: 'var(--k-primary)' }} />}
          </button>
        </KCell>
      ))}
      <KCell c={[2 + n, 13, 22]} s={[7 - n, 4, 3]} rows={1}>
        <div ref={menu.ref} className="relative h-full">
          <button type="button" onClick={menu.toggle} aria-expanded={menu.open} aria-haspopup="menu" className="kpanel w-full h-full flex items-center gap-3 px-3 hover:[--k-fill:var(--k-hover)]">
            <span className="w-[calc(var(--k-cell)*0.55)] h-[calc(var(--k-cell)*0.55)] shrink-0 overflow-hidden text-[13px] font-semibold flex items-center justify-center" style={{ background: 'var(--k-primary)', color: '#161d26' }}>
              {profile?.avatarUrl ? <img src={profile.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
            </span>
            <span className="min-w-0 flex flex-col text-left leading-tight">
              <span className="k-label text-[14px] tracking-[0.02em] text-white truncate">{first}</span>
              <span className="k-label text-[0.65rem] uppercase tracking-widest truncate" style={{ color: 'var(--k-primary)' }}>{ROLE_LABELS[profile?.role] || ''}</span>
            </span>
          </button>
          {menu.open && (
            <AccountMenu onDone={() => menu.setOpen(false)} />
          )}
        </div>
      </KCell>
    </header>
  );
}

/** Card de formato (novo arquivo): mesma estrutura dos cards do site, em 2 células de altura */
function ModeCard({ i, mode, busy, disabled, onClick }) {
  const m = MODES[mode];
  return (
    <KCell {...cardPos(i)} rows={3}>
      <button type="button" onClick={onClick} disabled={disabled} className="kpanel k-card group flex flex-col justify-start" style={{ '--accent': ACCENT[mode] }}>
        <span className="flex k-cellh w-full">
          <span className="k-cellw shrink-0 flex items-center justify-center k-icon">
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon name={m.icon} className="w-[45%] h-[45%]" />}
          </span>
          <span className="k-title self-center flex-1 px-[calc(var(--k-cell)*0.3)] truncate">{m.label}</span>
          <span className="k-cellw shrink-0 flex items-center justify-center"><Plus className="w-4 h-4 transition-transform group-hover:rotate-90" /></span>
        </span>
        <span className="k-cellh w-full flex items-start px-[calc(var(--k-cell)*0.3)] pt-1" style={{ height: 'calc(var(--k-cell) * 2)' }}>
          <span className="text-[14px] leading-relaxed k-muted line-clamp-4">{m.description}</span>
        </span>
      </button>
    </KCell>
  );
}

/** Card de área no Início (Criação, Projetos, Tarefas, Links): ícone, nome, o que é e um resumo */
function AreaCard({ i, icon: I, title, text, stat, accent, onClick }) {
  return (
    <KCell {...cardPos(i)} rows={3}>
      <button type="button" onClick={onClick} className="kpanel k-card group flex flex-col justify-start" style={{ '--accent': accent }}>
        <span className="flex k-cellh w-full">
          <span className="k-cellw shrink-0 flex items-center justify-center k-icon"><I className="w-[42%] h-[42%]" /></span>
          <span className="k-title self-center flex-1 px-[calc(var(--k-cell)*0.3)] truncate">{title}</span>
          <span className="k-cellw shrink-0 flex items-center justify-center"><ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
        </span>
        <span className="k-cellh w-full flex items-start px-[calc(var(--k-cell)*0.3)] pt-1">
          <span className="text-[14px] leading-relaxed k-muted line-clamp-2">{text}</span>
        </span>
        <span className="k-cellh w-full flex items-center px-[calc(var(--k-cell)*0.3)]">
          <span className="k-mono text-[13px] truncate">{stat}</span>
        </span>
      </button>
    </KCell>
  );
}

function FolderCard({ i, folder, files, onOpen }) {
  const modes = [...new Set(files.map((f) => f.mode))].slice(0, 6);
  return (
    <KCell {...cardPos(i)} rows={2}>
      <button type="button" onClick={onOpen} className="kpanel k-card group flex flex-col justify-start" style={{ '--accent': '#ad5cff' }}>
        <span className="flex k-cellh w-full">
          <span className="k-cellw shrink-0 flex items-center justify-center k-icon"><Folder className="w-[42%] h-[42%]" /></span>
          <span className="k-title self-center flex-1 px-[calc(var(--k-cell)*0.3)] truncate">{folder.name}</span>
          <span className="k-cellw shrink-0 flex items-center justify-center"><ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
        </span>
        <span className="k-cellh w-full flex items-center gap-3 px-[calc(var(--k-cell)*0.3)]">
          <span className="text-[14px] k-muted">{files.length === 0 ? 'Projeto vazio' : `${files.length} ${files.length === 1 ? 'arquivo' : 'arquivos'}`}</span>
          <span className="ml-auto flex">
            {modes.map((m) => (
              <span key={m} className="w-[calc(var(--k-cell)*0.4)] h-[calc(var(--k-cell)*0.4)] flex items-center justify-center" style={{ background: ACCENT[m], color: '#161d26' }} title={MODES[m]?.label}>
                <Icon name={MODES[m]?.icon} className="w-[60%] h-[60%]" />
              </span>
            ))}
          </span>
        </span>
      </button>
    </KCell>
  );
}

/** Foto (ou iniciais) de uma pessoa da equipe, quadrada como o resto do kit */
function Person({ person, className = '' }) {
  const initials = (person?.name || '?').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <span className={`inline-flex items-center justify-center overflow-hidden flex-shrink-0 text-[10px] font-semibold ${className}`} style={{ background: 'var(--k-primary)', color: '#161d26' }} title={person?.name}>
      {person?.avatarUrl ? <img src={person.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
    </span>
  );
}

/**
 * Arquivo, em 3 células: 1ª o ícone do formato, formato · data · projeto e o ⋯; 2ª o título (até 2 linhas); 3ª quem criou
 * e quem editou por último, com a foto, para a equipe saber de quem é e quem mexeu.
 */
function FileCard({ i, row, current, busy, folders, folderName, people, me, showApproval, onOpen, onMove, onDelete }) {
  const menu = useDropdown();
  const accent = ACCENT[row.mode] || '#ad5cff';
  const who = (id) => { const person = people.get(id); return person ? { ...person, label: id === me ? 'Você' : person.name } : null; };
  const creator = who(row.owner_id);
  const editor = who(row.updated_by || row.owner_id);
  const sameAuthor = (row.updated_by || row.owner_id) === row.owner_id;
  return (
    <KCell {...cardPos(i)} rows={3} style={{ zIndex: menu.open ? 20 : undefined }}>
      <div className="kpanel k-file relative h-full flex flex-col" style={{ '--accent': accent }}>
        <button type="button" onClick={onOpen} disabled={busy} className="absolute inset-0 outline-none" aria-label={`Abrir ${row.title}`} title={row.title} />
        <span className="relative flex k-cellh pointer-events-none">
          <span className="k-cellw shrink-0 flex items-center justify-center k-icon">
            {busy ? <Loader2 className="w-5 h-5 animate-spin" /> : <Icon name={MODES[row.mode]?.icon} className="w-[45%] h-[45%]" />}
          </span>
          <span className="flex-1 min-w-0 self-center px-[calc(var(--k-cell)*0.3)] text-[12px] k-muted truncate">
            {MODES[row.mode]?.label} · {relativeTime(row.updated_at)}{folderName ? ` · ${folderName}` : ''}{current ? ' · aberto' : ''}
            {showApproval && row.approval !== 'draft' && (
              <span className="ml-2 font-medium">
                <span aria-hidden="true" style={{ color: row.approval === 'approved' ? '#00e582' : '#ff9900' }}>●</span> {APPROVAL[row.approval]}
              </span>
            )}
          </span>
          <span className="k-cellw shrink-0" />
        </span>
        <span className="relative k-cellh flex items-center px-[calc(var(--k-cell)*0.3)] pointer-events-none">
          <span className="k-mono text-[16px] leading-snug line-clamp-2 break-words">{row.title}</span>
        </span>
        {/* Quem criou e quem editou por último */}
        <span className="relative k-cellh flex items-center gap-2.5 px-[calc(var(--k-cell)*0.3)] pointer-events-none">
          {creator && <Person person={creator} className="w-[calc(var(--k-cell)*0.4)] h-[calc(var(--k-cell)*0.4)]" />}
          {!sameAuthor && editor && <Person person={editor} className="w-[calc(var(--k-cell)*0.4)] h-[calc(var(--k-cell)*0.4)] -ml-1.5" />}
          <span className="min-w-0 text-[12px] leading-tight k-muted">
            {creator ? (
              sameAuthor
                ? <span className="block truncate">Criado e editado por {creator.label}</span>
                : <><span className="block truncate">Criado por {creator.label}</span><span className="block truncate">Editado por {editor?.label || 'alguém da equipe'}</span></>
            ) : <span className="block truncate">Equipe</span>}
          </span>
        </span>
        <div ref={menu.ref} className="absolute right-0 top-0 k-cellw k-cellh">
          <button type="button" onClick={menu.toggle} aria-haspopup="menu" aria-expanded={menu.open} className="k-dots" aria-label={`Ações: ${row.title}`} title="Ações">
            <MoreHorizontal className="w-4 h-4" />
          </button>
          {menu.open && (
            <div role="menu" className="k-menu w-[calc(var(--k-cell)*5)]">
              <button type="button" role="menuitem" className="k-menu-item" onClick={() => { menu.setOpen(false); onOpen(); }}><ArrowRight className="w-4 h-4" /> Abrir</button>
              {folders.length > 0 && <p className="k-menu-label">Mover para o projeto</p>}
              {folders.map((f) => (
                <button key={f.id} type="button" role="menuitemradio" aria-checked={row.folder_id === f.id} className="k-menu-item" onClick={() => { menu.setOpen(false); if (row.folder_id !== f.id) onMove(f.id); }}>
                  <Folder className="w-4 h-4 shrink-0" /> <span className="truncate">{f.name}</span>
                </button>
              ))}
              {row.folder_id && <button type="button" role="menuitem" className="k-menu-item" onClick={() => { menu.setOpen(false); onMove(null); }}><FolderInput className="w-4 h-4" /> Tirar do projeto</button>}
              <button type="button" role="menuitem" className="k-menu-item !text-[#ff8a8a]" onClick={() => { menu.setOpen(false); onDelete(); }}><Trash2 className="w-4 h-4" /> Excluir arquivo</button>
            </div>
          )}
        </div>
      </div>
    </KCell>
  );
}

export default function Home({ onEnter, workspace, onWorkspace, section: sectionProp, onSection: onSectionProp, onEditLinks }) {
  // Início (hub), Criação (arquivos), Projetos (pastas) ou Tarefas. O Studio abre no Início; as abas do topo levam às
  // áreas e o logo volta ao Início
  // A aba vem do App (volta para a mesma ao sair dos editores); sem ele, fica aqui
  const [ownSection, setOwnSection] = useState('hub');
  const section = sectionProp ?? ownSection;
  const setSection = onSectionProp ?? setOwnSection;
  const [taskList, setTaskList] = useState(null); // resumo das tarefas no Início
  const [tasksFolder, setTasksFolder] = useState('all'); // "Tarefas deste projeto" abre o quadro filtrado
  const {
    profile, allowedModes, cloudId, hasWork, projectTitle, mode, folders, foldersAvailable, folderId: openFileFolder,
    openCloudProject, newProject, openProjectFile, createFolder, renameFolder, deleteFolder, moveToFolder, refreshFolders,
  } = useAppState();
  const confirm = useConfirm();
  const { showToast } = useToast();
  const fileRef = useRef(null);
  const [gridRef, cell] = useKitGrid();
  const folderMenu = useDropdown();
  const [rows, setRows] = useState(null);
  const [trash, setTrash] = useState(null);
  const [people, setPeople] = useState(() => new Map());
  const [showTrash, setShowTrash] = useState(false);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [busy, setBusy] = useState('');
  const [openFolder, setOpenFolder] = useState(null);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [nameDraft, setNameDraft] = useState('');

  const load = async () => {
    setError('');
    setRows(null);
    try {
      const list = await listCloudProjects();
      setRows(list);
      // Nome e foto de quem criou/editou (a equipe edita junto)
      fetchPeople(list.flatMap((r) => [r.owner_id, r.updated_by])).then(setPeople).catch(() => {});
    } catch (e) {
      setRows([]);
      setError(e.message);
    }
    refreshFolders();
    // Lixeira: apaga de vez o que passou de 30 dias e carrega o resto
    try { await purgeOldTrash(); setTrash(await listTrash()); } catch { setTrash([]); }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (section !== 'hub' || !['core', 'leader'].includes(profile?.role)) return;
    listTasks().then(setTaskList).catch(() => setTaskList([]));
  }, [section, profile?.role]);

  const isTeam = ['core', 'leader'].includes(profile?.role) && teamAvailable();
  const folderList = foldersAvailable ? (folders ?? []) : [];
  const folder = folderList.find((f) => f.id === openFolder) ?? null;
  useEffect(() => { setNameDraft(folder?.name ?? ''); }, [folder?.id, folder?.name]);
  useEffect(() => { if (openFolder && folders && !folder) setOpenFolder(null); }, [openFolder, folders, folder]);
  useEffect(() => { gridRef.current?.scrollTo({ top: 0 }); }, [openFolder, gridRef]);

  const mine = useMemo(() => (rows ?? []).filter((r) => allowedModes.includes(r.mode)), [rows, allowedModes]);
  const matches = (r) => (filter === 'all' || r.mode === filter) && (statusFilter === 'all' || r.approval === statusFilter) && (!query.trim() || r.title.toLowerCase().includes(query.trim().toLowerCase()));
  const filesOf = (id) => mine.filter((r) => r.folder_id === id);
  const modesUsed = [...new Set(mine.map((r) => r.mode))];
  const searching = Boolean(query.trim()) || filter !== 'all' || statusFilter !== 'all';
  const inProjects = section === 'projects';
  const folderNameOf = (id) => folderList.find((f) => f.id === id)?.name;
  // Na aba Criação aparecem todos os arquivos (os que estão num projeto mostram o nome dele)
  const shownFiles = (folder ? filesOf(folder.id) : mine).filter(matches);

  async function open(row) {
    setBusy(row.id);
    const ok = await openCloudProject(row.id, { quiet: true });
    setBusy('');
    if (ok) onEnter();
  }

  async function create(m) {
    setBusy(`new-${m}`);
    const ok = await newProject(m, { folderId: folder?.id ?? null });
    setBusy('');
    if (ok) onEnter();
  }

  async function removeFile(row) {
    const ok = await confirm({
      title: `Excluir "${row.title}"?`,
      description: trashAvailable() ? `Ele vai para a lixeira e fica lá por ${TRASH_DAYS} dias: dá para restaurar na tela inicial.` : 'Essa ação não pode ser desfeita.',
      confirmLabel: trashAvailable() ? 'Mover para a lixeira' : 'Excluir',
      danger: !trashAvailable(),
    });
    if (!ok) return;
    try {
      const how = await deleteCloudProject(row.id);
      setRows((r) => r.filter((x) => x.id !== row.id));
      if (how === 'trash') setTrash((t) => [{ ...row, deleted_at: new Date().toISOString() }, ...(t ?? [])]);
      showToast(how === 'trash' ? 'Movido para a lixeira (restaure pela Lixeira, no fim da tela inicial).' : 'Arquivo excluído da nuvem.');
    } catch (e) {
      showToast(`Não foi possível excluir: ${e.message}`, 'error');
    }
  }

  async function move(row, toFolder) {
    try {
      await moveCloudProject(row.id, toFolder);
      setRows((r) => r.map((x) => (x.id === row.id ? { ...x, folder_id: toFolder } : x)));
      if (row.id === cloudId) moveToFolder(toFolder);
      else showToast(toFolder ? `Movido para "${folderNameOf(toFolder)}".` : 'Tirado do projeto.');
    } catch (e) {
      showToast(`Não foi possível mover: ${e.message}`, 'error');
    }
  }

  async function submitFolder(e) {
    e.preventDefault();
    const row = await createFolder(newName);
    if (!row) return;
    setNewName('');
    setCreating(false);
    setSection('projects');
    setOpenFolder(row.id);
  }

  async function removeFolder(withFiles) {
    folderMenu.setOpen(false);
    const files = filesOf(folder.id);
    const ok = await confirm({
      title: withFiles ? `Excluir "${folder.name}" e os ${files.length} arquivos?` : `Excluir o projeto "${folder.name}"?`,
      description: withFiles ? (trashAvailable() ? `Os arquivos vão para a lixeira por ${TRASH_DAYS} dias (dá para restaurar).` : 'Os arquivos são apagados da nuvem. Essa ação não pode ser desfeita.') : `Só a pasta é apagada: ${files.length === 1 ? 'o arquivo dela continua' : `os ${files.length} arquivos dela continuam`}, soltos.`,
      confirmLabel: 'Excluir',
      danger: true,
    });
    if (!ok) return;
    if (await deleteFolder(folder.id, { withFiles })) {
      setOpenFolder(null);
      await load();
      showToast(withFiles ? 'Projeto e arquivos excluídos.' : 'Projeto excluído. Os arquivos ficaram soltos.');
    }
  }

  async function restore(row) {
    try {
      await restoreCloudProject(row.id);
      setTrash((t) => (t ?? []).filter((x) => x.id !== row.id));
      await load();
      showToast(`"${row.title}" restaurado.`);
    } catch (e) {
      showToast(`Não foi possível restaurar: ${e.message}`, 'error');
    }
  }

  async function purge(row) {
    const ok = await confirm({ title: `Excluir "${row.title}" de vez?`, description: 'Essa ação não pode ser desfeita.', confirmLabel: 'Excluir de vez', danger: true });
    if (!ok) return;
    try {
      await purgeCloudProject(row.id);
      setTrash((t) => (t ?? []).filter((x) => x.id !== row.id));
      showToast('Excluído de vez.');
    } catch (e) {
      showToast(`Não foi possível excluir: ${e.message}`, 'error');
    }
  }

  const trashMine = (trash ?? []).filter((r) => r.owner_id === profile?.id && allowedModes.includes(r.mode));
  const daysLeft = (iso) => Math.max(0, TRASH_DAYS - Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000));

  const first = profile?.name && !profile.name.includes('@') ? profile.name.split(' ')[0] : '';
  const note = (text) => <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3"><p className="k-muted text-[13px] max-w-2xl">{text}</p></KText>;

  const goSection = (s) => { setSection(s); setOpenFolder(null); setShowTrash(false); if (s !== 'tasks') setTasksFolder('all'); };

  const filesToolbar = (titleText) => (
    <>
      <KText c={MAIN_C} s={[8, 7, 9]} cell={cell}><h2 className="k-title py-2">{titleText}{rows && !error ? ` · ${shownFiles.length}` : ''}</h2></KText>
      {isTeam && approvalAvailable() && (
        <KCell c={[1, 9, 12]} s={[3, 3, 3]} rows={1} panel show={[false, false, true]}>
          <select className="k-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por aprovação">
            <option value="all">Toda aprovação</option>
            {Object.entries(APPROVAL).map(([key, text]) => <option key={key} value={key}>{text}</option>)}
          </select>
        </KCell>
      )}
      {modesUsed.length > 1 && (
        <KCell c={[1, 9, 15]} s={[3, 3, 3]} rows={1} panel>
          <select className="k-select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por formato">
            <option value="all">Todos os formatos</option>
            {modesUsed.map((m) => <option key={m} value={m}>{MODES[m].label}</option>)}
          </select>
        </KCell>
      )}
      <KCell c={[4, 12, 18]} s={[4, 3, 3]} rows={1} panel>
        <label className="h-full flex items-center pl-3">
          <Search className="w-4 h-4 k-muted shrink-0" />
          <span className="sr-only">Buscar arquivo</span>
          <input type="search" className="k-input !pl-2" placeholder="Buscar arquivo" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </KCell>
      <KCell c={[8, 15, 21]} s={1} rows={1} panel>
        <button type="button" className="k-cellbtn" onClick={load} aria-label="Atualizar a lista" title="Atualizar"><RefreshCw className="w-4 h-4" /></button>
      </KCell>
      {folder && (
        <KCell c={[8, 16, 22]} s={[1, 1, 1]} rows={1} panel style={{ zIndex: folderMenu.open ? 20 : undefined }}>
          <div ref={folderMenu.ref} className="relative h-full">
            <button type="button" onClick={folderMenu.toggle} aria-haspopup="menu" aria-expanded={folderMenu.open} className="k-cellbtn gap-2 k-label text-[12px]" title="Ações do projeto"><MoreHorizontal className="w-4 h-4" /><span className="hidden xl:inline">Projeto</span></button>
            {folderMenu.open && (
              <div role="menu" className="k-menu w-[calc(var(--k-cell)*7)]">
                <button type="button" role="menuitem" className="k-menu-item" onClick={() => removeFolder(false)}><FolderInput className="w-4 h-4" /> Excluir só o projeto (arquivos ficam soltos)</button>
                <button type="button" role="menuitem" className="k-menu-item !text-[#ff8a8a]" disabled={filesOf(folder.id).length === 0} onClick={() => removeFolder(true)}><Trash2 className="w-4 h-4" /> Excluir projeto e arquivos</button>
              </div>
            )}
          </div>
        </KCell>
      )}
      <KSpacer />
    </>
  );

  const filesGrid = (emptyText) => (
    <>
      {rows === null && note('Carregando arquivos…')}
      {error && note(`Não foi possível carregar seus arquivos: ${error}`)}
      {rows && !error && shownFiles.length === 0 && note(emptyText)}
      {rows && !error && shownFiles.map((r, i) => (
        <FileCard
          key={r.id}
          i={i}
          row={r}
          current={r.id === cloudId}
          busy={busy === r.id}
          folders={folderList}
          folderName={!folder ? folderNameOf(r.folder_id) : undefined}
          people={people}
          me={profile?.id}
          showApproval={isTeam && approvalAvailable()}
          onOpen={() => open(r)}
          onMove={(to) => move(r, to)}
          onDelete={() => removeFile(r)}
        />
      ))}
    </>
  );

  // Áreas do Início, com um resumo de cada uma
  const isStaff = ['core', 'leader'].includes(profile?.role);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const openTasks = (taskList ?? []).filter((t) => t.status !== 'done');
  const myTasks = openTasks.filter((t) => t.assignee_id === profile?.id).length;
  const waitingApproval = openTasks.filter((t) => t.status === 'review').length;
  const hubAreas = [
    { key: 'files', icon: Layers, title: 'Criação', accent: '#ff57e9', text: 'Posts, banners, apresentações e certificados. Comece um arquivo novo.', stat: rows === null ? 'Carregando…' : plural(mine.length, 'arquivo', 'arquivos'), onClick: () => goSection('files') },
    ...(foldersAvailable ? [{ key: 'projects', icon: Folder, title: 'Projetos', accent: '#ad5cff', text: 'Tudo do mesmo evento ou assunto junto, em formatos diferentes.', stat: folders === null ? 'Carregando…' : plural(folderList.length, 'projeto', 'projetos'), onClick: () => goSection('projects') }] : []),
    ...(isStaff ? [{
      key: 'tasks', icon: SquareKanban, title: 'Tarefas', accent: '#42b4ff', text: 'O quadro da equipe: quem faz o quê, prazos e aprovação do líder.',
      stat: !tasksAvailable() ? 'Falta aplicar a migration' : taskList === null ? 'Carregando…' : `${plural(myTasks, 'sua em aberto', 'suas em aberto')}${waitingApproval ? ` · ${waitingApproval} em aprovação` : ''}`,
      onClick: () => goSection('tasks'),
    }] : []),
    ...(isStaff ? [{ key: 'links', icon: Link2, title: 'Links', accent: '#00e582', text: 'A página de links do grupo (o "link na bio"), com agendamento.', stat: 'Publicada em /links do site', onClick: () => goSection('links') }] : []),
  ];

  const continueBar = hasWork && (
    <KCell c={MAIN_C} s={[8, 10, 15]} rows={1} style={{ '--accent': ACCENT[mode] }}>
      <button type="button" onClick={onEnter} className="kpanel k-card group h-full flex items-center [--k-fill:var(--accent)] !text-[#161d26]" title={`Continuar: ${projectTitle}`}>
        <span className="k-cellw k-cellh shrink-0 flex items-center justify-center" style={{ background: '#161d26', color: ACCENT[mode] }}><Icon name={MODES[mode]?.icon} className="w-[45%] h-[45%]" /></span>
        <span className="flex-1 min-w-0 px-[calc(var(--k-cell)*0.3)] flex items-baseline gap-3">
          <span className="k-label text-[11px] uppercase tracking-widest opacity-70 shrink-0 hidden sm:inline">Editando</span>
          <span className="k-mono text-[15px] truncate">{projectTitle}</span>
          <span className="text-[12px] opacity-75 truncate hidden md:inline">{MODES[mode]?.label}{openFileFolder && folderNameOf(openFileFolder) ? ` · ${folderNameOf(openFileFolder)}` : ''}</span>
        </span>
        <span className="k-label text-[13px] flex items-center gap-2 px-[calc(var(--k-cell)*0.35)] shrink-0">Continuar <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" /></span>
      </button>
    </KCell>
  );

  const modeCards = allowedModes.map((m, i) => <ModeCard key={m} i={i} mode={m} busy={busy === `new-${m}`} disabled={Boolean(busy)} onClick={() => create(m)} />);

  return (
    <div ref={gridRef} className="kit h-dvh overflow-y-auto overflow-x-hidden">
      <Header workspace={workspace} onWorkspace={onWorkspace} section={section} onSection={goSection} />

      <main className="kit-sec relative">
        {/* Escadinha de blocos do kit (decoração, à direita do título) */}
        <div aria-hidden="true" className="hidden md:block absolute pointer-events-none" style={{ left: 'calc(var(--k-cell) * (var(--k-cols) - 5))', top: 'calc(var(--k-cell) * 1)', width: 'calc(var(--k-cell) * 2)', height: 'calc(var(--k-cell) * 2)', background: '#ff57e9' }} />
        <div aria-hidden="true" className="hidden md:block absolute pointer-events-none" style={{ left: 'calc(var(--k-cell) * (var(--k-cols) - 6))', top: 'calc(var(--k-cell) * 3)', width: 'var(--k-cell)', height: 'var(--k-cell)', background: '#ff57e9' }} />
        <div aria-hidden="true" className="hidden md:block absolute pointer-events-none" style={{ left: 'calc(var(--k-cell) * (var(--k-cols) - 7))', top: 'calc(var(--k-cell) * 4)', width: 'var(--k-cell)', height: 'var(--k-cell)', background: '#ad5cff' }} />

        <KSpacer rows={2} />

        {/* ---------------- Criação: novo arquivo e todos os arquivos */}
        {/* ---------------- Início: o hub com as áreas do Studio */}
        {section === 'hub' && (
          <>
            <KText c={MAIN_C} s={[8, 12, 14]} cell={cell} roomy>
              <p className="k-cellh flex items-center k-eyebrow">Studio</p>
              <h1 className="k-display">{first ? `Olá, ${first}` : 'Bem-vindo'}</h1>
              <p className="k-muted text-[15px] leading-relaxed max-w-xl pt-3">O estúdio do {groupBrand().name}: crie os materiais do grupo, organize por projeto{isStaff ? ' e combine as tarefas da equipe' : ''}. Escolha por onde começar.</p>
            </KText>
            <KSpacer />
            {continueBar && <>{continueBar}<KSpacer /></>}
            {hubAreas.map((a, i) => <AreaCard key={a.key} i={i} {...a} />)}
            {mine.length > 0 && (
              <>
                <KText c={MAIN_C} s={[8, 7, 9]} cell={cell}><h2 className="k-title py-2">Recentes</h2></KText>
                <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
                  <button type="button" className="k-btn k-btn-line" onClick={() => goSection('files')}>Ver todos os arquivos <ArrowRight className="w-4 h-4" /></button>
                </KCell>
                <KSpacer />
                {mine.slice(0, 3).map((r, i) => (
                  <FileCard key={r.id} i={i} row={r} current={r.id === cloudId} busy={busy === r.id} folders={folderList} folderName={folderNameOf(r.folder_id)} people={people} me={profile?.id} showApproval={isTeam && approvalAvailable()} onOpen={() => open(r)} onMove={(to) => move(r, to)} onDelete={() => removeFile(r)} />
                ))}
              </>
            )}
          </>
        )}

        {section === 'links' && <LinksHome cell={cell} onEdit={(id) => (onEditLinks ? onEditLinks(id) : onWorkspace?.('links'))} />}

        {section === 'tasks' && <TasksBoard cell={cell} folders={folderList} me={profile} initialFolder={tasksFolder} />}

        {section === 'files' && (
          <>
            <KText c={MAIN_C} s={[8, 12, 14]} cell={cell} roomy>
              <p className="k-cellh flex items-center k-eyebrow">Criação</p>
              <h1 className="k-display">Novo arquivo</h1>
              <p className="k-muted text-[15px] leading-relaxed max-w-xl pt-3">Posts, banners, apresentações e certificados do grupo. Escolha um formato ou continue de onde parou.</p>
            </KText>
            <KSpacer />
            {/* Continuar (se tiver algo aberto) e Abrir arquivo, na mesma linha */}
            {continueBar}
            <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
              <button type="button" className="k-btn k-btn-line" onClick={() => fileRef.current?.click()}>Abrir arquivo <FileUp className="w-4 h-4" /></button>
              <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) { await openProjectFile(f); onEnter(); } }} />
            </KCell>
            <KSpacer />
            {modeCards}
            {filesToolbar('Seus arquivos')}
            {filesGrid(mine.length === 0 ? 'Você ainda não tem arquivos na nuvem. Comece um acima: ele é salvo sozinho.' : searching ? 'Nenhum arquivo com esse filtro.' : 'Nenhum arquivo.')}

            {trashAvailable() && (
              <>
                <KText c={MAIN_C} s={[8, 7, 9]} cell={cell}><h2 className="k-title py-2">Lixeira · {trashMine.length}</h2></KText>
                <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
                  <button type="button" className="k-btn k-btn-line" onClick={() => setShowTrash((v) => !v)} aria-expanded={showTrash}>{showTrash ? 'Fechar' : 'Ver lixeira'} <Trash2 className="w-4 h-4" /></button>
                </KCell>
                <KSpacer />
                {showTrash && trashMine.length === 0 && note(`A lixeira está vazia. O que for excluído fica aqui por ${TRASH_DAYS} dias.`)}
                {showTrash && trashMine.map((r, i) => (
                  <KCell key={r.id} {...cardPos(i)} rows={3}>
                    <div className="kpanel h-full flex flex-col">
                      <span className="flex k-cellh">
                        <span className="k-cellw shrink-0 flex items-center justify-center" style={{ color: ACCENT[r.mode] }}><Icon name={MODES[r.mode]?.icon} className="w-[45%] h-[45%]" /></span>
                        <span className="flex-1 min-w-0 self-center px-[calc(var(--k-cell)*0.3)] text-[12px] k-muted truncate">{MODES[r.mode]?.label} · excluído {relativeTime(r.deleted_at)} · some em {daysLeft(r.deleted_at)} {daysLeft(r.deleted_at) === 1 ? 'dia' : 'dias'}</span>
                      </span>
                      <span className="k-cellh flex items-center px-[calc(var(--k-cell)*0.3)]"><span className="k-mono text-[16px] leading-snug line-clamp-2">{r.title}</span></span>
                      <span className="mt-auto flex k-cellh">
                        <button type="button" className="k-btn !text-[12px]" onClick={() => restore(r)}>Restaurar <RotateCcw className="w-3.5 h-3.5" /></button>
                        <button type="button" className="k-btn k-btn-line !text-[12px] !w-[calc(var(--k-cell)*1.2)] !shrink-0 !justify-center" onClick={() => purge(r)} aria-label={`Excluir ${r.title} de vez`} title="Excluir de vez"><Trash2 className="w-4 h-4" /></button>
                      </span>
                    </div>
                  </KCell>
                ))}
                              </>
            )}
          </>
        )}

        {/* ---------------- Projetos: pastas e o que tem dentro */}
        {inProjects && !folder && (
          <>
            <KText c={MAIN_C} s={[8, 12, 14]} cell={cell} roomy>
              <p className="k-cellh flex items-center k-eyebrow">Projetos</p>
              <h1 className="k-display">Seus projetos</h1>
              <p className="k-muted text-[15px] leading-relaxed max-w-xl pt-3">Um projeto junta tudo o que é do mesmo evento ou assunto, em formatos diferentes: o carrossel do LinkedIn, a tela de espera, o banner…</p>
            </KText>
            <KSpacer />
            {foldersAvailable ? (
              <>
                <KText c={MAIN_C} s={[8, 7, 9]} cell={cell}><h2 className="k-title py-2">Projetos{folders ? ` · ${folderList.length}` : ''}</h2></KText>
                <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
                  <button type="button" className="k-btn" onClick={() => setCreating((v) => !v)} aria-expanded={creating}>Novo projeto <FolderPlus className="w-4 h-4" /></button>
                </KCell>
                <KSpacer />
                {creating && (
                  <>
                    <KCell c={MAIN_C} s={[8, 10, 16]} rows={1} panel as="form" id="new-folder" onSubmit={submitFolder}>
                      <label className="h-full block"><span className="sr-only">Nome do projeto</span>
                        <input autoFocus className="k-input" placeholder="Nome do projeto (ex.: Meetup de outubro)" value={newName} maxLength={80} onChange={(e) => setNewName(e.target.value)} />
                      </label>
                    </KCell>
                    <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
                      <button type="submit" form="new-folder" className="k-btn" disabled={!newName.trim()}>Criar projeto <Plus className="w-4 h-4" /></button>
                    </KCell>
                    <KSpacer />
                  </>
                )}
                {folders === null && note('Carregando projetos…')}
                {folders && folderList.length === 0 && !creating && note('Você ainda não tem projetos. Crie o primeiro e coloque nele os arquivos do mesmo evento.')}
                {folderList.map((f, i) => <FolderCard key={f.id} i={i} folder={f} files={filesOf(f.id)} onOpen={() => setOpenFolder(f.id)} />)}
              </>
            ) : note('Para agrupar arquivos em projetos (pastas), aplique no Supabase a migration 20261003000000_studio_folders.sql. Enquanto isso, os arquivos ficam todos na aba Criação.')}
          </>
        )}

        {inProjects && folder && (
          <>
            <KCell c={MAIN_C} s={[5, 5, 5]} rows={1} panel>
              <button type="button" onClick={() => setOpenFolder(null)} className="k-cellbtn !justify-start gap-2 px-[calc(var(--k-cell)*0.3)] k-eyebrow hover:[--k-fill:var(--k-hover)]"><ArrowLeft className="w-3.5 h-3.5" /> Todos os projetos</button>
            </KCell>
            <KCell c={MAIN_C} s={[8, 12, 14]} rows={2} panel>
              <label className="h-full flex items-center px-[calc(var(--k-cell)*0.3)]">
                <span className="sr-only">Nome do projeto</span>
                <input
                  value={nameDraft}
                  maxLength={80}
                  onChange={(e) => setNameDraft(e.target.value)}
                  onBlur={() => { if (nameDraft.trim() && nameDraft.trim() !== folder.name) renameFolder(folder.id, nameDraft); else setNameDraft(folder.name); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                  className="k-display bg-transparent outline-none w-full"
                />
              </label>
            </KCell>
            {note(`${filesOf(folder.id).length} ${filesOf(folder.id).length === 1 ? 'arquivo' : 'arquivos'} neste projeto.`)}
            {isTeam && (
              <KCell c={[1, 12, 19]} s={[8, 4, 4]} rows={1} panel>
                <button type="button" className="k-btn k-btn-line" onClick={() => { const id = folder.id; goSection('tasks'); setTasksFolder(id); }}>Tarefas do projeto <SquareKanban className="w-4 h-4" /></button>
              </KCell>
            )}
            <KSpacer />
            <KText c={MAIN_C} s={[8, 10, 12]} cell={cell}><h2 className="k-title py-2">Novo arquivo neste projeto</h2></KText>
            <KSpacer />
            {modeCards}
            {filesToolbar('Arquivos do projeto')}
            {filesGrid('Nenhum arquivo neste projeto ainda. Crie um acima, ou mova um arquivo existente pelo menu ⋯ dele, na aba Criação.')}
          </>
        )}

        {section !== 'tasks' && section !== 'links' && note(isTeam ? 'Líder e core team veem e editam juntos os arquivos da equipe. Apresentações são só de quem as criou. Tudo é salvo sozinho na nuvem enquanto você edita.' : 'Privado: só você vê estes arquivos. Eles são salvos sozinhos na nuvem enquanto você edita.')}
        <KSpacer rows={2} />
      </main>
    </div>
  );
}
