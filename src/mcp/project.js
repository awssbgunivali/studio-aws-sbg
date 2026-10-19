import { MODES } from '../data/modes';
import { SLIDE_TYPES, createSlide } from '../data/slideTypes';
import { GRADIENTS, GRID_SIZES, KIT, THEMES, getDefaultGlobalSettings, sanitizeGlobalSettings } from '../data/theme';
import { COMPOSITIONS, GRID_LINES, PHOTO_FILTERS, PHOTO_LAYOUTS, PHOTO_SIZES } from '../data/compositions';
import { GRID_PATTERNS } from '../data/gridPatterns';
import { projectTitleOf } from '../utils/projectTitle';
import { gridMetrics } from '../utils/gridMetrics';
import { ARROW_DIRS, CHIP_ICONS, createElement } from '../data/freeElements';
import { BRAND_ICONS, ICON_COLORS } from '../data/brand';
import { applyEventToSlides } from '../lib/fillFromSite';
import { mascotUrl as mascotSrc } from '../lib/groupBrand';
import { eventSpeakers, summary as eventSummary } from '../lib/eventData';
import { CERTIFICATE_BADGES, CERTIFICATE_BADGE_POSITIONS } from '../utils/certificates';

export { pickDefaultEvent } from '../lib/eventData';

// Regras de projeto do Studio para o servidor MCP (src/mcp/server). O Claude manda formato, slides e
// estilo; aqui vira EXATAMENTE o JSON que o Studio salva (studio_projects.data), montado com as mesmas funções do app
// (createSlide, sanitizeGlobalSettings...). Assim o material criado pelo Claude abre no Studio igual a um feito à mão.
// Este arquivo é empacotado para a Edge Function por `npm run build:mcp` (não pode usar React nem nada do navegador).

/** Todos os formatos do Studio (quem pode o quê segue os cargos: o palestrante só faz apresentação) */
export const MCP_MODES = Object.keys(MODES);
/** Os posts (carrosséis): só neles entram ícones automáticos e a foto automática da capa */
const POST_MODES = ['content', 'event'];
/** Formatos que puxam os dados de um evento do site (mesma rotina do botão "Evento do site") */
export const EVENT_MODES = ['event', 'waiting', 'meetup', 'certificate', 'presentation'];

/** Mesmo valor de PROJECT_FILE_VERSION (state/AppStateContext.jsx), que não dá para importar aqui (React) */
const FILE_VERSION = 1;
const MAX_SLIDES = 10;
const MAX_DECK_SLIDES = 30;
const MAX_TEXT = 2000;

// Campos que o Claude preenche: todo campo de texto (ou liga/desliga) do tipo de slide, menos imagens, cor e os de
// layout (que continuam do Studio ou têm campo próprio: foto, cor, logo do certificado)
const NOT_FIELDS = /(Img|Url|Image)$|^(color|variant|imageAlign|badge|badgePosition|previewName|sponsorsFromSite)$/;
const FIELD_HELP = {
  items: 'tópicos, um por linha (linha começando com "- " vira subtópico)',
  code: 'o código (quebras de linha com \\n)',
  language: 'linguagem do código (Python, JavaScript...)',
  notes: 'notas do apresentador (aparecem só no modo Apresentar e no .pptx)',
  leftTitle: 'título da coluna da esquerda', leftItems: 'itens da esquerda, um por linha',
  rightTitle: 'título da coluna da direita', rightItems: 'itens da direita, um por linha',
  highlights: 'destaques, um por linha',
  kicker: 'chamada curta acima do título',
  event: 'nome do evento (capa da apresentação)',
  hours: 'carga horária, ex.: "2 horas"',
  signer1Name: 'quem assina (o líder, por padrão)', signer1Role: 'cargo de quem assina',
  signer2Name: 'segunda assinatura (opcional)', signer2Role: 'cargo da segunda assinatura',
  qrLink: 'link que vira QR code no slide final',
  numbered: 'true = tópicos numerados',
  showSponsors: 'true = mostra a faixa de apoiadores',
  title: 'título (curto e forte)',
  content: 'texto de apoio (quebras de linha com \\n)',
  date: 'data e hora, ex.: "12 NOV • 19:00"',
  location: 'local',
  tags: 'hashtags separadas por espaço, ex.: "#AWS #Lambda"',
  speakerName: 'nome do palestrante',
  speakerRole: 'cargo / empresa do palestrante',
  agendaText: 'uma linha por item, ex.: "19:00 - Recepção"',
};

// Opções de estilo (globalSettings) que o Claude escolhe; tudo fora disso continua no padrão
const STYLE_OPTIONS = {
  theme: Object.fromEntries(Object.entries(THEMES).map(([k, v]) => [k, v.label])),
  pattern: Object.fromEntries(Object.entries(GRID_PATTERNS).map(([k, v]) => [k, v.label])),
  composition: Object.fromEntries(Object.entries(COMPOSITIONS).map(([k, v]) => [k, `${v.label}: ${v.hint}`])),
  gridLines: Object.fromEntries(Object.entries(GRID_LINES).map(([k, v]) => [k, v.label])),
  blockGradient: { auto: 'Automático (combina com a cor)', ...Object.fromEntries(Object.entries(GRADIENTS).map(([k, v]) => [k, v.label])) },
  gridSize: Object.fromEntries(Object.entries(GRID_SIZES).map(([k, v]) => [k, v.label])),
};
const STYLE_KEYS = Object.keys(STYLE_OPTIONS);

// Cores de destaque do kit (com nome, para o Claude escolher por intenção)
const COLORS = {
  roxo: KIT.purple, 'roxo-forte': KIT.purpleStrong, magenta: KIT.magenta, 'magenta-forte': KIT.magentaStrong,
  azul: KIT.sky, 'azul-forte': KIT.skyStrong, verde: KIT.mint, 'verde-forte': KIT.mintStrong,
  laranja: KIT.orange, 'laranja-forte': KIT.orangeStrong,
};
const HEX = /^#[0-9a-f]{6}$/i;

/**
 * Visuais prontos: combinações de tema, padrão de blocos, composição, grade e paleta que ficam boas juntas. O Claude
 * escolhe um pelo nome (ou o servidor sorteia um diferente dos últimos materiais); `estilo` ainda ajusta por cima.
 * As cores da paleta se alternam entre os slides (o ritmo do carrossel).
 */
