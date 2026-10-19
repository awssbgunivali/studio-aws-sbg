// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { createMcpHandler, hashToken } from './server/server.js';
import * as project from './project';

const ME = '11111111-1111-4111-8111-111111111111';
const OTHER = '22222222-2222-4222-8222-222222222222';
const P1 = '33333333-3333-4333-8333-333333333333';
const EV = '55555555-5555-4555-8555-555555555555';
const GROUP = '66666666-6666-4666-8666-666666666666';

/** Repositório falso: tokens, perfis e projetos em memória */
function fakeRepo({ role = 'core' } = {}) {
  const state = { tokens: [], profiles: [{ id: ME, full_name: 'Henrique', role }, { id: OTHER, full_name: 'Ana', role: 'speaker' }], projects: [], touched: 0, seenGroups: [], scoped: [] };
  return {
    state,
    async findToken(hash) { return state.tokens.find((t) => t.token_hash === hash) ?? null; },
    async touchToken() { state.touched += 1; },
    // O cargo vem de group_members (por grupo); aqui, do perfil falso. forGroup devolve o repositório preso ao grupo
    async getMember(group, id) { state.seenGroups.push(group); return state.profiles.find((p) => p.id === id) ?? null; },
    forGroup(group) { state.scoped.push(group); return this; },
    async getGroup() { return { id: 'g1', slug: 'grupo-teste', name: 'AWS SBG Teste', short_name: 'Teste', socials: {}, mascot: { name: 'Mascote', image: 'https://x.supabase.co/storage/v1/object/public/gallery/g1/mascote.webp' } }; },
    async insertProject(row) {
      const saved = { id: `44444444-4444-4444-8444-${String(state.projects.length).padStart(12, '0')}`, updated_at: '2026-10-11T12:00:00Z', deleted_at: null, ...row };
      state.projects.push(saved);
      return saved;
    },
    async listProjects({ userId, staff, mode, limit }) {
      return state.projects
        .filter((p) => !p.deleted_at && (p.owner_id === userId || (staff && p.mode !== 'presentation')) && (!mode || p.mode === mode))
        .slice(0, limit)
        .map((p) => ({ ...p, settings: p.data.globalSettings }));
    },
    async getProject(id) { return state.projects.find((p) => p.id === id) ?? null; },
    async listFolders() { return []; },
    async listPhotos({ search }) { return [{ id: 'f1', storage_path: 'eventos/meetup.jpg', caption: 'Meetup de setembro', taken_at: '2026-09-20' }].filter((p) => !search || p.caption.toLowerCase().includes(search.toLowerCase())); },
    async listEvents() { return [{ id: EV, title: 'Meetup Out', date: '2099-10-20T22:00:00Z', location: 'Univali', speakers: [{ name: 'Ana', role: 'Dev', topic: 'IA' }], agenda: '19:00 - Abertura', meetup_url: 'https://meetup.com/sbg/1', sponsor_ids: ['s1', 's2'] }]; },
    async getEvent(id) {
      if (id !== EV) return null;
      return {
        id: EV, title: 'Meetup #05 - IA na prática', description: 'Palestras sobre IA generativa e carreira.', date: '2099-10-20T22:00:00Z', location: 'Auditório D1',
        meetup_url: 'https://meetup.com/sbg/1', sponsor_ids: ['s1', 's2'], agenda: '19:00 - Abertura\n19:30 - Palestras',
        speakers: [{ name: 'Ana Souza', role: 'Dev na AWS', topic: 'Agentes com Bedrock', photo: 'https://x.supabase.co/storage/v1/object/public/speakers/ana.webp', linkedin: 'https://www.linkedin.com/in/ana/' }, { name: 'Bruno Lima', role: 'SRE', topic: 'Observabilidade' }],
      };
    },
  };
}

let repo;
let handler;
const TOKEN = 'tok_teste_123';

beforeEach(async () => {
  repo = fakeRepo();
  repo.state.tokens.push({ id: 't1', user_id: ME, group_id: GROUP, token_hash: await hashToken(TOKEN), revoked_at: null });
  handler = createMcpHandler({ repo, project, studioUrl: 'https://studio.exemplo/', supabaseUrl: 'https://x.supabase.co' });
});

