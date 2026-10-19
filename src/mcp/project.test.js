import { describe, expect, it } from 'vitest';
import { LOOKS, cleanLink, eventLongDateBR, ProjectInputError, buildProject, describeOptions, hasDesign, pickLook, pickPhoto, resolveColor, styleOf, summarizeSlides } from './project';
import { parseProjectFile } from '../state/AppStateContext';
import { setCurrentGroup } from '../lib/group';
import { beforeEach } from 'vitest';

// O grupo do token: os textos padrão (nome, hashtag, redes) e o mascote saem dele, nunca do código
const MASCOT_SRC = 'https://x.supabase.co/storage/v1/object/public/gallery/g1/mascote.webp';
beforeEach(() => setCurrentGroup({
  id: 'g1', slug: 'grupo-teste', name: 'AWS SBG Teste', short_name: 'Teste', institution: 'Faculdade Teste', city: 'Cidade', siteUrl: 'https://site.exemplo/grupo-teste',
  socials: { instagram: 'https://www.instagram.com/awssbgteste', linkedin: 'https://www.linkedin.com/company/awssbgteste' },
  mascot: { name: 'Mascote', image: MASCOT_SRC },
}));

const carousel = {
  formato: 'content',
  titulo: 'Lambda em 5 passos',
  slides: [
    { tipo: 'cover', title: 'Lambda em 5 passos', content: 'Do zero ao deploy', cor: 'laranja' },
    { tipo: 'content', title: '1. Crie a função', content: 'Escolha o runtime.', tags: '#Lambda' },
    { tipo: 'backcover', title: 'Curtiu?', content: 'Salve e compartilhe.' },
  ],
  estilo: { theme: 'sbg-light', pattern: 'strip', composition: 'band', cor: 'verde' },
  legenda: 'Bora de serverless!',
};

describe('buildProject', () => {
  it('monta o mesmo JSON que o Studio salva, e ele abre no Studio', () => {
    const { title, mode, data, avisos } = buildProject(carousel);
    expect(title).toBe('Lambda em 5 passos');
    expect(mode).toBe('content');
    expect(avisos).toEqual([]);
    expect(data).toMatchObject({ app: 'aws-posts-builder', version: 1, mode: 'content' });
    expect(data.globalSettings).toMatchObject({ theme: 'sbg-light', pattern: 'strip', composition: 'band', caption: 'Bora de serverless!', projectTitle: 'Lambda em 5 passos', freeComponents: true });

    // Ida e volta: o Studio abre o arquivo pelo mesmo parseProjectFile do app
    const opened = parseProjectFile(JSON.parse(JSON.stringify(data)));
    expect(opened.mode).toBe('content');
    expect(opened.slides.map((s) => s.type)).toEqual(['cover', 'content', 'backcover']);
    expect(opened.slides[1]).toMatchObject({ title: '1. Crie a função', content: 'Escolha o runtime.', tags: '#Lambda' });
    expect(opened.globalSettings.theme).toBe('sbg-light');
  });

  it('cor do slide vence a cor padrão do estilo; nomes do kit viram hexadecimal', () => {
    const { data } = buildProject(carousel);
    expect(data.slides.map((s) => s.color)).toEqual(['#FF9900', '#00E582', '#00E582']);
    expect(resolveColor('#ad5cff')).toBe('#AD5CFF');
    expect(resolveColor('rosa-choque')).toBe('');
  });

  it('campos e estilos desconhecidos viram aviso, sem quebrar', () => {
    const { data, avisos } = buildProject({ formato: 'event', slides: [{ tipo: 'cover', title: 'Meetup', foo: 'x', cor: 'xyz' }], estilo: { theme: 'neon' } });
    expect(data.globalSettings.theme).toBe('sbg-dark');
    expect(avisos.join(' ')).toMatch(/foo/);
    expect(avisos.join(' ')).toMatch(/neon/);
    expect(avisos.join(' ')).toMatch(/xyz/);
  });

  it('recusa o que não dá para montar, com mensagem para o Claude corrigir', () => {
    expect(() => buildProject({ formato: 'folheto', slides: [{ tipo: 'cover' }] })).toThrow(ProjectInputError);
    expect(() => buildProject({ formato: 'content', slides: [] })).toThrow(/pelo menos 1/);
    expect(() => buildProject({ formato: 'content', slides: [{ tipo: 'speaker' }] })).toThrow(/speaker/);
    expect(() => buildProject({ formato: 'content', slides: Array.from({ length: 11 }, () => ({ tipo: 'content' })) })).toThrow(/10/);
  });
});