export const LOOKS = {
  'noite-roxa': { descricao: 'Escuro com escadinha e destaques roxo/magenta: o visual clássico do grupo', estilo: { theme: 'sbg-dark', pattern: 'stairs', composition: 'open', gridLines: 'lines', blockGradient: 'auto' }, cores: ['roxo', 'magenta', 'azul', 'roxo'] },
  'neon-verde': { descricao: 'Escuro, faixa atrás do texto, pontos e células acesas em verde/azul: tech, energético', estilo: { theme: 'sbg-dark', pattern: 'constellation', composition: 'band', gridLines: 'dots', blockGradient: 'lime' }, cores: ['verde', 'azul', 'verde', 'laranja'] },
  aurora: { descricao: 'Degradê aurora (roxo → azul → branco) com cartão branco: leve e moderno', estilo: { theme: 'grad-aurora', pattern: 'gradient', composition: 'card', gridLines: 'fine', blockGradient: 'aurora' }, cores: ['roxo-forte', 'azul-forte', 'roxo-forte'] },
  'por-do-sol': { descricao: 'Degradê magenta → laranja, painel embaixo e escadinha em degradê: vibrante, para eventos', estilo: { theme: 'grad-sunset', pattern: 'stairs-gradient', composition: 'panel-bottom', gridLines: 'lines', blockGradient: 'sunset' }, cores: ['magenta-forte', 'laranja-forte', 'magenta-forte'] },
  papel: { descricao: 'Claro, grade aberta e escadinha dupla colorida: limpo, bom para conteúdo didático', estilo: { theme: 'sbg-light', pattern: 'stairs-double', composition: 'open', gridLines: 'lines', blockGradient: 'auto' }, cores: ['roxo-forte', 'azul-forte', 'verde-forte', 'laranja-forte'] },
  candy: { descricao: 'Degradê candy (lilás → rosa → laranja), escadinha dupla e cruzes: divertido', estilo: { theme: 'grad-candy', pattern: 'stairs-double', composition: 'card', gridLines: 'cross', blockGradient: 'candy' }, cores: ['roxo-forte', 'magenta-forte', 'laranja-forte'] },
  'azul-profundo': { descricao: 'Fundo azul profundo, faixa lateral e grade fina: sóbrio, institucional', estilo: { theme: 'sbg-deep-blue', pattern: 'strip', composition: 'panel-top', gridLines: 'fine', blockGradient: 'aurora' }, cores: ['azul', 'verde', 'azul'] },
  'bloco-roxo': { descricao: 'Fundo roxo inteiro, escadinha em degradê e grade aberta: forte, chama atenção', estilo: { theme: 'sbg-purple', pattern: 'stairs-gradient', composition: 'open', gridLines: 'lines', blockGradient: 'sunset' }, cores: ['roxo'] },
  'laranja-kit': { descricao: 'Fundo laranja com cantos e faixa: quente, bom para chamadas e avisos', estilo: { theme: 'sbg-orange', pattern: 'corners', composition: 'band', gridLines: 'lines', blockGradient: 'sunset' }, cores: ['laranja'] },
};

/** Fotos: posição, tamanho e filtro (o escurecimento para o texto ficar legível é automático no Studio) */
const PHOTO_OPTIONS = {
  posicao: Object.fromEntries(Object.entries(PHOTO_LAYOUTS).map(([k, v]) => [k, v.label])),
  tamanho: Object.fromEntries(Object.entries(PHOTO_SIZES).map(([k, v]) => [k, v.label])),
  filtro: Object.fromEntries(Object.entries(PHOTO_FILTERS).map(([k, v]) => [k, v.label])),
};
const SLIDE_KEYS = ['tipo', 'type', 'cor', 'color', 'foto', 'foto_posicao', 'foto_tamanho', 'foto_filtro', 'elementos', 'ocultar', 'badge', 'badgePosition', 'imagem', 'icone_titulo', 'mascote'];
/** Fundos degradê da marca (bucket brand, fundos/endcard-N.jpg), usados como foto do slide */
const BRAND_BACKGROUNDS = ['fundo-1', 'fundo-2', 'fundo-3', 'fundo-4', 'fundo-5', 'fundo-6'];

// ---------------------------------------------------------------- elementos (componentes livres do Studio)
// O Claude escolhe o elemento e um LUGAR com nome; a posição exata (em células) é calculada aqui, sempre na faixa de
// cima (linhas 1-2) ou de baixo (as 2 antes da última), que é onde o Studio faz o texto desviar dos elementos. Assim
// nada cai em cima do título, e os elementos também desviam do contador, das hashtags e do "Deslize".
const MAX_ELEMENTOS = 4;
const ELEMENT_COLORS = { verde: 'mint', roxo: 'purple', laranja: 'amber', azul: 'blue', magenta: 'magenta', rosa: 'magenta', branco: 'white', escuro: 'grey-850' };
const SLOTS = ['topo-esquerda', 'topo-centro', 'topo-direita', 'base-esquerda', 'base-centro', 'base-direita'];
const ICONS = Object.fromEntries(BRAND_ICONS.map((i) => [i.id, i.label]));
const ELEMENT_TYPES = {
  icone: { descricao: 'Ícone da marca AWS (2x2 células; "tamanho": "p" = 1x1)', campos: { icone: ICONS, cor: 'cor do ícone' } },
  selo: { descricao: 'Selo de destaque com texto curto (ex.: "NOVO", "GRATUITO", "VAGAS LIMITADAS"), 1 linha', campos: { texto: 'até 18 caracteres', cor: 'cor do fundo' } },
  data: { descricao: 'Chip com ícone e texto (data, hora, local, pessoas), 1 linha', campos: { texto: 'ex.: "20 OUT · 19h"', icone: CHIP_ICONS, cor: 'cor da célula do ícone' } },
  bloco: { descricao: 'Bloco colorido decorativo (1x1; "tamanho": "g" = 2x2)', campos: { cor: 'cor', estilo: { solid: 'cheio', outline: 'só contorno' } } },
  seta: { descricao: 'Seta (1x1; "tamanho": "g" = 2x2), boa para "deslize" ou para apontar', campos: { direcao: ARROW_DIRS, cor: 'cor' } },
  mascote: { descricao: 'A Aurora, mascote do grupo (2x2). Todo carrossel leva o mascote em pelo menos um slide (se faltar, o servidor coloca na chamada final)', campos: {} },
  logo: { descricao: 'Logo oficial (2x1), em uma cor só que se adapta ao fundo', campos: { variante: { aws: 'AWS', 'builder-center': 'AWS Builder Center' } } },
  qr: { descricao: 'QR code de um link (2x2), ex.: inscrição do evento', campos: { url: 'https://...' } },
};
const COMPONENT_KEYS = { contador: 'counter', hashtags: 'tags', deslize: 'swipe' };

