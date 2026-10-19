// Regras dos eventos do site (datas, resumo, palestrantes), sem nada do navegador nem do Supabase: o Studio usa
// pelo siteEvents.js, e o servidor MCP (src/mcp) também, para preencher o carrossel de evento do mesmo jeito.

/** Mesma regra do site (site-aws-sbg/src/lib/eventSpeakers.ts): o perfil atual vale mais que a cópia */
export function withProfile(sp, profiles) {
  const p = sp?.profile_id ? profiles.get(sp.profile_id) : null;
  if (!p) return sp;
  return {
    ...sp,
    name: p.full_name?.trim() || sp.name,
    role: p.headline?.trim() || sp.role,
    photo: p.avatar_url || sp.photo,
    linkedin: p.linkedin || sp.linkedin,
  };
}

// Mesma regra do site (site-aws-sbg/src/lib/eventDate.ts): meia-noite (UTC ou local) = só a data
const isUtcMidnight = (d) => d.getUTCHours() === 0 && d.getUTCMinutes() === 0 && d.getUTCSeconds() === 0;
const isLocalMidnight = (d) => d.getHours() === 0 && d.getMinutes() === 0 && d.getSeconds() === 0;

export function eventDate(iso) {
  const d = new Date(iso);
  if (isUtcMidnight(d) && !isLocalMidnight(d)) return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  return d;
}
export const eventHasTime = (iso) => !isLocalMidnight(eventDate(iso));

export function isPastEvent(iso, now = new Date()) {
  const d = eventDate(iso);
  const end = eventHasTime(iso) ? d : new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 59, 59);
  return end < now;
}

const time = (d) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const clean = (s) => s.replace(/\./g, '').toUpperCase();

/** "SÁB, 24 DE AGOSTO • 19:00" (capa do post e tela de espera) */
export function longDate(iso) {
  const d = eventDate(iso);
  const day = clean(d.toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'long' }));
  return eventHasTime(iso) ? `${day} • ${time(d)}` : day;
}

/** "15 OUT 2026" (capa da apresentação) */
export function shortDate(iso) {
  return clean(eventDate(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })).replace(/ DE /g, ' ');
}

/** Resumo curto para o texto da capa: até ~220 caracteres, cortando numa frase ou palavra */
export function summary(text, max = 220) {
  const t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.slice(0, max);
  const sentence = cut.lastIndexOf('. ');
  return sentence > max * 0.5 ? cut.slice(0, sentence + 1) : `${cut.slice(0, cut.lastIndexOf(' '))}…`;
}

export const eventSpeakers = (event) => (Array.isArray(event?.speakers) ? event.speakers.filter((s) => s?.name?.trim()) : []);

/**
 * Evento que preenche um projeto novo: o próximo que ainda vai acontecer (o mais perto da data de
 * hoje); se não houver nenhum futuro, o que aconteceu por último. `events` em qualquer ordem.
 */
export function pickDefaultEvent(events, now = new Date()) {
  const list = (events ?? []).filter((e) => e?.date);
  const upcoming = list.filter((e) => !isPastEvent(e.date, now)).sort((a, b) => eventDate(a.date) - eventDate(b.date));
  if (upcoming.length) return upcoming[0];
  const past = list.sort((a, b) => eventDate(b.date) - eventDate(a.date));
  return past[0] ?? null;
}
