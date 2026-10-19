// Padrões de blocos decorativos do card — os mesmos recursos visuais do kit AWS Builder Center e do
// site (escadinha de blocos do hero, rostinhos pixelados, bloco em gradiente, células
// acesas...). Cada padrão é uma lista de peças em unidades de célula, descritas a partir de
// um canto do card; o GridCard descarta as peças que cairiam em cima do conteúdo ou dos
// elementos dos cantos (logo, hashtags, "Deslize"), então nada nunca cobre texto.

export const GRID_PATTERNS = {
  auto: { label: 'Automático (varia por slide)' },
  stairs: { label: 'Escadinha' },
  'stairs-double': { label: 'Escadinha dupla' },
  'stairs-gradient': { label: 'Escadinha com degradê' },
  gradient: { label: 'Bloco degradê' },
  pixels: { label: 'Blocos espalhados' },
  corners: { label: 'Cantos' },
  strip: { label: 'Faixa lateral' },
  constellation: { label: 'Constelação (células acesas)' },
  none: { label: 'Nenhum' },
};

// Colunas da grade dos banners avulsos: a célula sai inteira (1240/10 = 124px no A4,
// 1920/16 = 120px na tela de espera, 1920/20 = 96px nas apresentações — mais linhas para
// conteúdo). Nos posts vem de GRID_SIZES (theme.js): 12 ou 9 colunas.
export const GRID_COLS = { club: 10, waiting: 16, presentation: 20, certificate: 16, meetup: 16 };

// "Automático": cada tipo de slide ganha um padrão, e os tópicos do modo Conteúdo alternam
// entre alguns, para o carrossel ter ritmo sem repetir o mesmo desenho em todo card.
export function resolvePattern(pattern, slide, index = 0) {
  if (pattern && pattern !== 'auto') return pattern;
  switch (slide.type) {
    case 'cover': return 'stairs-double';
    case 'backcover': return 'stairs-gradient';
    case 'speaker': return 'pixels';
    case 'agenda': return 'strip';
    case 'sponsors': return 'corners';
    case 'club': return 'stairs';
    case 'waiting': return 'gradient';
    case 'meetup': return 'stairs-double';
    case 'deck-title': return 'stairs-double';
    case 'certificate': return 'stairs-double';
    case 'deck-section':
    case 'deck-end': return 'stairs-gradient';
    case 'deck-quote': return 'pixels';
    case 'deck-bullets':
    case 'deck-image':
    case 'deck-code':
    case 'deck-compare': return 'corners';
    default: return ['constellation', 'pixels', 'corners', 'stairs'][index % 4];
  }
}

// Cor "parceira" da de destaque, como no site (roxo com magenta, verde com azul...)
const PARTNER = {
  '#ad5cff': '#ff57e9',
  '#7300e5': '#ff57e9',
  '#ff57e9': '#ad5cff',
  '#00e582': '#42b4ff',
  '#42b4ff': '#00e582',
  '#ff9900': '#ff57e9',
};

/** Cores das peças conforme o tema: nos temas coloridos (rosa, verde...) o site usa tinta e branco */
export function patternTones(theme, accent) {
  const a = (accent || '#ad5cff').toLowerCase();
  if (theme.colored) return { main: '#161d26', alt: '#ffffff', faceA: '#161d26', faceB: '#ffffff' };
  const partner = PARTNER[a] || '#ff57e9';
  if (theme.dark) return { main: accent, alt: partner, faceA: '#00e582', faceB: '#42b4ff' };
  return { main: accent, alt: partner, faceA: '#161d26', faceB: accent };
}

// Peças descritas a partir de um canto: dx/dy = distância (em células) das bordas daquele canto
const piece = (corner, dx, dy, w, h, kind = 'block', tone = 'main', opacity = 1) => ({ corner, dx, dy, w, h, kind, tone, opacity });

