# Publicar nas redes pelo Estúdio: configuração

> **Importante (vários grupos):** as chaves do Instagram e do LinkedIn ficam em UM workflow do n8n, então ele publica
> nas contas de UM grupo. A fila é separada por grupo (`social_posts.group_id`); por isso (1) o nó que lê a fila no n8n
> **precisa filtrar** `group_id = <id do seu grupo>` (senão ele publicaria posts de outros grupos nas suas contas) e
> (2) use `VITE_PUBLISH_GROUPS=<endereço do seu grupo>` no Estúdio para só esse grupo ver o botão **Publicar**. Outros
> grupos podem montar o próprio n8n e o próprio Estúdio, ou publicar à mão: o resto do Estúdio não depende disso.

O Studio publica carrosséis no **Instagram** e na **página do LinkedIn** do grupo, agora ou agendado
(botão **Publicar** na barra de cima, só para líder e core team). Ele exporta os slides, envia as
imagens ao Supabase e grava o post numa fila; um workflow do n8n publica e devolve o resultado.
**As chaves das redes ficam só no n8n**, nunca no navegador.

```
Studio ─(JPGs + PDF)─▶ Supabase Storage "social"
   └──(post na fila)──▶ tabela social_posts
                           ▲   │ a cada minuto (ou aviso imediato)
n8n "Publicar nas Redes (Studio)" ──▶ Instagram  (carrossel de JPGs)
                                  └─▶ LinkedIn   (documento em PDF, página)
```

## O que já está pronto

- Banco: tabela `social_posts` e bucket público `social` (migration `20261110000000_studio.sql` do repositório supabase-aws-sbg).
- n8n: o workflow **Gerar Carrossel com IA** agora devolve os **slides e a legenda numa só chamada** ao Gemini
  (e, para legenda avulsa de um carrossel já editado, o mesmo webhook aceita `task: "caption"`).
- n8n: workflow **Publicar nas Redes (Studio)**, criado e **desativado**: falta você ligar as credenciais (abaixo).
- Studio: botão Publicar, legenda com IA, agendamento e fila.

O que falta é só o que exige as suas contas: **A** (Instagram), **B** (LinkedIn), **C** (n8n) e **D** (deploy).
Faça o **B primeiro**: a aprovação do LinkedIn é a que mais demora, e dá para usar o resto enquanto espera
(o Studio publica só no Instagram: basta desmarcar o LinkedIn).

> As telas da Meta e do LinkedIn mudam com frequência. Os nomes abaixo são os de hoje; se algo estiver
> diferente, o caminho é o mesmo.

---

## B. LinkedIn (página do grupo)

1. Você precisa ser **Super admin** da Página do LinkedIn do seu grupo.
2. Em <https://www.linkedin.com/developers/apps> → **Create app**. Vincule à **página do grupo** e envie o
   link de verificação para o admin da página aprovar (ela mesma, se for você).
3. Aba **Products** → peça **Community Management API**. O formulário pergunta o uso: *publicar
   conteúdo da própria página (o nome do seu grupo) a partir de uma ferramenta interna*. Pode levar de dias a
   semanas. O LinkedIn costuma pedir que esse produto fique num app só para ele.
4. Aprovado: aba **Auth** → copie **Client ID** e **Client Secret** e, em *Authorized redirect URLs*, adicione
   `https://n8n.henriqzimer.com.br/rest/oauth2-credential/callback`.
5. O **ID da página** é o número em `linkedin.com/company/<número>/admin` (abra a administração da página).
   Guarde: é o `liOrganizationId` do passo C4.
6. No n8n: **Credentials → New → LinkedIn Community Management OAuth2 API**, nome `LinkedIn (página)`, cole
   Client ID/Secret e clique em **Connect** (entre com a conta admin da página).

## A. Instagram (conta do grupo)

1. A conta do grupo precisa ser **Profissional** (Instagram → Configurações → *Tipo de conta e ferramentas*
   → mudar para conta profissional → Criador ou Empresa).
2. Em <https://developers.facebook.com/apps> → **Criar app** (tipo *Business*) → adicione o produto
   **Instagram** → **API setup with Instagram login**.
3. Em *Funções do app → Funções*, adicione a conta do grupo como **Instagram Tester** e aceite o convite no
   Instagram (Configurações → *Apps e sites* → *Convites de testador*). Enquanto o app fica em modo de
   desenvolvimento e só publica na **sua própria conta**, não precisa passar pela revisão da Meta.
