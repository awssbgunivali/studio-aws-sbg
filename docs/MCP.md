# Estúdio no Claude (servidor MCP)

Com o Estúdio conectado, qualquer pessoa do **líder ou core team** pede no Claude e ele monta o carrossel direto no
Estúdio, como rascunho, e devolve o link para abrir, revisar e exportar:

> "Cria um carrossel de Conteúdo sobre AWS Lambda em 5 slides, seguindo a mesma linha do último que fizemos."
>
> "Faz o carrossel de divulgação do próximo meetup com os dados do site, mas com um visual diferente do anterior."

Cada token vale para **um grupo**: o Claude só enxerga e só cria no grupo do token (eventos, fotos, projetos, tarefas e links desse grupo), e os textos padrão (nome, hashtag, redes, mascote) são os dele. Quem lidera mais de um grupo gera um token por grupo.

Funciona em **todos os formatos**: carrossel de Conteúdo e de Evento, banner do grupo, tela de espera, apresentação,
banner do Meetup e certificado. O palestrante cria apresentações; líder e core team, todos. Evento, tela de espera,
banner do Meetup, certificado e apresentação puxam os dados do evento do site (`evento_id`, ou o próximo evento).

## Como funciona

```
Claude ── MCP (HTTP) ──▶ Edge Function studio-mcp ──▶ Supabase (studio_projects, events, group_members...), sempre filtrado pelo grupo do token
                              │
                              └─ studioMcp.js: o servidor e as MESMAS regras do Studio (gerado de src/mcp/)
```

| Ferramenta | O que faz |
|---|---|
| `listar_opcoes` | Formatos, tipos de slide e campos, temas, padrões de blocos, composições e cores do kit |
| `listar_eventos` | Eventos do site (título, data, local, palestrantes, programação) |
| `materiais_recentes` | Últimos materiais que a pessoa vê, com o estilo de cada um |
| `ler_material` | Um material: estilo completo (cor de cada slide) e os textos |
| `criar_material` | Cria o carrossel (rascunho) e devolve o link `?projeto=<id>` |
| `listar_projetos`, `criar_projeto`, `renomear_projeto`, `mover_material` | Projetos (pastas): organizar materiais por evento ou assunto (`projeto_id` em `criar_material` já cria dentro) |
| `listar_equipe`, `listar_tarefas`, `criar_tarefa`, `atualizar_tarefa`, `comentar_tarefa` | Quadro de tarefas: criar cards, mover de situação, responsável, prazo, prioridade, comentários |
| `listar_links`, `criar_link`, `atualizar_link` | Página de links ("link na bio"): criar, ligar/desligar e agendar links |

- **"Igual da última vez"**: o Claude lê o material anterior (`materiais_recentes` / `ler_material`) e repete tema,
  padrão, composição e cores. **"Algo diferente"**: ele varia esses mesmos campos.
- **Permissões**: cada pessoa gera o próprio token (menu da conta > **Conectar ao Claude**), para o grupo em uso. O material é criado em
  nome dela; o palestrante não cria carrosséis; quem perde o cargo **no grupo** perde o acesso. O banco guarda só o hash do token,
  e revogar corta na hora.
- **Projetos, tarefas e links** são de líder e core team, com as mesmas regras do Studio: só o líder finaliza ou reabre
  uma tarefa (o banco confere de novo, no gatilho `studio_guard_task`), e o Claude **não
  exclui nada** (excluir continua no Studio).
- O MCP não desenha imagem: quem desenha é o Studio, ao abrir o link. Fotos e ajustes finos são feitos no Studio.

## Onde fica cada coisa

| | Repositório | Caminho |
|---|---|---|
| Código e testes do MCP (servidor, ferramentas, regras) | `studio-aws-sbg` (este) | `src/mcp/` |
| Função publicada (`index.ts` + `studioMcp.js` gerado) | `supabase-aws-sbg` | `supabase/functions/studio-mcp/` |
| Migrations (tokens, tarefas...) | `supabase-aws-sbg` | `supabase/migrations/` (`20261110000000_studio.sql`) |

O repositório do Supabase centraliza o banco e as funções do site e do Studio: migrations e deploys saem de lá. O
`npm run build:mcp` deste repositório gera o `studioMcp.js` direto na pasta da função de lá (os dois repositórios
lado a lado, na mesma pasta).

## Publicar

No **Studio**, depois de mudar o MCP ou as regras (formatos, slides, estilos, tarefas, links):

```bash
npm test
npm run build:mcp        # gera ../supabase-aws-sbg/supabase/functions/studio-mcp/studioMcp.js
```

No **repositório do Supabase**:

```bash
npm run db:push                               # migrations novas, se houver
npm run functions:deploy:mcp                  # verify_jwt = false já está no config.toml
```

Uma vez só: `npx supabase secrets set STUDIO_URL=https://studio.seudominio.org SITE_URL=https://seusite.org` (`SITE_URL` monta o QR e os links dos materiais; sem ele, só grupos com domínio próprio têm QR). `SUPABASE_URL` e
`SUPABASE_SERVICE_ROLE_KEY` já existem em toda Edge Function. No Studio não há nada a configurar: o endereço do
servidor sai de `VITE_SUPABASE_URL` (`<url>/functions/v1/studio-mcp`); use `VITE_MCP_URL` só se ele mudar.

## Conectar (cada pessoa)

No Studio: menu da conta > **Conectar ao Claude** > **Gerar conexão**. O token aparece uma vez só.

- **claude.ai** (web, desktop e celular): Configurações > Conectores > Adicionar conector personalizado, e cole a URL
  com o token.
- **Claude Code**: rode o comando mostrado
  (`claude mcp add --transport http estudio-sbg <url> --header "Authorization: Bearer <token>"`).

## Testes

`src/mcp/project.test.js` (o projeto montado abre no Studio pelo mesmo `parseProjectFile` do app),
`src/mcp/server.test.js` (protocolo, token, permissões e ferramentas de material) e `src/mcp/workspace.test.js`
(projetos, tarefas e links), com um banco falso. O CI do Studio roda os testes e confere que o MCP empacota.
