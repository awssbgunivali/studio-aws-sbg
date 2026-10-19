import { supabase } from './supabase';
import { currentGroup, gid } from './group';
import { n8nHeaders } from './n8nAuth';
import { countHashtags } from '../utils/caption';

// Publicação nas redes (Instagram e LinkedIn) a partir do Estúdio. O Estúdio exporta os slides, envia as mídias ao
// bucket público "social" (na pasta do grupo) e grava um post na fila do grupo (tabela social_posts, só core/líder).
// Um workflow externo (n8n, opcional: veja docs/PUBLICAR-REDES.md) publica o que venceu e devolve o resultado na
// própria linha; as chaves das redes ficam só nele. Tabela: supabase-aws-sbg, 20261110000000_studio.sql.

export const SOCIAL_BUCKET = 'social';

/** Endereço de outro webhook do mesmo n8n: troca só o último trecho (…/generate-carousel -> …/name) */
export const siblingUrl = (base, name) => (base ? base.replace(/[^/]+\/?$/, name) : '');

const BASE = import.meta.env.VITE_N8N_WEBHOOK_URL || '';
// A legenda usa o MESMO webhook do carrossel (task: 'caption'), então é um workflow e uma chamada ao modelo só
export const CAPTION_WEBHOOK_URL = import.meta.env.VITE_N8N_CAPTION_WEBHOOK_URL || BASE;
export const PUBLISH_WEBHOOK_URL = import.meta.env.VITE_N8N_PUBLISH_WEBHOOK_URL || siblingUrl(BASE, 'publish-post');

/**
 * A publicação automática usa as contas de rede social de UM workflow n8n (as chaves ficam lá). Para um grupo não
 * publicar nas contas de outro, `VITE_PUBLISH_GROUPS` lista os endereços (slugs) dos grupos autorizados, separados por
 * vírgula; vazio = todos os grupos deste Estúdio (certo quando só há um grupo ou quando as contas são compartilhadas).
 */