const elementColor = (v) => {
  const k = String(v ?? '').trim().toLowerCase();
  return ELEMENT_COLORS[k] ?? (ICON_COLORS.some((c) => c.id === k) ? k : '');
};
const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
// Largura do texto em células (fonte mono do selo/chip: cerca de 0,2 célula por caractere, mais as margens)
const textCells = (text, extra, min, max) => Math.min(Math.max(Math.ceil(String(text).length * 0.2 + extra), min), max);

/** Monta o elemento pedido (sem posição) ou devolve a mensagem do que está errado */
function elementFrom(req, brandBase) {
  const tipo = req?.tipo;
  const big = req?.tamanho === 'g';
  const small = req?.tamanho === 'p';
  const cor = elementColor(req?.cor);
  if (req?.cor && !cor) return `cor "${req.cor}" não existe (use ${Object.keys(ELEMENT_COLORS).join(', ')})`;
  switch (tipo) {
    case 'icone':
      if (!ICONS[req.icone]) return `ícone "${req.icone}" não existe (use ${Object.keys(ICONS).join(', ')})`;
      // Em célula colorida (como os ícones dos títulos) por padrão; "estilo": "solto" deixa só o desenho
      return { kind: 'icon', icon: req.icone, color: cor, w: small ? 1 : 2, h: small ? 1 : 2, reserve: true, boxed: req.estilo !== 'solto' };
    case 'selo': {
      const texto = String(req.texto ?? '').trim().slice(0, 18);
      if (!texto) return 'selo sem texto';
      return { kind: 'badge', text: texto, color: cor || 'magenta', w: textCells(texto, 1.2, 2, 6), h: 1 };
    }
    case 'data': {
      const texto = String(req.texto ?? '').trim().slice(0, 40);
      if (!texto) return 'chip de data sem texto';
      const icon = CHIP_ICONS[req.icone] ? req.icone : 'calendar';
      return { kind: 'chip', icon, text: texto, color: cor, w: textCells(texto, 2, 3, 9), h: 1 };
    }
    case 'bloco':
      return { kind: 'shape', color: cor || 'purple', style: req.estilo === 'outline' ? 'outline' : 'solid', w: big ? 2 : 1, h: big ? 2 : 1 };
    case 'seta':
      return { kind: 'arrow', dir: ARROW_DIRS[req.direcao] ? req.direcao : 'right', color: cor, w: big ? 2 : 1, h: big ? 2 : 1 };
    case 'mascote':
      if (!mascotSrc()) return 'este grupo não tem mascote cadastrado';
      return { kind: 'image', src: mascotSrc(), fit: 'contain', w: 2, h: 2 };
    case 'logo': {
      if (!brandBase) return 'logo indisponível aqui';
      const file = req.variante === 'builder-center' ? 'builder-center-preta.png' : 'aws-preta.png';
      return { kind: 'image', src: `${brandBase}logos/${file}`, fit: 'contain', invert: true, w: 2, h: 1 };
    }
    case 'qr': {
      const url = String(req.url ?? '').trim();
      if (!/^https?:\/\/\S+$/.test(url)) return 'QR code precisa de uma URL https://';
      return { kind: 'qr', url, w: 2, h: 2 };
    }
    default:
      return `tipo de elemento "${tipo}" não existe (use ${Object.keys(ELEMENT_TYPES).join(', ')})`;
  }
}

/** Primeira posição livre no lugar pedido: varre a linha a partir do canto (ou do centro) até achar espaço */
function findSpot(slot, w, h, { cols, rows }, taken) {
  const y = slot.startsWith('topo') ? 1 : rows - 1 - h;
  const min = 1;
  const max = cols - 1 - w;
  if (max < min) return null;
  let xs = Array.from({ length: max - min + 1 }, (_, k) => min + k);
  if (slot.endsWith('direita')) xs = xs.reverse();
  if (slot.endsWith('centro')) {
    const mid = (cols - w) / 2;
    xs = xs.sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  }
  for (const x of xs) {
    const rect = { x, y, w, h };
    if (!taken.some((t) => overlaps(rect, t))) return rect;
  }
  return null;
}

/** Componentes escondidos (ocultar) e elementos pedidos, posicionados sem cair no texto nem uns nos outros */
function applyElements(slide, s, i, mode, gridSize, avisos, brandBase) {
  const hide = (Array.isArray(s.ocultar) ? s.ocultar : []).map((k) => {
    if (!COMPONENT_KEYS[k]) avisos.push(`Slide ${i + 1}: ocultar "${k}" não existe (use ${Object.keys(COMPONENT_KEYS).join(', ')}).`);
    return COMPONENT_KEYS[k];
  });
  slide.elements = (slide.elements ?? []).filter((e) => !hide.includes(e.kind));
  const list = Array.isArray(s.elementos) ? s.elementos : [];
  if (list.length > MAX_ELEMENTOS) avisos.push(`Slide ${i + 1}: no máximo ${MAX_ELEMENTOS} elementos; os demais foram ignorados.`);
  const metrics = gridMetrics(mode, gridSize);
  const taken = slide.elements.map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h }));
  for (const req of list.slice(0, MAX_ELEMENTOS)) {
    // Mascote pedido num slide que tem lugar para ele: vai para o lugar dele no layout
    if (req?.tipo === 'mascote' && 'mascotUrl' in slide && mascotSrc()) {
      slide.mascotUrl = mascotSrc();
      if (req.tamanho === 'g') slide.mascotScale = 150;
      continue;
    }
    const el = elementFrom(req, brandBase);
    if (typeof el === 'string') { avisos.push(`Slide ${i + 1}: elemento ignorado: ${el}.`); continue; }
    const slot = SLOTS.includes(req?.posicao) ? req.posicao : 'topo-esquerda';
    if (req?.posicao && !SLOTS.includes(req.posicao)) avisos.push(`Slide ${i + 1}: posição "${req.posicao}" não existe; ficou "topo-esquerda".`);
    const spot = findSpot(slot, el.w, el.h, metrics, taken);
    if (!spot) { avisos.push(`Slide ${i + 1}: sem espaço para o ${req.tipo} em "${slot}" (tente outra posição ou um tamanho menor).`); continue; }
    const { kind, ...rest } = el;
    slide.elements.push(createElement(kind, metrics, { ...rest, at: { x: spot.x, y: spot.y } }));
    taken.push(spot);
  }
}

