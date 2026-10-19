import { generateId } from '../utils/id';
import { defaultComponents } from './components';
import { groupBrand as gb, mascotUrl } from '../lib/groupBrand';


// Registro dos templates de slide disponíveis. `defaultData(mode)` define os campos e
// valores padrão de cada tipo — é a partir daqui que o formulário dinâmico e o canvas sabem
// o que desenhar (ver SlideForm.jsx e ExportCard.jsx). "Capa" e "Chamada Final" existem nos
// dois modos e recebem texto de exemplo diferente conforme o contexto (evento vs. post).
export const SLIDE_TYPES = {
  cover: {
    label: 'Capa',
    icon: 'flag',
    defaultData: (mode) =>
      mode === 'content'
        ? {
            title: 'Título do post',
            content: 'Resuma em uma frase o que o leitor vai aprender.',
            date: '',
            location: '',
            tags: `#AWS ${gb().tag}`,
            color: '#AD5CFF',
          }
        : {
            title: `Meetup ${gb().name}`,
            content: 'Palestras sobre nuvem, IA e carreira, networking e sorteios. Gratuito e aberto a todos os cursos.',
            date: 'DATA • 19:00',
            location: gb().place,
            tags: `${gb().tag} #Meetup`,
            color: '#AD5CFF',
          },
  },
  content: {
    label: 'Conteúdo AWS',
    icon: 'layout-template',
    defaultData: () => ({
      title: 'Título do Tópico',
      content: 'Explique o conceito de forma clara e objetiva para o seu público.',
      tags: '#AWS',
      color: '#00E582',
      imageUrl: '',
      variant: 'vertical',
      imageScale: 100,
      imageAlign: 'center',
    }),
  },
  speaker: {
    label: 'Palestrante',
    icon: 'user',
    defaultData: () => ({
      title: 'Tema da palestra',
      speakerName: 'Nome do Palestrante',
      speakerRole: 'Cargo / Empresa',
      speakerImg: '',
      speakerImgScale: 100,
      speakerLinkedin: '',
      tags: '#Palestrante',
      color: '#AD5CFF',
    }),
  },
  agenda: {
    label: 'Agenda',
    icon: 'list-checks',
    defaultData: () => ({
      title: 'Programação',
      agendaText: '19:00 - Recepção e Networking\n19:30 - Palestra Principal\n21:00 - Encerramento',
      tags: '#Agenda',
      color: '#FF9900',
    }),
  },
  sponsors: {
    label: 'Apoiadores',
    icon: 'handshake',
    defaultData: () => ({
      title: 'Apoio e Realização',
      content: 'Empresas e pessoas que apoiam este evento:',
      sponsors: [],
      // Inclui os apoiadores cadastrados no painel do site (os marcados "nos posts")
      sponsorsFromSite: true,
      tags: '#Apoiadores',
      color: '#42B4FF',
    }),
  },
  club: {
    label: 'Banner do Clube',
    icon: 'qr-code',
    // Mesmos campos do ClubPromoBanner do hub-modelos-evento (mascote + identidade da
    // comunidade + chamada + destaques + QR), empilhados na grade (ver GridClubBody em
    // canvas/grid/gridBodies.jsx) pra caber na folha A4 vertical.
    defaultData: () => ({
      mascotUrl: mascotUrl(),
      mascotScale: 100,
      communityLabel: 'Comunidade Oficial',
      organizationName: 'AWS Student Builder Group',
      organizationUnit: gb().short.toUpperCase(),
      title: `Participe do ${gb().name}`,
      content: 'Comunidade pra aprender cloud, construir projetos e evoluir com networking real.',
      highlights: 'Conteúdo prático\nNetworking\nProjetos reais',
      siteUrl: gb().links,
      qrCodeImage: '',
      qrCodeScale: 100,
      // Redes sociais (rodapé "Conecte-se com o Club" do original) — cada campo é opcional,
      // só aparece no card se preenchido.
      website: gb().site,
      instagram: gb().instagram,
      linkedin: gb().linkedin,
      youtube: gb().youtube,
      meetup: gb().meetup,
      email: '',
      tags: '#JunteSe',
      color: '#AD5CFF',
    }),
  },
  waiting: {
    label: 'Tela de Espera',
    icon: 'hourglass',
    // Mascote adicionado pra paridade com o EventWaitingBanner original (hub-modelos-evento),
    // que usava a imagem do mascote como destaque visual central acima do título.
    defaultData: () => ({
      mascotUrl: mascotUrl(),
      mascotScale: 100,
      title: `Meetup ${gb().name}`,
      content: 'Nosso evento começará em breve...\nPrepare-se! Estamos quase lá.\nAcomode-se, já vamos iniciar.',
      date: 'DATA • 19:00',
      location: gb().place,
      tags: gb().tag,
      color: '#00E582',
    }),
  },
  backcover: {
    label: 'Chamada Final',
    icon: 'megaphone',
    defaultData: (mode) =>
      mode === 'event'
        ? {
            title: 'Garanta sua vaga!',
            content: 'Confirme sua presença no Meetup — link na bio.\n\nChama quem também vai curtir!',
            tags: gb().tag,
            color: '#AD5CFF',
            mascotUrl: mascotUrl(),
            mascotScale: 150,
          }
        : {
            title: 'Gostou deste conteúdo?',
            content: `Salve este post e compartilhe com quem está estudando nuvem.\n\nSiga ${gb().instagram} para mais conteúdos.`,
            tags: gb().tag,
            color: '#FF9900',
            mascotUrl: mascotUrl(),
            mascotScale: 150,
          },
  },

  // ---------------------------------------------------------------- Apresentação (16:9)
  // Todos têm `notes` (notas do apresentador: aparecem no modo Apresentar e vão para o
  // .pptx, nunca no slide) e `tags` (rodapé, ex.: o nome do evento).
  'deck-title': {
    label: 'Capa da palestra',
    icon: 'presentation',
    defaultData: () => ({
      event: `Meetup ${gb().name}`,
      title: 'Título da palestra',
      content: 'Uma frase sobre o que o público vai levar desta palestra.',
      speakerName: 'Seu nome',
      speakerRole: 'Cargo · Empresa',
      speakerImg: '',
      date: '',
      tags: '#AWSSBG',
      notes: '',
      color: '#AD5CFF',
    }),
  },
  'deck-section': {
    label: 'Seção',
    icon: 'square-split-vertical',
    defaultData: () => ({ title: 'Nome da seção', content: 'O que vem nesta parte', tags: '#AWSSBG', notes: '', color: '#AD5CFF' }),
  },
  'deck-bullets': {
    label: 'Tópicos',
    icon: 'list-ordered',
    defaultData: () => ({
      title: 'Título do slide',
      items: 'Primeiro ponto importante\nSegundo ponto\n- Detalhe do segundo ponto\nTerceiro ponto',
      numbered: false,
      tags: '#AWSSBG',
      notes: '',
      color: '#AD5CFF',
    }),
  },
  'deck-image': {
    label: 'Imagem',
    icon: 'image',
    defaultData: () => ({
      title: 'Arquitetura da solução',
      content: '',
      imageUrl: '',
      imageScale: 100,
      variant: 'stack',
      caption: '',
      tags: '#AWSSBG',
      notes: '',
      color: '#42B4FF',
    }),
  },
  'deck-code': {
    label: 'Código',
    icon: 'code-2',
    defaultData: () => ({
      title: 'Exemplo',
      language: 'Python',
      code: 'import boto3\n\ns3 = boto3.client("s3")\n\nfor bucket in s3.list_buckets()["Buckets"]:\n    print(bucket["Name"])',
      content: '',
      tags: '#AWSSBG',
      notes: '',
      color: '#00E582',
    }),
  },
  'deck-compare': {
    label: 'Comparação',
    icon: 'columns-2',
    defaultData: () => ({
      title: 'Antes × Depois',
      leftTitle: 'Antes',
      leftItems: 'Servidor ligado 24h\nDeploy manual\nEscala na mão',
      rightTitle: 'Depois',
      rightItems: 'Paga só pelo uso\nDeploy automático\nEscala sozinho',
      tags: '#AWSSBG',
      notes: '',
      color: '#FF9900',
    }),
  },
  'deck-quote': {
    label: 'Destaque',
    icon: 'quote',
    defaultData: () => ({ title: 'Uma frase que resume a ideia principal.', content: 'Autor ou fonte', tags: '#AWSSBG', notes: '', color: '#FF57E9' }),
  },
  'deck-end': {
    label: 'Encerramento',
    icon: 'megaphone',
    defaultData: () => ({
      title: 'Obrigado!',
      content: 'Perguntas?',
      linkedin: '',
      github: '',
      email: '',
      website: '',
      qrLink: '',
      tags: '#AWSSBG',
      notes: '',
      color: '#AD5CFF',
      // Mascote dentro do layout, acima do título (vazio = sem)
      mascotUrl: mascotUrl(),
      mascotScale: 150,
    }),
  },
  // ---------------------------------------------------------------- Banner do Meetup (1200x685)
  // Horizontal, na proporção da capa do evento no Meetup (também serve para o Student Community Day e outros eventos):
  // chamada, título, subtítulo, data/local, etiquetas e apoiadores.
  meetup: {
    label: 'Banner do Meetup',
    icon: 'sparkles',
    defaultData: () => ({
      kicker: `Meetup ${gb().name}`,
      title: 'Nome do evento',
      content: 'Nuvem, IA e carreira, com networking e muita troca entre builders.',
      date: 'DATA • 19:00',
      location: gb().place,
      // Etiquetas opcionais (uma por linha, até 6): cada linha a mais ocupa uma linha do banner
      highlights: '',
      // Apoiadores: os cadastrados no site (os do evento, quando ele for aplicado) mais logos avulsas
      showSponsors: true,
      sponsors: [],
      sponsorsFromSite: true,
      // Mascote no fim da linha de data e local (vazio = sem)
      mascotUrl: mascotUrl(),
      tags: gb().tag,
      color: '#AD5CFF',
    }),
  },
  // ---------------------------------------------------------------- Certificado (A4 deitado)
  // Um modelo só; o nome de cada participante entra na hora de gerar (ver certificates.js).
  // No texto, {nome}, {evento}, {data}, {local} e {horas} viram os valores de verdade.
  certificate: {
    label: 'Certificado',
    icon: 'award',
    defaultData: () => ({
      kicker: 'Certificado de participação',
      // Logo: none | aws | mascot | both (utils/certificates.js), no rodapé (padrão) ou na linha do tipo
      badge: 'mascot',
      badgePosition: 'footer',
      title: `Meetup ${gb().name}`,
      content: 'participou do {evento}, realizado em {data}, em {local}, com carga horária de {horas}.',
      date: '',
      location: gb().place,
      hours: '2 horas',
      signer1Name: '',
      signer1Role: `Líder · ${gb().name}`,
      signer1Img: '',
      signer2Name: '',
      signer2Role: '',
      signer2Img: '',
      previewName: 'Nome do Participante',
      recipients: [],
      tags: '#AWSSBG',
      color: '#AD5CFF',
    }),
  },
};

export function createSlide(type, mode) {
  const def = SLIDE_TYPES[type];
  if (!def) throw new Error(`Tipo de slide desconhecido: ${type}`);
  // Logo, contador, hashtags e "Deslize" já vêm no slide, como elementos livres
  return { id: generateId(), type, ...def.defaultData(mode), elements: defaultComponents(type, mode) };
}
