import { COMPOSITIONS, GRID_LINES } from './compositions';
import { brandUrl } from './brand';

// Design system único do app: o do kit "Feed Instagram - AWS Builder Center" (Canva) e do site
// do AWS Student Builder Groups — grade de células, cores e degradês oficiais. Os valores abaixo foram
// lidos direto do kit (página "Elementos para usar nos seus criativos").

// Cores oficiais do kit: cada cor tem a versão "forte" (usada em texto/contorno sobre claro)
export const KIT = {
  ink: '#161D26',
  gray: '#656871',
  white: '#FFFFFF',
  mist: '#DEDEE3',
  magenta: '#FF57E9',
  magentaStrong: '#D600BA',
  mint: '#00E582',
  mintStrong: '#008559',
  purple: '#AD5CFF',
  purpleStrong: '#7300E5',
  sky: '#42B4FF',
  skyStrong: '#006CE0',
  orange: '#FF9900',
  orangeStrong: '#D14600',
};

// Atalhos do seletor de cor de destaque (ColorField), agrupados por família
export const PALETTE = [
  KIT.purple, KIT.purpleStrong, KIT.magenta, KIT.magentaStrong, KIT.sky, KIT.skyStrong,
  KIT.mint, KIT.mintStrong, KIT.orange, KIT.orangeStrong, KIT.ink, KIT.gray, KIT.mist, KIT.white,
];

// Os 10 degradês do kit (cores amostradas do próprio arquivo)
export const GRADIENTS = {
  aurora: { label: 'Aurora (roxo → azul → branco)', css: 'linear-gradient(135deg, #AD5CFF 0%, #42B4FF 50%, #FFFFFF 100%)' },
  sunset: { label: 'Pôr do sol (magenta → laranja)', css: 'linear-gradient(90deg, #FF57E9 0%, #FF9900 100%)' },
  candy: { label: 'Candy (lilás → rosa → laranja)', css: 'linear-gradient(135deg, #CE8FFE 0%, #FF74EC 50%, #FF9320 100%)' },
  lime: { label: 'Lima (lavanda → lima)', css: 'linear-gradient(135deg, #C2BFF5 0%, #B7D8A0 50%, #AAF63F 100%)' },
  'purple-magenta': { label: 'Roxo → magenta', css: 'linear-gradient(180deg, #AD5CFF 0%, #FF57E9 100%)' },
  'magenta-fade': { label: 'Magenta → branco', css: 'linear-gradient(180deg, #FF57E9 0%, #FFFFFF 100%)' },
  'mint-fade': { label: 'Verde → branco', css: 'linear-gradient(180deg, #00E582 0%, #FFFFFF 100%)' },
  'purple-fade': { label: 'Roxo → branco', css: 'linear-gradient(180deg, #AD5CFF 0%, #FFFFFF 100%)' },
  'orange-fade': { label: 'Laranja → branco', css: 'linear-gradient(180deg, #FF9900 0%, #FFFFFF 100%)' },
  'deep-blue': { label: 'Azul profundo', css: 'linear-gradient(180deg, #006CE0 0%, #006CE0 100%)' },
};

/** Degradê dos blocos no "Automático": o que combina com a cor de destaque */
export function gradientForAccent(accent) {
  const a = (accent || '').toUpperCase();
  if (a === KIT.magenta || a === KIT.magentaStrong || a === KIT.orange || a === KIT.orangeStrong) return 'sunset';
  if (a === KIT.mint || a === KIT.mintStrong) return 'lime';
  return 'aurora';
}

// Fundos do card. Sólidos = as seções do site; degradês = os do kit, com painéis brancos por
// cima (como as áreas mescladas dos criativos). Campos: bg (cor sólida, usada também como fundo
// do JPG), bgImage (degradê), panel (fundo dos painéis), fg/muted (texto), line (linhas da
// grade), alt (linhas alternadas de tabela), dark (texto claro) e colored (fundo colorido: os
// destaques viram tinta/branco, como no site).
const ON_GRADIENT = { fg: KIT.ink, muted: 'rgba(22,29,38,0.72)', line: 'rgba(22,29,38,0.12)', panel: KIT.white, alt: '#f6f6f8', dark: false, colored: true };