/** Coloca um elemento no primeiro dos lugares que tiver espaço; devolve se conseguiu */
function placeFirst(slide, el, slots, metrics) {
  const taken = (slide.elements ?? []).map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h }));
  for (const slot of slots) {
    const spot = findSpot(slot, el.w, el.h, metrics, taken);
    if (!spot) continue;
    const { kind, ...rest } = el;
    slide.elements = [...(slide.elements ?? []), createElement(kind, metrics, { ...rest, at: { x: spot.x, y: spot.y } })];
    return true;
  }
  return false;
}

// Ícone automático de cada tipo de slide (os tópicos alternam, para o carrossel não repetir o mesmo desenho)
/** Tipos com a célula colorida do título, onde o ícone do kit entra (mesma lista do painel do Studio) */
const TITLE_ICON_TYPES = new Set(['content', 'agenda', 'sponsors', 'deck-bullets', 'deck-image', 'deck-code']);
const AUTO_ICON = { agenda: ['clock'], sponsors: ['teams'], 'deck-bullets': ['bolt', 'ladder', 'key'], 'deck-image': ['drop'], 'deck-code': ['wrench'], content: ['key', 'wrench', 'ladder', 'drop', 'bolt', 'trophy', 'bracket-smile'] };
const isMascot = (e) => e?.kind === 'image' && Boolean(e.src) && e.src === mascotSrc();

/**
 * Deixa o carrossel com a cara do grupo mesmo quando o pedido não fala de design: o slide sem elementos ganha um ícone
 * da AWS ligado ao tipo dele (na cor do slide; escuro nos fundos coloridos e degradês), e o mascote entra em pelo
 * menos um slide (de preferência a chamada final). Devolve o que foi colocado, para o Claude contar.
 */
function decorate(built, explicit, mode, globalSettings, { icons: withIcons = true, event = null } = {}) {
  const metrics = gridMetrics(mode, globalSettings.gridSize);
  const notes = [];
  let topic = 0;
  // Evento do site com link do Meetup: QR de inscrição na chamada final (se ainda não tiver um)
  const meetup = cleanLink(event?.meetup_url);
  if (withIcons && meetup && !built.some((sl) => (sl.elements ?? []).some((e) => e.kind === 'qr'))) {
    const last = [...built].reverse().find((sl) => sl.type === 'backcover');
    if (last && placeFirst(last, { kind: 'qr', url: meetup, w: 2, h: 2 }, ['topo-esquerda', 'topo-centro', 'base-centro'], metrics)) {
      notes.push(`slide ${built.indexOf(last) + 1}: QR de inscrição (${meetup})`);
    }
  }
  // Ícone do kit DENTRO do layout: na célula colorida do título (no lugar do número), nos tipos que têm essa célula.
  // Ícone solto no canto parecia "quebrado" e fora de lugar; no título ele faz parte do desenho.
  built.forEach((slide, i) => {
    const isTopic = slide.type === 'content';
    const k = isTopic ? topic++ : 0;
    if (!withIcons || !TITLE_ICON_TYPES.has(slide.type) || slide.badgeIcon) return;
    const icons = AUTO_ICON[slide.type] ?? ['bolt'];
    slide.badgeIcon = icons[k % icons.length];
    notes.push(`slide ${i + 1}: ícone ${slide.badgeIcon} no título`);
  });
  // Mascote: no lugar dele no layout (acima do título na chamada final e no slide final da apresentação, no fim da
  // linha de data no banner do Meetup, o espaço próprio no banner do clube e na tela de espera, a logo do certificado)
  // Grupo sem mascote cadastrado: não há o que colocar (conta como "já tem" para pular tudo abaixo)
  const hasMascot = !mascotSrc() || built.some((sl) => (sl.elements ?? []).some(isMascot) || sl.mascotUrl || ['mascot', 'both'].includes(sl.badge));
  const slots = built.filter((sl) => 'mascotUrl' in sl);
  const ownSpot = slots.find((sl) => sl.type === 'backcover' || sl.type === 'deck-end') ?? slots.at(-1);
  const certificate = built.find((sl) => sl.type === 'certificate');
  if (!hasMascot && ownSpot) {
    ownSpot.mascotUrl = mascotSrc();
    // Na chamada final e no slide final ele tem espaço: 3 células, para ter presença (não um adesivo pequeno)
    if (ownSpot.type === 'backcover' || ownSpot.type === 'deck-end') ownSpot.mascotScale = 150;
    notes.push(`slide ${built.indexOf(ownSpot) + 1}: mascote (no lugar dele no layout)`);
  } else if (!hasMascot && certificate) {
    certificate.badge = certificate.badge === 'aws' ? 'both' : 'mascot';
    notes.push(`slide ${built.indexOf(certificate) + 1}: mascote na logo do certificado`);
  } else if (!hasMascot) {
    // Sem slide com lugar para o mascote (ex.: carrossel sem chamada final): entra como elemento, 2x2, num canto
    for (const i of [...built.keys()].reverse()) {
      if (placeFirst(built[i], { kind: 'image', src: mascotSrc(), fit: 'contain', w: 2, h: 2 }, ['base-direita', 'base-esquerda', 'topo-direita', 'topo-esquerda'], metrics)) {
        notes.push(`slide ${i + 1}: mascote`);
        break;
      }
    }
  }
  return notes;
}

import { ProjectInputError } from './errors';

export { ProjectInputError };
// Projetos (pastas), tarefas e links: regras em workspace.js, empacotadas junto para o servidor
export * from './workspace';