4. No painel do produto, em **Generate access token**, gere o token da conta com as permissões
   `instagram_business_basic` e `instagram_business_content_publish`. Copie o **token** (vale ~60 dias) e o
   **Instagram account ID** que aparece ali (é o `igUserId` do passo C4).
5. **Renovação:** o token vence em ~60 dias. Antes disso, renove (mínimo 24 h de idade):
   `GET https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=<TOKEN>`
   e cole o novo na credencial. Ponha um lembrete na agenda a cada 50 dias. (Dá para automatizar com um
   workflow de renovação: peça quando quiser.)

## C. n8n

1. **Supabase:** confira que a credencial `Supabase` aponta para o **seu** projeto Supabase e usa a chave
   **service_role** (Supabase → Settings → API). É ela que deixa o n8n gravar o resultado na fila. Já está ligada
   aos nós do Supabase do workflow.
2. **Instagram:** *Credentials → New → Bearer Auth*, nome `Instagram (token de acesso)`, cole o token do A4.
   Abra o workflow **Publicar nas Redes (Studio)** e escolha essa credencial nos 5 nós do Instagram:
   *Criar Contêiner da Imagem*, *Criar Contêiner do Carrossel*, *Checar Processamento*, *Publicar no Instagram*
   e *Buscar Link do Post*.
3. **LinkedIn:** escolha a credencial `LinkedIn (página)` nos 3 nós do LinkedIn: *Iniciar Upload do PDF*,
   *Enviar o PDF ao LinkedIn* e *Criar Post no LinkedIn*. (*Baixar o PDF do Studio* não usa credencial.)
4. Abra o nó **Config das Redes** e troque `PREENCHER_ID_DA_CONTA_DO_INSTAGRAM` (A4) e
   `PREENCHER_ID_DA_PAGINA_DO_LINKEDIN` (B5). Os outros valores (`igVersion`, `liVersion`) só mudam se uma
   API reclamar de versão antiga.
5. **Publique** (ative) o workflow *Publicar nas Redes (Studio)*. Ele passa a conferir a fila a cada minuto.

### Validação de acesso nos webhooks (obrigatória)

O endereço dos webhooks fica visível no navegador (`VITE_N8N_WEBHOOK_URL`), então **quem protege é o próprio workflow**.
O Studio manda o token de login no cabeçalho `Authorization: Bearer <jwt>` (ver `src/lib/n8nAuth.js`). Em **cada** workflow
chamado pelo Studio (gerar carrossel, legenda, publicar), logo depois do nó *Webhook*:

1. **HTTP Request** `GET {SUPABASE_URL}/auth/v1/user` com os cabeçalhos `apikey: <publishable key>` e
   `Authorization: {{$json.headers.authorization}}`. Resposta diferente de 200 → token inválido ou vencido.
2. **HTTP Request** `POST {SUPABASE_URL}/rest/v1/rpc/is_staff` com os mesmos cabeçalhos (para publicar), ou a regra de
   cargo que valer para o Studio. Resposta `false` → sem permissão.
3. **IF** falhou → nó **Respond to Webhook** com status `401` (sem token) ou `403` (sem cargo) e nada mais roda.
   O Studio já mostra "sua sessão expirou ou você não tem acesso" para esses códigos.

Teste depois de configurar (deve responder 401, e **não** gerar nada):

```bash
curl -i -X POST "$VITE_N8N_WEBHOOK_URL" -H 'Content-Type: application/json' -d '{"task":"caption"}'
```

## D. Studio (deploy)

- O Studio usa o mesmo endereço do `VITE_N8N_WEBHOOK_URL` para o carrossel e a legenda, e troca só o final
  por `publish-post` para avisar a publicação. **Confira que ele aponta para `/webhook/` (produção) e não `/webhook-test/`**, depois refaça
  o build no Cloudflare (as variáveis `VITE_*` entram no build).
- Só se os endereços forem diferentes: `VITE_N8N_CAPTION_WEBHOOK_URL` e `VITE_N8N_PUBLISH_WEBHOOK_URL`.

## Primeiro teste (faça com calma)

1. No Studio, crie um carrossel simples, abra **Publicar**, deixe **só o Instagram** marcado e escolha **Agendar**
   para daqui a 5 minutos. Acompanhe na aba **Fila**.
