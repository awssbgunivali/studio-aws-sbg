import { supabase } from './supabase';
import { gid } from './group';

// Arquivos salvos na nuvem (tabela studio_projects), sempre do GRUPO em uso (lib/group.js). O RLS garante no banco
// quem vê o quê: líder e core team do grupo trabalham juntos nos mesmos arquivos (cada um guarda quem criou e quem
// editou por último); apresentações e o palestrante ficam só com o dono. Migration: 20261110000000_studio.sql.

// Pastas ("Projetos"): precisam da migration 20261003000000_studio_folders.sql. Enquanto ela não foi aplicada no
// banco, tudo continua funcionando sem pastas (`foldersAvailable()` diz se dá para usar).
let foldersOk = null; // null = ainda não sabemos
export const foldersAvailable = () => foldersOk !== false;
// Decide pelo nome da coluna/tabela que o banco cita no erro (o código sozinho não diz qual migration falta)
const missingFolders = (err) => /folder_id|studio_folders/i.test(err?.message || '');

// Lixeira: precisa da migration 20261003000100_studio_trash.sql (coluna deleted_at). Sem ela, excluir apaga de vez.
let trashOk = null;
export const trashAvailable = () => trashOk !== false;
const missingTrash = (err) => /deleted_at/i.test(err?.message || '');

// updated_by (quem editou por último) só existe depois da migration da equipe
// approval (rascunho / em revisão / aprovado): migration 20261004000100_studio_approval.sql
let approvalOk = null;
export const approvalAvailable = () => approvalOk !== false;
const missingApproval = (err) => /approval|approved_/i.test(err?.message || '');
export const APPROVAL = { draft: 'Rascunho', review: 'Em revisão', approved: 'Aprovado' };

let teamOk = null;
export const teamAvailable = () => teamOk !== false;
const missingTeam = (err) => /updated_by/i.test(err?.message || '');

const FILE_COLS = 'id, owner_id, title, mode, updated_at';

export async function listCloudProjects() {
  // Tenta com pasta e lixeira; sem as migrations, cai para o que o banco tem
  const attempts = [
    { cols: `${FILE_COLS}, approval, updated_by, folder_id`, active: true },
    { cols: `${FILE_COLS}, updated_by, folder_id`, active: true },
    { cols: `${FILE_COLS}, folder_id`, active: true },
    { cols: FILE_COLS, active: true },
  ];
  let last = null;
  for (const { cols, active } of attempts) {
    let q = supabase.from('studio_projects').select(cols).eq('group_id', gid()).order('updated_at', { ascending: false }).limit(200);
    if (trashOk !== false && active) q = q.is('deleted_at', null);
    const { data, error } = await q;
    if (!error) {
      if (cols.includes('folder_id')) foldersOk = true;
      if (cols.includes('updated_by')) teamOk = true;
      if (cols.includes('approval')) approvalOk = true;
      else if (approvalOk === null) approvalOk = false;
      if (trashOk !== false) trashOk = true;
      return (data ?? []).map((r) => ({ folder_id: null, updated_by: r.owner_id, approval: 'draft', ...r }));
    }
    last = error;
    if (missingTrash(error)) { trashOk = false; attempts.push({ cols, active }); continue; }
    if (missingApproval(error)) { approvalOk = false; continue; }
    if (missingTeam(error)) { teamOk = false; continue; }
    if (missingFolders(error)) { foldersOk = false; continue; }
    throw error;
  }
  throw last;
}

export async function loadCloudProject(id) {
  let { data, error } = await supabase.from('studio_projects').select('id, owner_id, title, mode, data, folder_id, updated_at').eq('id', id).single();
  if (error && missingFolders(error)) ({ data, error } = await supabase.from('studio_projects').select('id, owner_id, title, mode, data, updated_at').eq('id', id).single());
  if (error) throw error;
  return { folder_id: null, ...data };
}

