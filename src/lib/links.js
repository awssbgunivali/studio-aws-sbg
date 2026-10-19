import { supabase } from './supabase';
import { gid, currentGroup } from './group';
import { SITE_URL } from './access';
import { isHttpUrl, linkStatus } from './linkRules';

// Regras puras: ficam em linkRules.js (o servidor MCP também usa) e continuam disponíveis por aqui
export { isHttpUrl, linkStatus };

// Página de links do grupo em uso (tabela `links`). Só core e líder do grupo leem/gravam (RLS); o público vê pela
// função get_public_links(grupo), que respeita ligado/desligado e o horário de cada link.

/** Endereço público da página do grupo: VITE_LINKS_URL (ex.: https://links.dominio) ou <site>/<grupo>/links */
export const linksUrl = () => {
  const own = (import.meta.env.VITE_LINKS_URL || '').replace(/\/$/, '');
  if (own) return own;
  const slug = currentGroup()?.slug;
  return SITE_URL && slug ? `${SITE_URL}/${slug}/links` : '';
};

const COLS = 'id, title, url, description, group_label, position, enabled, highlight, countdown, starts_at, ends_at, updated_at';

export async function listLinks() {
  const { data, error } = await supabase.from('links').select(COLS).eq('group_id', gid()).order('position').order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function saveLink(link) {
  const payload = {
    title: link.title.trim().slice(0, 80),
    url: link.url.trim(),
    description: link.description?.trim().slice(0, 160) || null,
    group_label: link.group_label?.trim().slice(0, 40) || null,
    enabled: !!link.enabled,
    highlight: !!link.highlight,
    countdown: !!link.countdown,
    starts_at: link.starts_at || null,
    ends_at: link.ends_at || null,
    updated_at: new Date().toISOString(),
  };
  const query = link.id
    ? supabase.from('links').update(payload).eq('id', link.id)
    : supabase.from('links').insert({ ...payload, group_id: gid(), position: link.position ?? 0 });
  const { data, error } = await query.select(COLS).single();
  if (error) throw error;
  return data;
}

export async function patchLink(id, fields) {
  const { data, error } = await supabase.from('links').update({ ...fields, updated_at: new Date().toISOString() }).eq('id', id).select(COLS).single();
  if (error) throw error;
  return data;
}

export async function deleteLink(id) {
  const { error } = await supabase.from('links').delete().eq('id', id);
  if (error) throw error;
}

/** Grava a ordem atual (posições 10, 20, 30… para sobrar espaço) */
export async function saveOrder(links) {
  await Promise.all(links.map((l, i) => supabase.from('links').update({ position: (i + 1) * 10 }).eq('id', l.id).then(({ error }) => { if (error) throw error; })));
}

// ---------------------------------------------------------------- aparência da página
// Tabela link_page (uma linha por grupo): foto de fundo e foto abaixo do nome do grupo.

export const EMPTY_PAGE = { background_url: null, hero_url: null };

export async function getLinkPage() {
  const { data, error } = await supabase.from('link_page').select('background_url, hero_url').eq('group_id', gid()).maybeSingle();
  if (error) throw error;
  return data ?? EMPTY_PAGE;
}

export async function saveLinkPage(page) {
  const payload = {
    group_id: gid(),
    background_url: page.background_url?.trim() || null,
    hero_url: page.hero_url?.trim() || null,
    updated_at: new Date().toISOString(),
  };
  const { data, error } = await supabase.from('link_page').upsert(payload, { onConflict: 'group_id' }).select('background_url, hero_url').single();
  if (error) throw error;
  return data;
}

// ---------------------------------------------------------------- ordem dos grupos
// A página mostra os grupos na ordem do primeiro link de cada um. Para mover um grupo inteiro,
// a lista é reorganizada em blocos (grupo a grupo) e as posições são gravadas de novo.

/** Links em blocos por grupo, na ordem em que os grupos aparecem na página */
export function orderByGroups(links) {
  return groupLinks(links).flatMap((g) => g.items);
}

/** Troca o grupo `label` de lugar com o vizinho (dir -1 = sobe, 1 = desce). Devolve a lista nova. */
export function moveGroup(links, label, dir) {
  const groups = groupLinks(links);
  const i = groups.findIndex((g) => g.label === (label?.trim() || null));
  const j = i + dir;
  if (i < 0 || j < 0 || j >= groups.length) return orderByGroups(links);
  [groups[i], groups[j]] = [groups[j], groups[i]];
  return groups.flatMap((g) => g.items);
}

/** Move um link dentro do próprio grupo (dir -1 = sobe, 1 = desce). Devolve a lista nova. */
export function moveWithinGroup(links, id, dir) {
  const groups = groupLinks(links);
  for (const g of groups) {
    const i = g.items.findIndex((l) => l.id === id);
    if (i < 0) continue;
    const j = i + dir;
    if (j >= 0 && j < g.items.length) [g.items[i], g.items[j]] = [g.items[j], g.items[i]];
    break;
  }
  return groups.flatMap((g) => g.items);
}

/** ISO -> valor de <input type="datetime-local"> no fuso do navegador */
export function toLocalInput(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/** Valor de <input type="datetime-local"> -> ISO (vazio = null) */
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Só http(s), igual à regra do banco (is_http_url) */
// ---------------------------------------------------------------- prévia (mesma regra do banco)

/** O que o público vê num instante: igual a get_public_links() (ligado, não encerrado; agendado só com contagem) */
export function publicView(links, now = Date.now()) {
  return links
    .filter((l) => l.enabled && !(l.ends_at && Date.parse(l.ends_at) <= now) && (!l.starts_at || Date.parse(l.starts_at) <= now || l.countdown))
    .map((l) => ({ ...l, live: !l.starts_at || Date.parse(l.starts_at) <= now }));
}

/** Agrupa mantendo a ordem; links sem grupo ficam num grupo sem título */
export function groupLinks(links) {
  const groups = [];
  for (const l of links) {
    const label = l.group_label?.trim() || null;
    const g = groups.find((x) => x.label === label);
    if (g) g.items.push(l);
    else groups.push({ label, items: [l] });
  }
  return groups;
}

/** "2d 4h", "3h 05min", "12:04" — igual à página do site */
export function countdown(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}min`;
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

/** Ícone pelo endereço, igual ao site */
export function linkKind(url) {
  let host = '';
  let path = '';
  try {
    const u = new URL(url);
    host = u.hostname.replace(/^www\./, '');
    path = u.pathname;
  } catch {
    return 'web';
  }
  if (host.endsWith('instagram.com')) return 'instagram';
  if (host.endsWith('linkedin.com')) return 'linkedin';
  if (host.endsWith('youtube.com') || host === 'youtu.be') return 'youtube';
  if (host.endsWith('whatsapp.com') || host === 'wa.me') return 'whatsapp';
  if (host.endsWith('meetup.com')) return 'meetup';
  if (host.endsWith('github.com')) return 'github';
  if (host.endsWith('discord.gg') || host.endsWith('discord.com')) return 'discord';
  if (host === 'forms.gle' || (host === 'docs.google.com' && path.startsWith('/forms')) || host.endsWith('typeform.com') || host === 'forms.office.com') return 'form';
  return 'web';
}