export const THEMES = {
  'sbg-dark': { label: 'Escuro', bg: '#161d26', panel: '#161d26', alt: '#1d2631', dark: true, fg: '#ffffff', muted: '#a3a8b3', line: '#2f3742' },
  'sbg-light': { label: 'Claro', bg: '#ffffff', panel: '#ffffff', alt: '#f6f6f8', dark: false, fg: '#161d26', muted: '#656871', line: '#dedee3' },
  'sbg-pink': { label: 'Rosa', bg: '#ff57e9', panel: '#ff57e9', alt: '#ff6fec', dark: false, colored: true, fg: '#161d26', muted: '#3b2440', line: '#e04ecd' },
  'sbg-green': { label: 'Verde', bg: '#00e582', panel: '#00e582', alt: '#1aea90', dark: false, colored: true, fg: '#161d26', muted: '#17402f', line: '#00c872' },
  'sbg-sky': { label: 'Azul', bg: '#42b4ff', panel: '#42b4ff', alt: '#5bbeff', dark: false, colored: true, fg: '#161d26', muted: '#183a55', line: '#3a9fe2' },
  'sbg-orange': { label: 'Laranja', bg: '#ff9900', panel: '#ff9900', alt: '#ffa71a', dark: false, colored: true, fg: '#161d26', muted: '#4a3310', line: '#e08a00' },
  'sbg-purple': { label: 'Roxo', bg: '#ad5cff', panel: '#ad5cff', alt: '#b870ff', dark: false, colored: true, fg: '#161d26', muted: '#2e1747', line: '#9a4ee6' },
  'sbg-deep-blue': { label: 'Azul profundo', bg: '#006ce0', panel: '#006ce0', alt: '#1a7ce6', dark: true, colored: true, fg: '#ffffff', muted: '#cfe3ff', line: '#2a84e8' },
  'grad-aurora': { label: 'Degradê · Aurora', bg: '#AD5CFF', bgImage: GRADIENTS.aurora.css, ...ON_GRADIENT },
  'grad-sunset': { label: 'Degradê · Pôr do sol', bg: '#FF57E9', bgImage: GRADIENTS.sunset.css, ...ON_GRADIENT },
  'grad-candy': { label: 'Degradê · Candy', bg: '#FF74EC', bgImage: GRADIENTS.candy.css, ...ON_GRADIENT },
  'grad-lime': { label: 'Degradê · Lima', bg: '#B7D8A0', bgImage: GRADIENTS.lime.css, ...ON_GRADIENT },
  'grad-purple-magenta': { label: 'Degradê · Roxo → magenta', bg: '#AD5CFF', bgImage: GRADIENTS['purple-magenta'].css, ...ON_GRADIENT },
  'grad-magenta-fade': { label: 'Degradê · Magenta → branco', bg: '#FF57E9', bgImage: GRADIENTS['magenta-fade'].css, ...ON_GRADIENT },
  'grad-mint-fade': { label: 'Degradê · Verde → branco', bg: '#00E582', bgImage: GRADIENTS['mint-fade'].css, ...ON_GRADIENT },
  'grad-purple-fade': { label: 'Degradê · Roxo → branco', bg: '#AD5CFF', bgImage: GRADIENTS['purple-fade'].css, ...ON_GRADIENT },
  'grad-orange-fade': { label: 'Degradê · Laranja → branco', bg: '#FF9900', bgImage: GRADIENTS['orange-fade'].css, ...ON_GRADIENT },
};

export const DEFAULT_THEME = 'sbg-dark';

// Composições, linhas da grade e posições da foto: src/data/compositions.js
export { COMPOSITIONS, GRID_LINES } from './compositions';

// Tamanho das células nos posts: 9 colunas = as células de 120px do kit; 12 = mais espaço para texto
export const GRID_SIZES = {
  compact: { label: 'Compacta (12 colunas)', cols: 12 },
  kit: { label: 'Kit (9 colunas, células grandes)', cols: 9 },
};

export const POSITION_OPTIONS = [
  { value: 'top-left', label: 'Sup. Esquerdo' },
  { value: 'top-center', label: 'Sup. Centro' },
  { value: 'top-right', label: 'Sup. Direito' },
  { value: 'bottom-left', label: 'Inf. Esquerdo' },
  { value: 'bottom-center', label: 'Inf. Centro' },
  { value: 'bottom-right', label: 'Inf. Direito' },
  { value: 'hidden', label: 'Ocultar' },
];

// Texto corrido do card (títulos, rótulos e botões são sempre Amazon Ember Mono / IBM Plex Mono,
// como no kit). "Amazon Ember Display" não é do Google Fonts — é uma fonte local (@font-face em index.css,
// arquivos em public/fonts/, fora do Git por licença — ver .gitignore). Funciona só onde os
// arquivos estiverem presentes; sem eles, cai no fallback sans-serif sem quebrar.
export const GOOGLE_FONTS = [
  { value: "'Amazon Ember Display', sans-serif", label: 'Amazon Ember Display (kit AWS)' },
  { value: "'Inter', sans-serif", label: 'Inter (alternativa sem a Amazon Ember)' },
  { value: 'custom', label: 'Upload de Fonte Personalizada...' },
];

const LOCAL_FONT_NAMES = new Set(['Inter', 'Amazon Ember Display']);