const DEFS = {
  stairs: [
    piece('tr', 0, 0, 2, 2), piece('tr', 2, 2, 1, 1), piece('tr', 3, 3, 1, 1),
    piece('bl', 0, 0, 1, 1, 'block', 'alt'), piece('bl', 1, 1, 1, 1),
  ],
  'stairs-double': [
    piece('tr', 0, 0, 2, 2), piece('tr', 2, 2, 1, 1), piece('tr', 3, 3, 1, 1),
    piece('bl', 0, 0, 2, 2, 'block', 'alt'), piece('bl', 2, 2, 1, 1, 'block', 'alt'),
  ],
  // Como a página "Sign up. Level up." do kit: o bloco grande em degradê e os degraus sólidos
  'stairs-gradient': [
    piece('tr', 0, 0, 2, 2, 'gradient'), piece('tr', 2, 2, 1, 1), piece('tr', 3, 3, 1, 1),
    piece('bl', 0, 0, 1, 1, 'block', 'alt'),
  ],
  gradient: [
    piece('tr', 0, 0, 2, 2, 'gradient'), piece('tr', 2, 2, 1, 1), piece('tr', 0, 3, 1, 1, 'face', 'faceA'),
    piece('bl', 0, 0, 1, 1), piece('bl', 1, 1, 1, 1, 'face', 'faceB'),
  ],
  pixels: [
    piece('tr', 0, 2, 1, 1, 'face', 'faceA'), piece('tr', 1, 4, 1, 1, 'face', 'faceB'), piece('tr', 0, 0, 1, 1, 'block', 'alt'),
    piece('bl', 0, 1, 1, 1), piece('bl', 1, 0, 1, 1, 'face', 'faceA'), piece('tl', 0, 3, 1, 1, 'face', 'faceB'),
  ],
  corners: [
    piece('tl', 0, 0, 1, 1), piece('tr', 0, 0, 1, 1, 'block', 'alt'), piece('tr', 1, 0, 1, 1, 'block', 'main', 0.35),
    piece('bl', 0, 0, 1, 1, 'block', 'alt'), piece('br', 0, 0, 1, 1), piece('br', 0, 1, 1, 1, 'block', 'main', 0.35),
  ],
};

/** Posições absolutas (em células) das peças de um padrão, antes do filtro de colisão */
export function patternPieces(name, cols, rows, seed = 'x') {
  if (name === 'none') return [];

  if (name === 'strip') {
    // Coluna da esquerda "listrada" + um bloco no canto oposto
    const out = [];
    for (let y = 0; y < rows; y += 2) out.push({ x: 0, y, w: 1, h: 1, kind: 'block', tone: (y / 2) % 2 ? 'alt' : 'main', opacity: 1 });
    out.push({ x: cols - 1, y: 0, w: 1, h: 1, kind: 'block', tone: 'main', opacity: 1 });
    return out;
  }

  if (name === 'constellation') {
    // Células acesas espalhadas (como o efeito de "flashes" do site), sempre iguais para o
    // mesmo slide: o gerador é determinístico a partir do id do slide.
    let h = 2166136261;
    for (const ch of String(seed)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    const rand = () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) ^ Math.imul(h ^ (h >>> 13), 3266489909)) >>> 0) / 4294967296;
    const out = [];
    const total = Math.round((cols * rows) / 9);
    for (let i = 0; i < total; i++) {
      out.push({ x: Math.floor(rand() * cols), y: Math.floor(rand() * rows), w: 1, h: 1, kind: 'block', tone: rand() > 0.8 ? 'alt' : 'main', opacity: 0.12 + rand() * 0.38 });
    }
    return out;
  }

  const def = DEFS[name] || [];
  return def.map((p) => ({
    x: p.corner.endsWith('r') ? cols - p.dx - p.w : p.dx,
    y: p.corner.startsWith('b') ? rows - p.dy - p.h : p.dy,
    w: p.w,
    h: p.h,
    kind: p.kind,
    tone: p.tone,
    opacity: p.opacity,
  }));
}

const overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** Remove peças fora do card, sobre áreas ocupadas ou repetidas na mesma célula */
export function placePieces(pieces, cols, rows, occupied) {
  const placed = [];
  for (const p of pieces) {
    if (p.x < 0 || p.y < 0 || p.x + p.w > cols || p.y + p.h > rows) continue;
    if (occupied.some((o) => overlaps(p, o))) continue;
    if (placed.some((o) => overlaps(p, o))) continue;
    placed.push(p);
  }
  return placed;
}
