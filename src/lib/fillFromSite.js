import { createSlide, SLIDE_TYPES } from '../data/slideTypes';
import { eventDate, eventSpeakers, longDate, shortDate, summary } from './eventData';

// Preenchimento automático com dados do site: o evento cadastrado no painel e o perfil de quem
// está logado. Funções puras (recebem slides, devolvem slides novos) — o estado aplica como um
// passo só de desfazer.

/** "/in/josé-henrique" a partir do link do perfil, sem o domínio e com os acentos legíveis (o link vem codificado: %C3%A9) */
export function linkedinPath(url) {
  const path = String(url).trim().replace(/^https?:\/\/(www\.)?linkedin\.com/i, '').replace(/\/$/, '');
  try {
    return decodeURI(path);
  } catch {
    return path;
  }
}

/** Tamanho do resumo da descrição no banner do Meetup (cabe em 1 a 2 linhas) */
export const MEETUP_SUMMARY = 110;

const same = (a, b) => (a || '').trim().toLowerCase() === (b || '').trim().toLowerCase();

/** Aplica um evento do site aos slides do formato atual. Devolve { slides, changes } */
export function applyEventToSlides(mode, slides, event, profile) {
  const changes = [];
  let next = slides.map((s) => ({ ...s }));
  const speakers = eventSpeakers(event);

  if (mode === 'event') {
    const cover = next.find((s) => s.type === 'cover');
    if (cover) {
      Object.assign(cover, {
        title: event.title,
        content: summary(event.description) || cover.content,
        date: longDate(event.date),
        location: event.location || cover.location,
      });
      changes.push('capa');
    }

    // Um slide de palestrante por pessoa: reaproveita os que existem, cria os que faltam
    if (speakers.length) {
      const existing = next.filter((s) => s.type === 'speaker');
      const color = cover?.color;
      const made = speakers.map((sp, i) => ({
        ...(existing[i] ?? { ...createSlide('speaker', mode), ...(color ? { color } : {}) }),
        speakerName: sp.name,
        speakerRole: sp.role || '',
        title: sp.topic || existing[i]?.title || '',
        // Foto cadastrada no painel do site (bucket público "speakers")
        speakerImg: sp.photo || existing[i]?.speakerImg || '',
        speakerLinkedin: sp.linkedin ? linkedinPath(sp.linkedin) : existing[i]?.speakerLinkedin || '',
      }));
      const firstIdx = next.findIndex((s) => s.type === 'speaker');
      const without = next.filter((s) => s.type !== 'speaker');
      const at = firstIdx >= 0 ? firstIdx : Math.max(without.findIndex((s) => s.type === 'cover') + 1, 0);
      without.splice(at, 0, ...made);
      next = without;
      changes.push(speakers.length === 1 ? '1 palestrante' : `${speakers.length} palestrantes`);
    }

    // Apoiadores vinculados ao evento no Dashboard: o slide de apoiadores passa a mostrar só eles
    const sponsorIds = Array.isArray(event.sponsor_ids) ? event.sponsor_ids : [];
    if (sponsorIds.length) {
      const slidesWithSponsors = next.filter((s) => s.type === 'sponsors');
      for (const sl of slidesWithSponsors) Object.assign(sl, { sponsorsFromSite: true, sponsorIds });
      if (slidesWithSponsors.length) changes.push(sponsorIds.length === 1 ? '1 apoiador' : `${sponsorIds.length} apoiadores`);
    }

    if (event.agenda?.trim()) {
      const agenda = next.find((s) => s.type === 'agenda');
      if (agenda) {
        agenda.agendaText = event.agenda.trim();
        changes.push('agenda');
      }
    }
  }

  if (mode === 'waiting') {
    for (const s of next.filter((x) => x.type === 'waiting')) {
      Object.assign(s, { title: event.title, date: longDate(event.date), location: event.location || s.location });
    }
    changes.push('tela de espera');
  }

  if (mode === 'meetup') {
    const sponsorIds = Array.isArray(event.sponsor_ids) ? event.sponsor_ids : [];
    for (const s of next.filter((x) => x.type === 'meetup')) {
      Object.assign(s, {
        title: event.title,
        // Banner baixinho (1200x685): com o resumo de 3 linhas, a faixa de apoiadores passava por baixo das hashtags
        content: summary(event.description, MEETUP_SUMMARY) || s.content,
        date: longDate(event.date),
        location: event.location || s.location,
        ...(sponsorIds.length ? { sponsorsFromSite: true, sponsorIds } : {}),
      });
    }
    changes.push(sponsorIds.length ? 'banner e apoiadores' : 'banner');
  }

  if (mode === 'certificate') {
    for (const s of next.filter((x) => x.type === 'certificate')) {
      const d = eventDate(event.date);
      Object.assign(s, {
        title: event.title,
        date: d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'long', year: 'numeric' }),
        location: event.location || s.location,
      });
    }
    changes.push('evento, data e local');
  }

  if (mode === 'presentation') {
    const title = next.find((s) => s.type === 'deck-title');
    if (title) {
      title.event = event.title;
      title.date = shortDate(event.date);
      // Se quem está logado é palestrante desse evento, usa o tema cadastrado como título
      const me = speakers.find((sp) => (sp.profile_id && sp.profile_id === profile?.id) || same(sp.name, profile?.name));
      if (me?.topic) title.title = me.topic;
      if (me?.role && (!title.speakerRole || title.speakerRole === SLIDE_TYPES['deck-title'].defaultData().speakerRole)) title.speakerRole = me.role;
      changes.push(me?.topic ? 'capa (com o seu tema)' : 'capa');
    }
  }

  return { slides: next, changes };
}

const DEFAULTS = {
  'deck-title': SLIDE_TYPES['deck-title'].defaultData(),
};
const isDefault = (value, type, field) => !value?.trim() || value === DEFAULTS[type]?.[field];

/** Preenche capa e encerramento da apresentação com o perfil do site (só campos vazios ou de exemplo) */
export function personalizeSlide(slide, profile) {
  if (!profile) return slide;
  if (slide.type === 'deck-title') {
    return {
      ...slide,
      speakerName: isDefault(slide.speakerName, 'deck-title', 'speakerName') ? profile.name || slide.speakerName : slide.speakerName,
      speakerRole: isDefault(slide.speakerRole, 'deck-title', 'speakerRole') ? profile.headline || slide.speakerRole : slide.speakerRole,
      speakerImg: slide.speakerImg || profile.avatarUrl || '',
    };
  }
  if (slide.type === 'deck-end') {
    return {
      ...slide,
      linkedin: slide.linkedin || profile.linkedin || '',
      github: slide.github || profile.github || '',
      email: slide.email || profile.email || '',
      website: slide.website || profile.website || '',
    };
  }
  return slide;
}

export const personalizeSlides = (slides, profile) => slides.map((s) => personalizeSlide(s, profile));
