import { useEffect, useState } from 'react';
import { supabase } from './supabase';
import { gid } from './group';
import { getBase64Image } from '../utils/image';

// Apoiadores cadastrados no painel do site (tabela public.sponsors): os do GRUPO em uso e os de toda a plataforma
// (ex.: AWS). Todos os ativos entram no slide de apoiadores dos carrosséis, então cadastrar um apoiador novo no
// Dashboard já o coloca nos posts, sem redigitar.

const COLUMNS = 'id, name, logo, logo_bg, url, sort_order, tier, created_at';

/**
 * URL absoluta da logo: completa, caminho do site (/sponsors/x.svg) ou caminho no bucket "sponsors".
 * As logos do cadastro inicial (/sponsors/...) também ficam em public/sponsors deste app: lidas daqui, na mesma origem,
 * funcionam sem CORS e sem depender de o site estar no ar ou de VITE_SITE_URL. Logos novas ficam no bucket do Supabase.
 */
export function sponsorLogoUrl(logo) {
  if (/^https?:\/\//.test(logo)) return logo;
  if (logo.startsWith('/')) return `${import.meta.env.BASE_URL.replace(/\/$/, '')}${logo}`;
  return supabase?.storage.from('sponsors').getPublicUrl(logo).data.publicUrl || '';
}

/** Linha do banco → o formato do slide ({ url, scale, bg, name }) */
export const rowToSlideSponsor = (row) => ({
  id: row.id,
  inPosts: true,
  url: sponsorLogoUrl(row.logo),
  scale: 100,
  bg: row.logo_bg || '',
  name: row.name,
  fromSite: true,
});

export async function fetchSiteSponsors() {
  if (!supabase) return [];
  const { data, error } = await supabase
    .from('sponsors')
    .select(COLUMNS)
    .eq('active', true)
    .or(`group_id.is.null,group_id.eq.${gid()}`)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  // Principais primeiro, depois os de apoio (cada grupo na ordem do painel)
  const rows = data ?? [];
  return [...rows.filter((r) => r.tier === 'principal'), ...rows.filter((r) => r.tier !== 'principal')].map(rowToSlideSponsor).filter((s) => s.url);
}

let cache = null;
/** Lê uma vez por sessão (`refresh` força nova leitura); sem tabela/rede devolve lista vazia */
export function loadSiteSponsors(refresh = false) {
  if (!cache || refresh) cache = fetchSiteSponsors().catch(() => []);
  return cache;
}

export function useSiteSponsors() {
  const [list, setList] = useState([]);
  useEffect(() => {
    let cancelled = false;
    loadSiteSponsors().then((l) => { if (!cancelled) setList(l); });
    return () => { cancelled = true; };
  }, []);
  return list;
}

/**
 * Apoiadores do site que valem para o slide: os do evento (slide.sponsorIds, na ordem escolhida no Dashboard, mesmo
 * os que não estão marcados "nos posts") ou, sem evento vinculado, todos os marcados "nos posts".
 */
export function siteSponsorsFor(slide, site) {
  const ids = Array.isArray(slide.sponsorIds) ? slide.sponsorIds : [];
  if (ids.length) return ids.map((id) => site.find((s) => s.id === id)).filter(Boolean);
  return site.filter((s) => s.inPosts);
}

/**
 * Lista final do slide: os do site (se ligado) e os adicionados à mão. Slides antigos, sem a opção salva,
 * usam o site só quando não têm nenhum apoiador manual (assim os que já tinham logos não mudam).
 */
export function slideSponsors(slide, manual, site) {
  const useSite = slide.sponsorsFromSite ?? manual.filter((s) => s.url).length === 0;
  if (!useSite) return manual;
  const have = new Set(manual.map((s) => s.url));
  return [...siteSponsorsFor(slide, site).filter((s) => !have.has(s.url)), ...manual];
}

/** Carrega a lista e já baixa as logos em segundo plano, para o slide de apoiadores não esperar quando for aberto */
export function warmSiteSponsors() {
  return loadSiteSponsors().then((list) => Promise.all(list.map((s) => getBase64Image(s.url, { proxy: false })))).catch(() => {});
}
