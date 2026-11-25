# PL Clientes — Coleta de packinglists por QR code

PWA mobile-first para o **cliente** acompanhar as packinglists que chegaram até ele e **coletar cada volume lendo o QR code com a câmera do celular**, validando a coleta no banco de dados.

> **Estado atual:** o app roda com **dados mockados** (`/mocks`) para visualização e validação do fluxo. A camada de requisições reais ao Supabase (`src/api`) já está pronta, mas ainda não está ligada às telas. Veja [Migrando dos mocks para o Supabase](#migrando-dos-mocks-para-o-supabase).

## Sumário

- [Como o sistema funciona](#como-o-sistema-funciona)
- [Stack e dependências](#stack-e-dependências)
- [Requisitos e instalação](#requisitos-e-instalação)
- [Scripts](#scripts)
- [Como testar](#como-testar)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Arquitetura](#arquitetura)
- [Modelo de dados](#modelo-de-dados)
- [Migrando dos mocks para o Supabase](#migrando-dos-mocks-para-o-supabase)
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

Detalhes de comportamento:

- Leituras repetidas do **mesmo código** em menos de 2,5 s são ignoradas (a câmera lê o mesmo QR várias vezes por segundo).
- Enquanto uma coleta está sendo registrada, novas leituras são ignoradas.
- Há um campo para **digitar o código manualmente**, caso a câmera falhe ou não esteja disponível (ex.: desktop).
- Rotas protegidas: sem sessão, qualquer rota redireciona para `/login`; com sessão, `/login` redireciona para `/`.
- Packinglist de outro cliente se comporta como inexistente (404), imitando o RLS do banco.

## Stack e dependências

### Runtime (`dependencies`)

| Pacote | Para quê |
|---|---|
| `react`, `react-dom` (19) | UI |
| `react-router-dom` (7) | Rotas com *data router* (loaders, `errorElement`, redirects) |
| `@supabase/supabase-js` | Client do Supabase (usado pela camada `src/api`) |
| `html5-qrcode` | Leitura de QR code pela câmera |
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

O app abre em `http://localhost:5173`. No modo mock **não é necessário configurar nada** (nem `.env`).

### Variáveis de ambiente (apenas para a integração com o Supabase)

```bash
cp .env.example .env.local
```

| Variável | Descrição |
|---|---|
| `VITE_SUPABASE_URL` | URL do projeto (já preenchida no `.env.example`) |
| `VITE_SUPABASE_ANON_KEY` | Chave *anon* — Dashboard → Project Settings → API |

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

1. `yarn dev` e abra `http://localhost:5173`.
2. Entre com uma conta de demonstração (também exibidas na tela de login):

   | E-mail | Senha | Cliente | Observação |
   |---|---|---|---|
   | `alfa@cliente.com` | `123456` | Metalúrgica Alfa | PLs 1001, 1002, 1003 |
   | `beta@cliente.com` | `123456` | Indústria Beta | PL 2001 |
   | `inativo@cliente.com` | `123456` | — | Deve ser **bloqueado** (perfil inativo) |

3. Na Home confira que cada usuário vê **apenas** as packinglists do seu cliente.
4. Abra uma packinglist. Sem câmera, use o campo de digitação com códigos como `PL1001-V003`.

### 2. Testando o scanner com a câmera do celular

A câmera só funciona em **HTTPS** (ou `localhost`). Opções:

- **Túnel HTTPS** (mais simples): `yarn dev --host` ou `yarn build && yarn preview --host`, e exponha a porta com ngrok/cloudflared.
- **Deploy** em qualquer hospedagem estática com HTTPS.

Com o app aberto no celular:

1. No computador, entre no app e clique em **“QR codes de teste”** no rodapé da Home (`/dev/qrcodes`). Ela exibe o QR de cada volume.
2. No celular, abra uma packinglist e aponte a câmera para a tela do computador.
3. Valide cada cenário:
   - QR de um volume pendente da PL aberta → **coletado** (vai para a aba *Coletados*, o progresso sobe).
   - Escanear o mesmo QR de novo → **já coletado**.
   - QR de um volume de **outra** packinglist do mesmo cliente → **outra packinglist**.
   - Código inválido (digite `ABC` no campo manual) → **não reconhecido**.
   - Logado como `alfa`, tentar `PL2001-V001` (volume do cliente Beta) → **não reconhecido**.
4. Recarregue a página: as coletas permanecem (ficam no `localStorage`).
5. Para voltar ao estado inicial, use **“Resetar coletas”** no rodapé da Home.

Estado inicial dos mocks: PL 1001 com 2/6 coletados, PL 1002 com 0/4 e PL 1003 com 3/3 (completa — mostra a mensagem de conclusão em vez do scanner).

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
mocks/                 Dados mockados (espelham o schema do banco)
public/                Ícones do PWA
src/
├── api/               Requisições reais ao Supabase (uma função por operação)
├── services/          Camada usada pela UI (hoje baseada em mocks)
├── routes/            Definição das rotas e loaders (auth + dados)
├── pages/             Login, Home, Coleta, QrCodes (dev), NotFound
├── components/        AppLayout, QrScanner, ProgressBar, RouteError
├── lib/               Client do Supabase e formatadores
└── types/             Tipos gerados do banco + helpers
```

## Arquitetura

### Rotas e autenticação

O roteamento usa o *data router* do react-router (`src/routes/index.tsx`). A autenticação é aplicada nos **loaders** (`src/routes/loaders.ts`): `requireSession()` lança `redirect('/login')` quando não há sessão. A rota-layout `app` carrega a `Session` e as páginas filhas a leem com `useRouteLoaderData('app')`. Os dados de cada página chegam via `useLoaderData()`, portanto não há `useEffect` de busca de dados.

### Duas camadas de dados

- **`src/services/`** — é o que a UI chama (`auth.ts`, `coletas.ts`). Hoje usa `/mocks`; sessão e coletas são persistidas no `localStorage` (`pl:session`, `pl:mock:coletas`). A constante `USING_MOCKS` (`src/services/config.ts`) controla os elementos só de demonstração (credenciais na tela de login, QR de teste, botão de reset).
- **`src/api/`** — funções isoladas de requisição ao Supabase, uma por operação, organizadas por tabela (`clientes`, `packinglists`, `volumes`, `coletas`, `perfis`) mais `auth` e `rpc` (`meu_cliente_id`, `eh_admin`).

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

> `src/lib/supabase.ts` lança erro na importação se as variáveis `VITE_SUPABASE_*` não existirem. Por isso, em modo mock importe `@/api/errors` diretamente e **não** `@/api` (index) nem `@/lib/supabase`.

### Scanner (`src/components/QrScanner.tsx`)

Encapsula o `html5-qrcode` usando a câmera traseira (`facingMode: 'environment'`). As paradas/partidas da câmera são serializadas por uma promise de módulo (`teardown`) para evitar corrida em remontagens (StrictMode). Mostra mensagens específicas para permissão negada, câmera inexistente e contexto não seguro (sem HTTPS).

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

## Migrando dos mocks para o Supabase

1. Configure `.env.local` com a anon key.
2. Reimplemente as funções de `src/services/auth.ts` e `src/services/coletas.ts` sobre `src/api/*`, **mantendo as mesmas assinaturas e tipos de retorno** (`Session`, `PackinglistResumo`, `PackinglistDetalhe`, `ResultadoColeta`). Assim, páginas e loaders não mudam. Sugestão:
   - `signIn` → `api/auth.signIn` + `api/perfis.getPerfil` (bloquear se `ativo = false`) + `api/clientes.getCliente`.
   - `listPackinglistsDoCliente` → `api/packinglists.listPackinglists({ clienteId })` + contagem de volumes/coletas.
   - `registrarColeta` → buscar volume por `getVolumeByQrCode` e inserir com `createColeta`; mapear `CONFLICT` para `ja_coletado` e `NOT_FOUND` para `nao_encontrado`.
3. Garanta as políticas de **RLS** no Supabase: o cliente só deve enxergar suas packinglists/volumes e só inserir coletas dos seus volumes. O app confia no RLS para isolar clientes.
4. Defina `USING_MOCKS = false` (some a UI de demonstração) e remova a rota `/dev/qrcodes` se desejar.

## PWA

Configurado em `vite.config.ts` com `vite-plugin-pwa`: manifest (nome, cores, ícones 192/512 e *maskable*), `registerType: 'autoUpdate'` e service worker com fallback de navegação. Os ícones ficam em `public/` (gerados a partir de `public/icon.svg`). O registro acontece em `src/main.tsx`.

## Versões fixadas

- **TypeScript `~5.9`**: o `typescript-eslint` ainda não suporta o TypeScript 7. Não atualize um sem o outro.
- **ESLint 9**: o `eslint-plugin-react` é incompatível com o ESLint 10.