2. Deu certo? Apague o post de teste no Instagram. Repita com **só o LinkedIn**.
3. Se algo falhar, a Fila mostra o motivo (ex.: token vencido). Corrija e use **Tentar de novo**: o n8n pula o
   canal que já deu certo, então não duplica.

## Como funciona no dia a dia

- **Agora**: o post vai à fila e o Studio avisa o n8n na hora (leva alguns segundos).
- **Agendar**: o n8n confere a fila a cada minuto, então pode sair com até 1 minuto de diferença.
- **Cancelar**: só enquanto estiver *Agendado*. Depois de *Publicando*, só apagando na própria rede.
- **Falhou / Publicado em parte**: a Fila mostra o erro de cada canal. Antes de tentar de novo num canal
  "sem confirmação", confira na rede se o post saiu.
- Posts que ficarem travados em *Publicando* por mais de 15 min (n8n reiniciou no meio) viram *Falhou*.

## Aprovação do líder

O core team **não publica direto**: o botão vira **Enviar para aprovação** (o horário que ele escolher fica guardado).

1. O core envia o post: ele fica **Aguardando aprovação** (o n8n ignora) e o líder é avisado por **e-mail** e no
   **painel do site** (Dashboard → Publicações para aprovar; no Studio, um número laranja no botão Publicar).
2. O líder **aprova**: o post entra na fila **no horário que o core escolheu** (se já passou, sai em instantes) e o
   core recebe um e-mail. Ou **pede ajustes**, com um motivo: o core recebe um e-mail, vê o motivo na aba Fila e
   pode **reenviar**.
3. O **líder** continua publicando e agendando direto, sem aprovação.

A aprovação já vem na migration do Estúdio. A função de e-mail `notify-publication` (`npm run functions:deploy` no
repositório do Supabase) usa o servidor de e-mail **do grupo** (Dashboard → Comunicados); opcional `SITE_URL` para o
link do painel no e-mail. Quem pode aprovar é garantido pelo banco, não só pela tela.

## Segurança dos webhooks

Os endereços do n8n (`generate-carousel`, que também faz a legenda, e `publish-post`) **só atendem quem está logado**:

- O Studio manda, em cada chamada, o token de login do Supabase (JWT) no cabeçalho `Authorization: Bearer …`.
- No n8n, o primeiro passo de cada workflow ("Validar Login") pergunta ao Supabase quem é essa pessoa
  (`rpc/studio_role`, que usa o próprio token). Sem token, token inventado, token vencido ou sem cargo no estúdio:
  resposta **401** e nada é processado (a IA não é chamada e nada é publicado).
- `generate-carousel`: líder, core team e palestrante. `publish-post`: só líder e core team.
- Nenhum segredo novo para guardar: a validação é do próprio Supabase, e o token vence sozinho (1 hora, renovado
  pelo Studio).
- Testado: sem token, token falso e a chave pública no lugar do token dão 401 nos dois endereços.

## Limites e cuidados

- Instagram: até 10 slides por carrossel, legenda até 2.200 caracteres e 30 hashtags.
- LinkedIn: legenda até 3.000 caracteres; o carrossel sai como **documento em PDF**.
- As imagens ficam num bucket **público** (`social`), porque Meta e LinkedIn buscam por URL. Apagar o post da
  fila apaga os arquivos.
- O endereço `publish-post` é público, mas só aceita um id e só publica um post que um líder/core criou e que
  já venceu; não dá para publicar nada novo por ele.
- Tokens são segredo: ficam no n8n. Se vazarem, revogue no painel da Meta/LinkedIn e gere outros.

## Marcar pessoas e páginas (@)

Na legenda, a barra **Marcar** (abaixo do texto) guarda perfis neste navegador; um clique coloca o `@usuario` no cursor.
- **Instagram:** `@usuario` na legenda já é menção (a pessoa é notificada). Digitar à mão funciona igual.
- **LinkedIn:** texto simples não marca ninguém. Se o perfil tiver o **ID da página** (número em `linkedin.com/company/<ID>/admin`),
  o Studio troca o `@usuario` por `@[Nome](urn:li:organization:ID)` ao publicar (coluna `linkedin_caption`, migration
  `20261004000300_social_linkedin_caption.sql`; o n8n usa essa coluna quando ela existe). Pessoas (não páginas) não dá para marcar pela API.
- Marcação na **foto** (user_tags) não é feita pelo Studio.
