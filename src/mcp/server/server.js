// Servidor MCP do Estúdio: o Claude cria materiais (carrosséis) direto no Estúdio, em nome de quem gerou o token e
// SÓ no grupo do token (studio_mcp_tokens.group_id): cada pessoa gera um token por grupo.
// Protocolo MCP por HTTP "streamable", sem sessão: cada POST traz uma mensagem JSON-RPC (ou um lote) e a resposta
// volta em JSON. Sem SSE (GET responde 405), o que basta para ferramentas que respondem na hora.
//
// Autenticação: token pessoal gerado no Studio (Conta > Conectar ao Claude), enviado como
// "Authorization: Bearer <token>" ou "?token=<token>" na URL (o conector do claude.ai só aceita a URL).
// O banco guarda só o hash (studio_mcp_tokens). A função usa a chave de serviço, então as regras de cargo do Estúdio
// são repetidas aqui, sempre pelo cargo da pessoa NO GRUPO do token: palestrante só apresentação, líder/core os outros
// formatos; ver e ler seguem o RLS de studio_projects (dono, ou líder/core nos arquivos da equipe que não são
// apresentação). Cada chamada recebe `user.repo`, um repositório já preso ao grupo: nada de outro grupo aparece.
//
// JavaScript puro (sem Deno nem Node): index.ts liga ao Supabase de verdade; os testes usam um repositório falso.

import { WORKSPACE_TOOLS, createWorkspaceTools, workspaceRepo } from './workspaceTools.js';
import { setCurrentGroup } from '../../lib/group.js';

