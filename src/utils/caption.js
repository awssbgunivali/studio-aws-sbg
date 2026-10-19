// Legenda do post montada a partir dos slides (ponto de partida para editar, não texto final).

export const CAPTION_LIMIT = 2200; // limite do Instagram
export const HASHTAG_LIMIT = 30;

/** Todas as hashtags dos slides, sem repetir (mantém a ordem em que aparecem) */
export function collectHashtags(slides) {
  const seen = new Map();
  for (const s of slides) {
    for (const tag of (s.tags || '').match(/#[\p{L}\p{N}_]+/gu) || []) {
      const key = tag.toLowerCase();
      if (!seen.has(key)) seen.set(key, tag);
    }
  }
  return [...seen.values()];
}

export const countHashtags = (text) => ((text || '').match(/#[\p{L}\p{N}_]+/gu) || []).length;

const clean = (t) => (t || '').trim();

export function buildCaption(slides, mode) {
  const cover = slides.find((s) => s.type === 'cover');
  const back = slides.find((s) => s.type === 'backcover');
  const parts = [];

  if (cover) {
    parts.push([clean(cover.title), clean(cover.content)].filter(Boolean).join('\n\n'));
    if (mode === 'event') {
      const info = [cover.date && `📅 ${clean(cover.date)}`, cover.location && `📍 ${clean(cover.location)}`].filter(Boolean);
      if (info.length) parts.push(info.join('\n'));
    }
  }

  const speakers = slides.filter((s) => s.type === 'speaker' && clean(s.speakerName));
  if (speakers.length) {
    parts.push(speakers.map((s) => `🎤 ${clean(s.speakerName)}${clean(s.speakerRole) ? ` (${clean(s.speakerRole)})` : ''}${clean(s.title) ? `: ${clean(s.title)}` : ''}`).join('\n'));
  }

  const topics = slides.filter((s) => s.type === 'content' && clean(s.title));
  if (topics.length) parts.push(topics.map((s) => `▪️ ${clean(s.title)}`).join('\n'));

  if (back) parts.push([clean(back.title), clean(back.content)].filter(Boolean).join('\n'));

  const tags = collectHashtags(slides);
  if (tags.length) parts.push(tags.join(' '));

  return parts.filter(Boolean).join('\n\n');
}