// Logo da AWS do ciclo atual: uma cor só, SEM a seta laranja (pedido da AWS). O arquivo é da Amazon e NÃO vem no
// repositório: fica no bucket "brand" do seu Supabase (docs/MARCA.md). Sem o bucket, o card simplesmente não mostra a logo.
export const AWS_LOGO_URL = brandUrl('logos/aws-preta.png');
// Versão antiga (seta laranja), trocada automaticamente nos projetos salvos
const OLD_AWS_LOGO_URLS = new Set(['https://upload.wikimedia.org/wikipedia/commons/9/93/Amazon_Web_Services_Logo.svg']);
/** A logo antiga (seta laranja, de uma cor só não) vira a do ciclo atual; qualquer outra fica como está */
export const normalizeLogoUrl = (url) => (OLD_AWS_LOGO_URLS.has(url) ? AWS_LOGO_URL : url);

export const DEFAULT_GLOBAL_SETTINGS = {
  // Logo, contador, hashtags e "Deslize" são elementos livres de cada slide (data/components.js). Projetos
  // antigos (sem este campo) são convertidos ao abrir.
  freeComponents: true,
  // Nome do projeto escolhido pela pessoa; vazio = usa o primeiro título dos slides
  projectTitle: '',
  fontFamily: "'Amazon Ember Display', sans-serif",
  customFontBase64: null,
  theme: DEFAULT_THEME,
  // Padrão de blocos decorativos (ver src/data/gridPatterns.js), degradê desses blocos,
  // composição e tamanho da grade (ver COMPOSITIONS / GRID_SIZES acima)
  pattern: 'auto',
  blockGradient: 'auto',
  composition: 'open',
  gridLines: 'lines',
  gridSize: 'compact',
  // Legenda do post e @ exibido na pré-visualização (PostPreview)
  caption: '',
  instagramHandle: '',
};

export function getDefaultGlobalSettings() {
  return JSON.parse(JSON.stringify(DEFAULT_GLOBAL_SETTINGS));
}

/**
 * Projetos salvos antes da mudança para o design único usavam layouts/temas antigos
 * (neon, corporativo, "dark", "cream"...): troca o que não existe mais pelos padrões atuais.
 */
export function sanitizeGlobalSettings(settings) {
  const defaults = getDefaultGlobalSettings();
  const next = { ...defaults, ...(settings ?? {}) };
  delete next.layout;
  if (!THEMES[next.theme]) next.theme = DEFAULT_THEME;
  if (!COMPOSITIONS[next.composition]) next.composition = 'open';
  if (!GRID_LINES[next.gridLines]) next.gridLines = 'lines';
  if (!GRID_SIZES[next.gridSize]) next.gridSize = 'compact';
  if (next.blockGradient !== 'auto' && !GRADIENTS[next.blockGradient]) next.blockGradient = 'auto';
  if (next.fontFamily !== 'custom' && !GOOGLE_FONTS.some((f) => f.value === next.fontFamily)) next.fontFamily = DEFAULT_GLOBAL_SETTINGS.fontFamily;
  return next;
}

// Injeta (ou reaproveita) o <link> do Google Fonts para a fonte escolhida.
export function loadGoogleFont(fontFamilyValue) {
  const fontName = fontFamilyValue.split(',')[0].replace(/'/g, '').trim();
  if (!fontName || LOCAL_FONT_NAMES.has(fontName)) return;
  const safeName = fontName.replace(/\s+/g, '+');
  const linkId = 'gfont-' + safeName;
  if (document.getElementById(linkId)) return;
  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.crossOrigin = 'anonymous';
  link.href = `https://fonts.googleapis.com/css2?family=${safeName}:wght@300;400;600;800;900&display=swap`;
  document.head.appendChild(link);
}

// Cria/atualiza a regra @font-face para a fonte customizada enviada pelo usuário.
export function applyCustomFontFace(base64Font) {
  // Só aceita a fonte enviada em base64 (data:font/... ou data:application/font...): um arquivo de projeto alheio não injeta CSS
  if (!/^data:(font|application)\/[\w.+-]+;base64,[A-Za-z0-9+/=]+$/.test(String(base64Font))) return;
  let styleNode = document.getElementById('custom-font-style');
  if (!styleNode) {
    styleNode = document.createElement('style');
    styleNode.id = 'custom-font-style';
    document.head.appendChild(styleNode);
  }
  styleNode.innerHTML = `
    @font-face {
      font-family: 'CustomUploadedFont';
      src: url('${base64Font}');
      font-weight: normal;
      font-style: normal;
    }
  `;
}

export function resolveFontFamily(globalSettings) {
  return globalSettings.fontFamily === 'custom'
    ? "'CustomUploadedFont', sans-serif"
    : globalSettings.fontFamily;
}
