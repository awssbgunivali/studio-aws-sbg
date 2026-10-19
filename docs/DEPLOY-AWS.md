# Deploy na AWS (S3 + CloudFront)

O GitHub Actions ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) roda lint, testes e build a cada pull request. A cada push na `main`
(ou pelo botão **Run workflow**) ele também publica o build do **Studio** num bucket S3, sem guardar nenhuma
chave da AWS no GitHub: o login é por **OIDC**, com uma role que só este repositório consegue assumir.

```
push na main ─▶ GitHub Actions ─▶ lint · testes · build ─▶ OIDC ─▶ S3 (privado) ◀─ CloudFront (HTTPS, cache, domínio) ◀─ visitante
```

> O bucket fica **privado**. Quem entrega o site ao público é o CloudFront (com OAC). Assim dá para ter HTTPS, domínio próprio,
> cabeçalhos de segurança e as rotas do React Router funcionando, coisas que o "site estático" do S3 sozinho não faz bem.

## O que o workflow faz no deploy

1. Baixa o `dist/` gerado no job de build (o mesmo que passou nos testes).
2. Entra na AWS assumindo a role `AWS_ROLE_ARN`.
3. Envia primeiro `assets/` e `fonts/` (nomes com hash, **cache de 1 ano**), depois o restante (**1 hora**, apagando o que saiu do projeto) e,
   por último, o `index.html` (**sem cache**). Quem abrir o site durante o deploy nunca vê uma página apontando para arquivo que ainda não subiu.
4. Se `CLOUDFRONT_DISTRIBUTION_ID` estiver definida, limpa o cache do CloudFront (`/*`).
5. O arquivo `public/_headers` **não** é enviado: ele é só da Cloudflare. Na AWS, os cabeçalhos vêm da *response headers policy* (passo 5 abaixo).

## Configuração (uma vez só)

Troque `SEU_BUCKET`, `SEU_ACCOUNT_ID` e `SUA_REGIAO` (ex.: `sa-east-1`) pelos seus valores.

### 1. Bucket S3 (privado)

```bash
aws s3api create-bucket --bucket SEU_BUCKET --region SUA_REGIAO \
  --create-bucket-configuration LocationConstraint=SUA_REGIAO   # em us-east-1, tire esta linha
aws s3api put-public-access-block --bucket SEU_BUCKET \
  --public-access-block-configuration BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

### 2. CloudFront apontando para o bucket

No console: **CloudFront → Create distribution**

- **Origin**: o bucket S3 (endpoint REST, não o "website"), com **Origin access control (OAC)** e "Sign requests".
- **Default root object**: `index.html`.
- **Viewer protocol policy**: Redirect HTTP to HTTPS. Compressão ligada.
- **Alternate domain name (CNAME)** e certificado do **ACM** (o certificado precisa ser criado na região **us-east-1**), se for usar domínio próprio.
- Depois de criada, o console mostra a **bucket policy** para copiar. Ela fica assim:

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontRead",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::SEU_BUCKET/*",
    "Condition": { "StringEquals": { "AWS:SourceArn": "arn:aws:cloudfront::SEU_ACCOUNT_ID:distribution/ID_DA_DISTRIBUICAO" } }
  }]
}
```

### 3. Rotas do React Router (obrigatório)

O Studio é uma SPA de uma página só; mesmo assim, deixe as regras abaixo para qualquer caminho direto não quebrar. Na distribuição, em **Error pages → Create custom error response**, crie duas regras:

| HTTP error code | Response page path | HTTP response code |
|-----------------|--------------------|--------------------|
| 403 | `/index.html` | 200 |
| 404 | `/index.html` | 200 |

(Com o bucket privado, uma chave inexistente devolve 403, por isso as duas.)

### 4. Login do GitHub na AWS (OIDC)

Provedor de identidade (uma vez por conta AWS; se já existir, pule):

```bash
aws iam create-open-id-connect-provider \
  --url https://token.actions.githubusercontent.com \
  --client-id-list sts.amazonaws.com
```

Crie a role `github-deploy-studio-aws-sbg` com esta **trust policy** (só a branch `main` deste repositório entra):

```json
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Federated": "arn:aws:iam::SEU_ACCOUNT_ID:oidc-provider/token.actions.githubusercontent.com" },
    "Action": "sts:AssumeRoleWithWebIdentity",
    "Condition": {
      "StringEquals": {
        "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
        "token.actions.githubusercontent.com:sub": "repo:SEU_USUARIO/studio-aws-sbg:ref:refs/heads/main"
      }
    }
  }]
}
```

