import { describe, expect, it } from 'vitest';
import { TEMPLATES, restyleSlides } from './templates';
import { MODES } from './modes';

const tpl = (key) => TEMPLATES.find((t) => t.key === key);

describe('restyleSlides', () => {
  it('mantém texto, imagens e ordem; só troca a cor de destaque', () => {
    const t = tpl('sbg-student-day');
    const mine = MODES.event.getDefaultSlides().map((s, i) => ({ ...s, title: `Meu título ${i}`, imageUrl: `img${i}` }));
    const out = restyleSlides(mine, t);
    expect(out.map((s) => s.title)).toEqual(mine.map((s) => s.title));
    expect(out.map((s) => s.id)).toEqual(mine.map((s) => s.id));
    expect(out.map((s) => s.imageUrl)).toEqual(mine.map((s) => s.imageUrl));
    expect(out.every((s) => s.color === t.getSlides('event').find((x) => x.type === s.type)?.color || s.color === t.accentColor)).toBe(true);
  });
  it('slide sem equivalente no template usa a cor de destaque do template', () => {
    const t = tpl('sbg-student-day');
    const odd = { id: 'x', type: 'sponsors', title: 'Apoio', color: '#000000' };
    expect(restyleSlides([odd], t)[0].color).toBe(t.accentColor);
    expect(restyleSlides([odd], t)[0].title).toBe('Apoio');
  });
  it('não troca o objeto quando a cor já é a do template', () => {
    const t = tpl('sbg-student-day');
    const first = restyleSlides(MODES.event.getDefaultSlides(), t);
    expect(restyleSlides(first, t)[0]).toBe(first[0]);
  });
});
