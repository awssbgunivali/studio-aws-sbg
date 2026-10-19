import { describe, expect, it } from 'vitest';
import { slideSponsors } from './siteSponsors';

const site = [{ id: 'a', inPosts: true, url: 'https://x/a.svg', scale: 100, name: 'A', fromSite: true }, { id: 'b', inPosts: true, url: 'https://x/b.svg', scale: 120, name: 'B', fromSite: true }, { id: 'c', inPosts: false, url: 'https://x/c.svg', scale: 100, name: 'C', fromSite: true }];
const posts = site.filter((s) => s.inPosts);

describe('slideSponsors', () => {
  it('slide sem escolha e sem logos manuais usa os do site', () => {
    expect(slideSponsors({}, [], site)).toEqual(posts);
  });
  it('slide antigo com logos manuais continua só com elas', () => {
    const manual = [{ url: 'data:image/png;base64,AA', scale: 100 }];
    expect(slideSponsors({}, manual, site)).toEqual(manual);
  });
  it('ligado: site primeiro, depois as manuais, sem repetir', () => {
    const manual = [{ url: 'https://x/a.svg', scale: 100 }, { url: 'data:image/png;base64,AA', scale: 100 }];
    expect(slideSponsors({ sponsorsFromSite: true }, manual, site).map((s) => s.url)).toEqual(['https://x/b.svg', 'https://x/a.svg', 'data:image/png;base64,AA']);
  });
  it('slide de um evento: só os do evento, na ordem dele, mesmo os fora dos posts', () => {
    expect(slideSponsors({ sponsorsFromSite: true, sponsorIds: ['c', 'a', 'removido'] }, [], site).map((s) => s.id)).toEqual(['c', 'a']);
  });
  it('desligado: só as manuais', () => {
    expect(slideSponsors({ sponsorsFromSite: false }, [], site)).toEqual([]);
  });
});
