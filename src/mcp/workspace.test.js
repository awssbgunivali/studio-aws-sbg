// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { createMcpHandler, hashToken } from './server/server.js';
import * as project from './project';
import { canMoveTask, findPerson, linkFields, parseDateTime, resolveStatus, taskFields } from './workspace';

const ME = '11111111-1111-4111-8111-111111111111';
const LEADER = '22222222-2222-4222-8222-222222222222';
const SPEAKER = '33333333-3333-4333-8333-333333333333';
const id = (n) => `99999999-9999-4999-8999-${String(n).padStart(12, '0')}`;

describe('regras de entrada', () => {
  it('situação, tipo, categoria e prioridade do jeito que as pessoas falam', () => {
    expect(resolveStatus('Em andamento')).toBe('doing');
    expect(resolveStatus('em aprovação')).toBe('review');
    expect(resolveStatus('finalizada')).toBe('done');
    expect(() => resolveStatus('arquivada')).toThrow(/não existe/);
    expect(taskFields({ titulo: ' Arte do meetup ', tipo: 'correção', categoria: 'Redes sociais', prioridade: 'ALTA', prazo: '2026-10-20' }))
      .toEqual({ title: 'Arte do meetup', kind: 'fix', category: 'social', priority: 'high', due_date: '2026-10-20' });
    expect(() => taskFields({ titulo: '' })).toThrow(/título/);
    expect(() => taskFields({ titulo: 'x', prazo: '20/10' })).toThrow(/AAAA-MM-DD/);
    expect(taskFields({ prazo: 'nenhum' }, { partial: true })).toEqual({ due_date: null });
  });

  it('só o líder finaliza ou reabre', () => {
    expect(canMoveTask('todo', 'review', false)).toBe(true);
    expect(canMoveTask('review', 'done', false)).toBe(false);
    expect(canMoveTask('done', 'doing', false)).toBe(false);
    expect(canMoveTask('review', 'done', true)).toBe(true);
  });

  it('responsável: "eu", nome, parte do nome (sem ambiguidade) ou ninguém', () => {
    const team = [{ id: 'a', name: 'Ana Souza' }, { id: 'b', name: 'Bruno Lima' }, { id: 'c', name: 'Ana Paula' }];
    expect(findPerson(team, 'eu', 'me')).toBe('me');
    expect(findPerson(team, 'bruno', 'me')).toBe('b');
    expect(findPerson(team, 'Ana Souza', 'me')).toBe('a');
    expect(findPerson(team, 'ninguém', 'me')).toBeNull();
    expect(findPerson(team, undefined, 'me')).toBeUndefined();
    expect(() => findPerson(team, 'ana', 'me')).toThrow(/mais de uma/);
    expect(() => findPerson(team, 'Zé', 'me')).toThrow(/listar_equipe/);
  });

  it('links: endereço válido, horário de Brasília e janela coerente', () => {
    expect(parseDateTime('2026-10-20T19:00', 'x')).toBe('2026-10-20T22:00:00.000Z');
    expect(parseDateTime('nenhum', 'x')).toBeNull();
    expect(linkFields({ titulo: 'Inscrição', url: 'https://meetup.com/x', grupo: 'Eventos', aparece_em: '2026-10-20T19:00' }))
      .toMatchObject({ title: 'Inscrição', url: 'https://meetup.com/x', group_label: 'Eventos', starts_at: '2026-10-20T22:00:00.000Z' });
    expect(() => linkFields({ titulo: 'x', url: 'meetup.com' })).toThrow(/inválido/);
    expect(() => linkFields({ some_em: '2026-10-19T10:00' }, { partial: true, current: { starts_at: '2026-10-20T22:00:00Z' } })).toThrow(/depois/);
  });
});

