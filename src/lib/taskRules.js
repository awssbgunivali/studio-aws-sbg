// Regras das tarefas (situações, tipos, categorias, prioridades, quem move para onde, prazos e ordem do quadro), sem
// nada do navegador nem do Supabase: o quadro usa pelo tasks.js, e o servidor MCP (src/mcp) também, para o Claude criar
// e mover cards com as mesmas regras.

export const STATUS = {
  todo: { label: 'Aguardando', accent: '#c3c8d0' },
  doing: { label: 'Em andamento', accent: '#42b4ff' },
  review: { label: 'Em aprovação', accent: '#ff9900' },
  done: { label: 'Finalizada', accent: '#00e582' },
};
export const STATUS_ORDER = ['todo', 'doing', 'review', 'done'];

export const KINDS = { task: 'Tarefa', fix: 'Correção', idea: 'Ideia' };
export const CATEGORIES = { design: 'Design', content: 'Conteúdo', social: 'Redes sociais', event: 'Evento', studio: 'Site / Studio', other: 'Outro' };
export const PRIORITIES = {
  high: { label: 'Alta', accent: '#ff7a7a' },
  medium: { label: 'Média', accent: '#ff9900' },
  low: { label: 'Baixa', accent: '#a3a8b3' },
};
const PRIORITY_RANK = { high: 0, medium: 1, low: 2 };

export const EMPTY_TASK = { title: '', description: '', kind: 'task', category: 'other', status: 'todo', priority: 'medium', due_date: null, assignee_id: null, folder_id: null };

/**
 * Para onde a tarefa pode ir, conforme o cargo: a equipe anda entre "aguardando", "em andamento" e "em aprovação"; só
 * o líder finaliza (aprova) e reabre. Devolve [status, texto do botão].
 */
export function nextMoves(status, isLeader) {
  const moves = {
    todo: [['doing', 'Começar']],
    doing: [['review', 'Enviar para aprovação'], ['todo', 'Voltar para aguardando']],
    review: isLeader ? [['done', 'Aprovar e finalizar'], ['doing', 'Pedir ajustes']] : [['doing', 'Voltar para em andamento']],
    done: isLeader ? [['doing', 'Reabrir']] : [],
  };
  return moves[status] ?? [];
}

/** Data de hoje no fuso de quem usa, no formato do banco (AAAA-MM-DD) */
export const todayISO = (now = new Date()) => `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

/** Situação do prazo: 'late' (passou), 'today', 'soon' (até 2 dias) ou null (sem prazo, longe ou já finalizada) */
export function dueState(task, today = todayISO()) {
  if (!task?.due_date || task.status === 'done') return null;
  const days = Math.round((Date.parse(task.due_date) - Date.parse(today)) / 86_400_000);
  if (days < 0) return 'late';
  if (days === 0) return 'today';
  return days <= 2 ? 'soon' : null;
}

/** "12 out" (e o ano, se não for o atual) */
export function formatDue(iso, today = todayISO()) {
  const [y, m, d] = iso.split('-').map(Number);
  const text = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }).replace('.', '');
  return String(y) === today.slice(0, 4) ? text : `${text} ${y}`;
}

/**
 * Agrupa por situação (na ordem do quadro). Dentro de cada coluna: prioridade alta primeiro, depois o prazo mais
 * perto (sem prazo por último) e, empatando, a mexida mais recente. Finalizadas: as mais recentes primeiro.
 */
export function groupByStatus(tasks) {
  const groups = Object.fromEntries(STATUS_ORDER.map((s) => [s, []]));
  const recent = (a, b) => (b.updated_at || '').localeCompare(a.updated_at || '');
  const order = (a, b) => (PRIORITY_RANK[a.priority] ?? 1) - (PRIORITY_RANK[b.priority] ?? 1)
    || (a.due_date || '9999').localeCompare(b.due_date || '9999')
    || recent(a, b);
  for (const t of tasks) groups[t.status]?.push(t);
  for (const s of STATUS_ORDER) groups[s].sort(s === 'done' ? recent : order);
  return groups;
}