/**
 * Cria (sem id) ou atualiza (com id) e devolve a linha salva. `folderId`: undefined não mexe na pasta; null tira dela.
 * `expectedUpdatedAt`: a versão que esta pessoa abriu; se alguém da equipe salvou depois, o salvamento NÃO sobrescreve
 * (erro com code 'CONFLICT') e quem chama decide o que fazer.
 */
export async function saveCloudProject({ id, title, mode, data, folderId, expectedUpdatedAt }) {
  const payload = { title: title.slice(0, 120) || 'Sem título', mode, data, updated_at: new Date().toISOString() };
  if (folderId !== undefined && foldersAvailable()) payload.folder_id = folderId;
  const cols = 'id, title, mode, updated_at';
  if (!id) {
    const { data: row, error } = await supabase.from('studio_projects').insert({ ...payload, group_id: gid() }).select(cols).single();
    if (error) throw error;
    return row;
  }
  let q = supabase.from('studio_projects').update(payload).eq('id', id);
  if (expectedUpdatedAt) q = q.eq('updated_at', expectedUpdatedAt);
  const { data: rows, error } = await q.select(cols);
  if (error) throw error;
  if (rows?.length) return rows[0];
  // Nenhuma linha mudou: ou alguém salvou antes (conflito) ou o arquivo foi apagado
  const { data: still } = await supabase.from('studio_projects').select('id').eq('id', id).maybeSingle();
  const err = new Error(still ? 'Outra pessoa salvou este arquivo antes.' : 'Arquivo não encontrado.');
  err.code = still ? 'CONFLICT' : 'PGRST116';
  throw err;
}

/** Situação de aprovação do arquivo ('draft' se a migration ainda não existe) */
export async function getApproval(id) {
  if (approvalOk === false) return 'draft';
  const { data, error } = await supabase.from('studio_projects').select('approval').eq('id', id).maybeSingle();
  if (error) {
    if (missingApproval(error)) { approvalOk = false; return 'draft'; }
    throw error;
  }
  approvalOk = true;
  return data?.approval ?? 'draft';
}

/** Muda a aprovação ('draft' | 'review' | 'approved'); o banco só deixa o líder aprovar */
export async function setApproval(id, status) {
  const { error } = await supabase.from('studio_projects').update({ approval: status }).eq('id', id);
  if (error) throw new Error(/líder/i.test(error.message) ? 'Só o líder aprova ou reabre um arquivo aprovado.' : error.message);
}

/** Nome e foto de quem criou/editou (o RLS de profiles deixa líder e core ver a equipe; o resto só a si) */
export async function fetchPeople(ids) {
  const list = [...new Set(ids.filter(Boolean))];
  if (!list.length) return new Map();
  const { data } = await supabase.from('profiles').select('id, full_name, avatar_url').in('id', list);
  return new Map((data ?? []).map((p) => [p.id, { name: p.full_name || 'Alguém da equipe', avatarUrl: p.avatar_url || '' }]));
}

/** Muda o arquivo de pasta (null = solto) sem mexer no conteúdo */
export async function moveCloudProject(id, folderId) {
  const { error } = await supabase.from('studio_projects').update({ folder_id: folderId }).eq('id', id);
  if (error) throw error;
}

// ---------------------------------------------------------------- pastas
export async function listFolders() {
  const { data, error } = await supabase.from('studio_folders').select('id, name, updated_at').eq('group_id', gid()).order('updated_at', { ascending: false }).limit(200);
  if (error) {
    if (missingFolders(error)) { foldersOk = false; return []; }
    throw error;
  }
  foldersOk = true;
  return data ?? [];
}

export async function createFolder(name) {
  const { data, error } = await supabase.from('studio_folders').insert({ group_id: gid(), name: name.trim().slice(0, 80) || 'Novo projeto' }).select('id, name, updated_at').single();
  if (error) throw error;
  return data;
}

export async function renameFolder(id, name) {
  const { error } = await supabase.from('studio_folders').update({ name: name.trim().slice(0, 80) || 'Projeto', updated_at: new Date().toISOString() }).eq('id', id);
  if (error) throw error;
}

