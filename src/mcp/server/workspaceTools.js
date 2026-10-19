// Ferramentas do MCP para projetos (pastas), tarefas (cards do quadro) e links. As regras de entrada estão em
// src/mcp/workspace.js; aqui ficam o acesso ao banco e as permissões.
//
// A função usa a chave de serviço (o RLS não vale), então as regras de quem pode o quê são repetidas aqui, iguais às
// do banco: tudo isso é de líder e core team DO GRUPO do token (cada repositório já nasce preso a um grupo, ver
// workspaceRepo(db, groupId)); pastas visíveis = as da pessoa e as da equipe (criadas por líder/core); só o líder
// finaliza ou reabre tarefa (o banco confere de novo, em studio_guard_task).
// Excluir não é exposto ao Claude de propósito: apagar continua sendo no Studio.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STAFF = ['core', 'leader'];
const TASK_COLS = 'id, title, description, kind, category, status, priority, due_date, assignee_id, folder_id, created_by, approved_by, approved_at, updated_at';
const LINK_COLS = 'id, title, url, description, group_label, position, enabled, highlight, countdown, starts_at, ends_at, updated_at';

const must = ({ data, error }) => {
  if (error) throw new Error(error.message);
  return data;
};

/** Acesso ao banco (chave de serviço). Os testes trocam por um repositório falso. */
export function workspaceRepo(db, groupId) {
  return {
    async listFolders() {
      const folders = must(await db.from('studio_folders').select('id, name, owner_id, updated_at').eq('group_id', groupId).order('updated_at', { ascending: false }).limit(200)) ?? [];
      const owners = [...new Set(folders.map((f) => f.owner_id))];
      const roles = owners.length ? must(await db.from('group_members').select('user_id, role').eq('group_id', groupId).in('user_id', owners)) ?? [] : [];
      const roleOf = new Map(roles.map((r) => [r.user_id, r.role]));
      return folders.map((f) => ({ ...f, owner_role: roleOf.get(f.owner_id) ?? null }));
    },
    async createFolder(row) {
      return must(await db.from('studio_folders').insert({ ...row, group_id: groupId }).select('id, name, owner_id, updated_at').single());
    },
    async updateFolder(id, fields) {
      return must(await db.from('studio_folders').update(fields).eq('group_id', groupId).eq('id', id).select('id, name, owner_id, updated_at').single());
    },
    /** Quantos materiais (não excluídos) e tarefas cada pasta tem */
    async folderCounts(ids) {
      if (!ids.length) return { files: [], tasks: [] };
      const files = must(await db.from('studio_projects').select('folder_id, mode, owner_id').eq('group_id', groupId).in('folder_id', ids).is('deleted_at', null)) ?? [];
      const tasks = must(await db.from('studio_tasks').select('folder_id').eq('group_id', groupId).in('folder_id', ids)) ?? [];
      return { files, tasks };
    },
    async getProjectMeta(id) {
      return must(await db.from('studio_projects').select('id, title, mode, owner_id, folder_id, deleted_at').eq('group_id', groupId).eq('id', id).maybeSingle());
    },
    async moveProject(id, folderId, userId) {
      return must(await db.from('studio_projects').update({ folder_id: folderId, updated_by: userId }).eq('group_id', groupId).eq('id', id).select('id, title, folder_id').single());
    },
    async listTeam() {
      const members = must(await db.from('group_members').select('user_id, role').eq('group_id', groupId).in('role', STAFF)) ?? [];
      const people = members.length ? must(await db.from('profiles').select('id, full_name').in('id', members.map((m) => m.user_id))) ?? [] : [];
      const nameOf = new Map(people.map((p) => [p.id, p.full_name]));
      return members
        .map((m) => ({ id: m.user_id, name: nameOf.get(m.user_id) || 'Alguém da equipe', role: m.role }))
        .sort((a, b) => a.name.localeCompare(b.name));
    },
    async listTasks({ status, assignee, folder, limit }) {
      let q = db.from('studio_tasks').select(TASK_COLS).eq('group_id', groupId).order('updated_at', { ascending: false }).limit(limit);
      if (status) q = q.eq('status', status);
      if (assignee !== undefined) q = assignee ? q.eq('assignee_id', assignee) : q.is('assignee_id', null);
      if (folder !== undefined) q = folder ? q.eq('folder_id', folder) : q.is('folder_id', null);
      return must(await q) ?? [];
    },
    async getTask(id) {
      return must(await db.from('studio_tasks').select(TASK_COLS).eq('group_id', groupId).eq('id', id).maybeSingle());
    },
    async insertTask(row) {
      return must(await db.from('studio_tasks').insert({ ...row, group_id: groupId }).select(TASK_COLS).single());
    },
    async updateTask(id, fields) {
      return must(await db.from('studio_tasks').update(fields).eq('group_id', groupId).eq('id', id).select(TASK_COLS).single());
    },
    async insertComment(row) {
      return must(await db.from('studio_task_comments').insert(row).select('id, created_at').single());
    },
    async listLinks() {
      return must(await db.from('links').select(LINK_COLS).eq('group_id', groupId).order('position').order('created_at')) ?? [];
    },
    async getLink(id) {
      return must(await db.from('links').select(LINK_COLS).eq('group_id', groupId).eq('id', id).maybeSingle());
    },
    async insertLink(row) {
      return must(await db.from('links').insert({ ...row, group_id: groupId }).select(LINK_COLS).single());
    },
    async updateLink(id, fields) {
      return must(await db.from('links').update(fields).eq('group_id', groupId).eq('id', id).select(LINK_COLS).single());
    },
  };
}

