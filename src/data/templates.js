import { createSlide } from './slideTypes';
import { KIT } from './theme';
import { groupBrand as gb } from '../lib/groupBrand';

// Cores dos templates, na ordem que os exemplos usam (P[0] = roxo, P[1] = azul...)
const P = [KIT.purple, KIT.sky, KIT.magenta, KIT.magenta, KIT.orange, KIT.orange, KIT.purpleStrong, KIT.mint];

// Galeria de templates prontos pra usar: cada um combina modo + tema + composição + cor de
// destaque + conteúdo de exemplo já escrito pro nicho, pra dar um ponto de partida realista
// em vez do usuário montar tudo do zero. `getSlides()` segue o mesmo padrão de
// `MODES[x].getDefaultSlides()` (src/data/modes.js), reaproveitando `createSlide`.
export const TEMPLATES = [
  // Todos seguem o design do kit AWS Builder Center / site do AWS Student Builder Groups (grade de
  // células, cores e degradês oficiais); mudam tema, composição e padrão de blocos.
  {
    key: 'sbg-meetup',
    label: 'SBG · Meetup',
    description: 'Divulgação de meetup no visual do site: capa em grade, palestrante, agenda, apoiadores e chamada.',
    icon: 'calendar-days',
    mode: 'event',
    theme: 'sbg-dark',
    pattern: 'auto',
    accentColor: P[0],
    getSlides: (mode) => [
      {
        ...createSlide('cover', mode),
        title: `Meetup ${gb().name}`,
        content: 'Palestras sobre cloud, IA e carreira, networking e muita troca entre builders. Aberto a todos os cursos.',
        date: 'OUT/2026 • 19:00',
        location: gb().place,
        tags: '#AWSSBG #Meetup',
        color: P[0],
      },
      { ...createSlide('speaker', mode), title: 'Do zero ao deploy na AWS', tags: '#Palestra', color: P[0] },
      {
        ...createSlide('agenda', mode),
        agendaText: `19:00 - Recepção e networking\n19:20 - Abertura do ${gb().name}\n19:30 - Palestra principal\n20:30 - Perguntas e sorteios\n21:00 - Encerramento`,
        color: P[0],
      },
      { ...createSlide('sponsors', mode), color: P[0] },
      {
        ...createSlide('backcover', mode),
        title: 'Garanta sua vaga!',
        content: 'Confirme presença no nosso grupo do Meetup — link na bio.\n\nChama quem também vai curtir.',
        tags: gb().tag,
        color: P[0],
      },
    ],
  },
  {
    key: 'sbg-student-day',
    label: 'SBG · Student Community Day',
    description: 'Evento destaque no tema rosa do site, com blocos em tinta e branco.',
    icon: 'sparkles',
    mode: 'event',
    theme: 'sbg-pink',
    pattern: 'stairs-double',
    accentColor: P[3],
    getSlides: (mode) => [
      {
        ...createSlide('cover', mode),
        title: 'AWS Student Community Day',
        content: 'Um dia inteiro de conteúdo técnico, workshops e networking, feito por e para estudantes.',
        date: '05 DEZ 2026',
        location: gb().place,
        tags: '#StudentCommunityDay',
        color: P[3],
      },
      {
        ...createSlide('agenda', mode),
        title: 'O que te espera',
        agendaText: '09:00 - Credenciamento\n09:30 - Keynote de abertura\n10:30 - Trilhas de palestras\n14:00 - Workshops práticos\n17:00 - Encerramento e sorteios',
        color: P[3],
      },
      {
        ...createSlide('backcover', mode),
        title: 'Quer palestrar?',
        content: 'O Call for Papers está aberto: envie sua proposta pelo link na bio.\n\nPrimeira vez? Você é muito bem-vindo.',
        tags: '#CallForPapers',
        color: P[3],
      },
    ],
  },
  {
    key: 'sbg-education',
    label: 'SBG · Conteúdo educativo',
    description: 'Carrossel de tópicos no tema claro do site, cada tópico com uma cor da paleta.',
    icon: 'graduation-cap',
    mode: 'content',
    theme: 'sbg-light',
    pattern: 'auto',
    accentColor: P[0],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Computação na AWS em 3 minutos',
        content: 'EC2, Lambda e containers: quando usar cada um, sem complicação.',
        tags: '#AWS #Cloud',
        color: P[0],
      },
      {
        ...createSlide('content', 'content'),
        title: 'Amazon EC2',
        content: 'Servidores virtuais com controle total do sistema operacional.\n\nIdeal para aplicações tradicionais e cargas previsíveis.',
        tags: '#AmazonEC2',
        color: P[0],
      },
      {
        ...createSlide('content', 'content'),
        title: 'AWS Lambda',
        content: 'Rode código sem gerenciar servidores e pague só pelo tempo de execução.\n\nPerfeito para eventos e APIs leves.',
        tags: '#Serverless #Lambda',
        color: P[1],
      },
      {
        ...createSlide('content', 'content'),
        title: 'Containers',
        content: 'Amazon ECS e EKS rodam seus containers com escala automática.\n\nO meio-termo entre controle e praticidade.',
        tags: '#ECS #EKS',
        color: P[4],
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Curtiu? Salva e compartilha!',
        content: `Siga o ${gb().name} para mais conteúdos de cloud e IA.\n\nPróximo meetup no link da bio.`,
        tags: gb().tag,
        color: P[7],
      },
    ],
  },
  {
    key: 'sbg-quick-tip',
    label: 'SBG · Dica rápida',
    description: 'Formato curto no tema azul do site, com blocos espalhados pela grade.',
    icon: 'lightbulb',
    mode: 'content',
    theme: 'sbg-sky',
    pattern: 'pixels',
    accentColor: P[1],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: '3 dicas para economizar na AWS',
        content: 'Salva esse post: você vai querer consultar de novo.',
        tags: '#DicaRápida #FinOps',
        color: P[1],
      },
      { ...createSlide('content', 'content'), title: 'Use o Free Tier', content: 'Muitos serviços têm uso gratuito todo mês. Comece por eles para aprender sem custo.', tags: '#FreeTier', color: P[1] },
      { ...createSlide('content', 'content'), title: 'Crie alertas de custo', content: 'Um alarme no AWS Budgets avisa antes da conta surpreender.', tags: '#Budgets', color: P[1] },
      { ...createSlide('content', 'content'), title: 'Desligue o que não usa', content: 'Instância parada não cobra computação. Automatize com o Instance Scheduler.', tags: '#EC2', color: P[1] },
      { ...createSlide('backcover', 'content'), title: 'Gostou das dicas?', content: 'Salva e manda para aquele amigo que esquece a instância ligada.', tags: gb().tag, color: P[1] },
    ],
  },
  {
    key: 'sbg-community',
    label: 'SBG · Sign up. Level up.',
    description: 'Chamada para entrar na comunidade, no tema verde do site.',
    icon: 'users',
    mode: 'content',
    theme: 'sbg-green',
    pattern: 'stairs',
    accentColor: P[7],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Sign up.\nLevel up.',
        content: `Faça parte da comunidade que está construindo o futuro da tecnologia na ${gb().short}.`,
        tags: gb().tag,
        color: P[7],
      },
      {
        ...createSlide('content', 'content'),
        title: 'O que você ganha',
        content: 'Meetups, workshops, networking, certificações e créditos AWS pelo Student Rewards do Builder Center.',
        tags: '#StudentRewards',
        color: P[7],
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Bora participar?',
        content: 'Entre no nosso grupo do Meetup e siga as redes — tudo no link da bio.',
        tags: '#JunteSe',
        color: P[7],
      },
    ],
  },
  {
    key: 'kit-crowd',
    label: 'Kit · Come for the cloud',
    description: 'Composição do kit: painel branco mesclado em cima, grade embaixo e blocos azuis.',
    icon: 'cloud',
    mode: 'content',
    theme: 'sbg-light',
    composition: 'panel-top',
    gridSize: 'kit',
    pattern: 'corners',
    accentColor: KIT.sky,
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Come for the cloud.\nStay for the crowd.',
        content: 'Start there. Go anywhere.',
        tags: gb().tag,
        color: KIT.sky,
      },
      {
        ...createSlide('content', 'content'),
        title: 'Por que entrar para a comunidade',
        content: 'Aprender junto é mais rápido: meetups, grupos de estudo e gente que já passou pelo mesmo caminho.',
        tags: '#Comunidade',
        color: KIT.sky,
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Te vemos no próximo meetup?',
        content: 'Confirme presença pelo link na bio.',
        tags: '#Meetup',
        color: KIT.sky,
      },
    ],
  },
  {
    key: 'kit-aurora',
    label: 'Kit · Degradê Aurora',
    description: 'Fundo no degradê Aurora do kit (roxo → azul → branco) com painéis brancos por cima.',
    icon: 'trophy',
    mode: 'content',
    theme: 'grad-aurora',
    composition: 'panel-bottom',
    gridSize: 'kit',
    pattern: 'stairs',
    accentColor: KIT.purple,
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Como dominar AWS Cloud pode mudar sua carreira',
        content: 'O que estudar primeiro, quais certificações valem a pena e como ganhar experiência prática.',
        tags: '#Carreira #AWS',
        color: KIT.purple,
      },
      {
        ...createSlide('content', 'content'),
        title: 'Comece pelo Cloud Practitioner',
        content: 'É a base de tudo: conceitos de nuvem, segurança, preços e os principais serviços.',
        tags: '#Certificação',
        color: KIT.purple,
      },
      {
        ...createSlide('content', 'content'),
        title: 'Construa projetos de verdade',
        content: 'Um portfólio com deploy na AWS conta mais que qualquer certificado sozinho.',
        tags: '#Projetos',
        color: KIT.sky,
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Salva e compartilha!',
        content: `Mais conteúdos de cloud e IA no ${gb().name}.`,
        tags: gb().tag,
        color: KIT.purple,
      },
    ],
  },
  {
    key: 'sbg-waiting',
    label: 'SBG · Tela de espera',
    description: 'Telão 16:9 antes do evento, na grade do site com a escadinha de blocos.',
    icon: 'hourglass',
    mode: 'waiting',
    theme: 'sbg-dark',
    pattern: 'stairs-double',
    accentColor: P[0],
    getSlides: () => [{ ...createSlide('waiting', 'waiting'), title: `Meetup ${gb().name}`, color: P[0] }],
  },
  {
    key: 'product-launch',
    label: 'Lançamento de Produto',
    description: 'Carrossel de anúncio: capa de impacto, destaques do produto e chamada para ação.',
    icon: 'rocket',
    mode: 'content',
    theme: 'grad-candy',
    composition: 'panel-top',
    pattern: 'gradient',
    accentColor: P[0],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Chegou o [Nome do Produto]',
        content: 'A forma mais simples de resolver [problema do seu público].',
        tags: '#Lançamento #Novidade',
        color: P[0],
      },
      {
        ...createSlide('content', 'content'),
        title: 'O problema',
        content: 'Descreva em 1-2 frases a dor que seu público sente hoje, antes de conhecer a solução.',
        tags: '#Problema',
        color: P[4],
      },
      {
        ...createSlide('content', 'content'),
        title: 'A solução',
        content: 'Apresente o produto e o principal diferencial dele frente ao que já existe.',
        tags: '#Solução',
        color: P[0],
      },
      {
        ...createSlide('content', 'content'),
        title: 'Por que agora',
        content: 'Condição especial, oferta de lançamento ou senso de urgência para quem chegou até aqui.',
        tags: '#OfertaDeLançamento',
        color: P[6],
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Garanta o seu',
        content: 'Link na bio pra conhecer tudo.\n\nCompartilhe com quem precisa ver isso.',
        tags: '#LinkNaBio',
        color: P[0],
      },
    ],
  },
  {
    key: 'case-study',
    label: 'Estudo de Caso',
    description: 'Conte uma história de resultado: contexto, desafio, solução e números.',
    icon: 'bar-chart-3',
    mode: 'content',
    theme: 'sbg-light',
    composition: 'panel-bottom',
    pattern: 'corners',
    accentColor: P[6],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Como [Cliente/Projeto] alcançou [Resultado]',
        content: 'Um estudo de caso real, do desafio ao resultado.',
        tags: '#EstudoDeCaso',
        color: P[6],
      },
      {
        ...createSlide('content', 'content'),
        title: 'O desafio',
        content: 'Qual era a situação antes? O que não estava funcionando?',
        tags: '#Desafio',
        color: P[6],
      },
      {
        ...createSlide('content', 'content'),
        title: 'A abordagem',
        content: 'O que foi feito, passo a passo, para resolver o desafio.',
        tags: '#Abordagem',
        color: P[1],
      },
      {
        ...createSlide('content', 'content'),
        title: 'O resultado',
        content: 'Números e impacto concreto — quanto mais específico, mais convincente.',
        tags: '#Resultado',
        color: P[6],
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Quer um resultado parecido?',
        content: 'Fale com a gente pelo link na bio.\n\nCompartilhe com quem precisa ver isso.',
        tags: '#FaleConosco',
        color: P[6],
      },
    ],
  },
  {
    key: 'before-after',
    label: 'Antes / Depois',
    description: 'Contraste direto entre o cenário antigo e o novo — ótimo pra provar transformação.',
    icon: 'shuffle',
    mode: 'content',
    theme: 'sbg-orange',
    composition: 'open',
    pattern: 'stairs',
    accentColor: P[2],
    getSlides: () => [
      {
        ...createSlide('cover', 'content'),
        title: 'Antes x Depois: [Tema]',
        content: 'A transformação que você precisa ver.',
        tags: '#AntesEDepois',
        color: P[2],
      },
      {
        ...createSlide('content', 'content'),
        title: 'Antes',
        content: 'Descreva o cenário, processo ou resultado antigo.',
        tags: '#Antes',
        color: P[6],
      },
      {
        ...createSlide('content', 'content'),
        title: 'Depois',
        content: 'Descreva o cenário, processo ou resultado novo — e o que mudou.',
        tags: '#Depois',
        color: P[2],
      },
      {
        ...createSlide('backcover', 'content'),
        title: 'Quer essa transformação?',
        content: 'Link na bio pra saber como.\n\nMarque alguém que precisa ver isso.',
        tags: '#Transformação',
        color: P[2],
      },
    ],
  },
  // ---------------------------------------------------------------- Apresentações (16:9)
  {
    key: 'deck-tech-talk',
    label: 'Palestra técnica',
    description: 'Capa, seções, tópicos, código, comparação, destaque e encerramento com contatos. Tema escuro do site.',
    icon: 'presentation',
    mode: 'presentation',
    theme: 'sbg-dark',
    pattern: 'auto',
    accentColor: KIT.purple,
    getSlides: (mode) => {
      const c = KIT.purple;
      return [
        { ...createSlide('deck-title', mode), title: 'Serverless na prática com AWS Lambda', content: 'Do primeiro deploy à produção, sem gerenciar servidor.', notes: 'Me apresentar em 30s. Perguntar quem já usou Lambda.', color: c },
        { ...createSlide('deck-section', mode), title: 'Por que serverless?', content: 'O problema que ele resolve', color: c },
        { ...createSlide('deck-bullets', mode), title: 'O que muda no dia a dia', items: 'Você paga só pelo tempo de execução\nA AWS cuida de escala e disponibilidade\n- De zero a milhares de requisições\nVocê foca no código do negócio', color: c },
        { ...createSlide('deck-code', mode), title: 'Uma função Lambda', language: 'Python', code: 'def handler(event, context):\n    nome = event.get("nome", "builder")\n    return {\n        "statusCode": 200,\n        "body": f"Olá, {nome}!"\n    }', content: 'Só isso já é uma API quando ligada ao API Gateway.', color: c },
        { ...createSlide('deck-compare', mode), title: 'Servidor × Serverless', leftTitle: 'EC2', leftItems: 'Você escolhe e mantém a máquina\nPaga por hora ligada\nEscala configurando grupos', rightTitle: 'Lambda', rightItems: 'Sem servidor para cuidar\nPaga por milissegundo\nEscala sozinho', color: c },
        { ...createSlide('deck-quote', mode), title: 'O melhor servidor é aquele que você não precisa administrar.', content: 'Filosofia serverless', color: KIT.magenta },
        { ...createSlide('deck-end', mode), title: 'Obrigado!', content: 'Perguntas?', qrLink: gb().linksUrl, color: c },
      ];
    },
  },
  {
    key: 'deck-workshop',
    label: 'Workshop hands-on',
    description: 'Roteiro de workshop: agenda, pré-requisitos, passos com código e desafio final. Tema claro, bom para salas iluminadas.',
    icon: 'graduation-cap',
    mode: 'presentation',
    theme: 'sbg-light',
    pattern: 'auto',
    accentColor: KIT.sky,
    getSlides: (mode) => {
      const c = KIT.sky;
      return [
        { ...createSlide('deck-title', mode), event: `Workshop ${gb().name}`, title: 'Seu primeiro site na AWS em 60 minutos', content: 'S3 + CloudFront, passo a passo, com a sua conta.', color: c },
        { ...createSlide('deck-bullets', mode), title: 'Antes de começar', items: 'Conta AWS (Free Tier)\nNavegador atualizado\nUm arquivo index.html qualquer', numbered: true, color: c },
        { ...createSlide('deck-section', mode), title: 'Passo 1: criar o bucket', content: 'Onde os arquivos do site vão morar', color: c },
        { ...createSlide('deck-code', mode), title: 'Enviando os arquivos', language: 'Bash', code: 'aws s3 mb s3://meu-site-sbg\naws s3 sync ./site s3://meu-site-sbg', color: c },
        { ...createSlide('deck-image', mode), title: 'Como fica a arquitetura', caption: 'Usuário → CloudFront → S3', color: c },
        { ...createSlide('deck-quote', mode), title: 'Desafio: coloque um domínio próprio no seu site.', content: 'Dica: Route 53 + certificado do ACM', color: KIT.orange },
        { ...createSlide('deck-end', mode), title: 'Mandou bem!', content: 'Compartilhe o link do seu site com a gente.', color: c },
      ];
    },
  },
  // ---------------------------------------------------------------- Certificados (A4)
  {
    key: 'cert-participant',
    label: 'Certificado · Participante',
    description: 'Certificado de participação no tema escuro do site, com data, carga horária e local.',
    icon: 'award',
    mode: 'certificate',
    theme: 'sbg-dark',
    pattern: 'auto',
    accentColor: KIT.purple,
    getSlides: (mode) => [{ ...createSlide('certificate', mode), color: KIT.purple }],
  },
  {
    key: 'cert-organizer',
    label: 'Certificado · Organização',
    description: 'Para quem ajudou a organizar o evento (como no gerador antigo), no tema claro do site.',
    icon: 'award',
    mode: 'certificate',
    theme: 'sbg-light',
    pattern: 'auto',
    accentColor: KIT.sky,
    getSlides: (mode) => [{
      ...createSlide('certificate', mode),
      kicker: 'Certificado de organização',
      content: 'participou como Membro da Organização Voluntário(a) do {evento}, realizado em {data}, em {local}, totalizando {horas} de atividades.',
      hours: '6 horas',
      color: KIT.sky,
    }],
  },
  // Composições novas (faixa, cartão, moldura, painel lateral) e estilos de grade
  {
    key: 'sbg-cards',
    label: 'SBG · Cartões',
    description: 'Carrossel claro com cada tópico num cartão sobre uma grade de pontos.',
    icon: 'columns-2',
    mode: 'content',
    theme: 'sbg-light',
    composition: 'card',
    gridLines: 'dots',
    pattern: 'pixels',
    accentColor: P[0],
    getSlides: () => [
      { ...createSlide('cover', 'content'), title: '4 serviços para começar na AWS', content: 'Um roteiro curto para quem está dando os primeiros passos na nuvem.', tags: '#AWS #Iniciantes', color: P[0] },
      { ...createSlide('content', 'content'), title: 'Amazon S3', content: 'Guarde arquivos com durabilidade de onze noves. Ótimo para sites estáticos e backups.', tags: '#S3', color: P[0] },
      { ...createSlide('content', 'content'), title: 'AWS Lambda', content: 'Rode código sem servidor e pague só pelo tempo de execução.', tags: '#Serverless', color: P[0] },
      { ...createSlide('content', 'content'), title: 'Amazon DynamoDB', content: 'Banco NoSQL gerenciado, rápido em qualquer escala.', tags: '#DynamoDB', color: P[0] },
      { ...createSlide('backcover', 'content'), title: 'Qual você vai testar primeiro?', content: 'Conta pra gente nos comentários.', tags: gb().tag, color: P[0] },
    ],
  },
  {
    key: 'sbg-band',
    label: 'SBG · Faixa aurora',
    description: 'Evento no degradê aurora com uma faixa branca de ponta a ponta atrás do texto.',
    icon: 'megaphone',
    mode: 'event',
    theme: 'grad-aurora',
    composition: 'band',
    gridLines: 'lines',
    pattern: 'auto',
    accentColor: P[6],
    getSlides: (mode) => [
      { ...createSlide('cover', mode), title: `AWS Cloud Day ${gb().short}`, content: 'Um dia inteiro de palestras, workshops e networking sobre nuvem e IA.', date: 'NOV/2026 • 09:00', location: gb().place, tags: '#CloudDay #AWS', color: P[6] },
      { ...createSlide('speaker', mode), title: 'Arquiteturas serverless na prática', tags: '#Palestra', color: P[6] },
      { ...createSlide('agenda', mode), agendaText: '09:00 - Credenciamento\n09:30 - Abertura\n10:00 - Palestras\n12:00 - Almoço\n13:30 - Workshops\n17:00 - Encerramento', color: P[6] },
      { ...createSlide('backcover', mode), title: 'Inscrições abertas', content: 'Link na bio. Vagas limitadas.', tags: gb().tag, color: P[6] },
    ],
  },
  {
    key: 'sbg-frame',
    label: 'SBG · Moldura',
    description: 'Tema escuro com o conteúdo num painel emoldurado pela grade de cruzes.',
    icon: 'layout-template',
    mode: 'content',
    theme: 'sbg-dark',
    composition: 'inset',
    gridLines: 'cross',
    pattern: 'auto',
    accentColor: P[2],
    getSlides: () => [
      { ...createSlide('cover', 'content'), title: 'Mitos sobre a nuvem', content: 'Três coisas que todo mundo repete e não são bem assim.', tags: '#Cloud #Mitos', color: P[2] },
      { ...createSlide('content', 'content'), title: '"Nuvem é sempre mais cara"', content: 'Com a arquitetura certa e recursos sob demanda, você paga só pelo que usa.', tags: '#FinOps', color: P[2] },
      { ...createSlide('content', 'content'), title: '"Nuvem é menos segura"', content: 'O modelo de responsabilidade compartilhada deixa claro quem cuida de quê.', tags: '#Segurança', color: P[2] },
      { ...createSlide('backcover', 'content'), title: 'Qual mito você já ouviu?', content: 'Salva e compartilha com a turma.', tags: gb().tag, color: P[2] },
    ],
  },
  {
    key: 'sbg-side-panel',
    label: 'SBG · Painel lateral',
    description: 'Tema azul com o painel ocupando o lado esquerdo e a grade fina à direita.',
    icon: 'square-split-vertical',
    mode: 'content',
    theme: 'sbg-sky',
    composition: 'panel-left',
    gridLines: 'fine',
    pattern: 'auto',
    accentColor: P[1],
    getSlides: () => [
      { ...createSlide('cover', 'content'), title: 'Guia rápido de certificações', content: 'Por onde começar e qual seguir depois.', tags: '#Certificação #AWS', color: P[1] },
      { ...createSlide('content', 'content'), title: 'Cloud Practitioner', content: 'A porta de entrada: conceitos, serviços principais e cobrança.', tags: '#CLF', color: P[1] },
      { ...createSlide('content', 'content'), title: 'Solutions Architect Associate', content: 'Arquitetura de soluções resilientes, seguras e econômicas.', tags: '#SAA', color: P[1] },
      { ...createSlide('backcover', 'content'), title: 'Bora estudar juntos?', content: 'Entra no grupo de estudos do SBG — link na bio.', tags: gb().tag, color: P[1] },
    ],
  },
];