/** Banco falso com pastas, materiais, tarefas, comentários e links */
function fakeRepo() {
  const st = {
    profiles: [{ id: ME, full_name: 'Henrique Z', role: 'core' }, { id: LEADER, full_name: 'Lia Líder', role: 'leader' }, { id: SPEAKER, full_name: 'Paula Palestra', role: 'speaker' }],
    folders: [{ id: id(1), name: 'Meetup #05', owner_id: LEADER, updated_at: '2026-10-10' }, { id: id(2), name: 'Palestra da Paula', owner_id: SPEAKER, updated_at: '2026-10-09' }],
    projects: [{ id: id(10), title: 'Carrossel S3', mode: 'content', owner_id: LEADER, folder_id: null, deleted_at: null, data: { mode: 'content', slides: [], globalSettings: {} } }],
    tasks: [],
    comments: [],
    links: [{ id: id(30), title: 'Site', url: 'https://univali.awssbg.com.br', description: null, group_label: null, position: 0, enabled: true, highlight: false, countdown: true, starts_at: null, ends_at: null }],
    tokens: [],
    n: 100,
  };
  const role = (uid) => st.profiles.find((p) => p.id === uid)?.role;
  return {
    st,
    async findToken(h) { return st.tokens.find((t) => t.token_hash === h) ?? null; },
    async touchToken() {},
    async getMember(_group, uid) { return st.profiles.find((p) => p.id === uid) ?? null; },
    forGroup() { return this; },
    async getGroup() { return { id: 'g1', slug: 'grupo-teste', name: 'AWS SBG Teste', short_name: 'Teste', socials: {}, mascot: { name: 'Mascote', image: 'https://x.supabase.co/storage/v1/object/public/gallery/g1/mascote.webp' } }; },
    async listFolders() { return st.folders.map((f) => ({ ...f, owner_role: role(f.owner_id) })); },
    async createFolder(row) { const f = { id: id(st.n++), updated_at: 'agora', ...row }; st.folders.push(f); return f; },
    async updateFolder(fid, fields) { const f = st.folders.find((x) => x.id === fid); Object.assign(f, fields); return f; },
    async folderCounts(ids) { return { files: st.projects.filter((p) => ids.includes(p.folder_id)), tasks: st.tasks.filter((t) => ids.includes(t.folder_id)) }; },
    async getProjectMeta(pid) { return st.projects.find((p) => p.id === pid) ?? null; },
    async moveProject(pid, folder, uid) { const p = st.projects.find((x) => x.id === pid); Object.assign(p, { folder_id: folder, updated_by: uid }); return p; },
    async insertProject(row) { const p = { id: id(st.n++), updated_at: 'agora', deleted_at: null, ...row }; st.projects.push(p); return p; },
    async listProjects() { return []; },
    async listPhotos() { return []; },
    async listEvents() { return []; },
    async listTeam() { return st.profiles.filter((p) => ['core', 'leader'].includes(p.role)).map((p) => ({ id: p.id, name: p.full_name, role: p.role })); },
    async listTasks({ status, assignee, folder }) {
      return st.tasks.filter((t) => (!status || t.status === status) && (assignee === undefined || t.assignee_id === assignee) && (folder === undefined || t.folder_id === folder));
    },
    async getTask(tid) { return st.tasks.find((t) => t.id === tid) ?? null; },
    async insertTask(row) { const t = { id: id(st.n++), kind: 'task', category: 'other', priority: 'medium', due_date: null, description: '', updated_at: 'agora', ...row }; st.tasks.push(t); return t; },
    async updateTask(tid, fields) { const t = st.tasks.find((x) => x.id === tid); Object.assign(t, fields); return t; },
    async insertComment(row) { st.comments.push(row); return { id: id(st.n++) }; },
    async listLinks() { return [...st.links].sort((a, b) => a.position - b.position); },
    async getLink(lid) { return st.links.find((l) => l.id === lid) ?? null; },
    async insertLink(row) { const l = { id: id(st.n++), ...row }; st.links.push(l); return l; },
    async updateLink(lid, fields) { const l = st.links.find((x) => x.id === lid); Object.assign(l, fields); return l; },
  };
}

let repo;
let handler;
beforeEach(async () => {
  repo = fakeRepo();
  for (const [uid, token] of [[ME, 'tok_core'], [LEADER, 'tok_lider'], [SPEAKER, 'tok_pal']]) repo.st.tokens.push({ id: token, user_id: uid, token_hash: await hashToken(token), revoked_at: null });
  handler = createMcpHandler({ repo, project, studioUrl: 'https://studio.exemplo' });
});

const tool = async (name, args = {}, token = 'tok_core') => {
  const res = await handler(new Request('https://x/studio-mcp', { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) }));
  const r = (await res.json()).result;
  let data = null;
  try { data = JSON.parse(r.content[0].text); } catch { /* texto de erro */ }
  return { isError: Boolean(r.isError), text: r.content[0].text, data };
};

describe('projetos', () => {
  it('lista os da equipe (não os de quem é de fora), cria, renomeia e move material', async () => {
    const list = (await tool('listar_projetos')).data;
    expect(list.map((p) => p.nome)).toEqual(['Meetup #05']);
    const created = (await tool('criar_projeto', { nome: 'Hackathon' })).data;
    expect(repo.st.folders.at(-1)).toMatchObject({ name: 'Hackathon', owner_id: ME });
    expect((await tool('renomear_projeto', { id: created.id, nome: 'Hackathon 2026' })).data.nome).toBe('Hackathon 2026');
    const moved = (await tool('mover_material', { material_id: id(10), projeto_id: id(1) })).data;
    expect(moved).toMatchObject({ movido: true, projeto: 'Meetup #05' });
    expect(repo.st.projects[0]).toMatchObject({ folder_id: id(1), updated_by: ME });
    expect((await tool('listar_projetos')).data.find((p) => p.nome === 'Meetup #05').materiais).toBe(1);
    expect((await tool('mover_material', { material_id: id(10), projeto_id: id(2) })).isError).toBe(true); // pasta da palestrante
    await tool('mover_material', { material_id: id(10), projeto_id: 'nenhum' });
    expect(repo.st.projects[0].folder_id).toBeNull();
  });

  it('criar_material já dentro do projeto', async () => {
    const r = await tool('criar_material', { formato: 'content', projeto_id: id(1), decoracao: false, slides: [{ tipo: 'cover', title: 'Oi' }] });
    expect(r.isError).toBe(false);
    expect(repo.st.projects.at(-1)).toMatchObject({ folder_id: id(1), owner_id: ME });
    expect((await tool('criar_material', { formato: 'content', projeto_id: id(2), slides: [{ tipo: 'cover' }] })).isError).toBe(true);
  });

  it('palestrante não usa projetos, tarefas nem links pelo Claude', async () => {
    for (const name of ['listar_projetos', 'listar_tarefas', 'listar_links']) expect((await tool(name, {}, 'tok_pal')).isError).toBe(true);
  });
});