E esta **permissão** (mínima: só este bucket e, se houver, a invalidação do CloudFront):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    { "Effect": "Allow", "Action": ["s3:ListBucket"], "Resource": "arn:aws:s3:::SEU_BUCKET" },
    { "Effect": "Allow", "Action": ["s3:PutObject", "s3:DeleteObject"], "Resource": "arn:aws:s3:::SEU_BUCKET/*" },
    { "Effect": "Allow", "Action": ["cloudfront:CreateInvalidation"], "Resource": "arn:aws:cloudfront::SEU_ACCOUNT_ID:distribution/ID_DA_DISTRIBUICAO" }
  ]
}
```

> Se um dia o job de deploy passar a usar um *Environment* do GitHub, o `sub` muda para `repo:SEU_USUARIO/studio-aws-sbg:environment:NOME`.

### 5. Cabeçalhos de segurança

O Studio define CSP, HSTS, bloqueio de iframe e `noindex` em [`public/_headers`](../public/_headers) (formato da Cloudflare). Na AWS eles viram uma
*response headers policy* do CloudFront, já pronta em [`aws/response-headers-policy.json`](aws/response-headers-policy.json):

```bash
aws cloudfront create-response-headers-policy \
  --response-headers-policy-config file://docs/aws/response-headers-policy.json
```

Depois, em **CloudFront → Behaviors → Edit → Response headers policy**, escolha `studio-aws-sbg-seguranca`. A CSP só aceita scripts do próprio
domínio; imagens e conexões aceitam qualquer HTTPS porque o Studio carrega imagens por URL e cada instalação tem o seu n8n. Se mudar a CSP em
`public/_headers`, atualize o JSON também.

### 6. Variáveis no GitHub

Em **Settings → Secrets and variables → Actions → Variables** (aba *Variables*, não *Secrets*):

| Variável | Valor | Obrigatória |
|----------|-------|-------------|
| `AWS_ROLE_ARN` | `arn:aws:iam::SEU_ACCOUNT_ID:role/github-deploy-studio-aws-sbg` | sim |
| `AWS_REGION` | `SUA_REGIAO` | sim |
| `S3_BUCKET` | `SEU_BUCKET` | sim |
| `CLOUDFRONT_DISTRIBUTION_ID` | ID da distribuição (ex.: `E2ABCDEF123456`) | não (sem ela o cache não é limpo) |
| `VITE_SUPABASE_URL` | URL do projeto Supabase (o mesmo do site) | sim |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | chave *publishable* do Supabase | sim |
| `VITE_SITE_URL` | endereço público do site, sem barra no final | recomendada |
| `VITE_LINKS_URL` | endereço público da página de links | não |
| `VITE_AUTH_COOKIE_DOMAIN` | domínio do login único com o site | não |
| `VITE_N8N_WEBHOOK_URL` | webhook do n8n (publicação e legenda com IA) | para publicar |
| `VITE_N8N_CAPTION_WEBHOOK_URL` / `VITE_N8N_PUBLISH_WEBHOOK_URL` | só se forem endereços diferentes do principal | não |

As variáveis `VITE_*` entram **dentro do código publicado** (qualquer visitante as enxerga), por isso não há segredo nelas: a chave do Supabase é a *publishable*,
protegida pelas políticas RLS do banco. O workflow também aceita as mesmas chaves como *Secrets*, caso o repositório já as tenha assim.

## Testando

1. Faça um push na `main` (ou **Actions → CI e deploy na AWS → Run workflow**).
2. No job **Publicar no S3**, o resumo mostra o bucket e o commit publicados.
3. Abra o endereço do CloudFront e um caminho direto (/?aba=links): deve abrir a página, não um erro.

## Problemas comuns

| Sintoma | Causa provável |
|---------|----------------|
| `Falta a variável de repositório …` | Faltou criar a variável na aba *Variables* (veja o passo 6). |
| `Not authorized to perform sts:AssumeRoleWithWebIdentity` | A trust policy não bate com o repositório/branch (`sub`) ou o provedor OIDC não existe na conta. |
| `AccessDenied` no `s3 sync` | A permissão da role não cobre o bucket (veja `ListBucket` no bucket e `PutObject`/`DeleteObject` nos objetos). |
| Página em branco / "Access Denied" em rota interna | Faltam as regras 403/404 → `/index.html` (passo 3). |
| Mudança não apareceu | Cache do navegador ou do CloudFront: confira `CLOUDFRONT_DISTRIBUTION_ID`. O `index.html` sai sem cache, os arquivos com hash mudam de nome. |
| Login não funciona no endereço novo | Adicione a URL em **Supabase → Authentication → URL Configuration → Redirect URLs**. |
