<div align="center">

# Studio · AWS Student Builder Groups

**O studio de criação do seu AWS Student Builder Group:** carrosséis, banners, apresentações, certificados e página de links, com **publicação direta no Instagram e no LinkedIn**. Tudo no navegador. Um só app para **vários grupos**: cada grupo vê e edita só o que é dele.

> **Projeto da comunidade, não oficial.** Este projeto é feito por estudantes e voluntários da comunidade AWS Student Builder Groups. Não é um produto oficial da AWS, nem é mantido ou endossado pela Amazon Web Services. AWS e Amazon Web Services são marcas da Amazon.com, Inc. ou de suas afiliadas.

[![React](https://img.shields.io/badge/React-19-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3FCF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com)
[![n8n](https://img.shields.io/badge/n8n-Automa%C3%A7%C3%A3o-EA4B71?style=for-the-badge&logo=n8n&logoColor=white)](https://n8n.io)
[![AWS](https://img.shields.io/badge/Deploy-S3%20%2B%20CloudFront-FF9900?style=for-the-badge&logo=amazonaws&logoColor=white)](docs/DEPLOY-AWS.md)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)](LICENSE)

[O que é](#o-que-é) ·
[Formatos](#formatos) ·
[Vários grupos](#vários-grupos) ·
[Trabalho em equipe](#trabalho-em-equipe-e-aprovação) ·
[Publicar nas redes](#publicar-nas-redes) ·
[Integração com o site](#integração-com-o-site) ·
[Rodando localmente](#rodando-localmente) ·
[Deploy na AWS](#deploy-na-aws)

</div>

---

## O que é

Um studio "o que você vê é o que sai" (WYSIWYG) para o time de cada grupo AWS SBG produzir todo o material sem depender de ferramenta de design: divulgação de eventos, conteúdo educativo sobre AWS e nuvem, banner para mural, tela de espera do evento, slides de palestra, certificados e a página de links do grupo.

Tudo é desenhado numa **grade de células** no estilo do kit AWS Builder Center (e do [site](https://github.com/awssbgunivali/site-aws-sbg)): o que você monta no studio tem o mesmo visual do site.

- **Sem instalar nada**: roda no navegador; projetos salvos na nuvem automaticamente.
- **Mesmas contas do site**: login por GitHub/Google no mesmo Supabase, com os cargos que o líder define **em cada grupo**.
- **Cada grupo no seu canto**: o nome, a hashtag, o local, as redes e o mascote dos materiais vêm do cadastro do grupo no site, e quem é do grupo A nunca vê projetos, tarefas, links ou posts do grupo B.
- **Do rascunho à rede social**: cria, o líder aprova, o n8n publica (agora ou agendado).
- **Dados do site no lugar de digitação**: eventos, palestrantes, fotos e apoiadores cadastrados no Dashboard preenchem os materiais sozinhos.

## Formatos

| Formato              | Para quê                                                                                                                                                                                                | Saída                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| **Evento**           | Capa, palestrantes, agenda, apoiadores e chamada final (post 4:5)                                                                                                                                       | JPG/PNG, `.zip`, PDF                             |
| **Conteúdo**         | Carrossel educativo: capa, tópicos e chamada final (post 4:5)                                                                                                                                           | JPG/PNG, `.zip`, PDF                             |
| **Banner do Grupo**  | Folha A4 com QR code para imprimir e colar em mural                                                                                                                                                     | PDF/imagem em alta resolução (2×)                |
| **Banner do Meetup** | Banner horizontal **1200×685**, na proporção da capa do evento no Meetup (serve também para o Student Community Day): chamada, título, data, local, etiquetas e faixa de apoiadores (do evento do site) | JPG/PNG                                          |
| **Tela de Espera**   | 16:9 para o telão antes do evento, com modo tela cheia                                                                                                                                                  | Imagem / tela cheia                              |
| **Apresentação**     | Slides 16:9 de palestra (capa, seção, tópicos, imagem, código, comparação, destaque, encerramento), notas do apresentador e modo **Apresentar** (F5)                                                    | PDF e PowerPoint (`.pptx`, com as notas)         |
| **Certificado**      | A4 com o nome de cada participante, texto com `{evento}`, `{data}`, `{local}`, `{horas}` e até 2 assinaturas                                                                                            | `.zip` de PDFs ou **e-mail** (um PDF por pessoa) |
| **Página de links**  | O "link na bio" do grupo, com blocos, agendamento de links e prévia em celular/desktop                                                                                                                  | Publicada em `<site>/<grupo>/links`              |

### Editor

```
┌──────── Formato · Templates · Evento do site · Desfazer/Refazer · Projeto · Publicar · Exportar ────────┐
│ Conteúdo do slide │          Canvas (zoom, navegação, tela cheia)           │  Design      │
│ (texto, imagens,  │                                                         │  Estilo      │
│  cor, hashtags)   │                                                         │  Marca       │
│                   ├────────────────── Faixa de slides ──────────────────────┤  Elementos   │
└───────────────────┴─────────────────────────────────────────────────────────┴──────────────┘
```

- **Elementos livres** sobre o slide, posicionados em qualquer célula da grade (em passos de meia célula), com arrastar e redimensionar: texto, bloco, ícone, imagem, QR code, selo, data/local, seta, linha, mascote e componentes prontos (contador, hashtags, "deslize/salve").
- **Faixa de slides** com miniaturas reais: arrastar para reordenar, duplicar, excluir e adicionar por tipo.
- **Desfazer/refazer** (`Ctrl+Z` / `Ctrl+Shift+Z`) e atalhos (tecla `?` lista todos).
- **Templates** com prévia real e **guia de corte** do perfil do Instagram (3:4).
- **Pré-visualizar post** (tecla `P`): o carrossel numa moldura de feed do Instagram e do LinkedIn, com a legenda.
- **Legenda** com contagem de caracteres e hashtags, geração a partir dos slides ou **com IA**, e **marcação de pessoas e páginas com `@`** (veja [Publicar nas redes](#publicar-nas-redes)).
- **Marca oficial (opcional)**: ícones, logos, fundos e vídeos de encerramento do bucket `brand`, se você enviou os arquivos ([docs/MARCA.md](docs/MARCA.md)). Sem eles tudo funciona, com ícones desenhados em pixel art e as fontes Inter e IBM Plex Mono.
- **Alta resolução (2×)** na exportação, por exemplo para imprimir o banner a ~300 dpi.
- Funciona no celular: os painéis viram gavetas.

## Vários grupos

Quem tem cargo em mais de um grupo (líder de um, core team de outro...) escolhe **o grupo em uso** no menu da conta; a página recarrega naquele grupo, e o cargo vale **no grupo**. O seletor lista só os grupos em que a pessoa tem cargo: o administrador da plataforma não vira líder de todos (para mexer num grupo no Studio, ele precisa ser líder ou core dele).

| O que é do grupo                                                       | Como fica separado                                                                                       |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Projetos, pastas, lixeira, tarefas, comentários e imagens das tarefas  | Tabelas com `group_id` e RLS por cargo no grupo                                                          |
| Página de links e a aparência dela                                     | Uma por grupo (`link_page`), lida pelo público só pela função `get_public_links(grupo)`                  |
| Fila de publicações e as mídias                                        | `social_posts` do grupo; as mídias ficam em `social/<id do grupo>/` e o banco só aceita URLs dessa pasta |
| Tokens do Claude (MCP)                                                 | Um token vale para **um** grupo                                                                          |
| E-mail dos certificados e dos avisos                                   | O servidor de e-mail **do próprio grupo** (o líder cadastra em _Dashboard → Comunicados_)                |
| Textos padrão dos materiais (nome, hashtag, local, redes, mascote, QR) | Lidos do cadastro do grupo, nunca fixos no código                                                        |
| Rascunho salvo no navegador                                            | Um por conta **e grupo**                                                                                 |

Eventos, galeria e apoiadores também são lidos só do grupo em uso (mais os apoiadores gerais da plataforma, como a AWS).

## Trabalho em equipe e aprovação

O Studio abre numa **tela inicial** com todos os arquivos, pastas (Projetos) e a página de Links (para líder e core).

| Cargo           | Acesso                                                                             |
| --------------- | ---------------------------------------------------------------------------------- |
| **Líder**       | Todos os formatos, publica e agenda direto, **aprova** as publicações do core team |
| **Core team**   | Todos os formatos; envia as publicações para o líder aprovar                       |
| **Palestrante** | Só Apresentação                                                                    |
| **Membro**      | Sem acesso (vê como pedir liberação)                                               |

- **Arquivos com autoria**: cada arquivo mostra quem criou e quem editou por último (com foto). Os arquivos ficam organizados em pastas (Projetos) e a lixeira guarda o que foi apagado.
- **Concorrência segura**: o salvamento na nuvem é otimista, então duas pessoas editando o mesmo arquivo não sobrescrevem uma à outra sem aviso.
- **Aprovação de arquivos**: o autor pede aprovação e o líder aprova ou pede ajustes.
- **Tarefas** (líder e core): quadro simples _Aguardando → Em andamento → Em aprovação → Finalizada_, em tempo real, com título, descrição, tipo (tarefa, correção, ideia), categoria, prioridade, prazo, responsável, projeto, imagens (dá para colar um print) e comentários. Quem termina envia para aprovação; só o líder finaliza. Tabelas no repositório [supabase-aws-sbg](https://github.com/awssbgunivali/supabase-aws-sbg) (`20261110000000_studio.sql`).
- **Aprovação de publicações**: o core team envia o post; o líder recebe aviso (e-mail e painel do site), confere a **pré-visualização fiel do Instagram e do LinkedIn** no site e aprova (entra na fila no horário escolhido) ou pede ajustes com motivo.
- O banco (RLS) impõe tudo isso: nem a interface nem uma chamada direta contornam os cargos, nem o isolamento entre grupos (há testes: `npm run test:db` no repositório do Supabase).

## Studio no Claude (MCP)

Líder e core team conectam o Studio ao Claude (menu da conta > **Conectar ao Claude**, um token por grupo) e pedem os carrosséis em
linguagem natural: o Claude monta o material aqui, como rascunho, seguindo o estilo do anterior ou variando, e manda o
link. Detalhes, publicação da função e conexão: [docs/MCP.md](docs/MCP.md).

## Publicar nas redes

Líder e core team publicam ou agendam o carrossel no **Instagram** (carrossel de até 10 imagens) e na **página do LinkedIn** (documento em PDF, o formato de carrossel de lá), direto pelo botão **Publicar**. A fila acompanha o que está pendente, agendado, publicado ou com erro, com reenvio.

```
Studio ─ exporta slides ─▶ Supabase (fila + imagens) ─▶ n8n (a cada minuto) ─▶ Instagram Graph API
   │                                                                      └──▶ LinkedIn API
   └─ aviso imediato (webhook com JWT) ─────────────────────────────────────┘
```

- **Segurança dos webhooks**: o n8n valida o token de login (JWT) de quem pede e só aceita líder e core team.
- **Um n8n por conta de rede social**: as chaves do Instagram e do LinkedIn ficam no workflow, não no banco. Hoje o app aponta para **um** workflow (`VITE_N8N_*`), então a publicação automática serve a quem hospeda o Studio para um grupo ou para grupos que dividem as mesmas contas. A fila de cada grupo já é separada (`social_posts.group_id`); um workflow por grupo é o próximo passo. O resto do Studio não depende do n8n.
- **Marcar com `@`**: a barra **Marcar**, abaixo da legenda, guarda perfis (parceiros, palestrantes) e coloca o `@usuario` no cursor com um clique. No Instagram o `@usuario` na legenda já vira menção. No LinkedIn só marca se o perfil tiver o **ID da página**: aí o Studio troca por `@[Nome](urn:li:organization:ID)` ao publicar. Pessoas (não páginas) e marcação na foto não são suportadas pela API.
- **Legenda com IA**: o mesmo workflow do n8n gera a legenda a partir dos slides.

Configuração (contas, tokens, n8n): **[docs/PUBLICAR-REDES.md](docs/PUBLICAR-REDES.md)**.

## Integração com o site

O Studio e o [site](https://github.com/awssbgunivali/site-aws-sbg) são dois apps sobre o **mesmo projeto Supabase** ([supabase-aws-sbg](https://github.com/awssbgunivali/supabase-aws-sbg)):

- **Evento do site**: escolha um evento cadastrado no Dashboard e o studio preenche capa, um slide por palestrante (com foto e LinkedIn), agenda e tela de espera.
- **Apoiadores dinâmicos**: quem é cadastrado em _Apoiadores_ no Dashboard entra sozinho no slide de apoiadores dos carrosséis; dá para somar logos avulsas.
- **Fotos e assets**: a galeria do site também é a biblioteca de imagens do Studio (inclusive o que fica fora da galeria pública).
- **Perfil**: apresentações novas já saem com nome, foto, cargo e contatos de quem está logado.
- **Meus materiais**: **Exportar → Enviar para o meu painel** manda PDF, PowerPoint e imagens para um bucket privado; no site, em _Dashboard → Meus materiais do Studio_, a pessoa baixa e reabre o projeto (`?projeto=<id>`).
- **E-mail (certificados e avisos)**: usa o MESMO servidor de e-mail que o líder já configurou no site (_Dashboard → Comunicados_), um por grupo. Não há nada para configurar de novo no Studio; a senha fica criptografada no banco e só as Edge Functions a leem.
- **Login único** entre os dois com `VITE_AUTH_COOKIE_DOMAIN`.

## Tecnologias

| Ferramenta                                                   | Uso                                                          |
| ------------------------------------------------------------ | ------------------------------------------------------------ |
| [React 19](https://react.dev) + [Vite 8](https://vitejs.dev) | Interface e build                                            |
| [Tailwind CSS 4](https://tailwindcss.com)                    | Estilos                                                      |
| [Supabase](https://supabase.com)                             | Login, cargos, projetos, fila de publicação e arquivos       |
| [n8n](https://n8n.io)                                        | Publicação no Instagram/LinkedIn e geração de legenda com IA |
| [html-to-image](https://github.com/bubkoo/html-to-image)     | Exportação do canvas como imagem                             |
| [jsPDF](https://github.com/parallax/jsPDF)                   | PDF (post de documento do LinkedIn, certificados)            |
| [PptxGenJS](https://gitbrent.github.io/PptxGenJS/)           | Apresentação em `.pptx`                                      |
| [fflate](https://github.com/101arrowz/fflate)                | Carrossel em `.zip`                                          |
| [Vitest](https://vitest.dev) + [oxlint](https://oxc.rs)      | Testes e lint                                                |
| GitHub Actions + AWS S3/CloudFront                           | CI e deploy                                                  |

## Rodando localmente

Pré-requisito: **Node 22**.

```bash
git clone git@github.com:awssbgunivali/studio-aws-sbg.git
cd studio-aws-sbg
npm ci
cp .env.example .env   # preencha (tabela abaixo)
npm run dev            # http://localhost:5173
```

| Comando           | O que faz                   |
| ----------------- | --------------------------- |
| `npm run dev`     | Servidor de desenvolvimento |
| `npm run build`   | Gera `dist/`                |
| `npm run preview` | Serve o build localmente    |
| `npm run lint`    | oxlint                      |
| `npm test`        | Testes (Vitest)             |

### Variáveis de ambiente

| Variável                                                       | Para quê                                                                                                                   | Obrigatória     |
| -------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | --------------- |
| `VITE_SUPABASE_URL`                                            | URL do projeto Supabase (o mesmo do site)                                                                                  | sim             |
| `VITE_SUPABASE_PUBLISHABLE_KEY`                                | Chave pública do Supabase                                                                                                  | sim             |
| `VITE_SITE_URL`                                                | Endereço do site (botão "Voltar ao site" e QR codes dos materiais)                                                         | recomendada     |
| `VITE_LINKS_URL`                                               | Endereço público da página de links (padrão: `VITE_SITE_URL` + `/<grupo>/links`)                                           | não             |
| `VITE_PLATFORM_NAME`                                           | Nome da plataforma nas telas de login                                                                                      | não             |
| `VITE_AUTH_COOKIE_DOMAIN`                                      | Login único com o site (mesmo valor nos dois)                                                                              | não             |
| `VITE_N8N_WEBHOOK_URL`                                         | Webhook do n8n: publicação nas redes e legenda com IA (o carrossel com IA agora é pelo Claude: [docs/MCP.md](docs/MCP.md)) | para publicação |
| `VITE_N8N_CAPTION_WEBHOOK_URL`, `VITE_N8N_PUBLISH_WEBHOOK_URL` | Só se forem endereços diferentes do principal                                                                              | não             |

Todas as `VITE_*` entram no código publicado: use só valores públicos. No Supabase, em **Authentication → URL Configuration → Redirect URLs**, adicione o endereço onde o Studio roda.

O banco (grupos, cargos, `studio_projects`, pastas, tarefas, `social_posts`, links...) vem das migrations do repositório [supabase-aws-sbg](https://github.com/awssbgunivali/supabase-aws-sbg): aplique **todas** (`npm run db:push` lá), em especial `20261110000000_studio.sql`, e publique as funções `send-certificate`, `notify-publication` e `studio-mcp`. Quem usa o Studio precisa de um cargo (líder, core ou palestrante) em algum grupo; o líder dá o cargo no Dashboard do site.

## Deploy na AWS

A cada push na `main`, o GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) roda lint, testes e build e publica o resultado num **bucket S3** com **CloudFront**, via **OIDC** (sem chaves da AWS no GitHub). Em pull requests, só valida.

Guia completo (bucket, CloudFront, role do IAM, variáveis do GitHub): **[docs/DEPLOY-AWS.md](docs/DEPLOY-AWS.md)**.

## Estrutura do projeto

```
src/
├── App.jsx                      # Home, editor e página de links; atalhos de teclado
├── state/                       # Estado global (slides, histórico, nuvem, equipe, aprovação) e login
├── components/
│   ├── studio/                  # Home, barra superior, painéis, canvas, publicar, aprovação, legenda
│   ├── canvas/                  # O card exportável (grade) e os corpos de cada tipo de slide
│   ├── fields/                  # Campos de imagem, cor, ícone, apoiadores
│   ├── links/                   # Editor e prévia da página de links
│   └── ui/                      # Diálogo, menu, confirmação
├── data/                        # Formatos, tipos de slide, templates, elementos livres, marca
├── lib/                         # Supabase, grupo em uso (group.js, groupBrand.js), projetos na nuvem, publicação, apoiadores, eventos
└── utils/                       # Exportação (JPG/PNG/ZIP/PDF/PPTX), imagens, legenda, revisão
docs/                            # Publicar nas redes, marca e deploy na AWS
.github/workflows/ci.yml         # CI e deploy
```

## Contribuindo

Veja o [CONTRIBUTING.md](CONTRIBUTING.md) e o [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md). Antes do pull request: `npm run lint && npm test && npm run build` (é o que o CI roda). Segurança: [SECURITY.md](SECURITY.md).

## Créditos

Os ícones de redes sociais vêm do [Font Awesome Free](https://fontawesome.com) (Brands), licença
[CC BY 4.0](https://fontawesome.com/license/free). Os desenhos de GitHub e Google, no login, são do
[Simple Icons](https://simpleicons.org) (CC0).

## Licença

[MIT](LICENSE).