describe('estilo da última vez', () => {
  it('styleOf devolve um estilo que buildProject aceita de volta', () => {
    const first = buildProject(carousel).data;
    const { cores_dos_slides: colors, ...style } = styleOf(first);
    expect(colors).toEqual(['#FF9900', '#00E582', '#00E582']);
    const again = buildProject({ formato: 'content', slides: carousel.slides.map((s, i) => ({ ...s, cor: colors[i] })), estilo: style });
    expect(again.avisos).toEqual([]);
    expect(styleOf(again.data)).toEqual(styleOf(first));
  });

  it('summarizeSlides traz tipo, cor e textos (sem imagens)', () => {
    const summary = summarizeSlides(buildProject(carousel).data);
    expect(summary[0]).toMatchObject({ tipo: 'cover', cor: '#FF9900', title: 'Lambda em 5 passos', content: 'Do zero ao deploy', tags: '#AWS #AWSSBGTeste' });
    expect(summary[0].elementos).toBeUndefined();
  });
});

describe('describeOptions', () => {
  it('lista formatos, campos e estilos válidos', () => {
    const o = describeOptions();
    expect(Object.keys(o.formatos)).toEqual(['event', 'content', 'club', 'waiting', 'presentation', 'meetup', 'certificate']);
    expect(o.formatos.presentation.tipos_de_slide.find((t) => t.tipo === 'deck-code').campos).toHaveProperty('code');
    expect(o.formatos.club.tipos_de_slide[0].campos).toHaveProperty('instagram');
    expect(o.formatos.certificate.logo.badge).toHaveProperty('mascot');
    expect(o.formatos.event.tipos_de_slide.find((t) => t.tipo === 'speaker').campos).toHaveProperty('speakerName');
    expect(o.estilo.theme).toHaveProperty('sbg-dark');
    expect(o.estilo.pattern).toHaveProperty('stairs');
  });
});

describe('visuais prontos', () => {
  it('todo visual usa só opções que existem no Studio (nenhum vira aviso)', () => {
    for (const visual of Object.keys(LOOKS)) {
      const { avisos, data } = buildProject({ formato: 'content', visual, slides: [{ tipo: 'cover', title: 'Capa' }, { tipo: 'content', title: 'Tópico' }] });
      expect(avisos, visual).toEqual([]);
      expect(data.globalSettings.theme, visual).toBe(LOOKS[visual].estilo.theme);
    }
  });

  it('a paleta do visual se alterna entre os slides; cor do slide e estilo vencem', () => {
    const { data } = buildProject({ formato: 'content', visual: 'neon-verde', slides: [{ tipo: 'cover' }, { tipo: 'content' }, { tipo: 'content', cor: 'magenta' }, { tipo: 'content' }, { tipo: 'backcover' }] });
    expect(data.slides.map((s) => s.color)).toEqual(['#00E582', '#42B4FF', '#FF57E9', '#FF9900', '#00E582']);
    expect(data.globalSettings).toMatchObject({ pattern: 'constellation', composition: 'band', gridLines: 'dots' });
    const custom = buildProject({ formato: 'content', visual: 'papel', estilo: { pattern: 'none' }, cores: ['laranja'], slides: [{ tipo: 'cover' }] });
    expect(custom.data.globalSettings).toMatchObject({ theme: 'sbg-light', pattern: 'none' });
    expect(custom.data.slides[0].color).toBe('#FF9900');
  });

  it('pickLook evita os visuais dos últimos materiais', () => {
    const recent = Object.keys(LOOKS).filter((k) => k !== 'aurora').map((k) => LOOKS[k].estilo);
    expect(pickLook(recent, () => 0.99)).toBe('aurora');
    expect(Object.keys(LOOKS)).toContain(pickLook([], () => 0.5));
  });

  it('hasDesign: só texto e cores por slide não contam como escolha de design', () => {
    expect(hasDesign({ slides: [{ tipo: 'cover', cor: 'roxo' }] })).toBe(false);
    expect(hasDesign({ visual: 'papel' })).toBe(true);
    expect(hasDesign({ estilo: { theme: 'sbg-light' } })).toBe(true);
    expect(hasDesign({ estilo: { cor: 'roxo' } })).toBe(false);
  });
});

