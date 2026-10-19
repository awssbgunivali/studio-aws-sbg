import { describe, expect, it } from 'vitest';
import { captionLimitFor, siblingUrl, storagePath, validatePost } from './socialPosts';
import { summarizeSlides } from './aiCaption';

const NOW = Date.parse('2026-10-01T12:00:00Z');
const ok = { channels: ['instagram', 'linkedin'], caption: 'Meetup AWS #aws', imageCount: 5, scheduled: false, now: NOW };

describe('validatePost', () => {
  it('post completo e imediato não tem problemas', () => {
    expect(validatePost(ok)).toEqual([]);
  });

  it('exige canal e legenda', () => {
    expect(validatePost({ ...ok, channels: [] })).toContain('Escolha pelo menos um canal.');
    expect(validatePost({ ...ok, caption: '  ' })).toContain('Escreva a legenda do post.');
  });

  it('Instagram: máximo de 10 slides, 2200 caracteres e 30 hashtags', () => {
    expect(validatePost({ ...ok, imageCount: 11 }).join()).toMatch(/até 10 slides/);
    expect(validatePost({ ...ok, caption: 'a'.repeat(2201) }).join()).toMatch(/limite do Instagram/);
    expect(validatePost({ ...ok, caption: Array.from({ length: 31 }, (_, i) => `#t${i}`).join(' ') }).join()).toMatch(/30 hashtags/);
  });

  it('LinkedIn aceita legenda de até 3000 (só o Instagram trava em 2200)', () => {
    const long = 'a'.repeat(2500);
    expect(validatePost({ ...ok, channels: ['linkedin'], caption: long })).toEqual([]);
    expect(validatePost({ ...ok, channels: ['linkedin'], caption: 'a'.repeat(3001) }).join()).toMatch(/limite do LinkedIn/);
    expect(validatePost({ ...ok, channels: ['linkedin'], imageCount: 40 })).toEqual([]);
  });

  it('agendamento exige horário válido e no futuro (pelo menos 1 minuto)', () => {
    expect(validatePost({ ...ok, scheduled: true, publishAt: null }).join()).toMatch(/data e a hora/);
    expect(validatePost({ ...ok, scheduled: true, publishAt: '2026-10-01T12:00:30Z' }).join()).toMatch(/pelo menos 1 minuto/);
    expect(validatePost({ ...ok, scheduled: true, publishAt: '2026-10-01T09:00:00Z' }).join()).toMatch(/pelo menos 1 minuto/);
    expect(validatePost({ ...ok, scheduled: true, publishAt: '2026-10-02T12:00:00Z' })).toEqual([]);
  });
});

describe('captionLimitFor', () => {
  it('usa o limite do canal mais restrito', () => {
    expect(captionLimitFor(['instagram', 'linkedin'])).toBe(2200);
    expect(captionLimitFor(['linkedin'])).toBe(3000);
    expect(captionLimitFor([])).toBe(2200);
  });
});

describe('siblingUrl', () => {
  it('troca só o último trecho do endereço do webhook', () => {
    expect(siblingUrl('https://n8n.x.com/webhook/generate-carousel', 'publish-post')).toBe('https://n8n.x.com/webhook/publish-post');
    expect(siblingUrl('https://n8n.x.com/webhook-test/generate-carousel/', 'generate-caption')).toBe('https://n8n.x.com/webhook-test/generate-caption');
    expect(siblingUrl('', 'x')).toBe('');
  });
});

describe('storagePath', () => {
  it('extrai o caminho da URL pública do bucket social', () => {
    expect(storagePath('https://p.supabase.co/storage/v1/object/public/social/abc/01.jpg')).toBe('abc/01.jpg');
    expect(storagePath('https://outro.com/x.jpg')).toBeNull();
    expect(storagePath(null)).toBeNull();
  });
});

describe('summarizeSlides', () => {
  it('mantém só texto relevante, sem vazios, e limita o tamanho', () => {
    const out = summarizeSlides([{ type: 'cover', title: ' Meetup ', content: '', photo: 'data:abc', color: '#fff', tags: '#aws' }, { type: 'content', content: 'x'.repeat(900) }]);
    expect(out[0]).toEqual({ type: 'cover', title: 'Meetup', tags: '#aws' });
    expect(out[1].content).toHaveLength(400);
  });

  it('manda no máximo 12 slides', () => {
    expect(summarizeSlides(Array.from({ length: 20 }, () => ({ type: 'content', title: 't' })))).toHaveLength(12);
  });
});