/** Apaga a pasta; os arquivos dela ficam soltos (ou são apagados junto, com `withFiles`) */
export async function deleteFolder(id, { withFiles = false } = {}) {
  if (withFiles) {
    // Os arquivos vão para a lixeira (dá para restaurar); sem lixeira no banco, são apagados
    let { error: e1 } = trashOk === false ? { error: { message: 'deleted_at' } } : await supabase.from('studio_projects').update({ deleted_at: new Date().toISOString() }).eq('folder_id', id);
    if (e1 && missingTrash(e1)) ({ error: e1 } = await supabase.from('studio_projects').delete().eq('folder_id', id));
    if (e1) throw e1;
  }
  const { error } = await supabase.from('studio_folders').delete().eq('id', id);
  if (error) throw error;
}

/** Manda para a lixeira (ou apaga de vez, se a lixeira ainda não existe no banco) */
export async function deleteCloudProject(id) {
  if (trashOk !== false) {
    const { error } = await supabase.from('studio_projects').update({ deleted_at: new Date().toISOString() }).eq('id', id);
    if (!error) { trashOk = true; return 'trash'; }
    if (!missingTrash(error)) throw error;
    trashOk = false;
  }
  const { error } = await supabase.from('studio_projects').delete().eq('id', id);
  if (error) throw error;
  return 'deleted';
}

// ---------------------------------------------------------------- lixeira
export const TRASH_DAYS = 30;

export async function listTrash() {
  if (trashOk === false) return [];
  const { data, error } = await supabase.from('studio_projects').select(`${FILE_COLS}, deleted_at`).eq('group_id', gid()).not('deleted_at', 'is', null).order('deleted_at', { ascending: false }).limit(200);
  if (error) {
    if (missingTrash(error)) { trashOk = false; return []; }
    throw error;
  }
  trashOk = true;
  return data ?? [];
}

export async function restoreCloudProject(id) {
  const { error } = await supabase.from('studio_projects').update({ deleted_at: null }).eq('id', id);
  if (error) throw error;
}

/** Apaga de vez (da lixeira) */
export async function purgeCloudProject(id) {
  const { error } = await supabase.from('studio_projects').delete().eq('id', id).not('deleted_at', 'is', null);
  if (error) throw error;
}

/** Apaga de vez o que está na lixeira há mais de 30 dias */
export async function purgeOldTrash() {
  if (trashOk === false) return;
  const limit = new Date(Date.now() - TRASH_DAYS * 86_400_000).toISOString();
  await supabase.from('studio_projects').delete().eq('group_id', gid()).not('deleted_at', 'is', null).lt('deleted_at', limit);
}

// ---------------------------------------------------------------- arquivos no painel do site
// Bucket PRIVADO "studio-exports", pasta <uid>/<projeto>/: só o dono lê e escreve (RLS). O painel
// do site lista pela coluna studio_projects.exports e baixa com link temporário.
export const EXPORTS_BUCKET = 'studio-exports';

const MIME = {
  pdf: 'application/pdf',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
};

/** Envia os arquivos (substitui os anteriores do mesmo projeto) e registra em `exports` */
export async function publishExports({ userId, projectId, files }) {
  const entries = [];
  for (const f of files) {
    const path = `${userId}/${projectId}/${f.name}`;
    const { error } = await supabase.storage.from(EXPORTS_BUCKET).upload(path, f.blob, { contentType: MIME[f.kind], upsert: true, cacheControl: '60' });
    if (error) throw error;
    entries.push({ kind: f.kind, path, size: f.blob.size, at: new Date().toISOString() });
  }
  // Remove arquivos antigos que não fazem mais parte (ex.: o nome do projeto mudou)
  const { data: old } = await supabase.from('studio_projects').select('exports').eq('id', projectId).single();
  const stale = (old?.exports ?? []).map((e) => e.path).filter((p) => !entries.some((e) => e.path === p));
  if (stale.length) await supabase.storage.from(EXPORTS_BUCKET).remove(stale);
  const { error } = await supabase.from('studio_projects').update({ exports: entries }).eq('id', projectId);
  if (error) throw error;
  return entries;
}