export function getTemplate(key) {
  return TEMPLATES.find((t) => t.key === key);
}


// Banner do Meetup (1200x685, a capa do evento): visuais prontos para meetups e para o Student Community Day
TEMPLATES.push(
  {
    key: 'meetup-dark',
    label: 'Meetup · Escuro',
    description: 'Banner horizontal da capa do evento no tema escuro do kit, com a cor roxa de destaque.',
    icon: 'sparkles',
    mode: 'meetup',
    theme: 'sbg-dark',
    pattern: 'stairs-double',
    accentColor: P[0],
    getSlides: (mode) => [{ ...createSlide('meetup', mode), title: 'Meetup #04 · Do zero ao deploy', date: '15 OUT 2026 • 19:00', color: P[0] }],
  },
  {
    key: 'meetup-blue',
    label: 'Meetup · Azul',
    description: 'Banner horizontal no tema escuro com o azul de destaque, blocos em degradê.',
    icon: 'sparkles',
    mode: 'meetup',
    theme: 'sbg-dark',
    pattern: 'stairs-gradient',
    accentColor: P[1],
    getSlides: (mode) => [{ ...createSlide('meetup', mode), title: 'Workshop: Serverless na prática', date: '22 OUT 2026 • 19:00', color: P[1] }],
  },
  {
    key: 'scd-pink',
    label: 'Student Community Day · Rosa',
    description: 'Banner do Student Community Day no tema rosa do site, com blocos em tinta e branco.',
    icon: 'sparkles',
    mode: 'meetup',
    theme: 'sbg-pink',
    pattern: 'stairs-double',
    accentColor: P[3],
    getSlides: (mode) => [{
      ...createSlide('meetup', mode),
      kicker: 'AWS Student Community Day',
      title: `Student Community Day ${gb().short}`,
      content: 'Um dia de nuvem, IA e carreira, feito por e para estudantes.',
      date: '05 DEZ 2026 • 09:00',
      tags: '#StudentCommunityDay',
      color: P[3],
    }],
  },
);

/**
 * Aplica o visual de um template ao conteúdo que a pessoa já escreveu: os slides, o texto e as imagens dela
 * ficam como estão; muda só a cor de destaque de cada slide (a do slide equivalente do template: o 1º slide do
 * mesmo tipo no 1º, o 2º no 2º, e assim por diante; sem equivalente, a cor de destaque do template).
 * O tema, a composição e o padrão da grade são do projeto todo e entram à parte (ver applyTemplate).
 */
export function restyleSlides(slides, template) {
  const tpl = template.getSlides(template.mode);
  const seen = {};
  return slides.map((s) => {
    const nth = seen[s.type] = (seen[s.type] ?? -1) + 1;
    const same = tpl.filter((t) => t.type === s.type);
    const match = same[nth] ?? same[0];
    const color = match?.color ?? template.accentColor;
    return color && s.color !== color ? { ...s, color } : s;
  });
}
