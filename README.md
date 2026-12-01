# Zovic

Plataforma de streaming de música, feita para a disciplina de Engenharia de Software da Poli-USP. API em Bun + Express + PostgreSQL e front em Next.js.

Quem assina o plano Individual ou o Família ouve o catálogo, busca músicas, artistas, álbuns, playlists e gêneros, monta playlists (também colaborativas), dá like e dislike, comenta trechos das músicas e recebe recomendações a partir do que ouviu e curtiu. O plano Família tem até 4 pessoas, e os menores de idade dele não veem o conteúdo explícito. O admin cadastra e remove o catálogo, cuida das contas e das denúncias e acompanha um dashboard de uso.

O repositório tem dois projetos, `api/` e `frontend/`. A raiz guarda o que é comum aos dois: o `docker-compose.yml`, o `.env` e os scripts `bun start` e `bun stop`. A arquitetura está no [modelo C4](docs/arquitetura/README.md), e o banco, no [modelo ER](docs/modelo-er.md).

## Pré-requisitos

| Ferramenta | Para quê | Como instalar |
| --- | --- | --- |
| [Git](https://git-scm.com/downloads) | Clonar o repositório | macOS: `xcode-select --install`. Linux: `sudo apt install git`. Windows: o instalador do site. |
| [Bun](https://bun.sh) 1.4.2 (a versão do `packageManager` do `package.json`) | Rodar os scripts, a API e o front | macOS e Linux: `curl -fsSL https://bun.sh/install \| bash -s "bun-v1.4.2"`. Windows: `powershell -c "irm bun.sh/install.ps1 \| iex"`. |
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) (ou OrbStack ou Colima) | Subir o PostgreSQL, o Flyway, a API e o front | O instalador do site. Ele precisa estar aberto antes de qualquer comando. |

Confira com `git --version`, `bun --version` e `docker compose version`. O PostgreSQL e o Flyway não precisam ser instalados: rodam em containers.

```bash
git clone https://github.com/Warphn/Zovic.git
cd Zovic
```

## Primeira vez

Na raiz, logo depois de clonar:

```bash
bun install          # instala os hooks de git e o menu do bun start
bun start            # responda "Sim" em "É o seu primeiro acesso?"
```

No primeiro acesso, o `bun start` cria o `.env` a partir do `.env.example`, roda o `bun install` em `api/` e `frontend/`, gera o client do Prisma, sobe o Docker, popula o banco com dados de teste e copia os MP3 de demonstração para a API.

## Rodar a partir do dump

Para avaliar o projeto sem rodar o seed: o banco vem pronto em `db/dump/zovic.sql`, e as músicas com áudio em `db/dump/audio/`. Na raiz, com o Docker aberto:

```bash
bun install
cp .env.example .env
docker compose up -d db
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < db/dump/zovic.sql
docker compose --profile full up -d --build
bun db:audio
```

1. O `cp` cria o `.env` com os valores de desenvolvimento. Se já existir um `.env`, pule esse passo.
2. O `psql` restaura o banco num Postgres vazio. Se você já rodou o Zovic antes, apague o banco antigo com `docker compose down -v` antes de subir o `db`.
3. O `--profile full` sobe a API e o site. A primeira vez demora alguns minutos, por causa do build.
4. O `bun db:audio` copia os MP3 de demonstração para o container da API. Sem ele, as músicas aparecem, mas não tocam.

Depois, abra http://localhost:3000 e entre com uma das [contas de teste](#contas-de-teste-e-fluxo-do-admin). Todas as 63 músicas do catálogo tocam de verdade. São faixas curtas (cerca de 30 segundos) e sintéticas, sem direito autoral, geradas por `scripts/demo-audio.ts`, com o estilo do gênero de cada álbum.

| Conta | O que mostra |
| --- | --- |
| `admin@zovic.test`, senha `admin` | O painel de admin |
| `felipe.costa@zovic.test`, senha `zovic123` | Gestor adulto do plano Família Costa |
| `isabela.costa@zovic.test`, senha `zovic123` | Membro de 14 anos do mesmo plano: não vê o conteúdo explícito |
| `ursula.pires@zovic.test`, senha `zovic123` | Conta sem assinatura: entra, mas é levada aos planos |

Para parar: `docker compose --profile full down`. Os dados continuam no volume até um `down -v`.

## Roteiro de avaliação

Onde ver cada requisito da disciplina, com o banco do dump ou do seed LOCAL. A senha das contas `.test` é `zovic123`, exceto a do `admin@zovic.test` (`admin`).

| Requisito | Conta | Onde ver |
| --- | --- | --- |
| Metadados e categorias | qualquer conta com plano | A página do álbum (`/album/<id>`) mostra o ano, os artistas e a duração das faixas. Os gêneros ficam no fim de `/inicio` e abrem `/genero/<id>`. O admin preenche esses dados em **Painel de admin → Conteúdo**. |
| Plano Individual, só para maiores | conta nova | Cadastre uma conta de maior de idade: ela cai em `/planos`, assina e passa a acessar o catálogo. O cadastro de um menor sem convite é recusado. |
| Plano Família com até 4 pessoas | `ana.andrade@zovic.test` | Em `/meu-plano`, o plano está cheio, com 4 de 4 vagas. O passo a passo do convite está em [Demo do plano Família](#demo-do-plano-família). |
| Menores não veem o conteúdo explícito | `felipe.costa@zovic.test`, depois `heitor.costa@zovic.test` | O seed tem 4 músicas explícitas: Quebrada Sincera e Microfone Aberto, do álbum Concreto e Verso, e Tamborzão e Chama no Grave, do Baile do Faísca. Para achar fácil na demonstração, duas delas têm "(explícito)" no fim do nome. Como o Felipe, busque `explícito`: as duas aparecem. Como o Heitor (14 anos), a mesma busca não acha nenhuma, e os dois álbuns mostram só 3 das 5 faixas. O admin marca outras músicas como explícitas em **Painel de admin → Conteúdo**. |
| Histórico por perfil | `felipe.costa@zovic.test` | **Histórico** no cabeçalho (`/historico`): as músicas que a conta ouviu, a última no topo. |
| Marca de "visto" | `felipe.costa@zovic.test` | Uma música conta como ouvida depois de mais de 30 segundos tocando. Toque uma e deixe passar desse ponto: ela ganha um fone de ouvido ao lado do nome, em todas as listas. |
| Recomendações pelo histórico | `felipe.costa@zovic.test` | **Recomendadas para você**, em `/inicio`: músicas que a conta ainda não ouviu, dos gêneros e artistas que ela ouviu e curtiu. |
| Avaliações e comentários | `felipe.costa@zovic.test` | O coração e o dislike na barra de reprodução e nas listas. O botão de comentários abre os comentários da música, com o momento marcado. No `/player`, os mais curtidos de cada trecho aparecem como adesivos na capa. |
| Listas de preferidos | `felipe.costa@zovic.test` | **Playlists** (`/playlist`): as playlists da conta e a **Músicas Curtidas**, que reúne as músicas com coração. |
| Busca por categoria e metadados | `felipe.costa@zovic.test` | A barra do cabeçalho e `/busca`: procura no nome da música, do artista, do álbum, da playlist e do gênero, sem diferenciar acentos. `eletronica` acha o gênero Eletrônica, que abre `/genero/<id>`, e `2018` acha os álbuns de 2018. |
| Admin cadastra e remove conteúdo | `admin@zovic.test` | **Painel de admin → Conteúdo**: cria, edita e remove músicas, álbuns e artistas. Veja o [fluxo do admin](#contas-de-teste-e-fluxo-do-admin). |
| O conteúdo removido continua no histórico | `felipe.costa@zovic.test` e `admin@zovic.test` | Toque uma música como o Felipe, remova-a como admin e volte ao `/historico` do Felipe: ela continua lá, como **Indisponível**, e some do catálogo. |
| Dashboard | `admin@zovic.test` | **Painel de admin → Visão geral**: total de usuários e de reproduções, as 10 músicas mais tocadas e as reproduções por gênero. |
| Mais de um admin | `admin@zovic.test` | **Painel de admin → Usuários**: a seção Admins já tem duas contas, e **Tornar admin** promove outra. |

## Dia a dia

```bash
bun start            # sobe o ambiente
bun stop             # para todos os containers (o banco continua salvo)
```

O `bun start` pergunta três coisas:

1. **Como você quer rodar o Zovic?** Escolha a parte que vai editar. Ela roda na sua máquina com `bun dev`, e o resto roda no Docker:

   | Opção | O Docker sobe | Você roda depois |
   | --- | --- | --- |
   | `backend` | banco e migrations | `cd api && bun dev` |
   | `frontend` | banco, migrations e API | `cd frontend && bun dev` |
   | `full` | o sistema inteiro | nada: abra http://localhost:3000 |
   | `banco` | nada: abre o acesso ao banco do servidor (o mesmo que `bun db:connect`) | o DBeaver ou o `psql` |

2. **É a primeira vez que você roda o Zovic nesta máquina?** "Sim" roda o `bun install` e gera o client do Prisma. Nas outras vezes, responda "Não". O `.env` é criado a partir do `.env.example` sempre que ainda não existir.
3. **Quer inserir dados no banco (seed)?** **Não** mantém os dados. **LOCAL** apaga o banco local e insere os dados de teste. **PROD** insere só os dados reais (tipos de plano e gêneros), sem apagar nada.

Para pular as perguntas, passe as respostas como argumentos: `bun start backend`, `bun start frontend --seed=local` ou `bun start full --first`.

### Endereços

| Serviço | Endereço |
| --- | --- |
| Frontend | http://localhost:3000 |
| API | http://localhost:3333 |
| Swagger (documentação das rotas) | http://localhost:3333/docs |
| Postgres | `localhost:5432` (usuário, senha e banco: `zovic`) |

Em produção, o site fica em https://zovic.com.br e a API em https://api.zovic.com.br.

**Arquivos enviados.** Os MP3 das músicas ficam em `AUDIO_DIR`, e as imagens (capas dos álbuns e das playlists e fotos dos artistas) em `COVER_DIR`. Com `bun dev`, os padrões são `api/storage/audio/` e `api/storage/covers/`, que o git ignora. Com a API no Docker (`frontend`, `full` ou o servidor), eles ficam nos volumes `audio` e `covers`, em `/data/audio` e `/data/covers`, e continuam lá depois de um `bun stop`. `docker compose down -v` apaga esses volumes junto com o banco.

## Comandos

### Na raiz

| Comando | O que faz |
| --- | --- |
| `bun start` | Sobe o ambiente de desenvolvimento (veja [Dia a dia](#dia-a-dia)) |
| `bun stop` | Para todos os containers. Os dados do banco continuam salvos. |
| `bun admin:promote <email>` | Torna um usuário admin. Com `--revoke`, volta a ser assinante. Grava no banco do `.env`. |
| `bun db:dump` | Grava o banco local em `db/dump/zovic.sql` (veja [Dump](docs/banco-de-dados.md#dump)) |
| `bun db:audio` | Copia os MP3 de demonstração (`db/dump/audio/`) para `api/storage/audio/` e, se a API estiver no Docker, para o volume dela. O `bun start` já roda depois do seed LOCAL. |
| `bun db:connect` | Abre o acesso ao banco de produção em `localhost:15432` (veja [Banco de produção](docs/banco-de-dados.md#banco-de-produção)) |
| `bun server` | Opera o servidor de produção. Só faz sentido no servidor (veja [Servidor de produção](docs/servidor.md)). |
| `bun db:member` | Cria e remove os usuários da equipe no banco de produção. Também só roda no servidor. |

### Em `api/`

| Comando | O que faz | Quando rodar |
| --- | --- | --- |
| `bun dev` | Sobe a API em http://localhost:3333 e reinicia a cada mudança | Para trabalhar no backend |
| `bun install` | Instala as dependências | Depois de um `git pull` que muda o `api/bun.lock` |
| `bun run db:sync` | Lê o banco, atualiza o `schema.prisma` e gera o client do Prisma | Depois de criar ou receber uma migration |
| `bun run db:erd` | Lê o banco e gera o diagrama ER em `docs/assets/modelo-er-gerado.svg`. Precisa do Docker. | Opcional localmente (o CI gera e commita sozinho no push) |
| `bun run db:generate` | Só gera o client do Prisma, sem consultar o banco | Depois do `bun install` |
| `bun run db:seed` | Apaga o banco local e insere os dados de teste | Para ter dados para testar ou para voltar a um estado limpo |
| `bun run test` | Testes do domínio, sem banco | Antes de commitar |
| `bun run test:integration` | Testes das rotas e dos repositórios, no Postgres (precisa do banco no ar e do seed, LOCAL ou PROD) | Antes de commitar uma mudança no banco ou nas rotas |
| `bun run typecheck` | Confere os tipos do TypeScript | Antes de commitar |
| `bun run lint` | Procura problemas no código. `lint:fix` corrige o que for automático. | Antes de commitar |

### Em `frontend/`

| Comando | O que faz | Quando rodar |
| --- | --- | --- |
| `bun dev` | Sobe o Next em http://localhost:3000, com hot reload | Para trabalhar no front |
| `bun install` | Instala as dependências | Depois de um `git pull` que muda o `frontend/bun.lock` |
| `bun run test` | Testes do front | Antes de commitar |
| `bun run lint` | Procura problemas no código. `lint:fix` corrige o que for automático. | Antes de commitar |

### Docker (na raiz)

O `bun start` e o `bun stop` já chamam o Docker por você. Estes comandos servem para investigar algum problema:

| Comando | O que faz |
| --- | --- |
| `docker compose ps` | Mostra o que está rodando |
| `docker compose logs -f api` | Acompanha os logs de um serviço (`db`, `flyway`, `api` ou `web`) |
| `docker compose up flyway` | Aplica as migrations novas no banco local |
| `docker compose down -v` | Para tudo e **apaga o banco local**. O próximo `bun start` recria o banco do zero. |

## Situações comuns

**Fiz `git pull` e algo parou de funcionar.** Rode `bun install` na pasta cujo `bun.lock` mudou. Se chegou uma migration nova, rode `bun start`, que a aplica no banco, e depois `bun run db:generate` em `api/`, para o client do Prisma acompanhar o `schema.prisma` novo. Se a mudança foi no backend e você usa o `frontend`, rode `bun start frontend` de novo, porque ele refaz a imagem da API.

**Quero o banco limpo, com os dados de teste.** Rode `bun start` e escolha **LOCAL**. Se o banco estiver quebrado (uma migration que falhou pela metade, por exemplo), rode `docker compose down -v` antes.

**Criei uma migration.** Crie o arquivo em `db/migrations/` com o nome no padrão, rode `docker compose up flyway` e depois `bun run db:sync` em `api/`. As regras estão em [Banco de dados](docs/banco-de-dados.md#migrations-flyway).

**Vou adicionar uma biblioteca.** Na pasta do projeto, `bun add nome-da-lib`, e commite o `package.json` e o `bun.lock` juntos. Combine a dependência nova com o time antes.

**O `git push` foi cancelado.** Antes de todo push, o hook roda o typecheck e os testes. Os testes de integração só rodam se o banco estiver no ar. Corrija o que falhou e tente de novo. O `git push --no-verify` pula o hook, mas é só para emergências.

**O commit foi bloqueado.** O pre-commit roda o lint nos arquivos do commit. Rode `bun run lint:fix` na pasta do projeto e corrija o resto à mão.

## Contas de teste e fluxo do admin

Depois do seed LOCAL, toda conta de teste entra com o email `nome.sobrenome@zovic.test`, em minúsculas e sem acentos, e a senha `zovic123`.

| Conta | Para que serve |
| --- | --- |
| `admin@zovic.test`, senha `admin` | Admin padrão, sem plano. Só existe no seed LOCAL. |
| `elisa.andrade@zovic.test` | Admin com plano (Individual Elisa) |
| `ana.andrade@zovic.test` | Gestora da Família Andrade (plano cheio, 4 pessoas) |
| `bruno.andrade@zovic.test` | Membro da Família Andrade |
| `felipe.costa@zovic.test` | Gestor da Família Costa |
| `gabriela.costa@zovic.test` | Membro da Família Costa |
| `heitor.costa@zovic.test` e `isabela.costa@zovic.test` | Menores de idade, membros da Família Costa (plano cheio) |
| `ursula.pires@zovic.test` | Sem assinatura, como uma conta recém-cadastrada: entra, mas não acessa o catálogo e é levada aos planos |

Um admin vê **Painel de admin** no menu da conta, que abre `/admin` com quatro abas:

- **Visão geral:** usuários, reproduções, as 10 músicas mais tocadas e as reproduções por gênero.
- **Usuários:** lista as contas em três seções, Admins (com fundo laranja), Assinantes e Removidas, com a assinatura (Individual ou Família, como gestor ou membro, ou "Sem plano"), cria e remove contas, dá e tira o papel de admin e mostra as últimas 50 reproduções de cada uma. As ações de cada conta são ícones, sempre na mesma coluna, e o nome aparece ao passar o mouse. Quando uma ação não vale para a conta, como remover a própria conta, o ícone fica apagado e o texto diz o motivo.
- **Conteúdo:** cria, edita e remove músicas, álbuns e artistas. A remoção é em cascata (HU-29): um álbum leva as faixas dele, e um artista leva os álbuns e as músicas que são só dele. Antes de confirmar, o admin vê quantos álbuns e músicas saem junto. Tudo é soft delete, e o histórico mostra as músicas removidas como **Indisponível**.
  - **Música:** o cadastro pede o arquivo MP3 (até 20 MB), e a duração é lida do arquivo. Ela também tem álbum (opcional), gêneros e a marca de conteúdo explícito. As músicas do seed tocam as faixas de demonstração de `db/dump/audio/`.
  - **Várias músicas:** **Nova música** aceita um MP3 ou vários de uma vez, como as faixas de um álbum. Artistas, gêneros e álbum valem para todas, e cada faixa tem o próprio nome e a marca de explícito. O nome vem do arquivo, sem o número da faixa (`01 - Coven.mp3` vira "Coven"), e pode ser editado. A ordem da lista, que o admin muda arrastando ou com as setas, é a ordem das faixas no álbum. As músicas vão uma por vez: se uma falhar, as anteriores ficam cadastradas, e as demais continuam na lista.
  - **Artista e gênero novos:** podem ser criados sem sair do formulário de música (e o artista, também no de álbum). O gênero pede nome e cor.
  - **Álbuns:** aparecem em cards, com a capa, o ano, os artistas e quantas faixas têm. Todo álbum novo pede nome, artistas, ano e a imagem de capa (JPEG, PNG ou WebP, até 2 MB), que pode ser trocada depois. Os álbuns do seed não têm capa e mostram as iniciais.
  - **Álbum da música:** o formulário de música mostra as capas dos álbuns dos artistas marcados, e dá para criar um álbum novo ali mesmo.
- **Denúncias:** os comentários denunciados, dos mais denunciados para os menos, com o autor, a música e os motivos. **Remover** tira o comentário da música para todos, e o banco guarda o admin que removeu.

Na aba de comentários de uma música, o admin vê **Remover** no lugar de **Denunciar** nos comentários de outras pessoas. Remover pede um segundo clique, em **Confirmar remoção**.

Em **Usuários**, o botão **Tornar admin** dá o papel a outra conta, e **Remover admin** tira. A pessoa promovida vê o painel na próxima vez que abrir uma página, e a rebaixada perde o acesso na mesma hora. A plataforma nunca fica sem admin: tirar o papel do último admin, inclusive o próprio, é recusado com o motivo na tela.

O primeiro admin de um banco novo sai do terminal: `bun admin:promote pessoa@exemplo.com`, na raiz.

Depois do login, quem tem assinatura (ou é admin) cai na tela inicial, `/inicio`: as 10 músicas mais tocadas, as últimas ouvidas, as playlists da conta, os álbuns mais recentes e os gêneros. O álbum e o gênero abrem as páginas `/album/<id>` e `/genero/<id>`. O nome do artista, no cabeçalho do álbum e nas sugestões da busca, abre `/artista/<id>`, com os álbuns dele, do mais recente para o mais antigo, e as músicas que estão fora de álbum. Uma conta nova, sem histórico nem playlists, vê a parada e o convite para criar a primeira playlist.

Para essas contas, o cabeçalho traz a navegação principal: **Início**, **Playlists** e **Histórico**. O player (`/player`) abre pela barra de reprodução. A partir de 1024 px, os links aparecem como ícones ao lado do logo, e o nome aparece ao passar o mouse. Em telas menores, eles ficam no menu ☰.

Quem tem assinatura (ou é admin) vê as músicas já ouvidas em `/historico`, pelo link **Histórico** do cabeçalho. Cada música aparece uma vez, com a última reprodução no topo. Uma música removida pelo admin continua na lista como **Indisponível**.

Para demonstrar a assinatura, comece pela página inicial sem entrar: a seção **Planos** mostra o Individual e o Família, com preço e número de pessoas. Depois cadastre uma conta nova, porque todo usuário do seed já tem plano: ela cai em `/planos` ao abrir o catálogo, assina e passa a acessá-lo. Para ver os dois papéis do plano familiar, entre como `ana.andrade@zovic.test` (gestora) ou `bruno.andrade@zovic.test` (membro).

### Demo do plano Família

1. Cadastre uma conta de maior de idade e, em `/planos`, assine o **Família**. Em `/meu-plano` você é o gestor, com 1 de 4 vagas ocupadas.
2. Em **Convidar**, informe o email de quem vai entrar. O sistema não envia email: copie o link (`/convite/<token>`) do diálogo. Ele aparece só nessa hora. Se perder, cancele o convite e convide de novo.
3. Abra o link numa janela anônima. Sem conta, **Criar conta** abre o cadastro com o email do convite já preenchido e sem poder trocá-lo. A conta nasce como membro do plano e abre o catálogo. Quem já tem conta com esse email entra e clica em **Aceitar**.
4. Para ver a regra dos menores, use uma data de nascimento de menor de 18 anos no cadastro do convite: só assim a conta é criada. Sem convite, o cadastro de um menor é recusado.
5. De volta ao gestor, **Remover** tira o membro, e o membro pode **Sair do plano**. Nos dois casos o acesso acaba na hora e a vaga volta.

Menor de idade só se cadastra por convite do plano familiar. Quem já tem assinatura ativa não aceita um convite.

### Demo do player

1. Todas as músicas do seed já tocam, com as faixas sintéticas de `db/dump/audio/`. Para tocar um MP3 de verdade, cadastre a música em **Conteúdo**, como `admin@zovic.test`.
2. Entre com uma conta com plano, busque a música e toque. A barra mostra o tempo real, pula para o ponto clicado (ou 5 s pelas setas) e controla o volume.
3. **Adicionar à fila** (o ícone ao lado de "Adicionar à playlist") põe a música no fim da fila. No `/player`, o × de uma carta a tira da fila. No fim de uma música, a próxima começa sozinha.
4. Na tela inicial, o ▶ sobre a capa de um álbum em **Novidades** toca o álbum inteiro. A barra, as cartas do `/player` e as listas de músicas mostram a capa do álbum da música.
5. Na barra, o nome da música e o do álbum abrem a página do álbum, e a capa abre o `/player`.
6. **Espaço** toca ou pausa em qualquer tela, e **Enter** só no `/player`. Nenhuma das duas age enquanto você digita num campo.
7. Uma música do seed, removida pelo admin, ou explícita para um menor (`heitor.costa@zovic.test`) aparece como **Indisponível**, e a fila passa para a próxima.
8. Comente a música marcando momentos e curta comentários de outras contas. No `/player`, a capa mostra como adesivos os 3 comentários mais curtidos de cada trecho de 26 segundos, cada um no seu momento, e a barra marca esses momentos (clicar numa marca pula até ele). **Esconder comentários na capa**, no rodapé do `/player`, vale para as próximas músicas naquele navegador. Um menor não vê adesivos nem marcas.

## Documentação

| Documento | O que tem |
| --- | --- |
| [API](docs/api.md) | Login, variáveis do `.env`, rotas e regras da busca e das playlists |
| [Banco de dados](docs/banco-de-dados.md) | Migrations, Prisma, seed e como acessar o banco local e o de produção |
| [Ambiente com Docker](docs/docker.md) | Como adicionar uma biblioteca, uma variável de ambiente ou um serviço |
| [Servidor de produção](docs/servidor.md) | Como o servidor funciona e como operá-lo |
| [Modelo de arquitetura (C4)](docs/arquitetura/README.md) | Os diagramas de contexto, de contêineres e de componentes da API |
| [Modelo ER](docs/modelo-er.md) e [Models](docs/models.md) | O modelo de dados e as entidades do domínio |
| [Uso de IA](docs/prompts/prompts.md) | Os prompts usados nas partes feitas com ajuda de IA |
| [CLAUDE.md](CLAUDE.md) | Padrões de código, commits, branches, PRs e o board |