const call = async (body, { token = TOKEN, via = 'header' } = {}) => {
  const url = via === 'query' && token ? `https://x/studio-mcp?token=${token}` : 'https://x/studio-mcp';
  const headers = { 'Content-Type': 'application/json', ...(via === 'header' && token ? { Authorization: `Bearer ${token}` } : {}) };
  const res = await handler(new Request(url, { method: 'POST', headers, body: JSON.stringify(body) }));
  return { status: res.status, body: res.status === 202 ? null : await res.json() };
};
const tool = async (name, args = {}, opts) => {
  const { body } = await call({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }, opts);
  const result = body.result;
  return { isError: Boolean(result.isError), text: result.content[0].text, data: (() => { try { return JSON.parse(result.content[0].text); } catch { return null; } })() };
};

describe('protocolo', () => {
  it('initialize devolve a versão pedida, as ferramentas e as instruções', async () => {
    const { body } = await call({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
    expect(body.result.protocolVersion).toBe('2025-06-18');
    expect(body.result.capabilities.tools).toBeDefined();
    expect(body.result.instructions).toMatch(/criar_material/);
  });

  it('notificação responde 202 sem corpo; tools/list lista as 18 ferramentas', async () => {
    expect((await call({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
    const { body } = await call({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    expect(body.result.tools.map((t) => t.name)).toEqual(['listar_opcoes', 'listar_eventos', 'listar_fotos', 'materiais_recentes', 'ler_material', 'criar_material', 'listar_projetos', 'criar_projeto', 'renomear_projeto', 'mover_material', 'listar_equipe', 'listar_tarefas', 'criar_tarefa', 'atualizar_tarefa', 'comentar_tarefa', 'listar_links', 'criar_link', 'atualizar_link']);
  });

  it('lote de mensagens responde em lote; método desconhecido dá erro JSON-RPC', async () => {
    const { body } = await call([{ jsonrpc: '2.0', id: 1, method: 'ping' }, { jsonrpc: '2.0', id: 2, method: 'xyz' }]);
    expect(body[0].result).toEqual({});
    expect(body[1].error.code).toBe(-32601);
  });

  it('GET não abre stream (405)', async () => {
    const res = await handler(new Request('https://x/studio-mcp', { method: 'GET' }));
    expect(res.status).toBe(405);
  });
});

describe('autenticação', () => {
  it('sem token, token errado ou revogado: 401', async () => {
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' }, { token: '' })).status).toBe(401);
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' }, { token: 'errado' })).status).toBe(401);
    repo.state.tokens[0].revoked_at = '2026-10-11T00:00:00Z';
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);
  });

  it('aceita o token na URL (conector do claude.ai) e marca o uso', async () => {
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' }, { via: 'query' })).status).toBe(200);
    expect(repo.state.touched).toBe(1);
  });

  it('o cargo é conferido no grupo do token e o repositório fica preso a esse grupo', async () => {
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(200);
    expect(repo.state.seenGroups).toEqual([GROUP]);
    expect(repo.state.scoped).toEqual([GROUP]);
  });

  it('quem perdeu o cargo do Studio perde o acesso', async () => {
    repo.state.profiles[0].role = 'member';
    expect((await call({ jsonrpc: '2.0', id: 1, method: 'ping' })).status).toBe(401);
  });
});

describe('ferramentas', () => {
  const carousel = { formato: 'content', slides: [{ tipo: 'cover', title: 'EC2 vs Lambda', cor: 'azul' }, { tipo: 'content', title: 'EC2' }, { tipo: 'backcover' }], estilo: { pattern: 'corners' } };

  it('criar_material salva como a pessoa (rascunho) e devolve o link do Studio', async () => {
    const r = await tool('criar_material', carousel);
    expect(r.isError).toBe(false);
    expect(r.data).toMatchObject({ criado: true, formato: 'content', slides: 3, titulo: 'EC2 vs Lambda' });
    expect(r.data.link).toBe(`https://studio.exemplo/?projeto=${r.data.id}&grupo=${GROUP}`);
    const saved = repo.state.projects[0];
    expect(saved).toMatchObject({ owner_id: ME, updated_by: ME, mode: 'content', title: 'EC2 vs Lambda' });
    expect(saved.data.globalSettings.pattern).toBe('corners');
  });

  it('erro de entrada volta como erro da ferramenta (o Claude corrige e tenta de novo)', async () => {
    const r = await tool('criar_material', { formato: 'content', slides: [{ tipo: 'agenda' }] });
    expect(r.isError).toBe(true);
    expect(r.text).toMatch(/agenda/);
    expect(repo.state.projects).toHaveLength(0);
  });

  it('palestrante não cria carrossel', async () => {
    repo.state.profiles[0].role = 'speaker';
    const r = await tool('criar_material', carousel);
    expect(r.isError).toBe(true);
    expect(repo.state.projects).toHaveLength(0);
  });

  it('materiais_recentes e ler_material devolvem o estilo para repetir "igual da última vez"', async () => {
    const created = (await tool('criar_material', carousel)).data;
    const list = (await tool('materiais_recentes')).data;
    expect(list[0]).toMatchObject({ id: created.id, meu: true, estilo: { pattern: 'corners' } });
    const read = (await tool('ler_material', { id: created.id })).data;
    expect(read.estilo.cores_dos_slides[0]).toBe('#42B4FF');
    expect(read.slides[0]).toMatchObject({ tipo: 'cover', title: 'EC2 vs Lambda' });
  });

  it('ler_material respeita quem pode ver (apresentação de outra pessoa não)', async () => {
    repo.state.projects.push({ id: P1, owner_id: OTHER, mode: 'presentation', title: 'Palestra', deleted_at: null, data: { mode: 'presentation', slides: [], globalSettings: {} } });
    expect((await tool('ler_material', { id: P1 })).isError).toBe(true);
    expect((await tool('ler_material', { id: 'nao-e-uuid' })).isError).toBe(true);
  });

  it('listar_eventos e listar_opcoes', async () => {
    const events = (await tool('listar_eventos')).data;
    expect(events[0]).toMatchObject({ titulo: 'Meetup Out', palestrantes: [{ nome: 'Ana', cargo: 'Dev', tema: 'IA' }], programacao: '19:00 - Abertura' });
    expect((await tool('listar_opcoes')).data.formatos.content.nome).toBe('Conteúdo');
  });

  it('sem escolha de design, sorteia um visual (diferente dos últimos); com visual, usa o pedido', async () => {
    const r = await tool('criar_material', { ...carousel, estilo: undefined });
    expect(Object.keys(project.LOOKS)).toContain(r.data.visual);
    expect(r.data.origem_do_visual).toMatch(/sorteado/);
    const chosen = await tool('criar_material', { ...carousel, estilo: undefined, visual: 'papel' });
    expect(chosen.data).toMatchObject({ visual: 'papel', origem_do_visual: 'escolhido no pedido' });
    expect(repo.state.projects[1].data.globalSettings.theme).toBe('sbg-light');
  });

  it('igual_ultimo copia estilo e cores do último material do mesmo formato', async () => {
    await tool('criar_material', { ...carousel, estilo: undefined, visual: 'candy' });
    const again = await tool('criar_material', { formato: 'content', visual: 'igual_ultimo', slides: [{ tipo: 'cover', title: 'Outro' }, { tipo: 'backcover' }] });
    expect(again.data.origem_do_visual).toMatch(/igual ao último/);
    const [first, second] = repo.state.projects;
    expect(second.data.globalSettings).toMatchObject({ theme: first.data.globalSettings.theme, pattern: first.data.globalSettings.pattern, composition: first.data.globalSettings.composition });
    expect(second.data.slides.map((s) => s.color)).toEqual(first.data.slides.slice(0, 2).map((s) => s.color));
  });

  it('listar_fotos devolve a URL pública da galeria, que criar_material aceita', async () => {
    const [photo] = (await tool('listar_fotos', { busca: 'meetup' })).data;
    expect(photo).toMatchObject({ url: 'https://x.supabase.co/storage/v1/object/public/gallery/eventos/meetup.jpg', legenda: 'Meetup de setembro' });
    const r = await tool('criar_material', { ...carousel, slides: [{ tipo: 'cover', title: 'Com foto', foto: photo.url, foto_posicao: 'right' }] });
    expect(r.data.avisos).toEqual([]);
    expect(repo.state.projects.at(-1).data.slides[0]).toMatchObject({ photo: photo.url, photoLayout: 'right' });
  });

  it('sem foto no pedido, põe na capa uma foto real da galeria ligada ao tema (e conta em automaticos)', async () => {
    const r = await tool('criar_material', { formato: 'event', slides: [{ tipo: 'cover', title: 'Meetup de outubro' }, { tipo: 'backcover' }] });
    expect(r.data.automaticos.join(' ')).toMatch(/foto da galeria "Meetup de setembro"/);
    expect(r.data.automaticos.join(' ')).toMatch(/mascote/);
    expect(repo.state.projects.at(-1).data.slides[0]).toMatchObject({ photo: 'https://x.supabase.co/storage/v1/object/public/gallery/eventos/meetup.jpg', photoLayout: 'right' });
    const none = await tool('criar_material', { formato: 'event', decoracao: false, slides: [{ tipo: 'cover', title: 'Sem foto' }] });
    expect(none.data.automaticos.join(' ')).not.toMatch(/foto da galeria/);
    expect(repo.state.projects.at(-1).data.slides[0].photo).toBeFalsy();
  });

  it('carrossel de Evento usa os dados do site: data em Brasília, palestrantes com foto e LinkedIn, apoiadores, programação e QR', async () => {
    const r = await tool('criar_material', { formato: 'event', evento_id: EV, slides: [
      { tipo: 'cover', title: 'Bora pro meetup!', content: 'A noite mais nerd do mês.' },
      { tipo: 'speaker' }, { tipo: 'agenda' }, { tipo: 'sponsors' }, { tipo: 'backcover', title: 'Garanta sua vaga!' },
    ] });
    expect(r.isError).toBe(false);
    const { slides } = repo.state.projects.at(-1).data;
    expect(slides.map((s) => s.type)).toEqual(['cover', 'speaker', 'speaker', 'agenda', 'sponsors', 'backcover']);
    expect(slides[0]).toMatchObject({ title: 'Meetup #05 - IA na prática', content: 'A noite mais nerd do mês.', date: 'TER, 20 DE OUTUBRO • 19:00', location: 'Auditório D1' });
    expect(slides[1]).toMatchObject({ speakerName: 'Ana Souza', speakerRole: 'Dev na AWS', title: 'Agentes com Bedrock', speakerImg: 'https://x.supabase.co/storage/v1/object/public/speakers/ana.webp', speakerLinkedin: '/in/ana' });
    expect(slides[2]).toMatchObject({ speakerName: 'Bruno Lima', title: 'Observabilidade' });
    expect(slides[3].agendaText).toBe('19:00 - Abertura\n19:30 - Palestras');
    expect(slides[4]).toMatchObject({ sponsorsFromSite: true, sponsorIds: ['s1', 's2'] });
    expect(slides[5].elements.find((e) => e.kind === 'qr')).toMatchObject({ url: 'https://meetup.com/sbg/1' });
    expect(r.data.automaticos.join(' ')).toMatch(/1 de 2 palestrantes com foto/);
  });

  it('sem evento_id usa o próximo evento; "nenhum" não usa o site; id inexistente vira erro', async () => {
    const auto = await tool('criar_material', { formato: 'event', slides: [{ tipo: 'cover', title: 'x' }] });
    expect(repo.state.projects.at(-1).data.slides[0].title).toBe('Meetup #05 - IA na prática');
    expect(auto.data.automaticos.join(' ')).toMatch(/dados do evento/);
    await tool('criar_material', { formato: 'event', evento_id: 'nenhum', slides: [{ tipo: 'cover', title: 'Hackathon interno' }] });
    expect(repo.state.projects.at(-1).data.slides[0].title).toBe('Hackathon interno');
    expect((await tool('criar_material', { formato: 'event', evento_id: P1, slides: [{ tipo: 'cover' }] })).isError).toBe(true);
  });

  it('listar_eventos marca o próximo e mostra a data em Brasília, inscrição e apoiadores', async () => {
    const [e] = (await tool('listar_eventos')).data;
    expect(e).toMatchObject({ id: EV, proximo: true, data_formatada: 'TER, 20 DE OUTUBRO • 19:00', inscricao: 'https://meetup.com/sbg/1', apoiadores: 2 });
  });
});

