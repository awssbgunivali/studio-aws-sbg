# Fontes e materiais de marca

O visual do programa AWS Student Builder Groups usa a fonte **Amazon Ember**, os ícones do kit do AWS Builder Center,
logos e fundos da AWS. Esses arquivos pertencem à Amazon e **não fazem parte deste repositório** (nem estão cobertos
pela licença MIT). Confira os termos de uso da Amazon antes de publicar qualquer um deles num repositório público.

## Sem os arquivos (padrão)

O Studio funciona normalmente: usa **Inter** e **IBM Plex Mono** (fontes abertas, carregadas do Google Fonts), os
ícones desenhados em pixel art do próprio código e **não coloca a logo da AWS** nos cards (a imagem some, sem erro).

## Com os arquivos (se você tem direito de usá-los)

**Fontes.** Coloque os `.woff2` em `public/fonts/` (ex.: `AmazonEmberDisplay_Rg.woff2`, `AmazonEmberMono_Rg.woff2`) e
adicione os `@font-face` ao `index.html`, com `font-family: 'Amazon Ember Display'` e `'Amazon Ember Mono'` (o
`index.css` já lista essas famílias antes das abertas). Sirva-as pelo próprio domínio e **não** as versione num
repositório público.

**Ícones, logos, fundos e vídeos.** Ficam no bucket público **`brand`** do SEU Supabase, que as migrations **não**
criam (crie no painel: *Storage → New bucket → `brand`, público*). Estrutura esperada:

| Pasta | Conteúdo | Onde aparece |
|---|---|---|
| `icons/<ícone>-<cor>.svg` | os 11 ícones do kit nas cores `mint`, `purple`, `amber`, `blue`, `magenta`, `white`, `grey-850` | cabeçalho dos painéis, chip do evento, **Ícone do título** |
| `logos/aws-preta.png`, `aws-branca.png`, `builder-center-preta.png`, `builder-center-branca.png` | logos | aba **Marca** da galeria; a `aws-preta.png` é a logo padrão dos cards |
| `fundos/endcard-N.jpg` (N = 1 a 6) | fundos em degradê | galeria → **Marca** → *Fundos em degradê* |
| `video/endcard-N.mp4` | encerramentos 9:16 | galeria → **Marca** → baixar para Reels e Stories |

Ícones: `bolt`, `clock`, `teams`, `speaker`, `trophy`, `key`, `wrench`, `drop`, `ladder`, `bracket-smile`,
`bracket-smile-double`. Para conferir, abra
`https://<seu-projeto>.supabase.co/storage/v1/object/public/brand/icons/bolt-mint.svg`: se aparecer o raio verde, está certo.

## Ícone do programa e favicon

O chip do programa (`site/sbg-icon.svg`) e o favicon do Studio (`studio/studio-icon.svg`) também ficam no bucket `brand`,
não no repositório (a migration `20261112000000_brand_bucket.sql` do supabase-aws-sbg cria o bucket). Sem os arquivos,
o chip e o favicon simplesmente não aparecem, sem erro.

## Mascote do grupo

O mascote (personagem do grupo) **não** é um arquivo do repositório: cada grupo cadastra o seu no Dashboard do site
(Configurações do grupo → símbolo/mascote). Os materiais usam essa imagem quando ela existe; grupo sem mascote
simplesmente não tem mascote nos cards.
