import { CATEGORIES, KINDS, PRIORITIES, STATUS } from '../lib/taskRules';
import { isHttpUrl, linkStatus } from '../lib/linkRules';
import { ProjectInputError } from './errors';

// Regras do MCP para projetos (pastas), tarefas (cards do quadro) e links: o que o Claude manda (em português, do jeito
// que as pessoas falam: "em andamento", "alta", "correção") vira exatamente o que o Studio grava, com as mesmas
// regras do quadro de tarefas e do editor de links. Funções puras: o servidor (src/mcp/server) faz o
// acesso ao banco e confere as permissões.

const norm = (t) => String(t ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
const pick = (map, value, what) => {
  if (value === undefined || value === null || value === '') return undefined;
  const v = norm(value);
  const hit = Object.entries(map).find(([key, aliases]) => key === v || aliases.includes(v));
  if (!hit) throw new ProjectInputError(`${what} "${value}" não existe (use ${Object.keys(map).join(', ')}).`);
  return hit[0];
};

// ---------------------------------------------------------------- tarefas
const STATUS_IN = { todo: ['aguardando', 'a fazer', 'afazer', 'pendente'], doing: ['em andamento', 'andamento', 'fazendo'], review: ['em aprovacao', 'aprovacao', 'revisao'], done: ['finalizada', 'finalizado', 'concluida', 'concluido', 'feito', 'aprovada'] };
const KIND_IN = { task: ['tarefa'], fix: ['correcao', 'bug', 'problema'], idea: ['ideia'] };
const CATEGORY_IN = { design: [], content: ['conteudo'], social: ['redes sociais', 'redes', 'social media'], event: ['evento'], studio: ['site', 'site / studio', 'site/studio'], other: ['outro', 'outros'] };
const PRIORITY_IN = { high: ['alta', 'urgente'], medium: ['media', 'normal'], low: ['baixa'] };

export const TASK_OPTIONS = {
  situacao: Object.fromEntries(Object.entries(STATUS).map(([k, v]) => [k, v.label])),
  tipo: KINDS,
  categoria: CATEGORIES,
  prioridade: Object.fromEntries(Object.entries(PRIORITIES).map(([k, v]) => [k, v.label])),
  regras: 'A equipe move entre aguardando, em andamento e em aprovação; só o líder finaliza (aprova) ou reabre uma tarefa finalizada. Responsável: alguém do core team ou o líder.',
};

export const resolveStatus = (value) => pick(STATUS_IN, value, 'Situação');

/** Só o líder finaliza (aprova) ou reabre; o resto da equipe anda livre entre as outras situações */
export function canMoveTask(from, to, isLeader) {
  if (from === to) return true;
  return isLeader || (from !== 'done' && to !== 'done');
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Campos da tarefa a gravar (`partial`: só os que vieram, para editar) */
export function taskFields(input, { partial = false } = {}) {
  const out = {};
  if (!partial || input.titulo !== undefined) {
    const title = String(input.titulo ?? '').trim().slice(0, 140);
    if (!title) throw new ProjectInputError('A tarefa precisa de um título.');
    out.title = title;
  }
  if (input.descricao !== undefined) out.description = String(input.descricao ?? '').slice(0, 5000);
  const kind = pick(KIND_IN, input.tipo, 'Tipo');
  if (kind) out.kind = kind;
  const category = pick(CATEGORY_IN, input.categoria, 'Categoria');
  if (category) out.category = category;
  const priority = pick(PRIORITY_IN, input.prioridade, 'Prioridade');
  if (priority) out.priority = priority;
  if (input.prazo !== undefined) {
    if (input.prazo === null || input.prazo === '' || norm(input.prazo) === 'nenhum') out.due_date = null;
    else if (ISO_DAY.test(String(input.prazo)) && !Number.isNaN(Date.parse(input.prazo))) out.due_date = input.prazo;
    else throw new ProjectInputError(`Prazo "${input.prazo}" inválido: use AAAA-MM-DD (ou "nenhum").`);
  }
  return out;
}

/** Acha a pessoa da equipe pelo que o Claude mandou: "eu", o id ou parte do nome. null = sem responsável */
export function findPerson(team, value, me) {
  if (value === undefined) return undefined;
  if (value === null || value === '' || norm(value) === 'ninguem' || norm(value) === 'nenhum') return null;
  if (norm(value) === 'eu') return me;
  const v = norm(value);
  const exact = team.find((p) => p.id === value || norm(p.name) === v);
  if (exact) return exact.id;
  const partial = team.filter((p) => norm(p.name).includes(v));
  if (partial.length === 1) return partial[0].id;
  if (partial.length > 1) throw new ProjectInputError(`"${value}" combina com mais de uma pessoa (${partial.map((p) => p.name).join(', ')}): diga o nome completo.`);
  throw new ProjectInputError(`Ninguém do core team ou liderança chamado "${value}" (veja listar_equipe).`);
}

/** Tarefa para o Claude ler: em português, com nomes no lugar dos ids */
export function describeTask(t, { people = new Map(), folders = new Map() } = {}) {
  return {
    id: t.id,
    titulo: t.title,
    descricao: t.description ? t.description.slice(0, 600) : '',
    situacao: STATUS[t.status]?.label ?? t.status,
    tipo: KINDS[t.kind] ?? t.kind,
    categoria: CATEGORIES[t.category] ?? t.category,
    prioridade: PRIORITIES[t.priority]?.label ?? t.priority,
    prazo: t.due_date || null,
    responsavel: t.assignee_id ? people.get(t.assignee_id) ?? 'alguém da equipe' : null,
    projeto: t.folder_id ? folders.get(t.folder_id) ?? null : null,
    criada_por: people.get(t.created_by) ?? null,
    ...(t.approved_by ? { aprovada_por: people.get(t.approved_by) ?? null } : {}),
    atualizada_em: t.updated_at,
  };
}

// ---------------------------------------------------------------- projetos (pastas)
export function folderName(value) {
  const name = String(value ?? '').trim().slice(0, 80);
  if (!name) throw new ProjectInputError('O projeto precisa de um nome.');
  return name;
}

// ---------------------------------------------------------------- links
const LINK_STATUS = { live: 'No ar', scheduled: 'Agendado', off: 'Desligado', ended: 'Encerrado' };
const bool = (v) => (typeof v === 'boolean' ? v : ['sim', 'true', '1', 'ligado'].includes(norm(v)));

/** Data e hora sem fuso ("2026-10-20T19:00") = horário de Brasília */
export function parseDateTime(value, what) {
  if (value === null || value === '' || norm(value) === 'nenhum') return null;
  let v = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) v += 'T00:00';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(v)) v += '-03:00';
  const t = Date.parse(v);
  if (Number.isNaN(t)) throw new ProjectInputError(`${what} "${value}" inválido: use AAAA-MM-DDTHH:MM (horário de Brasília).`);
  return new Date(t).toISOString();
}

