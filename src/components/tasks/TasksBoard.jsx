import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Flag, Folder, Image as ImageIcon, Lightbulb, MessageSquare, Plus, RefreshCw, Search, SquareCheck, Wrench } from 'lucide-react';
import { useToast } from '../Toast';
import { KCell, KSpacer, KText } from '../studio/kitGrid';
import { CATEGORIES, EMPTY_TASK, PRIORITIES, STATUS, STATUS_ORDER, dueState, formatDue, groupByStatus, listTasks, listTeam, subscribeTasks, tasksAvailable } from '../../lib/tasks';
import TaskDialog from './TaskDialog';

const MAIN_C = [1, 2, 3];
const MAIN_S = [8, 14, 20];
// Colunas do quadro: 4 lado a lado no computador (5 células cada), 2 por linha no tablet e uma embaixo da outra no celular
const columnPos = (i) => ({ c: [1, 2 + (i % 2) * 7, 3 + i * 5], s: [8, 7, 5] });
const KIND_ICON = { task: SquareCheck, fix: Wrench, idea: Lightbulb };
const DUE_COLOR = { late: '#ff7a7a', today: '#ff9900', soon: '#ff9900' };

/** Card da tarefa, em 2 células: tipo + título; prioridade, prazo, categoria, projeto, contadores e o responsável */
function TaskCard({ task, accent, assignee, folderName, onOpen }) {
  const KindIcon = KIND_ICON[task.kind] || SquareCheck;
  const due = dueState(task);
  const initials = (assignee?.name || '').split(' ').filter(Boolean).map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <button type="button" onClick={onOpen} className="kpanel k-card group flex flex-col !h-[calc(var(--k-cell)*2)]" style={{ '--accent': accent }} title={task.title}>
      <span className="flex k-cellh w-full">
        <span className="k-cellw shrink-0 flex items-center justify-center k-icon"><KindIcon className="w-[40%] h-[40%]" /></span>
        <span className="flex-1 min-w-0 self-center pr-3 k-mono text-[14px] leading-snug line-clamp-2 break-words">{task.title}</span>
      </span>
      <span className="k-cellh w-full flex items-center gap-2 px-[calc(var(--k-cell)*0.3)] text-[12px] k-muted">
        {task.priority !== 'medium' && (
          <span className="shrink-0" title={`Prioridade ${PRIORITIES[task.priority]?.label.toLowerCase()}`}>
            <Flag className="w-3.5 h-3.5" style={{ color: PRIORITIES[task.priority]?.accent }} fill={task.priority === 'high' ? 'currentColor' : 'none'} />
          </span>
        )}
        {task.due_date && (
          <span className="shrink-0 flex items-center gap-1 font-medium" style={{ color: DUE_COLOR[due] }} title={due === 'late' ? 'Prazo vencido' : 'Prazo'}>
            <CalendarClock className="w-3 h-3" />{formatDue(task.due_date)}
          </span>
        )}
        <span className="min-w-0 truncate">
          {CATEGORIES[task.category]}{folderName ? <> · <Folder className="inline w-3 h-3 -mt-0.5" aria-hidden="true" /> {folderName}</> : ''}
        </span>
        <span className="ml-auto flex items-center gap-2 shrink-0">
          {task.comment_count > 0 && <span className="flex items-center gap-0.5" title={`${task.comment_count} comentários`}><MessageSquare className="w-3 h-3" />{task.comment_count}</span>}
          {task.image_count > 0 && <span className="flex items-center gap-0.5" title={`${task.image_count} imagens`}><ImageIcon className="w-3 h-3" />{task.image_count}</span>}
          {assignee ? (
            <span className="w-[calc(var(--k-cell)*0.4)] h-[calc(var(--k-cell)*0.4)] overflow-hidden flex items-center justify-center text-[10px] font-semibold" style={{ background: 'var(--k-primary)', color: '#161d26' }} title={`Responsável: ${assignee.name}`}>
              {assignee.avatarUrl ? <img src={assignee.avatarUrl} alt="" className="w-full h-full object-cover" referrerPolicy="no-referrer" /> : initials}
            </span>
          ) : <span className="text-[11px]" title="Sem responsável">—</span>}
        </span>
      </span>
    </button>
  );
}

/**
 * Aba Tarefas da tela inicial: quadro simples (aguardando → em andamento → em aprovação → finalizada) da equipe, com
 * filtro por pessoa e por projeto, atualizado em tempo real. `initialFolder` já abre filtrado por um projeto.
 */
