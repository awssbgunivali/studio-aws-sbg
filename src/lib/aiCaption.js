import { CAPTION_WEBHOOK_URL } from './socialPosts';
import { n8nAccessMessage, n8nHeaders } from './n8nAuth';

// Legenda do post escrita pela IA, para quando os slides já existem (editados à mão). O gerador de
// carrossel já devolve a legenda junto com os slides, na mesma chamada; este é o caminho avulso: mesmo
// webhook do carrossel com task 'caption', que recebe um resumo dos slides e devolve { caption }.

const FIELDS = ['title', 'content', 'date', 'location', 'speakerName', 'speakerRole', 'agendaText', 'tags'];
const TIMEOUT_MS = 60_000;

/** Só o texto que importa de cada slide (sem imagens nem estilo): menos custo e menos ruído para a IA */
export function summarizeSlides(slides) {
  return (slides || []).slice(0, 12).map((s) => {
    const out = { type: s.type };
    for (const f of FIELDS) {
      const v = typeof s[f] === 'string' ? s[f].trim() : '';
      if (v) out[f] = v.slice(0, 400);
    }
    return out;
  });
}

export const aiCaptionAvailable = Boolean(CAPTION_WEBHOOK_URL);

export async function generateAiCaption({ mode, slides, handle }) {
  if (!CAPTION_WEBHOOK_URL) throw new Error('defina VITE_N8N_WEBHOOK_URL (ou VITE_N8N_CAPTION_WEBHOOK_URL) no .env');
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(CAPTION_WEBHOOK_URL, {
      method: 'POST',
      headers: await n8nHeaders(),
      body: JSON.stringify({ task: 'caption', mode, handle: handle || '', slides: summarizeSlides(slides) }),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(n8nAccessMessage(res.status) || data.error || `o workflow respondeu ${res.status}`);
    const caption = typeof data.caption === 'string' ? data.caption.trim() : '';
    if (!caption) throw new Error('a resposta veio sem legenda');
    return caption.slice(0, 3000);
  } catch (err) {
    throw err.name === 'AbortError' ? new Error('a IA demorou demais para responder') : err;
  } finally {
    clearTimeout(timer);
  }
}
