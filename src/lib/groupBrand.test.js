import { afterEach, describe, expect, it } from 'vitest';
import { groupBrand } from './groupBrand';
import { setCurrentGroup } from './group';

const GROUP = {
  id: 'g1', slug: 'univali', name: 'AWS SBG Univali', short_name: 'Univali', institution: 'Univali', city: 'Itajaí', domain: null,
  socials: {
    instagram: 'https://www.instagram.com/awssbgunivali/',
    linkedin: 'https://www.linkedin.com/company/awssbgunivali',
    youtube: 'https://www.youtube.com/@AWSCloudClubUnivali',
    meetup: 'https://www.meetup.com/aws-sbg-university-of-itajai-valley',
  },
  mascot: { name: 'Aurora', image: 'https://x.supabase.co/storage/v1/object/public/gallery/g1/aurora.webp' },
};

afterEach(() => setCurrentGroup(null));

describe('groupBrand', () => {
  it('monta os textos padrão a partir do grupo cadastrado', () => {
    setCurrentGroup(GROUP);
    const b = groupBrand();
    expect(b.name).toBe('AWS SBG Univali');
    expect(b.tag).toBe('#AWSSBGUnivali');
    expect(b.place).toBe('Univali · Itajaí');
    expect(b.instagram).toBe('@awssbgunivali');
    expect(b.linkedin).toBe('/company/awssbgunivali');
    expect(b.youtube).toBe('@AWSCloudClubUnivali');
    expect(b.meetup).toBe('aws-sbg-university-of-itajai-valley');
    expect(b.mascotImage).toMatch(/aurora\.webp$/);
  });

  it('sem redes nem mascote, os campos ficam vazios (nada inventado)', () => {
    setCurrentGroup({ id: 'g2', slug: 'puc', name: 'AWS SBG PUC', short_name: 'PUC Rio', socials: {}, mascot: null });
    const b = groupBrand();
    expect(b.tag).toBe('#AWSSBGPUCRio');
    expect(b.instagram).toBe('');
    expect(b.mascotImage).toBe('');
    expect(b.place).toBe('');
  });

  it('domínio próprio vira o endereço do site e da página de links', () => {
    setCurrentGroup({ ...GROUP, domain: 'univali.exemplo.org' });
    const b = groupBrand();
    expect(b.siteUrl).toBe('https://univali.exemplo.org');
    expect(b.linksUrl).toBe('https://univali.exemplo.org/links');
    expect(b.site).toBe('univali.exemplo.org');
  });
});

describe('nada de um grupo específico fixo no código', () => {
  const files = import.meta.glob(['../**/*.js', '../**/*.jsx', '!../**/*.test.js', '!../**/*.test.jsx'], { query: '?raw', import: 'default', eager: true });
  // Tira os comentários (podem citar exemplos) e olha só o que o código de fato contém
  const code = (src) => src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1');

  it.each(Object.entries(files))('%s', (_path, src) => {
    expect(code(src)).not.toMatch(/univali|itaj[aá]í|awssbgunivali|sxpkcesz/i);
  });
});