const str = (description, extra = {}) => ({ type: 'string', description, ...extra });
const taskInputProps = {
  titulo: str('Título curto da tarefa'),
  descricao: str('Detalhes, links, o que precisa ser feito'),
  tipo: str('tarefa, correção ou ideia'),
  categoria: str('design, conteúdo, redes sociais, evento, site/studio ou outro'),
  prioridade: str('alta, média ou baixa'),
  prazo: str('AAAA-MM-DD, ou "nenhum" para tirar'),
  responsavel: str('"eu", o nome (ou parte) de alguém do core/liderança (listar_equipe), ou "ninguém"'),
  projeto_id: str('id do projeto (listar_projetos), ou "nenhum"'),
};
const linkInputProps = {
  titulo: str('Texto do botão (até 80 caracteres)'),
  url: str('Endereço http(s)://'),
  descricao: str('Linha de apoio abaixo do título (até 160)'),
  grupo: str('Grupo na página (ex.: "Eventos"); vazio = sem grupo'),
  ligado: { type: 'boolean', description: 'Aparece na página (padrão true)' },
  destaque: { type: 'boolean', description: 'Botão em destaque' },
  aparece_em: str('Quando entra no ar: AAAA-MM-DDTHH:MM (horário de Brasília) ou "nenhum"'),
  some_em: str('Quando sai do ar: AAAA-MM-DDTHH:MM (horário de Brasília) ou "nenhum"'),
  contagem: { type: 'boolean', description: 'Antes de entrar no ar: aparece travado com contagem regressiva (true, padrão) ou fica oculto' },
};
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false });