// Textos de EXEMPLO do Studio (instruções para quem edita, não texto de verdade): se o Claude não mandou o campo, ele
// fica vazio em vez de aparecer "Seu nome" ou "Resuma em uma frase..." no material. Os outros padrões (hashtags, a
// chamada final, os dados do clube, o texto do certificado...) são bons e continuam.
const PLACEHOLDERS = {
  cover: ['title', 'date'],
  content: ['title', 'content'],
  speaker: ['title', 'speakerName', 'speakerRole'],
  waiting: ['date'],
  meetup: ['title', 'date'],
  'deck-title': ['title', 'content', 'speakerName', 'speakerRole'],
  'deck-section': ['title', 'content'],
  'deck-bullets': ['title', 'items'],
  'deck-image': ['title'],
  'deck-quote': ['title', 'content'],
};
const isPlaceholder = (type, mode, field, value) => {
  if (type === 'cover' && field === 'content') return mode === 'content' && value === SLIDE_TYPES.cover.defaultData('content').content;
  if (type === 'cover' && field === 'title') return value === SLIDE_TYPES.cover.defaultData('content').title;
  return (PLACEHOLDERS[type] ?? []).includes(field) && value === SLIDE_TYPES[type].defaultData(mode)[field];
};

const fieldsOf = (type, mode) => {
  const defaults = SLIDE_TYPES[type].defaultData(mode);
  return Object.keys(defaults).filter((f) => !NOT_FIELDS.test(f) && ['string', 'boolean'].includes(typeof defaults[f]));
};
const helpOf = (type, mode, f) => {
  if (FIELD_HELP[f]) return FIELD_HELP[f];
  const v = SLIDE_TYPES[type].defaultData(mode)[f];
  return typeof v === 'boolean' ? 'true ou false' : v ? `texto (ex.: "${String(v).replace(/\n/g, ' / ').slice(0, 50)}")` : 'texto';
};

/** Cor por nome do kit ("verde") ou hexadecimal; '' se não for válida */
export function resolveColor(value) {
  const v = String(value ?? '').trim();
  if (COLORS[v.toLowerCase()]) return COLORS[v.toLowerCase()];
  return HEX.test(v) ? v.toUpperCase() : '';
}

/** Tudo o que o Claude precisa saber para montar um material (ferramenta listar_opcoes) */
export function describeOptions() {
  return {
    formatos: Object.fromEntries(MCP_MODES.map((mode) => [mode, {
      nome: MODES[mode].label,
      descricao: MODES[mode].description,
      tipos_de_slide: MODES[mode].slideTypes.map((type) => ({
        tipo: type,
        nome: SLIDE_TYPES[type].label,
        campos: Object.fromEntries(fieldsOf(type, mode).map((f) => [f, helpOf(type, mode, f)])),
      })),
      exemplo_de_ordem: MODES[mode].getDefaultSlides().map((s) => s.type),
      ...(EVENT_MODES.includes(mode) ? { evento_do_site: 'Passe evento_id (ou deixe o próximo evento entrar sozinho) para preencher com os dados reais.' } : {}),
      ...(mode === 'certificate' ? { logo: { badge: Object.fromEntries(Object.entries(CERTIFICATE_BADGES).map(([k, v]) => [k, v.label])), badgePosition: CERTIFICATE_BADGE_POSITIONS } } : {}),
    }])),
    visuais: Object.fromEntries(Object.entries(LOOKS).map(([k, v]) => [k, v.descricao])),
    estilo: STYLE_OPTIONS,
    cores: COLORS,
    elementos: {
      como_usar: 'Prefira o que é DO LAYOUT: "icone_titulo" (ícone na célula do título dos tipos content, agenda, sponsors, deck-bullets, deck-image, deck-code) e "mascote": true (o mascote no lugar dele: backcover, deck-end, meetup, club, waiting). Elementos soltos ("elementos": [{ tipo, posicao, ...campos }], até 4) ficam na faixa de cima ou de baixo, sem cobrir o texto; use com moderação (selo na capa, chip de data, QR). Ícone solto vem em célula colorida ("estilo": "solto" tira a célula). "ocultar": ["hashtags", "deslize", "contador"] tira os componentes padrão.',
      tipos: ELEMENT_TYPES,
      posicoes: SLOTS,
      cores: Object.keys(ELEMENT_COLORS),
    },
    fotos: { ...PHOTO_OPTIONS, fundos_da_marca: BRAND_BACKGROUNDS, como_usar: 'Em qualquer slide: foto (URL de listar_fotos, ou um fundo degradê da marca: "fundo-1" a "fundo-6"), foto_posicao, foto_tamanho (para right/left/top/bottom) e foto_filtro. Sem foto nenhuma no carrossel, o servidor põe na capa uma foto real da galeria ligada ao tema.' },
    automatico: 'Sempre: o mascote em pelo menos um slide. Com "decoracao" (padrão true): ícone da AWS nos slides sem elementos e foto real da galeria na capa quando nenhum slide tem foto. "decoracao": false desliga os ícones e a foto automática.',
    limites: { slides: `1 a ${MAX_SLIDES}`, texto_por_campo: MAX_TEXT },
    dicas: [
      'Sempre escolha um visual (ou peça "surpresa"); sem ele o servidor sorteia um diferente dos últimos materiais. "igual_ultimo" repete o visual do material anterior.',
      'Uma foto da galeria na capa (posicao full ou right) deixa o carrossel bem mais forte; nos tópicos, use com moderação.',
      'Dê personalidade pelo layout: icone_titulo ligado ao assunto de cada tópico (o servidor escolhe um se você não escolher), o mascote na chamada final ("mascote": true) e, no máximo, 1 elemento solto por slide (um selo "NOVO" na capa, o chip de data, o QR de inscrição).',
      'O primeiro slide costuma ser a capa (cover) e o último a chamada final (backcover).',
      'Uma ideia por slide; títulos curtos. A cor de cada slide pode variar para dar ritmo ao carrossel.',
      'Para "seguir a linha da última vez", leia o material anterior (materiais_recentes / ler_material) e repita o estilo e as cores.',
      'Para variar, troque o padrão de blocos (pattern), a composição e as cores entre um material e outro.',
    ],
  };
}

