import { describe, expect, it } from 'vitest';
import { brToIso, validTime } from './DateTimeField';

describe('data e hora no formato brasileiro', () => {
  it('DD/MM/AAAA vira AAAA-MM-DD', () => {
    expect(brToIso('05/12/2026')).toBe('2026-12-05');
  });
  it('recusa data incompleta ou que não existe', () => {
    expect(brToIso('05/12/26')).toBeNull();
    expect(brToIso('31/02/2026')).toBeNull();
    expect(brToIso('12/31/2026')).toBeNull();
  });
  it('hora em 24h', () => {
    expect(validTime('19:30')).toBe(true);
    expect(validTime('24:00')).toBe(false);
    expect(validTime('7:30')).toBe(false);
  });
});