export default function TasksBoard({ cell, folders, me, initialFolder = 'all' }) {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState(null);
  const [team, setTeam] = useState([]);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [person, setPerson] = useState('all');
  const [folder, setFolder] = useState(initialFolder);
  const [opened, setOpened] = useState(null); // tarefa aberta no diálogo (sem id = nova)

  const load = async () => {
    setError('');
    setTasks(null);
    try {
      const [list, people] = await Promise.all([listTasks(), listTeam().catch(() => [])]);
      setTasks(list);
      setTeam(people);
    } catch (e) {
      setTasks([]);
      setError(e.message);
    }
  };
  useEffect(() => { load(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Tempo real: qualquer mudança da equipe (tarefa, comentário, imagem) recarrega o quadro sem piscar. As mudanças
  // chegam em rajada (salvar + contadores), então espera um instante e busca uma vez só.
  const openedRef = useRef(null);
  useEffect(() => { openedRef.current = opened; }, [opened]);
  useEffect(() => {
    if (!tasksAvailable()) return undefined;
    let timer;
    const refresh = async () => {
      try {
        const list = await listTasks();
        setTasks(list);
        const cur = openedRef.current;
        if (cur?.id) {
          const fresh = list.find((t) => t.id === cur.id);
          if (!fresh) { setOpened(null); showToast('Esta tarefa foi excluída por alguém da equipe.', 'info'); }
          else if (fresh.updated_at !== cur.updated_at || fresh.comment_count !== cur.comment_count || fresh.image_count !== cur.image_count) setOpened(fresh);
        }
      } catch { /* a próxima mudança tenta de novo; o botão Atualizar continua aí */ }
    };
    const stop = subscribeTasks(() => { clearTimeout(timer); timer = setTimeout(refresh, 400); });
    return () => { clearTimeout(timer); stop(); };
  }, [showToast]);
  useEffect(() => { setFolder(initialFolder); }, [initialFolder]);

  const people = useMemo(() => new Map(team.map((p) => [p.id, p])), [team]);
  const folderName = (id) => folders.find((f) => f.id === id)?.name;
  const q = query.trim().toLowerCase();
  const shown = (tasks ?? []).filter((t) =>
    (person === 'all' || (person === 'none' ? !t.assignee_id : t.assignee_id === person))
    && (folder === 'all' || (folder === 'none' ? !t.folder_id : t.folder_id === folder))
    && (!q || t.title.toLowerCase().includes(q) || t.description.toLowerCase().includes(q)));
  const groups = groupByStatus(shown);
  const waiting = (tasks ?? []).filter((t) => t.status === 'review').length;

  // Atualiza a lista com a tarefa salva; a que está aberta acompanha (criar troca o diálogo para a tarefa criada)
  function saved(row) {
    setTasks((list) => {
      const old = (list ?? []).find((t) => t.id === row.id);
      const rest = (list ?? []).filter((t) => t.id !== row.id);
      return [{ ...old, ...row }, ...rest];
    });
    setOpened((cur) => (cur && (!cur.id || cur.id === row.id) ? { ...cur, ...row } : cur));
  }

  function newTask() {
    setOpened({ ...EMPTY_TASK, assignee_id: me?.id ?? null, folder_id: folder !== 'all' && folder !== 'none' ? folder : null });
  }

  if (!tasksAvailable()) {
    return (
      <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3">
        <p className="k-muted text-[13px] max-w-2xl">Para usar as tarefas, aplique no Supabase a migration 20261010000000_studio_tasks.sql (repositório do site).</p>
      </KText>
    );
  }

  return (
    <>
      <KText c={MAIN_C} s={[8, 12, 14]} cell={cell} roomy>
        <p className="k-cellh flex items-center k-eyebrow">Tarefas</p>
        <h1 className="k-display">Quadro da equipe</h1>
        <p className="k-muted text-[15px] leading-relaxed max-w-xl pt-3">
          O que o líder e o core team estão fazendo, por pessoa e por projeto. Quem termina envia para aprovação; o líder aprova e a tarefa é finalizada. O quadro se atualiza sozinho.
          {waiting > 0 && me?.role === 'leader' && <span className="block pt-2" style={{ color: STATUS.review.accent }}>{waiting} {waiting === 1 ? 'tarefa esperando' : 'tarefas esperando'} a sua aprovação.</span>}
        </p>
      </KText>
      <KSpacer />

      {/* Barra: nova tarefa, filtros, busca e atualizar */}
      <KCell c={[1, 2, 3]} s={[8, 4, 4]} rows={1} panel>
        <button type="button" className="k-btn" onClick={newTask} disabled={tasks === null}>Nova tarefa <Plus className="w-4 h-4" /></button>
      </KCell>
      <KCell c={[1, 6, 7]} s={[4, 3, 4]} rows={1} panel>
        <select className="k-select" value={person} onChange={(e) => setPerson(e.target.value)} aria-label="Filtrar por responsável">
          <option value="all">Todas as pessoas</option>
          {me && <option value={me.id}>Minhas tarefas</option>}
          {team.filter((p) => p.id !== me?.id).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          <option value="none">Sem responsável</option>
        </select>
      </KCell>
      <KCell c={[5, 9, 11]} s={[4, 3, 4]} rows={1} panel>
        <select className="k-select" value={folder} onChange={(e) => setFolder(e.target.value)} aria-label="Filtrar por projeto">
          <option value="all">Todos os projetos</option>
          {folders.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          <option value="none">Sem projeto</option>
        </select>
      </KCell>
      <KCell c={[1, 12, 15]} s={[7, 3, 7]} rows={1} panel>
        <label className="h-full flex items-center pl-3">
          <Search className="w-4 h-4 k-muted shrink-0" />
          <span className="sr-only">Buscar tarefa</span>
          <input type="search" className="k-input !pl-2" placeholder="Buscar tarefa" value={query} onChange={(e) => setQuery(e.target.value)} />
        </label>
      </KCell>
      <KCell c={[8, 15, 22]} s={1} rows={1} panel>
        <button type="button" className="k-cellbtn" onClick={load} aria-label="Atualizar o quadro" title="Atualizar"><RefreshCw className="w-4 h-4" /></button>
      </KCell>
      <KSpacer />

      {tasks === null && <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3"><p className="k-muted text-[13px]">Carregando tarefas…</p></KText>}
      {error && <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3"><p className="k-muted text-[13px]">Não foi possível carregar as tarefas: {error}</p></KText>}

      {/* Quadro: uma coluna por situação */}
      {tasks && !error && STATUS_ORDER.map((status, i) => (
        <KCell key={status} {...columnPos(i)} rows={3}>
          <div className="flex flex-col">
            <div className="kpanel k-cellh flex items-center gap-2 px-[calc(var(--k-cell)*0.3)]" style={{ boxShadow: `inset 0 3px 0 ${STATUS[status].accent}, inset 1px 1px 0 var(--k-line)` }}>
              <span className="k-label text-[13px] tracking-[0.02em]">{STATUS[status].label}</span>
              <span className="k-muted text-[12px]">· {groups[status].length}</span>
            </div>
            {groups[status].map((t) => (
              <TaskCard key={t.id} task={t} accent={STATUS[status].accent} assignee={people.get(t.assignee_id)} folderName={folderName(t.folder_id)} onOpen={() => setOpened(t)} />
            ))}
            {groups[status].length === 0 && (
              <p className="k-cellh flex items-center px-[calc(var(--k-cell)*0.3)] text-[12px] k-muted">{status === 'todo' && tasks.length === 0 ? 'Crie a primeira tarefa.' : 'Nada aqui.'}</p>
            )}
          </div>
        </KCell>
      ))}

      <TaskDialog
        open={Boolean(opened)}
        task={opened}
        team={team}
        folders={folders}
        me={me}
        onClose={() => setOpened(null)}
        onSaved={saved}
        onDeleted={(id) => { setTasks((list) => (list ?? []).filter((t) => t.id !== id)); setOpened(null); }}
      />
      {/* Aviso se a lista de pessoas não veio (sem ela, o responsável aparece só como "—") */}
      {tasks && team.length === 0 && !error && (
        <KText c={MAIN_C} s={MAIN_S} cell={cell} className="py-3"><p className="k-muted text-[13px]">Não deu para carregar a equipe; o responsável pode não aparecer. <button type="button" className="underline" onClick={() => { listTeam().then(setTeam).catch((e) => showToast(e.message, 'error')); }}>Tentar de novo</button></p></KText>
      )}
    </>
  );
}