/**
 * Monta o projeto do Studio. `slides`: [{ tipo|type, cor|color, foto..., title, content, ... }]; `visual`: nome de LOOKS;
 * `estilo`: chaves de STYLE_OPTIONS (theme, pattern...) por cima do visual e `cor` (destaque padrão dos slides);
 * `cores`: paleta que se alterna entre os slides (vence a do visual). `photoPrefixes`: começos de URL aceitos para
 * fotos (as da galeria do grupo; vazio = qualquer https). Devolve { title, mode, data, avisos, visual }.
 */
export function buildProject({ formato, titulo = '', slides, visual = '', estilo = {}, cores, legenda = '', decoracao = true }, { photoPrefixes = [], brandBase = '', event = null, profile = null, leaderName = '' } = {}) {
  const mode = formato;
  if (!MCP_MODES.includes(mode)) throw new ProjectInputError(`Formato "${mode}" não disponível. Use: ${MCP_MODES.join(', ')}.`);
  if (!Array.isArray(slides) || slides.length === 0) throw new ProjectInputError('Mande pelo menos 1 slide.');
  const maxSlides = mode === 'presentation' ? MAX_DECK_SLIDES : MAX_SLIDES;
  if (slides.length > maxSlides) throw new ProjectInputError(`No máximo ${maxSlides} slides.`);
  const avisos = [];
  const look = visual ? LOOKS[visual] : null;
  if (visual && !look) avisos.push(`Visual "${visual}" não existe; use um de listar_opcoes.`);
  const style = { ...(look?.estilo ?? {}), ...(estilo && typeof estilo === 'object' ? estilo : {}) };
  const palette = (Array.isArray(cores) && cores.length ? cores : look?.cores ?? []).map(resolveColor).filter(Boolean);
  const defaultColor = resolveColor(style.cor ?? style.color);
  if ((style.cor ?? style.color) && !defaultColor) avisos.push(`Cor "${style.cor ?? style.color}" inválida: ficou a cor padrão de cada slide.`);

  const pendingElements = []; // posicionados depois do estilo, porque o tamanho da grade (gridSize) muda as células
  const built = slides.map((input, i) => {
    const s = input && typeof input === 'object' ? input : {};
    const type = s.tipo ?? s.type;
    if (!MODES[mode].slideTypes.includes(type)) {
      throw new ProjectInputError(`Slide ${i + 1}: tipo "${type}" não existe em ${MODES[mode].label}. Use: ${MODES[mode].slideTypes.join(', ')}.`);
    }
    const slide = createSlide(type, mode);
    // O mascote (que o Studio põe por padrão) quem decide é a decoração: assim não sai duplicado quando o Claude o
    // coloca em outro slide, e respeita decoracao/mascote do pedido
    if ('mascotUrl' in slide) slide.mascotUrl = '';
    if (type === 'certificate') slide.badge = 'none';
    const allowed = fieldsOf(type, mode);
    for (const [key, value] of Object.entries(s)) {
      if (SLIDE_KEYS.includes(key)) continue;
      if (!allowed.includes(key)) { avisos.push(`Slide ${i + 1}: campo "${key}" ignorado (não existe em ${SLIDE_TYPES[type].label}).`); continue; }
      const kind = typeof slide[key];
      if (kind === 'boolean') slide[key] = value === true || value === 'true' || value === 'sim';
      else if (typeof value === 'string') slide[key] = value.slice(0, MAX_TEXT);
    }
    if (type === 'certificate') applyBadge(slide, s, i, avisos);
    // Ícone na célula do título (tópicos, agenda, apoiadores, slides de apresentação) e mascote no lugar dele
    if (s.icone_titulo !== undefined) {
      if (!TITLE_ICON_TYPES.has(type)) avisos.push(`Slide ${i + 1}: icone_titulo só vale em ${[...TITLE_ICON_TYPES].join(', ')}.`);
      else if (!ICONS[s.icone_titulo]) avisos.push(`Slide ${i + 1}: ícone "${s.icone_titulo}" não existe (use ${Object.keys(ICONS).join(', ')}).`);
      else slide.badgeIcon = s.icone_titulo;
    }
    if (s.mascote === true || s.mascote === 'sim') {
      if (!mascotSrc()) avisos.push(`Slide ${i + 1}: este grupo não tem mascote cadastrado.`);
      else if ('mascotUrl' in slide) slide.mascotUrl = mascotSrc();
      else avisos.push(`Slide ${i + 1}: "mascote" só vale nos slides com lugar para ele (backcover, deck-end, meetup, club, waiting); nos outros, use o elemento "mascote".`);
    }
    for (const f of [...(PLACEHOLDERS[type] ?? []), ...(type === 'cover' ? ['content'] : [])]) {
      if (s[f] === undefined && isPlaceholder(type, mode, f, slide[f])) slide[f] = '';
    }
    // Imagem do conteúdo (tópico do carrossel, slide de imagem da apresentação), da galeria do grupo
    if (s.imagem !== undefined) applyImage(slide, s, i, photoPrefixes, avisos);
    const ownColor = resolveColor(s.cor ?? s.color);
    if ((s.cor ?? s.color) && !ownColor) avisos.push(`Slide ${i + 1}: cor "${s.cor ?? s.color}" inválida.`);
    const paletteColor = palette.length ? palette[i % palette.length] : '';
    if (ownColor || defaultColor || paletteColor) slide.color = ownColor || defaultColor || paletteColor;
    applyPhoto(slide, s, i, photoPrefixes, avisos, brandBase);
    if (s.elementos !== undefined || s.ocultar !== undefined) pendingElements.push([slide, s, i]);
    return slide;
  });

  const settings = getDefaultGlobalSettings();
  for (const key of STYLE_KEYS) {
    if (style[key] === undefined) continue;
    if (STYLE_OPTIONS[key][style[key]]) settings[key] = style[key];
    else avisos.push(`Estilo: ${key} "${style[key]}" não existe; ficou o padrão.`);
  }
  settings.projectTitle = String(titulo ?? '').trim().slice(0, 120);
  settings.caption = String(legenda ?? '').slice(0, 2200);
  const globalSettings = sanitizeGlobalSettings(settings);
  for (const [slide, s, i] of pendingElements) applyElements(slide, s, i, mode, globalSettings.gridSize, avisos, brandBase);
  const explicit = new Set(pendingElements.filter(([, s]) => Array.isArray(s.elementos) && s.elementos.length).map(([slide]) => slide.id));

  // Evento do site: os dados de verdade (data, local, um slide por palestrante com foto e LinkedIn, apoiadores do
  // evento e a programação), pela MESMA rotina do botão "Evento do site" do Studio
  let final = built;
  const automaticos = [];
  if (event && EVENT_MODES.includes(mode)) {
    const r = withEventData(built, event, mode, profile);
    final = r.slides;
    automaticos.push(...r.notes);
  }
  // Apresentação: o palestrante é quem está conectado (como no Studio, que usa o perfil de quem abre)
  if (mode === 'presentation' && profile?.name) {
    for (const sl of final) if (sl.type === 'deck-title' && !sl.speakerName?.trim()) sl.speakerName = profile.name;
  }
  // Slide sem título nenhum: avisa (o Claude pode corrigir)
  final.forEach((sl, i) => { if ('title' in sl && !String(sl.title ?? '').trim() && !['backcover', 'agenda', 'sponsors', 'speaker'].includes(sl.type)) avisos.push(`Slide ${i + 1} (${SLIDE_TYPES[sl.type]?.label}) ficou sem título.`); });
  // Certificado: quem assina por padrão é o líder (como no Studio)
  if (mode === 'certificate' && leaderName) {
    for (const sl of final) if (sl.type === 'certificate' && !sl.signer1Name?.trim()) { sl.signer1Name = leaderName; automaticos.push(`assinatura: ${leaderName} (líder)`); }
  }
  // Decoração automática (ícones nos posts, QR do Meetup); o mascote entra sempre, no lugar que cada formato tem
  automaticos.push(...decorate(final, explicit, mode, globalSettings, { icons: decoracao !== false && POST_MODES.includes(mode), event }));

  const title = projectTitleOf({ slides: final, globalSettings, modeLabel: MODES[mode].label });
  return { title, mode, data: { app: 'aws-posts-builder', version: FILE_VERSION, mode, slides: final, globalSettings }, avisos, visual: look ? visual : '', automaticos };
}