export const WORKSPACE_TOOLS = [
  { name: 'listar_projetos', title: 'Projetos', description: 'Projetos (pastas) do Studio que a pessoa vê: os dela e os da equipe, com quantos materiais e tarefas cada um tem.', inputSchema: obj({}), annotations: { readOnlyHint: true } },
  { name: 'criar_projeto', title: 'Criar projeto', description: 'Cria um projeto (pasta) para juntar os materiais e tarefas de um evento ou assunto. Depois use projeto_id em criar_material, mover_material e criar_tarefa.', inputSchema: obj({ nome: str('Nome do projeto (ex.: "Meetup #05")') }, ['nome']), annotations: { readOnlyHint: false, destructiveHint: false } },
  { name: 'renomear_projeto', title: 'Renomear projeto', description: 'Troca o nome de um projeto.', inputSchema: obj({ id: str('id do projeto'), nome: str('Nome novo') }, ['id', 'nome']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true } },
  { name: 'mover_material', title: 'Mover material', description: 'Coloca um material (de materiais_recentes) num projeto, ou tira dele (projeto_id "nenhum").', inputSchema: obj({ material_id: str('id do material'), projeto_id: str('id do projeto, ou "nenhum"') }, ['material_id', 'projeto_id']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true } },
  { name: 'listar_equipe', title: 'Equipe', description: 'Líder e core team: quem pode ser responsável por uma tarefa.', inputSchema: obj({}), annotations: { readOnlyHint: true } },
  {
    name: 'listar_tarefas',
    title: 'Tarefas',
    description: 'Cards do quadro de tarefas, com situação, responsável, prazo e projeto. Filtre por situação, responsável ("eu" ou nome) ou projeto.',
    inputSchema: obj({ situacao: str('aguardando, em andamento, em aprovação ou finalizada'), responsavel: str('"eu", nome, ou "ninguém"'), projeto_id: str('id do projeto ou "nenhum"'), limite: { type: 'integer', minimum: 1, maximum: 100, default: 30 } }),
    annotations: { readOnlyHint: true },
  },
  {
    name: 'criar_tarefa',
    title: 'Criar tarefa',
    description: 'Cria um card no quadro de tarefas (aparece na hora para a equipe). Começa "aguardando", a não ser que venha outra situação; só o líder cria já finalizada.',
    inputSchema: obj({ ...taskInputProps, situacao: str('aguardando (padrão), em andamento ou em aprovação') }, ['titulo']),
    annotations: { readOnlyHint: false, destructiveHint: false },
  },
  {
    name: 'atualizar_tarefa',
    title: 'Atualizar tarefa',
    description: 'Edita um card ou muda a situação (mover no quadro). A equipe move entre aguardando, em andamento e em aprovação; só o líder finaliza (aprova) ou reabre.',
    inputSchema: obj({ id: str('id da tarefa (listar_tarefas)'), ...taskInputProps, situacao: str('aguardando, em andamento, em aprovação ou finalizada') }, ['id']),
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true },
  },
  { name: 'comentar_tarefa', title: 'Comentar tarefa', description: 'Escreve um comentário num card (em nome de quem está conectado).', inputSchema: obj({ id: str('id da tarefa'), texto: str('Comentário (até 4000 caracteres)') }, ['id', 'texto']), annotations: { readOnlyHint: false, destructiveHint: false } },
  { name: 'listar_links', title: 'Links', description: 'Os links da página de links do grupo ("link na bio"), na ordem da página, com a situação de cada um (no ar, agendado, desligado, encerrado).', inputSchema: obj({}), annotations: { readOnlyHint: true } },
  { name: 'criar_link', title: 'Criar link', description: 'Adiciona um link no fim da página de links (pode já agendar quando entra e sai do ar).', inputSchema: obj(linkInputProps, ['titulo', 'url']), annotations: { readOnlyHint: false, destructiveHint: false } },
  { name: 'atualizar_link', title: 'Atualizar link', description: 'Edita um link: texto, endereço, grupo, destaque, ligar/desligar ou o horário de entrar e sair do ar.', inputSchema: obj({ id: str('id do link (listar_links)'), ...linkInputProps }, ['id']), annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true } },
];

/**
 * As ferramentas: cada uma recebe (user, args) e devolve o resultado MCP. `helpers` vem do server.js (text, toolError,
 * linkOf). Tudo aqui é de líder e core team.
 */
