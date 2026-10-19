// Arquivos oficiais da marca (fontes Amazon Ember, ícones do AWS Student Builder Group, logos,
// fundos e vídeos de encerramento). Ficam no bucket público "brand" do Supabase, FORA do
// repositório: o site e o Studio usam as mesmas URLs. Estrutura e como subir os arquivos:
// docs/MARCA.md.

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL || '').replace(/\/$/, '');
const BASE = SUPABASE_URL ? `${SUPABASE_URL}/storage/v1/object/public/brand` : '';

export const brandUrl = (path) => (BASE ? `${BASE}/${path}` : '');

/** Os 11 ícones oficiais (pixel art do kit). `slug` é o nome do arquivo no bucket. */
export const BRAND_ICONS = [
  { id: 'bolt', label: 'Raio' },
  { id: 'clock', label: 'Relógio' },
  { id: 'teams', label: 'Pessoas' },
  { id: 'speaker', label: 'Palestra' },
  { id: 'trophy', label: 'Troféu' },
  { id: 'key', label: 'Chave' },
  { id: 'wrench', label: 'Ferramenta' },
  { id: 'drop', label: 'Gota' },
  { id: 'ladder', label: 'Escada' },
  { id: 'bracket-smile', label: 'Sorriso (colchetes)' },
  { id: 'bracket-smile-double', label: 'Sorriso (duplo)' },
];

/** As 7 cores oficiais dos ícones. "grey-850" é o escuro, para fundos claros e células coloridas. */
export const ICON_COLORS = [
  { id: 'mint', label: 'Verde', hex: '#00E582' },
  { id: 'purple', label: 'Roxo', hex: '#AD5CFF' },
  { id: 'amber', label: 'Laranja', hex: '#FF9900' },
  { id: 'blue', label: 'Azul', hex: '#42B4FF' },
  { id: 'magenta', label: 'Rosa', hex: '#FF57E9' },
  { id: 'white', label: 'Branco', hex: '#FFFFFF' },
  { id: 'grey-850', label: 'Escuro', hex: '#232F3E' },
];

export const iconUrl = (id, color = 'white') => brandUrl(`icons/${id}-${color}.svg`);

/** Cor do ícone que contrasta com um preenchimento: texto claro (#fff) -> branco; escuro -> escuro */
export const iconColorOn = (onFill) => (String(onFill).toLowerCase() === '#ffffff' ? 'white' : 'grey-850');

/** Cor oficial mais próxima de um hex do tema (ex.: a cor de destaque do slide) */
export function iconColorFor(hex) {
  const found = ICON_COLORS.find((c) => c.hex.toLowerCase() === String(hex).toLowerCase());
  return found ? found.id : 'white';
}

/**
 * Logos oficiais. `invert`: a versão preta com "Deixar a logo branca em fundos escuros" ligado se
 * adapta ao fundo sozinha (branca no escuro, preta no claro); a branca é fixa.
 */
export const BRAND_LOGOS = [
  { id: 'aws-adapta', label: 'AWS (adapta ao fundo)', path: 'logos/aws-preta.png', invert: true, group: 'aws' },
  { id: 'aws-branca', label: 'AWS branca', path: 'logos/aws-branca.png', invert: false, group: 'aws' },
  { id: 'aws-preta', label: 'AWS preta', path: 'logos/aws-preta.png', invert: false, group: 'aws' },
  { id: 'builder-center-adapta', label: 'Builder Center (adapta ao fundo)', path: 'logos/builder-center-preta.png', invert: true, group: 'builder-center' },
  { id: 'builder-center-branca', label: 'Builder Center branca', path: 'logos/builder-center-branca.png', invert: false, group: 'builder-center' },
  { id: 'builder-center-preta', label: 'Builder Center preta', path: 'logos/builder-center-preta.png', invert: false, group: 'builder-center' },
];

/** Quadro limpo do degradê de cada vídeo de encerramento, para usar de fundo do slide */
export const BRAND_BACKGROUNDS = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `endcard-${n}`, label: `Degradê ${n}`, path: `fundos/endcard-${n}.jpg` }));

/** Vídeos de encerramento 9:16 com o logo animado (para Reels e Stories) */
export const BRAND_VIDEOS = [1, 2, 3, 4, 5, 6].map((n) => ({ id: `endcard-${n}`, label: `Encerramento ${n}`, path: `video/endcard-${n}.mp4` }));

/** A marca já foi enviada ao bucket? (confere um arquivo pequeno; resultado guardado) */
let availability = null;
export function brandAvailable() {
  if (!BASE) return Promise.resolve(false);
  availability ??= fetch(iconUrl('bolt', 'white'), { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
  return availability;
}

/** Desenho antigo (PixelIcon) que serve de reserva para cada ícone oficial, enquanto o bucket estiver vazio */
export const PIXEL_FALLBACK = {
  bolt: 'bolt',
  clock: 'clock',
  teams: 'people',
  speaker: 'speaker',
  trophy: 'trophy',
  key: 'key',
  wrench: 'wrench',
  drop: 'drop',
  'bracket-smile': 'terminal',
};