export const SERVER_INFO = { name: 'studio-aws-sbg', version: '0.7.0' };
const PROTOCOLS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const MAX_BODY = 1024 * 1024;
const STAFF = ['core', 'leader'];
const STUDIO_ROLES = ['speaker', 'core', 'leader'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const INSTRUCTIONS = `Servidor do Estúdio do seu grupo do AWS Student Builder Groups: cria materiais que abrem prontos no Studio, com texto E design: carrosséis (Conteúdo, Evento),
banner do grupo, tela de espera, apresentação de palestra, banner do Meetup e certificado. Os campos de cada formato vêm de listar_opcoes.
Fluxo: 1) listar_opcoes (tipos de slide, campos, visuais prontos, estilos, cores e opções de foto);
2) carrossel de Evento: listar_eventos e passe o "evento_id" em criar_material. O servidor preenche sozinho, com os dados do site,
data, local, um slide por palestrante (com foto, cargo e LinkedIn do cadastro), apoiadores do evento, programação e QR de inscrição.
Sem evento_id, usa o próximo evento do site ("evento_id": "nenhum" para um evento que não está no site). Você escreve só a chamada e o tom; 3) listar_fotos para achar fotos da galeria do grupo (use na capa, pelo menos);
4) criar_material escolhendo o design: "visual" (um dos visuais prontos, "surpresa" ou "igual_ultimo"), e se quiser "estilo" por cima,
"cores" (paleta que alterna entre os slides), foto por slide e ELEMENTOS por slide (ícone, selo, chip de data, bloco, seta, mascote, QR):
prefira o que é DO LAYOUT: icone_titulo (ícone oficial do kit na célula do título) e mascote: true (o mascote no lugar dele); elementos soltos com moderação (no máximo 1 por slide: um selo na capa, o chip de data, o QR).
A cara do grupo é obrigatória: o mascote do grupo (se ele tiver um) entra em pelo menos um slide, e fotos REAIS da galeria são preferidas (pelo menos na capa).
Se você não mandar, o servidor completa: mascote no lugar dele (chamada final, slide final, banners), ícone do kit no título dos tópicos e uma foto da galeria na capa.
Fundos degradê da marca ("fundo-1" a "fundo-6") também valem como foto. Na resposta, conte o que o servidor completou (campo automaticos). Sem nenhuma escolha de design, o servidor sorteia um visual diferente dos últimos.
"Igual da última vez" / "mesma linha" = visual "igual_ultimo". "Algo diferente" = outro visual. 5) Entregue o link e diga qual visual usou.
O material nasce como rascunho; ajustes finos são feitos no Studio, pelo link.
Também dá para organizar o trabalho do grupo (líder e core team):
- Projetos (pastas): listar_projetos, criar_projeto, renomear_projeto; crie o material já no projeto (projeto_id em criar_material) ou mova depois (mover_material).
- Tarefas (quadro): listar_equipe, listar_tarefas, criar_tarefa, atualizar_tarefa (inclusive mover de situação) e comentar_tarefa. Só o líder finaliza ou reabre.
- Links da página "link na bio": listar_links, criar_link, atualizar_link (ligar, desligar, agendar).
Nada é excluído pelo Claude: excluir é no Studio.`;

const MATERIAL_TOOLS = [
  {
    name: 'listar_opcoes',
    title: 'Opções do Studio',
    description: 'Formatos disponíveis, tipos de slide e os campos de texto de cada um, opções de estilo (tema, padrão de blocos, composição, grade, degradê) e as cores do kit. Chame antes de criar um material.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'listar_eventos',
    title: 'Eventos do site',
    description: 'Eventos cadastrados no site do grupo (título, data, local, palestrantes e programação), do mais recente para o mais antigo. Use para preencher um carrossel de Evento com dados reais.',
    inputSchema: { type: 'object', properties: { limite: { type: 'integer', minimum: 1, maximum: 20, default: 5 } }, additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'listar_fotos',
    title: 'Fotos da galeria',
    description: 'Fotos da galeria do grupo (eventos, palestras, a turma), com legenda e data. Use a URL no campo "foto" de um slide de criar_material.',
    inputSchema: {
      type: 'object',
      properties: {
        busca: { type: 'string', description: 'Palavra na legenda (ex.: "meetup", "palestra")' },
        limite: { type: 'integer', minimum: 1, maximum: 30, default: 12 },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'materiais_recentes',
    title: 'Materiais recentes',
    description: 'Os últimos materiais do Studio que a pessoa pode ver, com o estilo de cada um (tema, padrão, composição...). Use para "seguir a linha da última vez" ou para variar em relação aos anteriores.',
    inputSchema: {
      type: 'object',
      properties: {
        limite: { type: 'integer', minimum: 1, maximum: 20, default: 8 },
        formato: { type: 'string', description: 'Filtra por formato (content, event...)' },
        projeto_id: { type: 'string', description: 'Só os materiais deste projeto' },
      },
      additionalProperties: false,
    },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'ler_material',
    title: 'Ler material',
    description: 'Um material do Studio por id: estilo completo (com a cor de cada slide) e os textos de cada slide. Use para copiar o estilo ou o tom de um material anterior.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'id do material (de materiais_recentes)' } }, required: ['id'], additionalProperties: false },
    annotations: { readOnlyHint: true },
  },
  {
    name: 'criar_material',
    title: 'Criar material',
    description: 'Cria um carrossel no Studio (salvo na nuvem como rascunho), com texto e design, e devolve o link. Tipos de slide, campos, visuais e estilos válidos vêm de listar_opcoes; fotos, de listar_fotos.',
    inputSchema: {
      type: 'object',
      properties: {
        formato: { type: 'string', enum: ['content', 'event', 'club', 'waiting', 'presentation', 'meetup', 'certificate'], description: 'content = carrossel educativo; event = divulgação de evento; club = banner A4 do clube (QR); waiting = tela de espera 16:9; presentation = slides de palestra; meetup = banner horizontal do evento; certificate = certificado A4 (o nome de cada participante entra no Studio)' },
        titulo: { type: 'string', description: 'Nome do arquivo no Studio (opcional; sem ele, usa o título da capa)' },
        slides: {
          type: 'array',
          minItems: 1,
          maxItems: 10,
          description: 'Na ordem. Cada slide: { tipo, cor?, e os campos do tipo (listar_opcoes > formatos > tipos_de_slide > campos) }. Banners (club, waiting, meetup, certificate) têm 1 slide; apresentação até 30.',
          items: {
            type: 'object',
            properties: {
              tipo: { type: 'string', description: 'cover, content, speaker, agenda, sponsors ou backcover (conforme o formato)' },
              cor: { type: 'string', description: 'Nome do kit (roxo, verde, laranja...) ou #RRGGBB' },
              title: { type: 'string' },
              content: { type: 'string' },
              tags: { type: 'string' },
              date: { type: 'string' },
              location: { type: 'string' },
              speakerName: { type: 'string' },
              speakerRole: { type: 'string' },
              agendaText: { type: 'string' },
              foto: { type: 'string', description: 'URL de listar_fotos ou um fundo da marca: fundo-1 a fundo-6' },
              imagem: { type: 'string', description: 'Imagem DENTRO do conteúdo (tipos content e deck-image): URL de listar_fotos' },
              icone_titulo: { type: 'string', description: 'Ícone do kit na célula do título (content, agenda, sponsors, deck-bullets, deck-image, deck-code): bolt, clock, teams, speaker, trophy, key, wrench, drop, ladder, bracket-smile' },
              mascote: { type: 'boolean', description: 'true = o mascote no lugar dele no layout (backcover, deck-end, meetup, club, waiting)' },
              foto_posicao: { type: 'string', enum: ['full', 'frame', 'right', 'left', 'top', 'bottom'], description: 'full = fundo inteiro (padrão)' },
              foto_tamanho: { type: 'string', enum: ['third', 'half', 'two-thirds'], description: 'Para right/left/top/bottom' },
              foto_filtro: { type: 'string', enum: ['none', 'mono', 'tint', 'contrast', 'pixel'] },
              elementos: {
                type: 'array',
                maxItems: 4,
                description: 'Componentes do slide (listar_opcoes > elementos). O servidor encaixa na faixa de cima ou de baixo, sem cobrir o texto.',
                items: {
                  type: 'object',
                  properties: {
                    tipo: { type: 'string', enum: ['icone', 'selo', 'data', 'bloco', 'seta', 'mascote', 'logo', 'qr'] },
                    variante: { type: 'string', enum: ['aws', 'builder-center'], description: 'logo' },
                    posicao: { type: 'string', enum: ['topo-esquerda', 'topo-centro', 'topo-direita', 'base-esquerda', 'base-centro', 'base-direita'] },
                    cor: { type: 'string', description: 'verde, roxo, laranja, azul, magenta, branco ou escuro' },
                    icone: { type: 'string', description: 'icone: bolt, clock, teams, speaker, trophy, key, wrench, drop, ladder, bracket-smile...; data: calendar, pin, clock, people' },
                    texto: { type: 'string', description: 'selo ou data' },
                    direcao: { type: 'string', description: 'seta: right, left, up, down, up-right...' },
                    estilo: { type: 'string', enum: ['solid', 'outline', 'solto'], description: 'bloco: solid/outline; icone: "solto" tira a célula colorida' },
                    tamanho: { type: 'string', enum: ['p', 'g'], description: 'p = menor (ícone), g = maior (bloco, seta)' },
                    url: { type: 'string', description: 'qr' },
                  },
                  required: ['tipo'],
                },
              },
              ocultar: { type: 'array', items: { type: 'string', enum: ['hashtags', 'deslize', 'contador'] }, description: 'Tira componentes padrão do slide' },
            },
            required: ['tipo'],
          },
        },
        visual: { type: 'string', description: 'Visual pronto (listar_opcoes > visuais), "surpresa" (sorteia um diferente dos últimos) ou "igual_ultimo" (repete o do último material do mesmo formato). Sem visual nem estilo, vale "surpresa".' },
        cores: { type: 'array', items: { type: 'string' }, description: 'Paleta que se alterna entre os slides (nomes do kit ou #RRGGBB); vence a do visual' },
        estilo: {
          type: 'object',
          description: 'Ajustes por cima do visual: theme, pattern, composition, gridLines, blockGradient, gridSize (valores de listar_opcoes) e cor (destaque de todos os slides)',
          properties: {
            theme: { type: 'string' }, pattern: { type: 'string' }, composition: { type: 'string' }, gridLines: { type: 'string' },
            blockGradient: { type: 'string' }, gridSize: { type: 'string' }, cor: { type: 'string' },
          },
        },
        legenda: { type: 'string', description: 'Legenda do post (Instagram/LinkedIn), opcional' },
        projeto_id: { type: 'string', description: 'Opcional: id de um projeto (listar_projetos / criar_projeto) para o material já nascer dentro dele' },
        evento_id: { type: 'string', description: 'Evento, tela de espera, banner do Meetup, certificado e apresentação: id de listar_eventos (sem ele, o próximo evento do site; "nenhum" para não usar o site). Preenche data, local, palestrantes com foto e LinkedIn, apoiadores, programação e QR.' },
        decoracao: { type: 'boolean', description: 'Padrão true: completa com ícones da AWS e foto da galeria o que faltar. O mascote entra sempre.' },
      },
      required: ['formato', 'slides'],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false },
  },
];

const TOOLS = [...MATERIAL_TOOLS, ...WORKSPACE_TOOLS];

/** SHA-256 em hexadecimal (o banco guarda só isso do token) */
export async function hashToken(token) {
  const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Mesma regra do Studio (eventData.js > withProfile): o perfil atual do palestrante vale mais que a cópia no evento */
function withProfileRow(sp, people) {
  const p = sp?.profile_id ? (people ?? []).find((x) => x.id === sp.profile_id) : null;
  if (!p) return sp;
  return { ...sp, name: p.full_name?.trim() || sp.name, role: p.headline?.trim() || sp.role, photo: p.avatar_url || sp.photo, linkedin: p.linkedin || sp.linkedin };
}

/** Acesso ao banco com o cliente do Supabase (chave de serviço). Os testes trocam por um repositório falso. */
export function supabaseRepo(db) {
  return {
    async findToken(hash) {
      const { data } = await db.from('studio_mcp_tokens').select('id, user_id, group_id, revoked_at').eq('token_hash', hash).maybeSingle();
      return data;
    },
    async touchToken(id) {
      await db.from('studio_mcp_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', id);
    },
    /** Nome e cargo da pessoa NO GRUPO (o administrador da plataforma age como líder em qualquer grupo) */
    async getMember(groupId, userId) {
      const { data: profile } = await db.from('profiles').select('id, full_name').eq('id', userId).maybeSingle();
      if (!profile) return null;
      const { data: admin } = await db.from('platform_admins').select('user_id').eq('user_id', userId).maybeSingle();
      const { data: member } = await db.from('group_members').select('role').eq('group_id', groupId).eq('user_id', userId).maybeSingle();
      return { id: profile.id, full_name: profile.full_name, role: admin ? 'leader' : member?.role ?? null };
    },
    /** Todo o resto do acesso ao banco, preso a um grupo */
    forGroup: (groupId) => groupRepo(db, groupId),
  };
}

function groupRepo(db, groupId) {
  return {
    ...workspaceRepo(db, groupId),
    async getGroup() {
      const { data } = await db.from('groups').select('id, slug, name, short_name, institution, city, domain, socials, mascot').eq('id', groupId).maybeSingle();
      return data;
    },
    async insertProject(row) {
      const { data, error } = await db.from('studio_projects').insert({ ...row, group_id: groupId }).select('id, title, mode, updated_at').single();
      if (error) throw new Error(error.message);
      return data;
    },
    /** Visíveis para a pessoa (mesma regra do RLS): os dela e, para líder/core, os da equipe que não são apresentação */
    async listProjects({ userId, staff, mode, limit, folder }) {
      let q = db.from('studio_projects')
        .select('id, title, mode, owner_id, folder_id, updated_at, settings:data->globalSettings')
        .eq('group_id', groupId)
        .is('deleted_at', null)
        .order('updated_at', { ascending: false })
        .limit(limit);
      q = staff ? q.or(`owner_id.eq.${userId},mode.neq.presentation`) : q.eq('owner_id', userId);
      if (mode) q = q.eq('mode', mode);
      if (folder) q = q.eq('folder_id', folder);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    async getProject(id) {
      const { data, error } = await db.from('studio_projects').select('id, title, mode, owner_id, updated_at, deleted_at, data').eq('group_id', groupId).eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      return data;
    },
    async listPhotos({ limit, search }) {
      // Só as fotos de verdade (as que aparecem no site); os assets do Studio (QR, logos) ficam de fora
      let q = db.from('gallery_photos').select('id, storage_path, caption, taken_at').eq('group_id', groupId).eq('show_on_site', true).order('taken_at', { ascending: false, nullsFirst: false }).limit(limit);
      if (search) q = q.ilike('caption', `%${search.replace(/[%_,()]/g, ' ')}%`);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return data ?? [];
    },
    /** Um evento com os palestrantes atualizados pelo perfil de quem tem conta (foto, cargo, LinkedIn atuais) */
    async getEvent(id) {
      const { data, error } = await db.from('events').select('*').eq('group_id', groupId).eq('id', id).maybeSingle();
      if (error) throw new Error(error.message);
      if (!data || data.is_hidden) return null;
      const { data: people } = await db.rpc('get_event_speaker_profiles', { g: groupId });
      return { ...data, speakers: (Array.isArray(data.speakers) ? data.speakers : []).map((sp) => withProfileRow(sp, people)) };
    },
    async listEvents(limit) {
      // `*`: is_hidden só existe depois da migration do site; com a chave de serviço o evento oculto também viria
      const { data, error } = await db.from('events').select('*').eq('group_id', groupId).order('date', { ascending: false }).limit(limit + 10);
      if (error) throw new Error(error.message);
      return (data ?? []).filter((e) => !e.is_hidden).slice(0, limit);
    },
  };
}

const text = (value) => ({ content: [{ type: 'text', text: typeof value === 'string' ? value : JSON.stringify(value, null, 2) }] });
const toolError = (message) => ({ ...text(message), isError: true });
const rpcResult = (id, result) => ({ jsonrpc: '2.0', id, result });
const rpcError = (id, code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });
const json = (body, status = 200, headers = {}) => new Response(body === null ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });

/**
 * Handler HTTP (Request -> Response). `project`: o módulo src/mcp/project.js;
 * `studioUrl`: endereço do Studio para os links (?projeto=<id>).
 */
export function createMcpHandler({ repo, project, studioUrl = '', supabaseUrl = '', siteUrl = '' }) {
  const base = studioUrl.replace(/\/$/, '');
  // O link abre o arquivo já no grupo certo (?grupo=): quem tem cargo em vários grupos cai no que o token vale
  const linkOf = (id, user) => (base ? `${base}/?projeto=${id}${user?.groupId ? `&grupo=${user.groupId}` : ''}` : '');
  // Fotos só dos buckets públicos do próprio Supabase (galeria, marca): o Studio carrega sem problema de CORS
  const storage = supabaseUrl ? `${supabaseUrl.replace(/\/$/, '')}/storage/v1/object/public/` : '';
  const photoPrefixes = storage ? [storage] : [];
  const brandBase = storage ? `${storage}brand/` : '';
  const photoOf = (p) => ({ url: `${storage}gallery/${p.storage_path}`, legenda: p.caption || '', data: p.taken_at });

  async function authenticate(req) {
    const url = new URL(req.url);
    const header = req.headers.get('Authorization') || '';
    const token = (header.match(/^Bearer\s+(.+)$/i)?.[1] || url.searchParams.get('token') || '').trim();
    if (!token) return { error: 'Falta o token. Gere um no Estúdio (menu da conta > Conectar ao Claude).' };
    const row = await repo.findToken(await hashToken(token));
    if (!row || row.revoked_at) return { error: 'Token inválido ou revogado. Gere outro no Estúdio.' };
    const member = await repo.getMember(row.group_id, row.user_id);
    if (!member || !STUDIO_ROLES.includes(member.role)) return { error: 'Sua conta não tem mais acesso ao Estúdio deste grupo.' };
    repo.touchToken(row.id).catch(() => {});
    return { user: { id: member.id, name: member.full_name || '', role: member.role, staff: STAFF.includes(member.role), groupId: row.group_id, repo: repo.forGroup(row.group_id) } };
  }

  const workspace = createWorkspaceTools({ project, text, toolError, linkOf });
  const canSee = (user, row) => row && !row.deleted_at && (row.owner_id === user.id || (user.staff && row.mode !== 'presentation'));

  const tools = {
    ...workspace,
    async listar_opcoes() {
      return text(project.describeOptions());
    },

    async listar_eventos(user, { limite = 5 } = {}) {
      const events = await user.repo.listEvents(Math.min(Math.max(Number(limite) || 5, 1), 20));
      const next = project.pickDefaultEvent(events);
      return text(events.map((e) => ({
        id: e.id,
        proximo: e.id === next?.id,
        titulo: e.title,
        data: e.date,
        data_formatada: project.eventLongDateBR(e.date),
        local: e.location,
        descricao: (e.description || '').slice(0, 600),
        palestrantes: (Array.isArray(e.speakers) ? e.speakers : []).map((s) => ({ nome: s?.name, cargo: s?.role, tema: s?.topic, tem_foto: Boolean(s?.photo || s?.profile_id) })).filter((s) => s.nome),
        apoiadores: Array.isArray(e.sponsor_ids) ? e.sponsor_ids.length : 0,
        programacao: e.agenda ?? null,
        inscricao: e.meetup_url || null,
      })));
    },

    async listar_fotos(user, { busca = '', limite = 12 } = {}) {
      const rows = await user.repo.listPhotos({ limit: Math.min(Math.max(Number(limite) || 12, 1), 30), search: String(busca || '').trim().slice(0, 60) });
      return text(rows.map(photoOf));
    },

    async materiais_recentes(user, { limite = 8, formato, projeto_id: folder } = {}) {
      const rows = await user.repo.listProjects({ userId: user.id, staff: user.staff, mode: formato || null, folder: folder || null, limit: Math.min(Math.max(Number(limite) || 8, 1), 20) });
      const folders = user.staff ? new Map((await user.repo.listFolders()).map((f) => [f.id, f.name])) : new Map();
      return text(rows.map((r) => ({
        id: r.id,
        titulo: r.title,
        formato: r.mode,
        atualizado_em: r.updated_at,
        meu: r.owner_id === user.id,
        projeto: r.folder_id ? folders.get(r.folder_id) ?? null : null,
        link: linkOf(r.id, user),
        estilo: project.styleOf({ globalSettings: r.settings ?? {} }),
      })));
    },

    async ler_material(user, { id } = {}) {
      if (!UUID.test(String(id ?? ''))) return toolError('Informe o id do material (de materiais_recentes).');
      const row = await user.repo.getProject(id);
      if (!canSee(user, row)) return toolError('Material não encontrado (ou você não tem acesso a ele).');
      return text({
        id: row.id,
        titulo: row.title,
        formato: row.mode,
        atualizado_em: row.updated_at,
        link: linkOf(row.id, user),
        estilo: project.styleOf(row.data),
        legenda: row.data?.globalSettings?.caption || '',
        slides: project.summarizeSlides(row.data),
      });
    },

    async criar_material(user, args = {}) {
      // Mesmos cargos do Studio: o palestrante só faz apresentação; líder e core, todos os formatos
      if (!user.staff && args.formato !== 'presentation') return toolError('Seu cargo cria só apresentações no Studio (formato "presentation").');
      // Design: "igual_ultimo" copia o estilo e as cores do último material do mesmo formato; "surpresa" (ou nenhuma
      // escolha de design) sorteia um visual diferente dos usados nos últimos materiais
      let input = { ...args };
      let origem = '';
      if (input.visual === 'igual_ultimo') {
        const [last] = await user.repo.listProjects({ userId: user.id, staff: user.staff, mode: input.formato, limit: 1 });
        const row = last && await user.repo.getProject(last.id);
        if (row?.data) {
          const { cores_dos_slides: colors, ...style } = project.styleOf(row.data);
          input = { ...input, visual: '', estilo: { ...style, ...(input.estilo || {}) }, cores: input.cores?.length ? input.cores : colors };
          origem = `igual ao último material ("${row.title}")`;
        } else {
          input.visual = 'surpresa';
        }
      }
      if (input.visual === 'surpresa' || (!origem && !project.hasDesign(input))) {
        const recent = await user.repo.listProjects({ userId: user.id, staff: user.staff, mode: null, limit: 6 });
        input.visual = project.pickLook(recent.map((r) => r.settings));
        origem = `sorteado, diferente dos últimos materiais`;
      }
      // Evento do site (carrossel de Evento): o id pedido ou, sem id, o próximo evento; "nenhum" = não usar o site
      let event = null;
      if (project.EVENT_MODES.includes(input.formato) && input.evento_id !== 'nenhum') {
        if (input.evento_id) {
          if (!UUID.test(String(input.evento_id))) return toolError('evento_id inválido: use um id de listar_eventos (ou "nenhum").');
          event = await user.repo.getEvent(input.evento_id);
          if (!event) return toolError('Evento não encontrado no site (use listar_eventos).');
        } else {
          const next = project.pickDefaultEvent(await user.repo.listEvents(20));
          event = next ? await user.repo.getEvent(next.id) : null;
        }
      }
      delete input.evento_id;
      // Projeto (pasta) onde o material nasce: precisa ser da pessoa ou da equipe
      let folderId = null;
      if (input.projeto_id && String(input.projeto_id).toLowerCase() !== 'nenhum') {
        const folder = (await user.repo.listFolders()).find((f) => f.id === input.projeto_id && (f.owner_id === user.id || ['core', 'leader'].includes(f.owner_role)));
        if (!folder) return toolError('Projeto não encontrado (use listar_projetos ou criar_projeto).');
        folderId = folder.id;
      }
      delete input.projeto_id;
      // Foto real da galeria na capa quando nenhum slide tem foto (a não ser com decoracao: false)
      let fotoAutomatica = '';
      const slides = Array.isArray(input.slides) ? input.slides : [];
      if (['content', 'event'].includes(input.formato) && input.decoracao !== false && storage && slides.length && !slides.some((s) => s?.foto)) {
        const photos = (await user.repo.listPhotos({ limit: 40, search: '' })).map(photoOf);
        const texts = slides.flatMap((s) => [s?.title, s?.content]).concat(input.titulo, event?.title);
        // Conteúdo: só com foto que combine com o tema; evento: uma foto do grupo mesmo sem combinar (é sobre o grupo)
        const photo = project.pickPhoto(photos, texts, Math.random, { fallback: input.formato === 'event' });
        if (photo) {
          const at = Math.max(0, slides.findIndex((s) => (s?.tipo ?? s?.type) === 'cover'));
          // Título longo (comum em evento) precisa de largura: a foto fica com 1/3 da capa
          const title = String(slides[at]?.title || event?.title || '');
          input.slides = slides.map((s, i) => (i === at ? { ...s, foto: photo.url, foto_posicao: 'right', foto_tamanho: title.length > 40 ? 'third' : 'half' } : s));
          fotoAutomatica = `slide ${at + 1}: foto da galeria "${photo.legenda}"`;
        }
      }
      let built;
      // Os textos padrão (nome do grupo, hashtag, redes, mascote) saem do GRUPO do token. buildProject é síncrono, então
      // o grupo "em uso" pode ser ligado só durante ele (nenhuma outra chamada roda no meio).
      const group = await user.repo.getGroup();
      const groupSite = group?.domain ? `https://${group.domain}` : siteUrl && group?.slug ? `${siteUrl.replace(/\/$/, '')}/${group.slug}` : '';
      try {
        const leaderName = input.formato === 'certificate' ? (await user.repo.listTeam()).find((p) => p.role === 'leader')?.name ?? '' : '';
        setCurrentGroup(group ? { ...group, siteUrl: groupSite } : null);
        built = project.buildProject(input, { photoPrefixes, brandBase, event, leaderName, profile: { id: user.id, name: user.name } });
      } catch (err) {
        if (err instanceof project.ProjectInputError) return toolError(err.message);
        throw err;
      } finally {
        setCurrentGroup(null);
      }
      const row = await user.repo.insertProject({ owner_id: user.id, updated_by: user.id, title: built.title.slice(0, 120), mode: built.mode, data: built.data, folder_id: folderId });
      return text({
        criado: true,
        id: row.id,
        titulo: row.title,
        formato: row.mode,
        link: linkOf(row.id, user),
        slides: built.data.slides.length,
        visual: built.visual || (origem ? '' : 'personalizado'),
        origem_do_visual: origem || 'escolhido no pedido',
        estilo: project.styleOf(built.data),
        automaticos: [fotoAutomatica, ...built.automaticos].filter(Boolean),
        avisos: built.avisos,
        proximo_passo: 'Abra o link para revisar, trocar imagens e exportar. O arquivo está como rascunho na tela inicial do Studio.',
      });
    },
  };

  async function handleMessage(msg, user) {
    if (!msg || msg.jsonrpc !== '2.0' || typeof msg.method !== 'string') return rpcError(msg?.id, -32600, 'Requisição JSON-RPC inválida');
    const isNotification = msg.id === undefined || msg.id === null;
    if (isNotification) return null;
    switch (msg.method) {
      case 'initialize': {
        const asked = msg.params?.protocolVersion;
        return rpcResult(msg.id, {
          protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: SERVER_INFO,
          instructions: INSTRUCTIONS,
        });
      }
      case 'ping':
        return rpcResult(msg.id, {});
      case 'tools/list':
        return rpcResult(msg.id, { tools: TOOLS });
      case 'tools/call': {
        const name = msg.params?.name;
        const tool = tools[name];
        if (!tool) return rpcError(msg.id, -32602, `Ferramenta desconhecida: ${name}`);
        try {
          return rpcResult(msg.id, await tool(user, msg.params?.arguments ?? {}));
        } catch (err) {
          return rpcResult(msg.id, toolError(`Não foi possível concluir: ${err?.message || err}`));
        }
      }
      default:
        return rpcError(msg.id, -32601, `Método não suportado: ${msg.method}`);
    }
  }

  return async function handler(req) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: { Allow: 'POST, OPTIONS' } });
    if (req.method !== 'POST') return json(rpcError(null, -32000, 'Use POST (este servidor não abre stream SSE).'), 405, { Allow: 'POST, OPTIONS' });

    const raw = await req.text();
    if (raw.length > MAX_BODY) return json(rpcError(null, -32600, 'Requisição grande demais'), 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      return json(rpcError(null, -32700, 'JSON inválido'), 400);
    }

    const auth = await authenticate(req);
    if (auth.error) return json(rpcError(Array.isArray(body) ? null : body?.id, -32001, auth.error), 401);

    const messages = Array.isArray(body) ? body : [body];
    const replies = (await Promise.all(messages.map((m) => handleMessage(m, auth.user)))).filter(Boolean);
    if (!replies.length) return new Response(null, { status: 202 });
    return json(Array.isArray(body) ? replies : replies[0]);
  };
}
