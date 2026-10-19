import { supabase } from './supabase';
import { gid } from './group';

// Galeria do GRUPO em uso (tabela gallery_photos + bucket público "gallery", pasta <id do grupo>/) usada como
// biblioteca de assets do Estúdio. show_on_site = true aparece também na galeria pública do site; false é só
// asset do Studio (badge, logo...). A RLS deixa quem usa o Studio ler tudo; enviar e apagar é
// só para core/líder (is_staff), como no painel do site.

export const GALLERY_BUCKET = 'gallery';
const MAX_SIDE = 1600;

export const GALLERY_FILTERS = [
  { id: 'all', label: 'Tudo' },
  { id: 'site', label: 'Fotos do site' },
  { id: 'assets', label: 'Só Studio' },
  { id: 'brand', label: 'Marca' },
];

export const galleryUrl = (path) => supabase.storage.from(GALLERY_BUCKET).getPublicUrl(path).data.publicUrl;

/** Uma página da galeria, mais recentes primeiro, filtrada por 'all' | 'site' | 'assets'. */
export async function fetchGallery({ from = 0, count = 24, filter = 'all', search = '' } = {}) {
  let query = supabase
    .from('gallery_photos')
    .select('id, storage_path, caption, taken_at, show_on_site', { count: 'exact' })
    .eq('group_id', gid());
  if (filter === 'site') query = query.eq('show_on_site', true);
  if (filter === 'assets') query = query.eq('show_on_site', false);
  const term = searchTerm(search);
  if (term) query = query.ilike('caption', `%${term}%`);
  const { data, error, count: total } = await query
    .order('taken_at', { ascending: false, nullsFirst: false })
    .order('created_at', { ascending: false })
    .range(from, from + count - 1);
  if (error) throw error;
  return { items: data ?? [], total: total ?? 0 };
}

/** Reduz para no máximo 1600px e converte para WebP (mantém a transparência de PNGs). */
async function toWebp(file) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Falha ao converter a imagem'))), 'image/webp', 0.9),
  );
}

/** Envia um asset para a galeria (fora do site por padrão) e devolve o registro criado. */
export async function uploadAsset(file, { caption = '', showOnSite = false } = {}) {
  const blob = await toWebp(file);
  const path = `${gid()}/assets/${crypto.randomUUID()}.webp`;
  const { error: uploadError } = await supabase.storage
    .from(GALLERY_BUCKET)
    .upload(path, blob, { contentType: 'image/webp', cacheControl: '31536000', upsert: false });
  if (uploadError) throw uploadError;

  const { data, error } = await supabase
    .from('gallery_photos')
    .insert({ group_id: gid(), storage_path: path, caption: caption.trim() || null, show_on_site: showOnSite })
    .select('id, storage_path, caption, taken_at, show_on_site')
    .single();
  if (error) {
    // Não deixa arquivo órfão no bucket se o registro falhar
    await supabase.storage.from(GALLERY_BUCKET).remove([path]);
    throw error;
  }
  return data;
}

/** Texto da busca sem os curingas do ILIKE (% e _) e sem espaços sobrando. */
export const searchTerm = (text) => (text || '').replace(/[%_\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);

/** Nome sugerido a partir do arquivo: "aws-certified-cloud-practitioner.png" -> "aws certified cloud practitioner" */
export const captionFromFileName = (name) =>
  (name || '').replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
