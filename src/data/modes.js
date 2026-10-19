import { createSlide } from './slideTypes';
import { CANVAS_SIZES } from './canvas';

// Quatro modos de projeto. "Evento" e "Conteúdo" são carrosséis de múltiplos slides no
// formato de post do Instagram (4:5, o mais recomendado pelo próprio Instagram — ocupa mais
// espaço no feed que o quadrado 1:1); "Banner do Clube" e "Tela de Espera" são peças avulsas
// (banners), cada uma com sua própria proporção — por isso `canvasSize` é definido por modo
// em vez de fixo, e ExportCard/CanvasStage/download.js leem esse valor em vez de assumir um
// tamanho único. Cada modo restringe quais tipos de slide aparecem no menu "+ Novo Slide" e
// define o conjunto de slides padrão carregado ao iniciar um novo projeto nesse modo.
// Cor de destaque única do modo Evento: todos os cards de um mesmo evento usam a mesma cor
// (a identidade visual é do evento, não do tipo de slide) — diferente do modo Conteúdo, onde
// cada tópico pode ter sua própria cor para variar visualmente o carrossel.
export const EVENT_ACCENT_COLOR = '#AD5CFF';

// 1080x1350 = 4:5 — proporção de post retrato do Instagram (a mais recomendada pela própria
// plataforma). Era 1080x1080 (quadrado 1:1) antes.
const POST_CANVAS = CANVAS_SIZES.event;

export const MODES = {
  event: {
    label: 'Evento',
    icon: 'calendar-days',
    description: 'Carrossel de divulgação: capa, palestrante, agenda, apoiadores e chamada final.',
    slideTypes: ['cover', 'speaker', 'agenda', 'sponsors', 'backcover'],
    canvasSize: POST_CANVAS,
    getDefaultSlides: () => [
      // Textos padrão do grupo; num projeto novo, o próximo evento do site preenche por cima
      { ...createSlide('cover', 'event'), color: EVENT_ACCENT_COLOR },
      { ...createSlide('speaker', 'event'), color: EVENT_ACCENT_COLOR },
      { ...createSlide('agenda', 'event'), color: EVENT_ACCENT_COLOR },
      { ...createSlide('sponsors', 'event'), color: EVENT_ACCENT_COLOR },
      { ...createSlide('backcover', 'event'), color: EVENT_ACCENT_COLOR },
    ],
  },
  content: {
    label: 'Conteúdo',
    icon: 'newspaper',
    description: 'Carrossel de posts educativos sobre AWS/Cloud: capa, tópicos e chamada final.',
    slideTypes: ['cover', 'content', 'backcover'],
    canvasSize: POST_CANVAS,
    getDefaultSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'O Cérebro da Nuvem: Guia Definitivo',
        content: 'Descomplique as opções de computação na AWS e aprenda de forma prática.',
      },
      {
        ...createSlide('content', 'content'),
        title: '1. Máquinas Virtuais',
        content: 'O Amazon EC2 é a base da computação.\n\nFornece servidores virtuais com total controle sobre o sistema operacional. Ideal para aplicações tradicionais.',
        tags: '#AmazonEC2 #Infra',
      },
      {
        ...createSlide('content', 'content'),
        title: '2. Serverless',
        content: 'Escreva e execute código sem gerenciar servidores com o AWS Lambda.\n\nVocê paga apenas pelo tempo exato de computação consumido.',
        tags: '#Serverless #AWSLambda',
        color: '#FF9900',
      },
      { ...createSlide('backcover', 'content') },
    ],
  },
  club: {
    label: 'Banner do Clube',
    icon: 'qr-code',
    description: 'Folha A4 pra divulgar o clube: identidade, chamada, destaques e QR code do site.',
    slideTypes: ['club'],
    // A4 retrato (210x297mm ≈ 1:1.4142) — pensado pra imprimir e colar em mural/quadro de
    // avisos, diferente do quadrado dos carrosséis. 1240x1754 ≈ 150dpi, boa qualidade de
    // impressão sem gerar um arquivo exagerado.
    canvasSize: CANVAS_SIZES.club,
    getDefaultSlides: () => [createSlide('club', 'club')],
  },
  waiting: {
    label: 'Tela de Espera',
    icon: 'hourglass',
    description: 'Banner widescreen pra deixar em loop no telão antes do evento começar.',
    slideTypes: ['waiting'],
    // 16:9 — pensada pra projetor/TV, sempre widescreen independente do restante do app.
    canvasSize: CANVAS_SIZES.waiting,
    getDefaultSlides: () => [createSlide('waiting', 'waiting')],
  },
  presentation: {
    label: 'Apresentação',
    icon: 'presentation',
    description: 'Slides 16:9 para palestras e workshops, com notas do apresentador, modo Apresentar e exportação em PDF e PowerPoint.',
    slideTypes: ['deck-title', 'deck-section', 'deck-bullets', 'deck-image', 'deck-code', 'deck-compare', 'deck-quote', 'deck-end'],
    canvasSize: CANVAS_SIZES.presentation,
    getDefaultSlides: () => [
      createSlide('deck-title', 'presentation'),
      createSlide('deck-section', 'presentation'),
      createSlide('deck-bullets', 'presentation'),
      createSlide('deck-code', 'presentation'),
      createSlide('deck-compare', 'presentation'),
      createSlide('deck-end', 'presentation'),
    ],
  },
  meetup: {
    label: 'Banner do Meetup',
    icon: 'sparkles',
    description: 'Banner horizontal (1200×685), na proporção da capa do evento no Meetup: chamada, título, data, local, etiquetas e apoiadores. Serve para meetups, Student Community Day e outros eventos.',
    slideTypes: ['meetup'],
    canvasSize: CANVAS_SIZES.meetup,
    getDefaultSlides: () => [createSlide('meetup', 'meetup')],
  },
  certificate: {
    label: 'Certificado',
    icon: 'award',
    description: 'Certificados em PDF (A4) com o nome de cada participante, para baixar ou enviar por e-mail. Só líder e core team.',
    slideTypes: ['certificate'],
    // A4 deitado (1:1,414) com células inteiras: 1760/16 = 110px
    canvasSize: CANVAS_SIZES.certificate,
    getDefaultSlides: () => [createSlide('certificate', 'certificate')],
  },
};

export const DEFAULT_MODE = 'event';
