import { supabase } from './supabase';
import { gid } from './group';

// Tarefas da equipe (tabelas studio_tasks, studio_task_comments e studio_task_files; imagens no bucket privado
// "studio-tasks"). Só líder e core team usam. O banco garante as regras: só o líder conclui (aprova) ou reabre uma
// tarefa, o responsável é do core ou o líder, e excluir é de quem criou ou do líder. O quadro se atualiza em tempo real
// (Supabase Realtime, que respeita o mesmo RLS).
// Tudo é do GRUPO em uso (lib/group.js). Migration: 20261110000000_studio.sql. Sem ela, a aba Tarefas explica o que falta (`tasksAvailable()`).

let tasksOk = null;
export const tasksAvailable = () => tasksOk !== false;
const missingTasks = (err) => /studio_task/i.test(err?.message || '') || err?.code === '42P01' || err?.code === 'PGRST205';

export const TASKS_BUCKET = 'studio-tasks';
export const MAX_IMAGE_MB = 10;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

// Regras puras das tarefas: ficam em taskRules.js (o servidor MCP também usa) e continuam disponíveis por aqui
export { STATUS, STATUS_ORDER, KINDS, CATEGORIES, PRIORITIES, EMPTY_TASK, nextMoves, todayISO, dueState, formatDue, groupByStatus } from './taskRules';

/**
 * Avisa quando qualquer tarefa, comentário ou imagem muda (de qualquer pessoa da equipe). Devolve a função que
 * cancela. `onChange(tabela, evento)` recebe o payload do Realtime.
 */
export function subscribeTasks(onChange) {
  const channel = supabase.channel(`studio-tasks-${crypto.randomUUID()}`);
  // Tarefas: só as do grupo em uso. Comentários e imagens não têm group_id: o RLS já entrega só os do grupo da equipe
  channel.on('postgres_changes', { event: '*', schema: 'public', table: 'studio_tasks', filter: `group_id=eq.${gid()}` }, (payload) => onChange('studio_tasks', payload));
  for (const table of ['studio_task_comments', 'studio_task_files']) {
    channel.on('postgres_changes', { event: '*', schema: 'public', table }, (payload) => onChange(table, payload));
  }
  channel.subscribe();
  return () => { supabase.removeChannel(channel); };
}

const TASK_COLS = 'id, title, description, kind, category, status, priority, due_date, assignee_id, folder_id, created_by, approved_by, approved_at, created_at, updated_at';

/** Todas as tarefas, com quantos comentários e imagens cada uma tem (para o card) */
export async function listTasks() {
  const { data, error } = await supabase
    .from('studio_tasks')
    .select(`${TASK_COLS}, comments:studio_task_comments(count), images:studio_task_files(count)`)
    .eq('group_id', gid())
    .order('updated_at', { ascending: false })
    .limit(500);
  if (error) {
    if (missingTasks(error)) { tasksOk = false; return []; }
    throw error;
  }
  tasksOk = true;
  return (data ?? []).map(({ comments, images, ...t }) => ({ ...t, comment_count: comments?.[0]?.count ?? 0, image_count: images?.[0]?.count ?? 0 }));
}

/** Cria (sem id) ou atualiza (com id) e devolve a linha salva */
export async function saveTask({ id, ...fields }) {
  const payload = {
    title: (fields.title ?? '').trim().slice(0, 140),
    description: (fields.description ?? '').slice(0, 5000),
    kind: fields.kind,
    category: fields.category,
    priority: fields.priority || 'medium',
    due_date: fields.due_date || null,
    assignee_id: fields.assignee_id || null,
    folder_id: fields.folder_id || null,
  };
  // A situação só muda por setTaskStatus (senão salvar os campos poderia desfazer uma mudança feita antes)
  if (!id) { payload.status = fields.status || 'todo'; payload.group_id = gid(); }
  const q = id ? supabase.from('studio_tasks').update(payload).eq('id', id) : supabase.from('studio_tasks').insert(payload);
  const { data, error } = await q.select(TASK_COLS).single();
  if (error) throw error;
  return data;
}