const BR_TZ = 'America/Sao_Paulo';
/** Data do evento no horário de Brasília (meia-noite UTC antiga = só a data, em UTC), com o formato pedido */
export function eventDateBR(iso, format) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const utcMidnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  return d.toLocaleDateString('pt-BR', { timeZone: utcMidnight ? 'UTC' : BR_TZ, ...format });
}

/** Logo do certificado (badge) e posição, validados; sem pedido, o mascote (a cara do grupo) */
function applyBadge(slide, s, i, avisos) {
  if (s.badge !== undefined) {
    if (CERTIFICATE_BADGES[s.badge]) slide.badge = s.badge;
    else avisos.push(`Slide ${i + 1}: badge "${s.badge}" não existe (use ${Object.keys(CERTIFICATE_BADGES).join(', ')}).`);
  }
  if (s.badgePosition !== undefined) {
    if (CERTIFICATE_BADGE_POSITIONS[s.badgePosition]) slide.badgePosition = s.badgePosition;
    else avisos.push(`Slide ${i + 1}: badgePosition "${s.badgePosition}" não existe (use ${Object.keys(CERTIFICATE_BADGE_POSITIONS).join(', ')}).`);
  }
}
/**
 * "TER, 14 DE OUTUBRO • 19:00", como longDate (eventData.js), mas sempre no horário de Brasília: o servidor roda em
 * UTC e, sem isso, um evento das 19h sairia "22:00". Meia-noite (UTC antigo ou de Brasília) = só a data.
 */
export function eventLongDateBR(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const utcMidnight = d.getUTCHours() === 0 && d.getUTCMinutes() === 0;
  const timeZone = utcMidnight ? 'UTC' : BR_TZ;
  const clean = (t) => t.replace(/\./g, '').toUpperCase();
  const day = clean(d.toLocaleDateString('pt-BR', { timeZone, weekday: 'short', day: 'numeric', month: 'long' }));
  const time = d.toLocaleTimeString('pt-BR', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return utcMidnight || time === '00:00' ? day : `${day} • ${time}`;
}

/**
 * Link sem os parâmetros de rastreamento (utm_*, member_id...): o QR fica bem menos denso e a câmera lê de longe.
 * '' se não for um link http(s).
 */
export function cleanLink(url) {
  try {
    const u = new URL(String(url ?? '').trim());
    if (!/^https?:$/.test(u.protocol)) return '';
    for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid|member_id|ref$|referral)/i.test(key)) u.searchParams.delete(key);
    u.hash = '';
    return u.toString();
  } catch {
    return '';
  }
}

/** Aplica o evento do site aos slides, mantendo o que o Claude escreveu de texto de apoio na capa */
function withEventData(slides, event, mode, profile = null) {
  const cover = mode === 'event' ? slides.find((s) => s.type === 'cover') : null;
  const ownContent = cover?.content && cover.content !== SLIDE_TYPES.cover.defaultData(mode).content ? cover.content : '';
  const { slides: next, changes } = applyEventToSlides(mode, slides, event, profile);
  // Datas sempre no horário de Brasília (o servidor roda em UTC)
  for (const s of next) {
    if (s.type === 'waiting' || s.type === 'meetup') s.date = eventLongDateBR(event.date) || s.date;
    if (s.type === 'certificate') s.date = eventDateBR(event.date, { day: 'numeric', month: 'long', year: 'numeric' }) || s.date;
    if (s.type === 'deck-title') s.date = eventDateBR(event.date, { day: '2-digit', month: 'short', year: 'numeric' }).replace(/\./g, '').replace(/ de /gi, ' ').toUpperCase() || s.date;
  }
  const newCover = next.find((s) => s.type === 'cover');
  if (mode === 'event' && newCover) {
    newCover.date = eventLongDateBR(event.date) || newCover.date;
    if (ownContent) newCover.content = ownContent;
    else if (!eventSummary(event.description)) newCover.content = cover?.content ?? newCover.content;
  }
  const speakers = eventSpeakers(event);
  const notes = [`dados do evento "${event.title}": ${changes.join(', ') || 'nada a preencher'}`];
  const withPhoto = speakers.filter((sp) => sp.photo).length;
  if (mode === 'event' && speakers.length) notes.push(`${withPhoto} de ${speakers.length} palestrantes com foto do cadastro`);
  return { slides: next, notes };
}