export function publishEnabled(group = currentGroup()) {
  const allowed = (import.meta.env.VITE_PUBLISH_GROUPS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return allowed.length === 0 || (Boolean(group) && allowed.includes(group.slug));
}

export const CHANNELS = {
  instagram: { label: 'Instagram', captionLimit: 2200, hashtagLimit: 30, maxImages: 10 },
  linkedin: { label: 'LinkedIn', captionLimit: 3000, hashtagLimit: 30 },
};

export const STATUS = {
  pending_approval: { label: 'Aguardando aprovação', tone: 'warn' },
  rejected: { label: 'Ajustes pedidos', tone: 'danger' },
  scheduled: { label: 'Agendado', tone: 'accent' },
  publishing: { label: 'Publicando…', tone: 'accent' },
  published: { label: 'Publicado', tone: 'success' },
  partial: { label: 'Publicado em parte', tone: 'warn' },
  failed: { label: 'Falhou', tone: 'danger' },
  canceled: { label: 'Cancelado', tone: 'muted' },
};

/** Limites de legenda valem para o canal mais restrito entre os escolhidos */
export function captionLimitFor(channels) {
  const limits = channels.map((c) => CHANNELS[c]?.captionLimit).filter(Boolean);
  return limits.length ? Math.min(...limits) : CHANNELS.instagram.captionLimit;
}

/**
 * Problemas que impedem de publicar (lista vazia = pode). `publishAt` só conta quando `scheduled`.
 * A regra do banco (constraints de social_posts) é a garantia final; isto dá a mensagem antes.
 */
export function validatePost({ channels, caption, imageCount, scheduled, publishAt, now = Date.now() }) {
  const problems = [];
  if (!channels.length) problems.push('Escolha pelo menos um canal.');
  if (!caption?.trim()) problems.push('Escreva a legenda do post.');
  const chars = [...(caption || '')].length;
  const tags = countHashtags(caption);
  if (channels.includes('instagram')) {
    const c = CHANNELS.instagram;
    if (imageCount < 1) problems.push('Não há slides para publicar.');
    if (imageCount > c.maxImages) problems.push(`O Instagram aceita até ${c.maxImages} slides; o projeto tem ${imageCount}.`);
    if (chars > c.captionLimit) problems.push(`A legenda passa do limite do Instagram (${chars} / ${c.captionLimit}).`);
    if (tags > c.hashtagLimit) problems.push(`O Instagram aceita até ${c.hashtagLimit} hashtags (a legenda tem ${tags}).`);
  }
  if (channels.includes('linkedin') && chars > CHANNELS.linkedin.captionLimit) {
    problems.push(`A legenda passa do limite do LinkedIn (${chars} / ${CHANNELS.linkedin.captionLimit}).`);
  }
  if (scheduled) {
    const at = publishAt ? Date.parse(publishAt) : NaN;
    if (Number.isNaN(at)) problems.push('Escolha a data e a hora da publicação.');
    else if (at < now + 60_000) problems.push('O horário precisa ser daqui a pelo menos 1 minuto.');
  }
  return problems;
}

/** Caminho do arquivo dentro do bucket, a partir da URL pública (para apagar) */
export function storagePath(url) {
  const marker = `/object/public/${SOCIAL_BUCKET}/`;
  const i = (url || '').indexOf(marker);
  return i < 0 ? null : decodeURIComponent(url.slice(i + marker.length));
}

const COLS = 'id, title, caption, channels, image_urls, pdf_url, publish_at, status, results, created_by, rejected_reason, approved_at, created_at, updated_at';
// Antes da migration da aprovação (20261004000200) essas colunas não existem
const COLS_OLD = 'id, title, caption, channels, image_urls, pdf_url, publish_at, status, results, created_by, created_at, updated_at';
const noApproval = (err) => /rejected_reason|approved_at|pending_approval|status_check/i.test(err?.message || '');

/** Envia JPGs (Instagram) e/ou o PDF (LinkedIn) para o bucket e devolve as URLs públicas */
export async function uploadPostMedia(postId, { images = [], pdf = null }) {
  const bucket = supabase.storage.from(SOCIAL_BUCKET);
  const put = async (path, blob, contentType) => {
    const { error } = await bucket.upload(path, blob, { contentType, cacheControl: '31536000', upsert: true });
    if (error) throw error;
    return bucket.getPublicUrl(path).data.publicUrl;
  };
  const imageUrls = [];
  for (let i = 0; i < images.length; i++) imageUrls.push(await put(`${gid()}/${postId}/${String(i + 1).padStart(2, '0')}.jpg`, images[i], 'image/jpeg'));
  const pdfUrl = pdf ? await put(`${gid()}/${postId}/post.pdf`, pdf, 'application/pdf') : null;
  return { imageUrls, pdfUrl };
}

/** `status`: 'pending_approval' (core: espera o líder) ou 'scheduled' (líder: já entra na fila). O banco confere. */
export async function createSocialPost({ id, title, caption, channels, imageUrls, pdfUrl, publishAt, status = 'scheduled', linkedinCaption = null }) {
  const row = { id, group_id: gid(), title: title.slice(0, 120) || 'Sem título', caption: caption.trim(), channels, image_urls: imageUrls, pdf_url: pdfUrl, publish_at: publishAt, status };
  // linkedin_caption: legenda com as menções no formato do LinkedIn (migration 20261004000300). Sem a coluna, o post
  // sai normal e o @ vale só no Instagram.
  let { data, error } = await supabase.from('social_posts').insert(linkedinCaption ? { ...row, linkedin_caption: linkedinCaption } : row).select('id').single();
  if (error && linkedinCaption && /linkedin_caption/i.test(error.message || '')) ({ data, error } = await supabase.from('social_posts').insert(row).select('id').single());
  if (error) {
    if (noApproval(error)) throw new Error('a aprovação ainda não está ativa no banco (aplique a migration 20261004000200_social_approval.sql)');
    throw error;
  }
  return data;
}

export async function listSocialPosts(limit = 40) {
  let { data, error } = await supabase.from('social_posts').select(COLS).eq('group_id', gid()).order('created_at', { ascending: false }).limit(limit);
  if (error && noApproval(error)) ({ data, error } = await supabase.from('social_posts').select(COLS_OLD).eq('group_id', gid()).order('created_at', { ascending: false }).limit(limit));
  if (error) throw error;
  return data ?? [];
}

/** Quantos posts esperam aprovação (para o aviso do líder); 0 se a aprovação ainda não existe */
export async function countPendingApprovals() {
  const { count, error } = await supabase.from('social_posts').select('id', { count: 'exact', head: true }).eq('group_id', gid()).eq('status', 'pending_approval');
  return error ? 0 : count ?? 0;
}

// Aprovação: o banco só deixa o líder aprovar/recusar (e só o autor reenviar/cancelar o que é dele)
async function moveStatus(id, from, patch, failMsg) {
  const { data, error } = await supabase.from('social_posts').update({ ...patch, updated_at: new Date().toISOString() }).eq('id', id).in('status', from).select('id, publish_at').maybeSingle();
  if (error) throw new Error(/Só o líder/i.test(error.message) ? error.message : error.message);
  if (!data) throw new Error(failMsg);
  return data;
}
export const approveSocialPost = (id) => moveStatus(id, ['pending_approval'], { status: 'scheduled' }, 'esse post não está mais aguardando aprovação');
export const rejectSocialPost = (id, reason) => moveStatus(id, ['pending_approval'], { status: 'rejected', rejected_reason: (reason || '').trim().slice(0, 500) || null }, 'esse post não está mais aguardando aprovação');
export const resubmitSocialPost = (id) => moveStatus(id, ['rejected'], { status: 'pending_approval' }, 'esse post não está com ajustes pedidos');

/**
 * Aviso por e-mail (Edge Function notify-publication): 'requested' (para o líder), 'approved' / 'rejected' (para quem
 * criou). Nunca derruba o fluxo: devolve { ok, error } e a tela diz se o e-mail não saiu.
 */
export async function notifyPublication(postId, event) {
  try {
    const { data, error } = await supabase.functions.invoke('notify-publication', { body: { postId, event } });
    if (error) throw error;
    return { ok: true, skipped: data?.skipped || null };
  } catch (err) {
    return { ok: false, error: err?.message || String(err) };
  }
}

/** Só cancela o que ainda não começou a publicar (o n8n troca para "publishing" ao pegar o post) */
export async function cancelSocialPost(id) {
  const { data, error } = await supabase
    .from('social_posts')
    .update({ status: 'canceled', updated_at: new Date().toISOString() })
    .eq('id', id)
    .in('status', ['scheduled', 'pending_approval', 'rejected'])
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('esse post já começou a ser publicado');
}

/** Tenta de novo: o n8n pula os canais que já deram certo (results.<canal>.status = published) */
export async function retrySocialPost(id) {
  const now = new Date().toISOString();
  const { data, error } = await supabase
    .from('social_posts')
    .update({ status: 'scheduled', publish_at: now, updated_at: now })
    .eq('id', id)
    .in('status', ['failed', 'partial'])
    .select('id')
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new Error('esse post não está em estado de nova tentativa');
}

export async function deleteSocialPost(post) {
  const paths = [...(post.image_urls || []), post.pdf_url].map(storagePath).filter(Boolean);
  const { error } = await supabase.from('social_posts').delete().eq('id', post.id).neq('status', 'publishing');
  if (error) throw error;
  if (paths.length) await supabase.storage.from(SOCIAL_BUCKET).remove(paths);
}

/**
 * Avisa o n8n para publicar já, em vez de esperar a próxima verificação (a cada minuto). Só envia o
 * id: o workflow busca o post no banco e só publica se ele estiver agendado e vencido, então o
 * endereço público não serve para publicar nada que a equipe não tenha criado.
 */
export async function kickPublisher(id) {
  if (!PUBLISH_WEBHOOK_URL) return;
  try {
    await fetch(PUBLISH_WEBHOOK_URL, { method: 'POST', headers: await n8nHeaders(), body: JSON.stringify({ id }), keepalive: true });
  } catch {
    /* sem problema: a verificação por horário publica de qualquer forma */
  }
}
