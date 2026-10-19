import { SLIDE_TYPES } from '../data/slideTypes';
import { collectHashtags } from './caption';

// Revisão antes de postar: avisos que não impedem a exportação (o que impede está em validatePost,
// lib/socialPosts.js), só apontam o que costuma passar batido.

const clean = (t) => (t || '').trim();
const label = (slide, i) => `Slide ${i + 1} (${SLIDE_TYPES[slide.type]?.label || slide.type})`;

/** Texto escrito no slide, de qualquer campo comum */
const hasText = (s) => ['title', 'content', 'speakerName', 'agendaText', 'highlights', 'date', 'location'].some((k) => clean(s[k]));

export function reviewProject({ slides, mode, caption = '', approval = null }) {
  const issues = [];
  // Só líder/core têm aprovação; `approval` vem nulo quando o arquivo não é da equipe ou a migration não existe
  if (approval && approval !== 'approved') issues.push(approval === 'review' ? 'Este arquivo está em revisão: o líder ainda não aprovou.' : 'Este arquivo ainda é um rascunho: o líder não aprovou.');
  slides.forEach((s, i) => {
    if (!hasText(s) && !clean(s.photo)) issues.push(`${label(s, i)} está vazio.`);
    else if ((s.type === 'cover' || s.type === 'content') && !clean(s.title)) issues.push(`${label(s, i)} está sem título.`);
    (s.elements || []).forEach((el) => {
      if (el.kind === 'image' && !clean(el.src)) issues.push(`${label(s, i)} tem uma imagem livre sem arquivo.`);
    });
  });

  const cover = slides.find((s) => s.type === 'cover');
  if (mode === 'event' && cover) {
    if (!clean(cover.date)) issues.push('A capa do evento está sem data.');
    if (!clean(cover.location)) issues.push('A capa do evento está sem local.');
  }

  // Hashtags repetidas na legenda (a rede conta cada uma)
  const tags = (caption.match(/#[\p{L}\p{N}_]+/gu) || []).map((t) => t.toLowerCase());
  const repeated = [...new Set(tags.filter((t, i) => tags.indexOf(t) !== i))];
  if (repeated.length) issues.push(`Hashtags repetidas na legenda: ${repeated.join(' ')}.`);
  if (clean(caption) && !tags.length && collectHashtags(slides).length === 0) issues.push('Nenhuma hashtag nos slides nem na legenda.');
  return issues;
}