/** Campos do link a gravar (`partial`: só os que vieram, para editar); `current` = o link antes (para checar o horário) */
export function linkFields(input, { partial = false, current = null } = {}) {
  const out = {};
  if (!partial || input.titulo !== undefined) {
    const title = String(input.titulo ?? '').trim().slice(0, 80);
    if (!title) throw new ProjectInputError('O link precisa de um título.');
    out.title = title;
  }
  if (!partial || input.url !== undefined) {
    const url = String(input.url ?? '').trim();
    if (!isHttpUrl(url)) throw new ProjectInputError(`Endereço "${url}" inválido: use http(s)://…`);
    out.url = url;
  }
  if (input.descricao !== undefined) out.description = String(input.descricao ?? '').trim().slice(0, 160) || null;
  if (input.grupo !== undefined) out.group_label = String(input.grupo ?? '').trim().slice(0, 40) || null;
  if (input.ligado !== undefined) out.enabled = bool(input.ligado);
  if (input.destaque !== undefined) out.highlight = bool(input.destaque);
  if (input.contagem !== undefined) out.countdown = bool(input.contagem);
  if (input.aparece_em !== undefined) out.starts_at = parseDateTime(input.aparece_em, 'aparece_em');
  if (input.some_em !== undefined) out.ends_at = parseDateTime(input.some_em, 'some_em');
  const starts = out.starts_at !== undefined ? out.starts_at : current?.starts_at;
  const ends = out.ends_at !== undefined ? out.ends_at : current?.ends_at;
  if (starts && ends && Date.parse(ends) <= Date.parse(starts)) throw new ProjectInputError('"some_em" precisa ser depois de "aparece_em".');
  return out;
}

export function describeLink(l, now = Date.now()) {
  return {
    id: l.id,
    titulo: l.title,
    url: l.url,
    descricao: l.description || '',
    grupo: l.group_label || null,
    situacao: LINK_STATUS[linkStatus(l, now)],
    ligado: l.enabled,
    destaque: l.highlight,
    aparece_em: l.starts_at,
    some_em: l.ends_at,
    contagem_regressiva: l.countdown,
  };
}