export function createWorkspaceTools({ project, text, toolError, linkOf }) {
  const staffOnly = (fn) => async (user, args = {}) => {
    if (!user.staff) return toolError('Projetos, tarefas e links são de líder e core team.');
    try {
      return await fn(user, args);
    } catch (err) {
      if (err instanceof project.ProjectInputError) return toolError(err.message);
      throw err;
    }
  };

  /** Pastas que a pessoa vê e edita: as dela e as da equipe (criadas por líder/core) */
  const visibleFolders = async (user) => (await user.repo.listFolders()).filter((f) => f.owner_id === user.id || (user.staff && STAFF.includes(f.owner_role)));
  async function folderFor(user, id) {
    if (id === undefined) return undefined;
    if (id === null || id === '' || String(id).toLowerCase() === 'nenhum') return null;
    if (!UUID.test(String(id))) throw new project.ProjectInputError('projeto_id inválido: use um id de listar_projetos (ou "nenhum").');
    const folder = (await visibleFolders(user)).find((f) => f.id === id);
    if (!folder) throw new project.ProjectInputError('Projeto não encontrado (use listar_projetos).');
    return folder.id;
  }
  const lookups = async (user) => {
    const [team, folders] = await Promise.all([user.repo.listTeam(), visibleFolders(user)]);
    return { team, people: new Map(team.map((p) => [p.id, p.name])), folders: new Map(folders.map((f) => [f.id, f.name])) };
  };

  return {
    // ------------------------------------------------------------ projetos
    listar_projetos: staffOnly(async (user) => {
      const folders = await visibleFolders(user);
      const { files, tasks } = await user.repo.folderCounts(folders.map((f) => f.id));
      const seen = (f) => f.owner_id === user.id || f.mode !== 'presentation';
      return text(folders.map((f) => ({
        id: f.id,
        nome: f.name,
        meu: f.owner_id === user.id,
        materiais: files.filter((x) => x.folder_id === f.id && seen(x)).length,
        tarefas: tasks.filter((x) => x.folder_id === f.id).length,
        atualizado_em: f.updated_at,
      })));
    }),

    criar_projeto: staffOnly(async (user, { nome }) => {
      const row = await user.repo.createFolder({ owner_id: user.id, name: project.folderName(nome) });
      return text({ criado: true, id: row.id, nome: row.name, proximo_passo: 'Use este projeto_id em criar_material, mover_material e criar_tarefa.' });
    }),

    renomear_projeto: staffOnly(async (user, { id, nome }) => {
      const folderId = await folderFor(user, id);
      if (!folderId) return toolError('Informe o id do projeto.');
      const row = await user.repo.updateFolder(folderId, { name: project.folderName(nome), updated_at: new Date().toISOString() });
      return text({ renomeado: true, id: row.id, nome: row.name });
    }),

    mover_material: staffOnly(async (user, { material_id: id, projeto_id: to }) => {
      if (!UUID.test(String(id ?? ''))) return toolError('material_id inválido (use materiais_recentes).');
      const row = await user.repo.getProjectMeta(id);
      // Mesma regra do RLS: o dono, ou líder/core nos arquivos da equipe que não são apresentação
      if (!row || row.deleted_at || !(row.owner_id === user.id || row.mode !== 'presentation')) return toolError('Material não encontrado (ou você não tem acesso a ele).');
      const folderId = await folderFor(user, to);
      const moved = await user.repo.moveProject(id, folderId, user.id);
      return text({ movido: true, material: moved.title, projeto: folderId ? (await visibleFolders(user)).find((f) => f.id === folderId)?.name : null, link: linkOf(id, user) });
    }),

    // ------------------------------------------------------------ tarefas
    listar_equipe: staffOnly(async (user) => {
      const team = await user.repo.listTeam();
      return text(team.map((p) => ({ id: p.id, nome: p.name, cargo: p.role === 'leader' ? 'líder' : 'core team', voce: p.id === user.id })));
    }),

    listar_tarefas: staffOnly(async (user, { situacao, responsavel, projeto_id: folder, limite = 30 } = {}) => {
      const look = await lookups(user);
      const tasks = await user.repo.listTasks({
        status: project.resolveStatus(situacao),
        assignee: project.findPerson(look.team, responsavel, user.id),
        folder: await folderFor(user, folder),
        limit: Math.min(Math.max(Number(limite) || 30, 1), 100),
      });
      return text({ total: tasks.length, tarefas: tasks.map((t) => project.describeTask(t, look)) });
    }),

    criar_tarefa: staffOnly(async (user, args) => {
      const look = await lookups(user);
      const status = project.resolveStatus(args.situacao) ?? 'todo';
      if (status === 'done' && user.role !== 'leader') return toolError('Só o líder cria uma tarefa já finalizada.');
      const row = await user.repo.insertTask({
        ...project.taskFields(args),
        status,
        created_by: user.id,
        assignee_id: project.findPerson(look.team, args.responsavel, user.id) ?? null,
        folder_id: (await folderFor(user, args.projeto_id)) ?? null,
        ...(status === 'done' ? { approved_by: user.id } : {}),
      });
      return text({ criada: true, tarefa: project.describeTask(row, look) });
    }),

    atualizar_tarefa: staffOnly(async (user, args) => {
      if (!UUID.test(String(args.id ?? ''))) return toolError('id inválido (use listar_tarefas).');
      const current = await user.repo.getTask(args.id);
      if (!current) return toolError('Tarefa não encontrada.');
      const look = await lookups(user);
      const fields = project.taskFields(args, { partial: true });
      const assignee = project.findPerson(look.team, args.responsavel, user.id);
      if (assignee !== undefined) fields.assignee_id = assignee;
      const folder = await folderFor(user, args.projeto_id);
      if (folder !== undefined) fields.folder_id = folder;
      const status = project.resolveStatus(args.situacao);
      if (status && status !== current.status) {
        if (!project.canMoveTask(current.status, status, user.role === 'leader')) return toolError('Só o líder finaliza (aprova) ou reabre uma tarefa finalizada.');
        fields.status = status;
        if (status === 'done') fields.approved_by = user.id;
      }
      if (!Object.keys(fields).length) return toolError('Nada para mudar: mande algum campo (titulo, situacao, responsavel, prazo...).');
      const row = await user.repo.updateTask(current.id, fields);
      return text({ atualizada: true, tarefa: project.describeTask(row, look) });
    }),

    comentar_tarefa: staffOnly(async (user, { id, texto }) => {
      if (!UUID.test(String(id ?? ''))) return toolError('id inválido (use listar_tarefas).');
      const body = String(texto ?? '').trim().slice(0, 4000);
      if (!body) return toolError('Comentário vazio.');
      if (!(await user.repo.getTask(id))) return toolError('Tarefa não encontrada.');
      await user.repo.insertComment({ task_id: id, author_id: user.id, body });
      return text({ comentado: true });
    }),

    // ------------------------------------------------------------ links
    listar_links: staffOnly(async (user) => {
      const now = Date.now();
      return text((await user.repo.listLinks()).map((l) => project.describeLink(l, now)));
    }),

    criar_link: staffOnly(async (user, args) => {
      const links = await user.repo.listLinks();
      const position = links.reduce((max, l) => Math.max(max, l.position ?? 0), -1) + 1;
      const row = await user.repo.insertLink({ enabled: true, highlight: false, countdown: true, ...project.linkFields(args), position, created_by: user.id, updated_at: new Date().toISOString() });
      return text({ criado: true, link: project.describeLink(row) });
    }),

    atualizar_link: staffOnly(async (user, args) => {
      if (!UUID.test(String(args.id ?? ''))) return toolError('id inválido (use listar_links).');
      const current = await user.repo.getLink(args.id);
      if (!current) return toolError('Link não encontrado.');
      const fields = project.linkFields(args, { partial: true, current });
      if (!Object.keys(fields).length) return toolError('Nada para mudar: mande algum campo (titulo, url, ligado, aparece_em...).');
      const row = await user.repo.updateLink(current.id, { ...fields, updated_at: new Date().toISOString() });
      return text({ atualizado: true, link: project.describeLink(row) });
    }),
  };
}