describe('fotos', () => {
  const G = 'https://x.supabase.co/storage/v1/object/public/';
  it('foto da galeria com posição, tamanho e filtro; abre no Studio', () => {
    const { data, avisos } = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'Capa', foto: `${G}gallery/a.jpg`, foto_posicao: 'right', foto_tamanho: 'half', foto_filtro: 'mono' }] }, { photoPrefixes: [G] });
    expect(avisos).toEqual([]);
    expect(data.slides[0]).toMatchObject({ photo: `${G}gallery/a.jpg`, photoLayout: 'right', photoSize: 'half', photoFilter: 'mono' });
    expect(parseProjectFile(data).slides[0].photo).toBe(`${G}gallery/a.jpg`);
    expect(summarizeSlides(data)[0]).toMatchObject({ foto: `${G}gallery/a.jpg`, foto_posicao: 'right' });
  });

  it('foto de fora da galeria ou opção inválida vira aviso', () => {
    const { data, avisos } = buildProject({ formato: 'content', slides: [{ tipo: 'cover', foto: 'https://outro.site/x.jpg' }, { tipo: 'content', foto: `${G}gallery/b.jpg`, foto_posicao: 'meio' }] }, { photoPrefixes: [G] });
    expect(data.slides[0].photo).toBeFalsy();
    expect(data.slides[1].photoLayout).toBe('full');
    expect(avisos.join(' ')).toMatch(/listar_fotos/);
    expect(avisos.join(' ')).toMatch(/meio/);
  });
});

