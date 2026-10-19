import { supabase } from './supabase';
import { gid } from './group';
import { withProfile } from './eventData';

// Eventos do GRUPO em uso, cadastrados no painel do site (tabela public.events). O estúdio usa
// esses dados para preencher os materiais: capa, palestrantes, agenda, tela de espera e a capa
// da apresentação — em vez de digitar tudo de novo.

/** Nome do líder do grupo (assinatura padrão do certificado). Vazio se não achar: o campo fica para preencher. */
export async function fetchLeaderName() {
  const { data } = await supabase.rpc('get_group_leader', { g: gid() });
  return data?.[0]?.full_name?.trim() || '';
}

export async function fetchSiteEvents() {
  // sponsor_ids e is_hidden vêm de migrations novas; sem elas, repete a consulta só com o que existe
  const query = (cols) => supabase.from('events').select(cols).eq('group_id', gid()).order('date', { ascending: false }).limit(60);
  const base = 'id, title, description, date, location, meetup_url, speakers, agenda';
  const missingColumn = (r) => r.error && /sponsor_ids|is_hidden|column/i.test(r.error.message || '');
  const loadEvents = async () => {
    for (const cols of [`${base}, sponsor_ids, is_hidden`, `${base}, sponsor_ids`, `${base}, is_hidden`, base]) {
      const r = await query(cols);
      if (!missingColumn(r)) return r;
    }
    return query(base);
  };
  const [{ data, error }, { data: people }] = await Promise.all([
    loadEvents(),
    // Palestrantes puxados de contas do site: nome, título, foto e LinkedIn atuais do perfil
    // (se a função falhar, ficam os dados copiados no evento)
    supabase.rpc('get_event_speaker_profiles', { g: gid() }),
  ]);
  if (error) throw error;
  const profiles = new Map((people ?? []).map((p) => [p.id, p]));
  return (data ?? []).map((ev) => ({
    ...ev,
    speakers: Array.isArray(ev.speakers) ? ev.speakers.map((sp) => withProfile(sp, profiles)) : [],
  }));
}

// Funções puras dos eventos: ficam em eventData.js (o servidor MCP também usa) e continuam disponíveis por aqui
export { eventDate, eventHasTime, eventSpeakers, isPastEvent, longDate, pickDefaultEvent, shortDate, summary, withProfile } from './eventData';
