import { describe, expect, it } from 'vitest';
import { MODES } from './modes';
import { accessFor } from '../lib/access';
import { gridMetrics } from '../utils/gridMetrics';

describe('formato Banner do Meetup', () => {
  it('é horizontal 1200×685 e tem um slide do tipo meetup', () => {
    expect(MODES.meetup.canvasSize).toEqual({ width: 1200, height: 685 });
    const slides = MODES.meetup.getDefaultSlides();
    expect(slides).toHaveLength(1);
    expect(slides[0].type).toBe('meetup');
    expect(slides[0].showSponsors).toBe(true);
  });
  it('usa grade de 16 colunas (célula inteira de 75px)', () => {
    const g = gridMetrics('meetup', 'compact');
    expect(g.cols).toBe(16);
    expect(g.cell).toBe(75);
    expect(g.rows).toBe(9);
  });
  it('líder e core team usam; palestrante não', () => {
    expect(accessFor('leader').modes).toContain('meetup');
    expect(accessFor('core').modes).toContain('meetup');
    expect(accessFor('speaker').modes).not.toContain('meetup');
  });
});