describe('tarefas', () => {
  it('cria com responsável e projeto, filtra, move e comenta', async () => {
    const r = await tool('criar_tarefa', { titulo: 'Arte do Meetup #05', prioridade: 'alta', prazo: '2026-10-20', responsavel: 'lia', projeto_id: id(1), categoria: 'design' });
    expect(r.data.tarefa).toMatchObject({ titulo: 'Arte do Meetup #05', situacao: 'Aguardando', prioridade: 'Alta', responsavel: 'Lia Líder', projeto: 'Meetup #05', criada_por: 'Henrique Z' });
    const tid = r.data.tarefa.id;
    expect(repo.st.tasks[0]).toMatchObject({ created_by: ME, assignee_id: LEADER, folder_id: id(1), status: 'todo', category: 'design' });
    expect((await tool('listar_tarefas', { responsavel: 'lia' })).data.total).toBe(1);
    expect((await tool('listar_tarefas', { situacao: 'em andamento' })).data.total).toBe(0);
    await tool('atualizar_tarefa', { id: tid, situacao: 'em aprovação', responsavel: 'eu' });
    expect(repo.st.tasks[0]).toMatchObject({ status: 'review', assignee_id: ME });
    await tool('comentar_tarefa', { id: tid, texto: 'Pronto, só revisar as cores.' });
    expect(repo.st.comments[0]).toMatchObject({ task_id: tid, author_id: ME, body: 'Pronto, só revisar as cores.' });
  });

  it('só o líder finaliza (e fica registrado quem aprovou) ou reabre', async () => {
    const tid = (await tool('criar_tarefa', { titulo: 'Post', situacao: 'em aprovação' })).data.tarefa.id;
    const denied = await tool('atualizar_tarefa', { id: tid, situacao: 'finalizada' });
    expect(denied.isError).toBe(true);
    expect(repo.st.tasks[0].status).toBe('review');
    expect((await tool('atualizar_tarefa', { id: tid, situacao: 'finalizada' }, 'tok_lider')).data.tarefa).toMatchObject({ situacao: 'Finalizada', aprovada_por: 'Lia Líder' });
    expect(repo.st.tasks[0].approved_by).toBe(LEADER);
    expect((await tool('atualizar_tarefa', { id: tid, situacao: 'em andamento' })).isError).toBe(true);
    expect((await tool('criar_tarefa', { titulo: 'x', situacao: 'finalizada' })).isError).toBe(true);
  });

  it('entrada errada volta como mensagem para o Claude corrigir', async () => {
    expect((await tool('criar_tarefa', { titulo: 'x', responsavel: 'Paula' })).text).toMatch(/listar_equipe/); // palestrante não é responsável
    expect((await tool('criar_tarefa', { titulo: 'x', prioridade: 'máxima' })).text).toMatch(/Prioridade/);
    expect((await tool('atualizar_tarefa', { id: id(555), titulo: 'x' })).text).toMatch(/não encontrada/);
  });
});

describe('links', () => {
  it('cria no fim da página (agendado em Brasília), lista com a situação e edita', async () => {
    const r = await tool('criar_link', { titulo: 'Inscrição Meetup #05', url: 'https://meetup.com/x', grupo: 'Eventos', destaque: true, aparece_em: '2099-10-20T19:00' });
    expect(r.data.link).toMatchObject({ titulo: 'Inscrição Meetup #05', situacao: 'Agendado', destaque: true, aparece_em: '2099-10-20T22:00:00.000Z' });
    expect(repo.st.links.at(-1)).toMatchObject({ position: 1, enabled: true, countdown: true, created_by: ME });
    const list = (await tool('listar_links')).data;
    expect(list.map((l) => l.situacao)).toEqual(['No ar', 'Agendado']);
    const off = (await tool('atualizar_link', { id: r.data.link.id, ligado: false })).data.link;
    expect(off.situacao).toBe('Desligado');
    expect((await tool('atualizar_link', { id: r.data.link.id, url: 'ftp://x' })).isError).toBe(true);
  });
});