describe('elementos', () => {
  const rect = (e) => ({ x: e.x, y: e.y, w: e.w, h: e.h });
  const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

  it('encaixa os elementos nas faixas de cima/baixo, sem sobrepor contador, hashtags e deslize', () => {
    const { data, avisos } = buildProject({
      formato: 'content',
      slides: [{
        tipo: 'content',
        title: 'Buckets',
        elementos: [
          { tipo: 'icone', icone: 'key', cor: 'verde', posicao: 'topo-direita' },
          { tipo: 'selo', texto: 'NOVO', posicao: 'topo-esquerda', cor: 'magenta' },
          { tipo: 'seta', direcao: 'right', posicao: 'base-direita' },
        ],
      }],
    });
    expect(avisos).toEqual([]);
    const els = data.slides[0].elements;
    // Nenhum par se sobrepõe, e tudo fica nas 2 primeiras ou nas 2 últimas linhas úteis (onde o texto desvia)
    for (let a = 0; a < els.length; a++) for (let b = a + 1; b < els.length; b++) expect(overlap(rect(els[a]), rect(els[b])), `${els[a].kind} x ${els[b].kind}`).toBe(false);
    const rows = 15; // post 1080x1350, grade compacta (12 colunas de 90px)
    for (const e of els) expect(e.y + e.h <= 3 || e.y >= rows - 3, e.kind).toBe(true);
    expect(els.find((e) => e.kind === 'icon')).toMatchObject({ icon: 'key', color: 'mint', reserve: true });
    expect(els.find((e) => e.kind === 'badge')).toMatchObject({ text: 'NOVO', color: 'magenta', x: 1, y: 1 });
    // E abre no Studio
    expect(parseProjectFile(data).slides[0].elements).toHaveLength(els.length);
  });

  it('ocultar tira os componentes padrão; mascote, qr, data e bloco', () => {
    const { data, avisos } = buildProject({
      formato: 'event',
      slides: [{ tipo: 'backcover', ocultar: ['hashtags', 'deslize'], elementos: [{ tipo: 'mascote', posicao: 'base-esquerda' }, { tipo: 'qr', url: 'https://meetup.com/x', posicao: 'base-direita' }, { tipo: 'data', texto: '20 OUT · 19h', icone: 'clock', posicao: 'topo-esquerda' }, { tipo: 'bloco', tamanho: 'g', posicao: 'topo-direita', estilo: 'outline' }] }],
    });
    expect(avisos).toEqual([]);
    const kinds = data.slides[0].elements.map((e) => e.kind);
    expect(kinds).not.toContain('tags');
    expect(kinds).not.toContain('swipe');
    // O mascote pedido vai para o lugar dele no layout (a chamada final tem esse lugar), não vira adesivo
    expect(kinds).toEqual(['qr', 'chip', 'shape']);
    expect(data.slides[0].mascotUrl).toBe(MASCOT_SRC);
  });

  it('pedido inválido ou sem espaço vira aviso, sem quebrar', () => {
    const { data, avisos } = buildProject({
      formato: 'content',
      slides: [{ tipo: 'cover', elementos: [{ tipo: 'icone', icone: 'unicornio' }, { tipo: 'foguete' }, { tipo: 'selo' }, { tipo: 'qr', url: 'javascript:x' }, { tipo: 'bloco', cor: 'dourado' }] }],
    });
    // Nada do pedido entrou; só o mascote, que é obrigatório
    expect(data.slides[0].elements.map((e) => e.kind)).toEqual(['tags', 'image']);
    expect(avisos.join(' ')).toMatch(/unicornio/);
    expect(avisos.join(' ')).toMatch(/foguete/);
    expect(avisos.join(' ')).toMatch(/máximo 4/);
    const full = buildProject({ formato: 'content', slides: [{ tipo: 'cover', elementos: Array.from({ length: 4 }, () => ({ tipo: 'selo', texto: 'VAGAS LIMITADAS!', posicao: 'topo-esquerda' })) }] });
    expect(full.avisos.join(' ')).toMatch(/sem espaço/);
  });
});