export async function setTaskStatus(id, status) {
  const { data, error } = await supabase.from('studio_tasks').update({ status }).eq('id', id).select(TASK_COLS).single();
  if (error) throw error;
  return data;
}

/** Exclui a tarefa e tenta limpar as imagens dela do bucket (os registros somem junto, em cascata) */
export async function deleteTask(id) {
  const { data: files } = await supabase.from('studio_task_files').select('path').eq('task_id', id);
  if (files?.length) await supabase.storage.from(TASKS_BUCKET).remove(files.map((f) => f.path)).catch(() => {});
  const { error } = await supabase.from('studio_tasks').delete().eq('id', id);
  if (error) throw error;
}

/** Líder e core team DO GRUPO (os únicos que podem ser responsáveis) */
export async function listTeam() {
  const { data, error } = await supabase.rpc('list_group_members', { g: gid() });
  if (error) throw error;
  return (data ?? [])
    .filter((m) => !m.pending && m.user_id && ['core', 'leader'].includes(m.role))
    .map((p) => ({ id: p.user_id, name: p.full_name || 'Alguém da equipe', avatarUrl: p.avatar_url || '', role: p.role }));
}

// ---------------------------------------------------------------- comentários
export async function listComments(taskId) {
  const { data, error } = await supabase.from('studio_task_comments').select('id, author_id, body, created_at').eq('task_id', taskId).order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function addComment(taskId, body) {
  const { data, error } = await supabase.from('studio_task_comments').insert({ task_id: taskId, body: body.trim().slice(0, 4000) }).select('id, author_id, body, created_at').single();
  if (error) throw error;
  return data;
}

export async function deleteComment(id) {
  const { error } = await supabase.from('studio_task_comments').delete().eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------- imagens
/** Imagens da tarefa, cada uma com um link temporário (1 h) para mostrar */
export async function listImages(taskId) {
  const { data, error } = await supabase.from('studio_task_files').select('id, path, name, size, created_by, created_at').eq('task_id', taskId).order('created_at');
  if (error) throw error;
  if (!data?.length) return [];
  const { data: signed } = await supabase.storage.from(TASKS_BUCKET).createSignedUrls(data.map((f) => f.path), 3600);
  const urls = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
  return data.map((f) => ({ ...f, url: urls.get(f.path) || '' }));
}

/** Confere tipo e tamanho antes de enviar; devolve a mensagem de erro ou '' */
export function checkImage(file) {
  if (!IMAGE_TYPES.includes(file.type)) return `"${file.name}" não é PNG, JPG, WebP ou GIF.`;
  if (file.size > MAX_IMAGE_MB * 1024 * 1024) return `"${file.name}" passa de ${MAX_IMAGE_MB} MB.`;
  return '';
}

export async function uploadImage(taskId, file) {
  const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
  const path = `${taskId}/${crypto.randomUUID()}.${ext}`;
  const { error: upErr } = await supabase.storage.from(TASKS_BUCKET).upload(path, file, { contentType: file.type, cacheControl: '3600' });
  if (upErr) throw upErr;
  const { data, error } = await supabase.from('studio_task_files').insert({ task_id: taskId, path, name: (file.name || 'imagem').slice(0, 200), size: file.size }).select('id, path, name, size, created_by, created_at').single();
  if (error) {
    await supabase.storage.from(TASKS_BUCKET).remove([path]).catch(() => {});
    throw error;
  }
  const { data: signed } = await supabase.storage.from(TASKS_BUCKET).createSignedUrl(path, 3600);
  return { ...data, url: signed?.signedUrl || '' };
}

export async function deleteImage(file) {
  const { error } = await supabase.from('studio_task_files').delete().eq('id', file.id);
  if (error) throw error;
  await supabase.storage.from(TASKS_BUCKET).remove([file.path]).catch(() => {});
}
