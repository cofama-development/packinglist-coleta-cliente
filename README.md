# PL Clientes — Coleta de packinglists por QR code

PWA mobile-first para o **cliente** acompanhar as packinglists que chegaram até ele e **coletar cada volume lendo o QR code com a câmera do celular**, validando a coleta no banco de dados.

> **Estado atual:** integrado ao **Supabase** (projeto `biujlwdyoyvpvjqldhef`). Os dados de demonstração estão em `supabase/seed.sql`.

## Sumário

- [Como o sistema funciona](#como-o-sistema-funciona)
- [Stack e dependências](#stack-e-dependências)
- [Requisitos e instalação](#requisitos-e-instalação)
- [Scripts](#scripts)
- [Como testar](#como-testar)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Arquitetura](#arquitetura)
- [Modelo de dados](#modelo-de-dados)
- [Banco de dados (Supabase)](#banco-de-dados-supabase)
- [PWA](#pwa)
- [Versões fixadas](#versões-fixadas)

## Como o sistema funciona

Fluxo do usuário:

1. **Login** (`/login`) — e-mail e senha. O usuário precisa ter um *perfil ativo* vinculado a um cliente.
2. **Home** (`/`) — lista as packinglists **do cliente do usuário logado** (invoice, destino, meio de transporte, data), com barra de progresso (`coletados / total`) e situação: *Não iniciada*, *Em andamento* ou *Completa*.
3. **Coleta** (`/packinglists/:id`) — abre a câmera e lê o QR code de cada volume. A tela mostra o progresso e separa os volumes em **Todos / Pendentes / Coletados**.

Resultado de cada leitura de QR code:

| Resultado | Quando | Feedback |
|---|---|---|
| `coletado` | Volume pertence à packinglist e ainda não foi coletado | Verde, vibração curta, volume vai para *Coletados* |
| `ja_coletado` | Volume já tinha coleta registrada | Amarelo, informa data/hora da coleta anterior |
| `outra_packinglist` | O volume é do cliente, mas de outra packinglist | Vermelho, informa a PL correta |
| `nao_encontrado` | Código inexistente ou de outro cliente | Vermelho (não revela se o volume existe para outro cliente) |
| `packinglist_finalizada` | A packinglist está com `finalizado = true` | Vermelho; a tela não aceita novas coletas |

Detalhes de comportamento:

- Leituras repetidas do **mesmo código** em menos de 2,5 s são ignoradas (a câmera lê o mesmo QR várias vezes por segundo).
- Enquanto uma coleta está sendo registrada, novas leituras são ignoradas.
- Há um campo para **digitar o código manualmente**, caso a câmera falhe ou não esteja disponível (ex.: desktop). Ele aceita o id do volume (o número impresso abaixo do QR code) ou o conteúdo completo do QR.
- Rotas protegidas: sem sessão, qualquer rota redireciona para `/login`; com sessão, `/login` redireciona para `/`.
- Packinglist de outro cliente se comporta como inexistente (404): o RLS do banco já esconde os dados e o app trata o caso.
- `finalizado = true` bloqueia novas coletas (regra da política de INSERT em `coletas`).

## Stack e dependências

### Runtime (`dependencies`)

| Pacote | Para quê |
|---|---|
| `react`, `react-dom` (19) | UI |
| `react-router-dom` (7) | Rotas com *data router* (loaders, `errorElement`, redirects) |
| `@supabase/auth-js`, `@supabase/postgrest-js` | Autenticação e consultas do Supabase (client montado em `src/lib/supabase.ts`) |
| `qr-scanner` | Leitura de QR code pela câmera (leitor nativo do navegador ou Web Worker) |
| `qrcode.react` | Gera QR codes na tela de teste `/dev/qrcodes` |

### Desenvolvimento (`devDependencies`)

| Pacote | Para quê |
|---|---|
| `vite`, `@vitejs/plugin-react` | Bundler e dev server |
| `vite-plugin-pwa`, `workbox-build`, `workbox-window` | Manifest, service worker e atualização automática do PWA |
| `typescript` (~5.9), `@types/*` | Tipagem |
| `eslint` (9), `typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `globals`, `@eslint/js` | Lint |
| `supabase` | CLI usada em `yarn gen:types` |

## Requisitos e instalação

- Node.js 22+
- Yarn v1

```bash
yarn install
yarn dev
```

O app abre em `http://localhost:5173`. Antes, configure as variáveis de ambiente.

### Variáveis de ambiente

```bash
cp .env.example .env.local
```

| Variável | Descrição |
|---|---|
| `VITE_SUPABASE_URL` | URL do projeto (já preenchida no `.env.example`) |
| `VITE_SUPABASE_ANON_KEY` | Chave *anon* (pública por design) — Dashboard → Project Settings → API, ou `supabase projects api-keys --project-ref <ref>` |

`.env` e `.env.local` estão no `.gitignore`. Nunca commite chaves.

## Scripts

| Comando | O que faz |
|---|---|
| `yarn dev` | Servidor de desenvolvimento (service worker também ativo) |
| `yarn build` | `tsc -b && vite build` — checa tipos e gera `dist/` |
| `yarn preview` | Serve o build de produção localmente |
| `yarn lint` | ESLint |
| `yarn gen:types` | Regenera `src/types/database.types.ts` a partir do Supabase (requer `supabase login`) |

Ainda **não há testes automatizados**.

## Como testar

### 1. Fluxo completo no computador

1. Configure o `.env.local` e rode `yarn dev` (`http://localhost:5173`).
2. Entre com uma conta de demonstração (criadas por `supabase/seed.sql`):

   | E-mail | Senha | Cliente | Observação |
   |---|---|---|---|
   | `alfa@cliente.com` | `123456` | Metalúrgica Alfa | PLs 1001, 1002, 1003 |
   | `beta@cliente.com` | `123456` | Indústria Beta | PL 2001 |
   | `inativo@cliente.com` | `123456` | — | Deve ser **bloqueado** (perfil inativo) |

3. Na Home confira que cada usuário vê **apenas** as packinglists do seu cliente.
4. Abra uma packinglist. Sem câmera, use o campo de digitação com códigos como `PL1001-V003`.

Estado inicial do seed: PL 1001 com 2/6 coletados, PL 1002 com 0/4, PL 1003 com 3/3 (e `finalizado = true`, então mostra o aviso em vez do scanner) e PL 2001 (Beta) com 0/3.

### 2. Testando o scanner com a câmera do celular

A câmera só funciona em **HTTPS** (ou `localhost`). Opções:

- **Túnel HTTPS** (mais simples): `yarn dev --host` ou `yarn build && yarn preview --host`, e exponha a porta com ngrok/cloudflared.
- **Deploy** em qualquer hospedagem estática com HTTPS.

Com o app aberto no celular:

1. No computador (em `yarn dev`), entre no app e clique em **“QR codes de teste”** no rodapé da Home (`/dev/qrcodes`, existe só em desenvolvimento). Ela exibe o QR de cada volume visível ao usuário.
2. No celular, abra uma packinglist e aponte a câmera para a tela do computador.
3. Valide cada cenário:
   - QR de um volume pendente da PL aberta → **coletado** (vai para *Coletados*, o progresso sobe).
   - Escanear o mesmo QR de novo → **já coletado**.
   - QR de um volume de **outra** packinglist do mesmo cliente → **outra packinglist**.
   - Código inválido (digite `ABC` no campo manual) → **não reconhecido**.
   - Logado como `alfa`, digitar `PL2001-V001` (volume do cliente Beta) → **não reconhecido**.
4. Recarregue a página: as coletas permanecem (estão no banco).

> As coletas são gravadas no banco real e **não há DELETE** liberado ao app. Para refazer os testes, remova as coletas pelo SQL Editor (`delete from coletas where id not like 'c0000000%'`) ou reexecute o seed em um banco limpo.

### Desempenho (Lighthouse)

Meça **sempre o build de produção** — o `yarn dev` serve milhares de linhas sem minificar e distorce completamente as métricas:

```bash
yarn build && yarn preview   # http://localhost:4173
```

Rode o Lighthouse em uma janela anônima (extensões interferem). O que mantém o app rápido:

- telas pesadas (coleta com câmera e QR de teste) são carregadas sob demanda (`lazy` nas rotas);
- cada tela faz **uma única consulta** ao Supabase (embeds), em paralelo com a do perfil, que fica em cache por 60 s;
- coletar um volume da tela custa **uma requisição** (nenhuma se ele já aparece como coletado);
- só Auth e PostgREST do Supabase entram no bundle, e o leitor de QR é leve (`qr-scanner`);
- o `index.html` pinta um carregamento antes do JavaScript e faz `preconnect` ao Supabase.

### 3. Testando o PWA

1. `yarn build && yarn preview`.
2. No Chrome: DevTools → *Application* → *Manifest* / *Service Workers* (verifique ícones e SW ativo) ou rode o Lighthouse (categoria PWA).
3. No celular, use *Adicionar à tela inicial* / *Instalar app*; ele abre em modo standalone.

### 4. Verificações estáticas

```bash
yarn lint
yarn build
```

## Estrutura do projeto

```
supabase/
├── seed.sql           Dados de demonstração (clientes, usuários, PLs, volumes, coletas)
└── migrations/        Alterações de banco (GRANTs)
public/                Ícones do PWA
src/
├── api/               Requisições reais ao Supabase (uma função por operação)
├── services/          Camada usada pela UI (regras de negócio sobre src/api)
├── routes/            Definição das rotas e loaders (auth + dados)
├── pages/             Login, Home, Coleta, QrCodes (só dev), NotFound
├── components/        AppLayout, Splash, QrScanner, ManualForm, VolumeItem, ProgressBar, RouteError
├── lib/               Client do Supabase e formatadores
└── types/             Tipos gerados do banco + helpers
```

## Arquitetura

### Rotas e autenticação

O roteamento usa o *data router* do react-router (`src/routes/index.tsx`). A autenticação é aplicada nos **loaders** (`src/routes/loaders.ts`): `requireSession()` lança `redirect('/login')` quando não há sessão. A rota-layout `app` carrega a `Session` e as páginas filhas a leem com `useRouteLoaderData('app')`. Os dados de cada página chegam via `useLoaderData()`, portanto não há `useEffect` de busca de dados.

### Camadas de dados

- **`src/api/`** — funções isoladas de requisição ao Supabase, uma por operação, organizadas por tabela (`clientes`, `packinglists`, `volumes`, `coletas`, `perfis`) mais `auth` e `rpc` (`meu_cliente_id`, `eh_admin`).
- **`src/services/`** — o que a UI chama (`auth.ts`, `coletas.ts`). Compõe as funções de `src/api` e concentra as regras: bloquear perfil inativo, contar progresso, classificar o resultado de uma leitura de QR (`registrarColeta`). A sessão é mantida pelo próprio `auth-js`.

### Tratamento de erros (`src/api/errors.ts`)

Toda chamada passa por `unwrap()`, que devolve apenas `data` e lança um `ApiError` com mensagem em português e um `code`:

| `code` | Origem |
|---|---|
| `NOT_FOUND` | `.single()` sem resultado (`PGRST116`) ou dado nulo |
| `CONFLICT` | Violação de unicidade (`23505`) — ex.: volume já coletado |
| `INVALID` | FK, NOT NULL ou formato inválido (`23503`, `23502`, `22P02`) |
| `FORBIDDEN` | RLS / sem permissão (`42501`, HTTP 403) |
| `UNAUTHORIZED` | Sessão ausente/expirada (HTTP 401, `PGRST301`) |
| `NETWORK` | Falha de conexão |
| `UNKNOWN` | Demais casos |

```ts
try {
  await createColeta({ volume_id: 1 })
} catch (e) {
  if (e instanceof ApiError && e.code === 'CONFLICT') {
    // volume já coletado
  }
}
```

> `src/lib/supabase.ts` lança erro na importação se as variáveis `VITE_SUPABASE_*` não existirem.

### Scanner (`src/components/QrScanner.tsx`)

Encapsula o `qr-scanner` usando a câmera traseira (`preferredCamera: 'environment'`). Usa o `BarcodeDetector` do navegador quando existe e, senão, decodifica em um Web Worker. Cada montagem cria e destrói o próprio `<video>`, então remontagens (StrictMode) não interferem entre si. Mostra mensagens específicas para permissão negada, câmera inexistente e contexto não seguro (sem HTTPS).

## Modelo de dados

Gerado do Supabase (projeto `biujlwdyoyvpvjqldhef`, schema `public`):

| Tabela | Campos principais |
|---|---|
| `clientes` | `id`, `nome` |
| `perfis` | `user_id` → usuário auth, `cliente_id`, `ativo` |
| `packinglists` | `id`, `cliente_id`, `invoice`, `local_destino`, `meio_transporte`, `dt_criacao`, `finalizado`, `publicado_em` |
| `volumes` | `id`, `packinglist_id`, `qr_code`, `volume`, `seq_volume`, `produto`, `numero_serie`, `ordem_producao`, `quantidade_itens`, `ativo` |
| `coletas` | `id`, `volume_id` (único → 1 coleta por volume), `user_id`, `coletado_em` |

Funções: `meu_cliente_id()` e `eh_admin()`. O conteúdo do QR code de um volume é o seu `qr_code`.

Para atualizar os tipos após mudar o banco: `yarn gen:types`.

## Banco de dados (Supabase)

- **RLS** ativo nas 5 tabelas: cada usuário só enxerga as packinglists/volumes/coletas do seu cliente (via `meu_cliente_id()`); `eh_admin()` enxerga tudo. O INSERT em `coletas` exige `user_id = auth.uid()`, volume ativo, packinglist **não finalizada** e do cliente do usuário.
- **GRANTs**: o role `authenticated` tem apenas `SELECT` nas 5 tabelas e `INSERT` em `coletas` (`supabase/migrations/20261125170000_grants_authenticated.sql`). `anon` não tem acesso. Sem esses privilégios o PostgREST responde `permission denied` antes mesmo do RLS.
- **Seed**: `supabase/seed.sql` (idempotente) cria 2 clientes, 3 usuários no Auth (senha de demonstração `123456`), 3 perfis, 4 packinglists, 16 volumes e 5 coletas. Aplicar:

  ```bash
  npx supabase db query --remote=<project-ref> --file supabase/seed.sql
  ```

  A CLI pede confirmação (`--yes`) para escrever em projetos *production*.

> **Atenção:** as credenciais de demonstração são fracas e públicas neste README. Troque as senhas ou apague esses usuários (`auth.users` + `perfis`) antes de usar o projeto com clientes reais.

## PWA

Configurado em `vite.config.ts` com `vite-plugin-pwa`: manifest (nome, cores, ícones 192/512 e *maskable*), `registerType: 'autoUpdate'` e service worker com fallback de navegação. Os ícones ficam em `public/` (gerados a partir de `public/icon.svg`). O registro acontece em `src/main.tsx`.

## Versões fixadas

- **TypeScript `~5.9`**: o `typescript-eslint` ainda não suporta o TypeScript 7. Não atualize um sem o outro.
- **ESLint 9**: o `eslint-plugin-react` é incompatível com o ESLint 10.