describe('cara do grupo (automático)', () => {
  const kinds = (slide) => (slide.elements ?? []).map((e) => (e.kind === 'image' && e.src === MASCOT_SRC ? 'mascote' : e.kind));

  it('sem pedido de design: ícone do kit na célula do título (não solto) e mascote no lugar dele na chamada final', () => {
    const { data, automaticos } = buildProject({ formato: 'event', slides: [{ tipo: 'cover', title: 'x' }, { tipo: 'speaker' }, { tipo: 'agenda' }, { tipo: 'sponsors' }, { tipo: 'backcover' }] });
    expect(data.slides.flatMap((sl) => sl.elements).some((e) => e.kind === 'icon')).toBe(false);
    expect(data.slides[2].badgeIcon).toBe('clock');
    expect(data.slides[3].badgeIcon).toBe('teams');
    expect(data.slides[0].badgeIcon).toBeUndefined(); // capa não tem célula de título
    expect(data.slides[4].mascotUrl).toBe(MASCOT_SRC);
    expect(data.slides.flatMap(kinds)).not.toContain('mascote');
    expect(automaticos.join(' ')).toMatch(/mascote \(no lugar dele/);
  });

  it('os tópicos alternam ícones; icone_titulo do Claude vence; ícone solto pedido vem em célula', () => {
    const { data } = buildProject({ formato: 'content', slides: [{ tipo: 'content', title: 'a' }, { tipo: 'content', title: 'b', icone_titulo: 'trophy' }, { tipo: 'content', title: 'c', elementos: [{ tipo: 'icone', icone: 'key', posicao: 'topo-esquerda' }] }] });
    expect(data.slides[0].badgeIcon).toBe('key');
    expect(data.slides[1].badgeIcon).toBe('trophy');
    expect(data.slides[2].badgeIcon).toBe('ladder');
    expect(data.slides[2].elements.find((e) => e.kind === 'icon')).toMatchObject({ icon: 'key', boxed: true });
  });

  it('o mascote entra uma vez só; sem lugar no layout vira elemento 2x2; decoracao false tira só os ícones', () => {
    const own = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'x', elementos: [{ tipo: 'mascote', posicao: 'topo-direita' }] }, { tipo: 'backcover' }] });
    expect(own.data.slides.flatMap(kinds).filter((k) => k === 'mascote')).toHaveLength(1);
    expect(own.data.slides[1].mascotUrl).toBe('');
    const noSlot = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'x' }, { tipo: 'content', title: 'y' }] });
    expect(noSlot.data.slides[1].elements.find((e) => e.src === MASCOT_SRC)).toMatchObject({ w: 2, h: 2 });
    const plain = buildProject({ formato: 'content', decoracao: false, slides: [{ tipo: 'cover', title: 'x' }, { tipo: 'content', title: 'y' }, { tipo: 'backcover' }] });
    expect(plain.data.slides[1].badgeIcon).toBeUndefined();
    expect(plain.data.slides[2].mascotUrl).toBe(MASCOT_SRC);
  });

  it('logo e fundo degradê da marca', () => {
    const B = 'https://x.supabase.co/storage/v1/object/public/';
    const { data, avisos } = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'Capa', foto: 'fundo-3', elementos: [{ tipo: 'logo', variante: 'builder-center', posicao: 'topo-esquerda' }] }] }, { photoPrefixes: [B], brandBase: `${B}brand/` });
    expect(avisos).toEqual([]);
    expect(data.slides[0].photo).toBe(`${B}brand/fundos/endcard-3.jpg`);
    expect(data.slides[0].elements.find((e) => e.kind === 'image' && e.src.includes('logos/'))).toMatchObject({ src: `${B}brand/logos/builder-center-preta.png`, invert: true, w: 2, h: 1 });
  });

  it('pickPhoto escolhe pela legenda; sem legenda parecida, uma das recentes', () => {
    const photos = [{ url: 'a', legenda: 'OPA 2026 - Campus Itajai' }, { url: 'b', legenda: 'Meetup #02 - O Futuro do Desenvolvimento' }, { url: 'c', legenda: 'Tabling AWS - Bloco B6' }];
    expect(pickPhoto(photos, ['Meetup de outubro', 'O futuro do desenvolvimento com IA']).url).toBe('b');
    expect(['a', 'b', 'c']).toContain(pickPhoto(photos, ['Lambda'], () => 0.4).url);
    expect(pickPhoto([], ['x'])).toBeNull();
    // Conteúdo: sem legenda parecida, sem foto (uma foto sem relação com o tema é pior)
    expect(pickPhoto(photos, ['DynamoDB'], () => 0.4, { fallback: false })).toBeNull();
    expect(pickPhoto(photos, ['Meetup de outubro'], () => 0.4, { fallback: false }).url).toBe('b');
  });
});

describe('evento do site', () => {
  it('link do QR sem rastreamento; data sempre no horário de Brasília', () => {
    expect(cleanLink('https://www.meetup.com/g/events/316867976/?utm_medium=referral&utm_source=link&member_id=475415660')).toBe('https://www.meetup.com/g/events/316867976/');
    expect(cleanLink('https://x.com/a?id=3&utm_campaign=y')).toBe('https://x.com/a?id=3');
    expect(cleanLink('javascript:alert(1)')).toBe('');
    expect(eventLongDateBR('2026-10-14T22:00:00+00:00')).toBe('QUA, 14 DE OUTUBRO • 19:00');
    expect(eventLongDateBR('2026-08-31T00:00:00+00:00')).toBe('SEG, 31 DE AGOSTO');
    expect(eventLongDateBR('2026-10-15T03:00:00Z')).toBe('QUI, 15 DE OUTUBRO');
  });
});