/** Imagem dentro do conteúdo (campo imageUrl: tópico do carrossel e slide de imagem da apresentação) */
function applyImage(slide, s, i, prefixes, avisos) {
  if (!('imageUrl' in slide)) { avisos.push(`Slide ${i + 1}: "imagem" só vale nos tipos content e deck-image (nos outros, use "foto").`); return; }
  const url = String(s.imagem ?? '').trim();
  const ok = /^https:\/\//.test(url) && (!prefixes.length || prefixes.some((p) => url.startsWith(p)));
  if (!ok) { avisos.push(`Slide ${i + 1}: imagem ignorada (use uma URL de listar_fotos).`); return; }
  slide.imageUrl = url;
}

/** Foto do slide (da galeria): URL, posição, tamanho e filtro, com aviso para o que vier errado */
function applyPhoto(slide, s, i, prefixes, avisos, brandBase = '') {
  let url = String(s.foto ?? '').trim();
  if (!url) return;
  if (BRAND_BACKGROUNDS.includes(url)) {
    if (!brandBase) { avisos.push(`Slide ${i + 1}: fundo da marca indisponível aqui.`); return; }
    url = `${brandBase}fundos/endcard-${url.split('-')[1]}.jpg`;
  }
  const ok = /^https:\/\//.test(url) && (!prefixes.length || prefixes.some((p) => url.startsWith(p)));
  if (!ok) { avisos.push(`Slide ${i + 1}: foto ignorada (use uma URL de listar_fotos).`); return; }
  slide.photo = url;
  const layout = s.foto_posicao ?? 'full';
  slide.photoLayout = PHOTO_LAYOUTS[layout] ? layout : 'full';
  if (!PHOTO_LAYOUTS[layout]) avisos.push(`Slide ${i + 1}: foto_posicao "${layout}" não existe; ficou "full".`);
  if (s.foto_tamanho !== undefined) {
    if (PHOTO_SIZES[s.foto_tamanho]) slide.photoSize = s.foto_tamanho;
    else avisos.push(`Slide ${i + 1}: foto_tamanho "${s.foto_tamanho}" não existe.`);
  }
  if (s.foto_filtro !== undefined) {
    if (PHOTO_FILTERS[s.foto_filtro]) slide.photoFilter = s.foto_filtro;
    else avisos.push(`Slide ${i + 1}: foto_filtro "${s.foto_filtro}" não existe.`);
  }
}

/**
 * Escolhe um visual diferente dos usados nos materiais recentes (`recentSettings`: globalSettings deles). `random`
 * entra só para o teste ser previsível.
 */
export function pickLook(recentSettings = [], random = Math.random) {
  const used = new Set(recentSettings.map((gs) => `${gs?.theme}|${gs?.pattern}`));
  const fresh = Object.keys(LOOKS).filter((k) => !used.has(`${LOOKS[k].estilo.theme}|${LOOKS[k].estilo.pattern}`));
  const pool = fresh.length ? fresh : Object.keys(LOOKS);
  return pool[Math.floor(random() * pool.length) % pool.length];
}

/** Há alguma escolha de design no pedido? (sem nenhuma, o servidor sorteia um visual) */
export const hasDesign = (args) => Boolean(args?.visual) || Boolean(args?.cores?.length)
  || STYLE_KEYS.some((k) => args?.estilo?.[k] !== undefined);

/** O estilo de um material salvo, no mesmo formato que buildProject aceita (para repetir "igual da última vez") */
export function styleOf(data) {
  const gs = data?.globalSettings ?? {};
  const style = Object.fromEntries(STYLE_KEYS.filter((k) => gs[k] !== undefined).map((k) => [k, gs[k]]));
  const colors = (data?.slides ?? []).map((s) => s?.color).filter((c) => HEX.test(c ?? ''));
  return { ...style, cores_dos_slides: colors };
}

/** Resumo dos slides (tipo, cor e textos) de um material salvo, sem imagens */
export function summarizeSlides(data) {
  return (data?.slides ?? []).map((s) => {
    const texts = MODES[data.mode] && SLIDE_TYPES[s?.type] ? fieldsOf(s.type, data.mode) : [];
    const elementos = (s?.elements ?? []).filter((e) => !['counter', 'tags', 'swipe'].includes(e.kind)).map((e) => ({ kind: e.kind, ...(e.icon ? { icone: e.icon } : {}), ...(e.text ? { texto: e.text } : {}), ...(e.color ? { cor: e.color } : {}) }));
    return { tipo: s?.type, cor: s?.color, ...(elementos.length ? { elementos } : {}), ...(s?.photo ? { foto: s.photo, foto_posicao: s.photoLayout || 'full' } : {}), ...Object.fromEntries(texts.filter((f) => typeof s[f] === 'string' && s[f]).map((f) => [f, s[f].slice(0, 500)])) };
  });
}

const normalize = (t) => String(t ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
// Palavras que aparecem em quase todo carrossel do grupo e não ajudam a escolher a foto
const STOPWORDS = new Set(['para', 'como', 'com', 'sobre', 'mais', 'aws', 'grupo', 'voce', 'seus', 'suas', 'esse', 'esta', 'este', 'isso', 'pelo', 'pela', 'quem', 'quer']);

/**
 * Foto real da galeria para a capa: a de legenda mais parecida com os textos do carrossel; sem nenhuma parecida, uma
 * das mais recentes (variando, para não repetir sempre a mesma). `photos`: [{ url, legenda }] em ordem de data.
 */
export function pickPhoto(photos, texts, random = Math.random, { fallback = true } = {}) {
  if (!photos.length) return null;
  const words = new Set(normalize(texts.join(' ')).split(/[^a-z0-9#]+/).filter((w) => w.length >= 4 && !STOPWORDS.has(w)));
  let best = null;
  let bestScore = 0;
  for (const p of photos) {
    const caption = normalize(p.legenda);
    const score = [...words].filter((w) => caption.includes(w)).length;
    if (score > bestScore) { best = p; bestScore = score; }
  }
  if (best) return best;
  // Sem nenhuma legenda parecida: no carrossel de conteúdo, melhor sem foto do que uma foto sem relação com o tema
  if (!fallback) return null;
  const recent = photos.slice(0, 8);
  return recent[Math.floor(random() * recent.length) % recent.length];
}