describe('todos os formatos (achados da bateria de casos de uso)', () => {
  const G = 'https://x.supabase.co/storage/v1/object/public/';
  const opts = { photoPrefixes: [G], brandBase: `${G}brand/` };

  it('texto de exemplo do Studio não vaza quando o Claude não manda o campo', () => {
    const { data, avisos } = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'Do zero ao deploy' }, { tipo: 'content', title: 'Passo 1' }] });
    expect(data.slides[0].content).toBe('');
    expect(data.slides[1].content).toBe('');
    expect(avisos).toEqual([]);
    const deck = buildProject({ formato: 'presentation', slides: [{ tipo: 'deck-title', title: 'Bedrock' }, { tipo: 'deck-bullets' }] }, { profile: { id: 'u', name: 'Ana Souza' } });
    expect(deck.data.slides[0]).toMatchObject({ content: '', speakerName: 'Ana Souza', speakerRole: '' });
    expect(deck.avisos.join(' ')).toMatch(/Slide 2 .*sem título/);
  });

  it('bons padrões continuam (chamada final, dados do clube, texto do certificado)', () => {
    expect(buildProject({ formato: 'content', slides: [{ tipo: 'backcover' }] }).data.slides[0].title).toBe('Gostou deste conteúdo?');
    expect(buildProject({ formato: 'club', slides: [{ tipo: 'club' }] }).data.slides[0].instagram).toBe('@awssbgteste');
  });

  it('campos de cada formato: código, comparação, tópicos numerados, redes do clube', () => {
    const { data, avisos } = buildProject({ formato: 'presentation', slides: [
      { tipo: 'deck-code', title: 'Lambda', code: 'print(1)', language: 'Python' },
      { tipo: 'deck-compare', title: 'A × B', leftItems: 'a', rightItems: 'b' },
      { tipo: 'deck-bullets', title: 'Agenda', items: 'Um\nDois', numbered: true },
    ] });
    expect(avisos).toEqual([]);
    expect(data.slides[0]).toMatchObject({ code: 'print(1)', language: 'Python' });
    expect(data.slides[2].numbered).toBe(true);
    expect(buildProject({ formato: 'club', slides: [{ tipo: 'club', instagram: '@novo' }] }).data.slides[0].instagram).toBe('@novo');
  });

  it('"imagem" vai para dentro do conteúdo (deck-image e tópico); em outro tipo, vira aviso', () => {
    const ok = buildProject({ formato: 'presentation', slides: [{ tipo: 'deck-image', title: 'Arquitetura', imagem: `${G}gallery/a.webp` }] }, opts);
    expect(ok.data.slides[0].imageUrl).toBe(`${G}gallery/a.webp`);
    const bad = buildProject({ formato: 'presentation', slides: [{ tipo: 'deck-quote', title: 'x', imagem: `${G}gallery/a.webp` }] }, opts);
    expect(bad.avisos.join(' ')).toMatch(/só vale/);
  });

  it('o mascote entra em todo formato, no lugar de cada um', () => {
    expect(buildProject({ formato: 'club', slides: [{ tipo: 'club' }] }).data.slides[0].mascotUrl).toBe(MASCOT_SRC);
    expect(buildProject({ formato: 'waiting', slides: [{ tipo: 'waiting', title: 'x' }] }).data.slides[0].mascotUrl).toBe(MASCOT_SRC);
    expect(buildProject({ formato: 'certificate', slides: [{ tipo: 'certificate' }] }).data.slides[0].badge).toBe('mascot');
    expect(buildProject({ formato: 'certificate', slides: [{ tipo: 'certificate', badge: 'aws' }] }).data.slides[0].badge).toBe('both');
    const deck = buildProject({ formato: 'presentation', slides: [{ tipo: 'deck-title', title: 'x' }, { tipo: 'deck-end' }] }).data;
    expect(deck.slides[1].mascotUrl).toBe(MASCOT_SRC);
    // Banner do Meetup: no fim da linha de data e local (sem tirar linha do conteúdo) e sem hashtags
    const meetup = buildProject({ formato: 'meetup', slides: [{ tipo: 'meetup', title: 'x' }] }).data.slides[0];
    expect(meetup.mascotUrl).toBe(MASCOT_SRC);
    expect(meetup.elements.some((e) => e.kind === 'tags' || e.src === MASCOT_SRC)).toBe(false);
  });

  it('certificado: assinatura do líder (se vazia) e evento com a data longa em Brasília', () => {
    const event = { id: 'e', title: 'Meetup #05', date: '2026-10-14T22:00:00Z', location: 'Auditório D1', speakers: [] };
    const { data, automaticos } = buildProject({ formato: 'certificate', slides: [{ tipo: 'certificate' }] }, { event, leaderName: 'Lia Líder' });
    expect(data.slides[0]).toMatchObject({ title: 'Meetup #05', date: '14 de outubro de 2026', location: 'Auditório D1', signer1Name: 'Lia Líder' });
    expect(automaticos.join(' ')).not.toMatch(/palestrantes com foto/);
    const own = buildProject({ formato: 'certificate', slides: [{ tipo: 'certificate', signer1Name: 'Outra Pessoa' }] }, { leaderName: 'Lia Líder' });
    expect(own.data.slides[0].signer1Name).toBe('Outra Pessoa');
  });
});

describe('layout (segunda bateria de casos de uso)', () => {
  it('o título da capa cabe na área de texto quando a foto ocupa um lado', async () => {
    const { fitTitleToWidth } = await import('../components/canvas/grid/gridBodies');
    // Capa com foto à direita (metade): 5 colunas de 90px para o texto; "Serverless" (10 letras) tem de caber
    const size = fitTitleToWidth('Serverless na prática', 85, 5, 90);
    expect(size * 0.62 * 10).toBeLessThanOrEqual(5 * 90 - 2 * 30);
    expect(fitTitleToWidth('Curto', 85, 10, 90)).toBe(85); // com espaço, não mexe
  });

  it('mascote automático com presença na chamada final (3 células)', () => {
    const { data } = buildProject({ formato: 'content', slides: [{ tipo: 'cover', title: 'x' }, { tipo: 'backcover' }] });
    expect(data.slides[1]).toMatchObject({ mascotUrl: MASCOT_SRC, mascotScale: 150 });
  });
});

describe('grupos diferentes, textos diferentes (nada fixo no código)', () => {
  it('o carrossel usa o nome, a hashtag e o local do grupo do token', () => {
    setCurrentGroup({ id: 'g2', slug: 'outro', name: 'AWS SBG Outro', short_name: 'Outro', institution: 'Universidade Outra', city: 'Floripa', mascot: null, socials: {} });
    const { data } = buildProject({ formato: 'event', slides: [{ tipo: 'cover', title: 'Meetup' }] });
    const cover = data.slides[0];
    expect(cover.tags).toContain('#AWSSBGOutro');
    expect(cover.location).toBe('Universidade Outra · Floripa');
    expect(JSON.stringify(data)).not.toMatch(/univali/i);
  });

  it('grupo sem mascote: não coloca mascote e avisa quando pedem', () => {
    setCurrentGroup({ id: 'g2', slug: 'outro', name: 'AWS SBG Outro', short_name: 'Outro', mascot: null, socials: {} });
    const { data, avisos } = buildProject({ formato: 'event', slides: [{ tipo: 'backcover', mascote: true }] });
    expect(data.slides[0].mascotUrl).toBe('');
    expect(avisos.join(' ')).toMatch(/mascote cadastrado/);
  });
});
