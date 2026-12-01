# Uso de IA no projeto

## Por que usamos IA

Usamos um assistente de IA (Claude Code) para acelerar tarefas repetitivas e mecânicas, como transcrever diagramas, escrever código de configuração e gerar o schema do banco. Assim, a equipe gasta o tempo nas decisões de modelagem e de produto.

A IA não decide nada sozinha:

- as decisões de modelagem são da equipe; a IA só transcreve e implementa o que foi definido;
- todo resultado é revisado por alguém da equipe antes de entrar no repositório;
- os prompts ficam registrados aqui, para deixar claro o que foi gerado com IA e a partir de quê.

## Registro de prompts

### 06/10/2026: modelo ER e banco de dados

Ponto de partida: o diagrama ER que a equipe fez no draw.io. A imagem abaixo é a versão atual (`Zovic2.drawio`); os prompts desta data partiram da primeira versão (`Zovic.drawio`).

![Diagrama ER do Zovic](../assets/modelo-er.png)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Consegue transformar essa relação de ER em um arquivo .md para colocar no repositório? *(com a imagem acima anexada)* | [`docs/modelo-er.md`](../modelo-er.md) |
| 2 | Atualize o md: `album_genre` tem `album_id`; trocamos `gender` por `genre`; `lyrics` não tem coluna de conteúdo (ex.: `text`), porque ainda não decidimos como armazenar essa informação; `system_data` não tem `id`; se for tabela de linha única, documente essa escolha. | Correções em [`docs/modelo-er.md`](../modelo-er.md) |

O conteúdo gerado não foi o resultado final, apenas um passo intermediário para a criação do banco de dados

### 13/10/2026: seeders do banco

| # | Prompt | Resultado |
|---|---|---|
| 1 | Escreva os seeders em `api/prisma/seed/`, com um arquivo por grupo: planos, usuários, catálogo, interações e playlists. O seed deve poder rodar várias vezes (limpa as tabelas e zera os IDs antes de inserir), gerar sempre os mesmos dados e se recusar a rodar se o `DATABASE_URL` não apontar para `localhost`. Respeite as regras do modelo: toda música e todo álbum com ao menos um artista; todo plano com ao menos um usuário, e todo usuário com ao menos um plano; toda playlist com ao menos um membro e um admin; notas de 1 a 5, com uma avaliação ativa por usuário e música; cores no formato `#RRGGBB`. `musics.rating` deve ser a média real das avaliações, e `system_data` deve terminar com os totais corretos. Os dados do catálogo são fictícios e escritos à mão. Planos e gêneros também vão para produção: deixe em um arquivo as opções `LOCAL`, `PROD` e `ALL` para definirmos onde cada seeder roda. | [`api/prisma/seed/`](../../api/prisma/seed/) |
| 2 | Escreva a documentação do banco de dados em `docs/banco-de-dados.md`: o papel do Flyway e do Prisma, o padrão de nome das migrations, como criar uma migration e atualizar o Prisma, como rodar o seed e como ver o banco. | [`docs/banco-de-dados.md`](../banco-de-dados.md) |
| 3 | Revise a documentação do projeto e atualize o que estiver desatualizado em relação ao que foi feito. | Ajustes no [`README.md`](../../README.md), em [`docs/README.md`](../README.md), [`docs/docker.md`](../docker.md), [`docs/modelo-er.md`](../modelo-er.md) e no `.env.example` |

Depois, a equipe revisou e ajustou os dados gerados: os tipos de plano e os preços (ficaram Individual e Família), a lista de gêneros e suas cores, e os planos de cada usuário.

### 20/10/2026: entidades do catálogo, documentação das models e testes

| # | Prompt                                                                                                                                                                                                               | Resultado |
|---|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---|
| 1 | Vamos começar um `models.md` para explicar como funcionam as models e todas as funções de cada model (tabela com o nome e a explicação).                                                                             | [`docs/models.md`](../models.md) |
| 2 | Configure para que todo push rode os testes antes, para conferir se eles estão quebrando, e mostre no terminal que os testes passaram.                                                                               | Hook [`.husky/pre-push`](../../.husky/pre-push), script `test` no `frontend/package.json` e seção "Testes" no [`README.md`](../../README.md) |
| 3 | Faltam testes de soft delete: só o Genre confere que `findById` não devolve registro apagado. Cubra também Music (`findById` e `findByIds`), Album e Artist com base no código que eu já fiz para as outras classes. | Novos testes em [`postgres-catalog-repositories.test.ts`](../../api/adapters/db/postgres-catalog-repositories.test.ts) |
| 4 | Crie um CI no GitHub Actions que rode os testes da api e do frontend em todo push e PR para a `main`, incluindo os testes de integração com Postgres e as migrations do Flyway. Aproveite e remova o que sobrou do GitBook. | Workflow [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) e remoção do `docs/SUMMARY.md` (o índice foi para o [`docs/README.md`](../README.md)) |

### 20/10/2026: frontend (landing, catálogo de playlists, login e busca)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Na tela de uma playlist, tire o card de waveforms, os filtros, os chips de qualidade (FLAC, vinil 180g…), o "Zovic Curadoria" e o nome da cor. Mantenha só as informações objetivas (número de faixas e duração), use a cor da playlist como fundo em toda a largura da tela e troque o texto "STEREO" por um controle de volume. | [`frontend/src/app/playlist/[id]/page.tsx`](../../frontend/src/app/playlist/[id]/page.tsx) |
| 2 | O bento grid de playlists está ruim: use uma lib melhor. O tamanho deve ficar preso à posição do card, e não à playlist, e quero um botão que sorteie os tamanhos mantendo a ordem, sem deixar nenhum espaço vazio nas linhas. | Grid com `react-grid-layout` em [`frontend/src/app/playlist/page.tsx`](../../frontend/src/app/playlist/page.tsx) e [`frontend/src/lib/playlist-layout.ts`](../../frontend/src/lib/playlist-layout.ts) |
| 3 | Adicione uma opção de ver as playlists em lista, parecida com a lista de faixas, com um único botão que alterna entre grade e lista. Quero poder arrastar para reordenar tanto a lista de playlists quanto as faixas dentro de uma playlist, e clicar em qualquer ponto de uma faixa deve tocá-la. | [`frontend/src/components/sortable-list.tsx`](../../frontend/src/components/sortable-list.tsx) |
| 4 | Use a cor da playlist e variações dela como cor de destaque e de seleção de texto na tela da playlist, inclusive no fundo que aparece ao arrastar uma faixa. No resto do app, a seleção de texto e o foco devem usar o vermelho principal. | Variáveis de cor em [`frontend/src/app/playlist/[id]/page.tsx`](../../frontend/src/app/playlist/[id]/page.tsx) e [`frontend/src/app/globals.css`](../../frontend/src/app/globals.css) |
| 5 | Faça uma landing page com seções abaixo do hero (como funciona, chamada final e rodapé). Os links de seção do header e o botão "Ver como funciona" devem rolar até a seção sem deixar `#` na URL, para continuarem funcionando depois de voltar ao topo. | [`frontend/src/app/page.tsx`](../../frontend/src/app/page.tsx) e [`frontend/src/components/section-link.tsx`](../../frontend/src/components/section-link.tsx) |
| 6 | Coloque um glass leve no header, sem borda e com um pequeno feather embaixo. Quando o header passar sobre uma seção escura, o texto e a logo devem ficar claros. | Classe `glass` em [`frontend/src/app/globals.css`](../../frontend/src/app/globals.css) e [`frontend/src/components/header.tsx`](../../frontend/src/components/header.tsx) |
| 7 | Leia a issue #1 do repositório e planeje o fluxo de login no frontend. Como a API ainda não tem autenticação, implemente as telas de entrar e de cadastro com uma autenticação simulada no navegador, com a mesma API do cliente do BetterAuth, para trocar depois pela API real. Proteja as telas de playlist para quem não estiver logado. | [`frontend/src/lib/auth/`](../../frontend/src/lib/auth/), [`frontend/src/app/entrar/`](../../frontend/src/app/entrar/) e [`frontend/src/app/cadastro/`](../../frontend/src/app/cadastro/) |
| 8 | Nos formulários de login e cadastro, deixe o label no meio do campo, subindo com animação ao selecionar. Mostre cada erro embaixo do campo, com um indicador no próprio campo, e leve o foco automaticamente ao primeiro erro. | [`frontend/src/components/auth-form.tsx`](../../frontend/src/components/auth-form.tsx) |
| 9 | Troque a biblioteca de ícones por uma de ícones animados, de um jeito que dê para voltar aos ícones antigos se eu não gostar. | [`frontend/src/components/icons/`](../../frontend/src/components/icons/) (a troca é uma linha em `icons/index.ts`) |
| 10 | Implemente uma barra de pesquisa no centro do header, parecida com a do Spotify: ao digitar, ela sugere textos para completar, músicas, artistas e playlists. Mostre a barra só fora da landing page, e lá não mostre os links das seções. Mantenha modular, porque depois vamos criar a tela de resultados e as páginas de música e de artista. | [`frontend/src/lib/search/`](../../frontend/src/lib/search/) e [`frontend/src/components/search/`](../../frontend/src/components/search/) |
| 11 | Troque o indicador de conta do header por uma pílula com um ícone genérico de usuário; ao clicar, ela abre a opção de sair. | Menu de conta em [`frontend/src/components/header.tsx`](../../frontend/src/components/header.tsx) |
| 12 | Faça commits agrupando as principais mudanças desta sessão e abra um único PR. | Commits e PR desta entrega |

Durante a sessão, a equipe também pediu vários ajustes pequenos de visual (alinhamentos, tamanho do feather, cursores, remoção de cores e de rótulos), revisou cada mudança no navegador e voltou atrás em ideias que não funcionaram, como um tema escuro para o app inteiro.

### 03/11/2026: admin da plataforma e painel de admin

| # | Prompt                                                                                                                                                                                                                                                                                                                                                                                                                                         | Resultado |
|---|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---|
| 1 | Hoje há admins de contas (planos) e de playlists, mas não admins da plataforma como um todo. Confira isso no código e veja se a minha proposta de criar uma tabela de roles e uma pivot é a mais eficaz.                                                                                                                                                                                                                                       | Proposta: papel global em `user.role`, middleware de autorização e script para promover o primeiro admin |
| 2 | Me ajude a implementar um comando para promover um usuário pelo terminal.                                                                                                                                                                                                                                                                                                                                                                      | Script `bun run admin:promote <email> [--revoke]` em [`api/scripts/admin-promote.ts`](../../api/scripts/admin-promote.ts), que não retira o último admin |
| 3 | Tire o segundo "Zovic", aumente o título "Painel de admin", acabe com o scroll sem sentido na barra de abas e tire a borda dos cartões de dados. Depois, remova a linha que atravessa a página embaixo das abas e coloque labels nos gêneros da aba Conteúdo.                                                                                                                                                                                  | Ajustes em [`frontend/src/app/admin/`](../../frontend/src/app/admin/) e [`frontend/src/components/admin/`](../../frontend/src/components/admin/) |
| 4 | Me ajude com os conflitos ao mergear a `main` na minha branch.                                                                                                                                                                                                                                                                                                                                                                                 | Conflitos em [`routes.ts`](../../api/adapters/http/routes.ts) e [`composition-root.ts`](../../api/infra/composition-root.ts) resolvidos mantendo os dois lados; a migration de reproduções foi renomeada para depois da migration da `main`, para o Flyway não recusar uma versão fora de ordem |

O primeiro desenho do papel de admin foi revertido porque a `main` já tinha uma versão parecida; o trabalho seguiu sobre a versão da `main`. A equipe testou o cadastro e o painel no navegador, pediu os ajustes de visual da linha 6 depois de ver as telas e decidiu manter o registro de reproduções na API mesmo com o player do frontend ainda simulado.

### 03/11/2026: rotas de playlist e busca

| # | Prompt | Resultado |
|---|---|---|
| 1 | Separe as requisições de playlist no Bruno por escopo, para facilitar a visualização. | Subpastas em [`api/bruno/playlists/`](../../api/bruno/playlists/) |
| 2 | Como implementar no back a busca do header, no estilo do Spotify, que mostra playlists, músicas e artistas que correspondem ao termo? Isso é uma rota de listagem? E ela só acha o que o usuário já ouviu? | Explicação do desenho da rota, sem código: consulta que cruza recursos, no catálogo inteiro, e não listagem |
| 3 | Verifique o estado do repositório e atualize as documentações. | Seção "Rotas da API" no [`README.md`](../../README.md), [`docs/models.md`](../models.md), [`docs/banco-de-dados.md`](../banco-de-dados.md) e este registro |

A equipe revisou o desenho da busca antes da implementação e fez os merges dos dois PRs.

### 26/10 a 04/11/2026: servidor de produção

| # | Prompt | Resultado |
|---|---|---|
| 1 | Preciso fazer o setup do servidor do projeto no meu desktop: leia a seção de setup do mapa de implementação e me dê o passo a passo. | Roteiro guiado: WSL2 e Docker Desktop, repositório em `~/zovic`, domínio `zovic.com.br` na Cloudflare, túnel `zovic-desktop` e `.env` de produção |
| 2 | Implemente as mudanças no compose para o servidor de produção. | Profile `prod`, healthcheck da API, porta em `127.0.0.1` e serviço `cloudflared` numa rede só com a API, em [`docker-compose.yml`](../../docker-compose.yml) (PR #57) |
| 3 | Escreva um script simples, como o `bun start`, para subir e derrubar o servidor quando eu quiser. | [`scripts/server.ts`](../../scripts/server.ts) (`bun server`), que recusa subir sem o `.env` de produção (PR #60) |
| 4 | Deixe o servidor funcional para usuários autenticados e admins, diga o hardware reservado para cada container e crie perfis para os outros integrantes consultarem o banco de produção. | Limites de CPU, memória e processos no compose e [`api/scripts/db-member.ts`](../../api/scripts/db-member.ts) (`bun db:member`), com um usuário do Postgres por integrante atrás do Cloudflare Access (PR #74) |
| 5 | Crie um script para facilitar o login na Cloudflare e o acesso ao banco, e coloque-o no menu do `bun start`. | [`scripts/db-connect.ts`](../../scripts/db-connect.ts) (`bun db:connect` e a opção "banco de produção" do `bun start`) (PR #108) |
| 6 | Quero acessar o front pelo meu domínio, servido pelo próprio servidor. | Serviço `web` no profile `prod`, com a URL da API no build e uma rede só com o `cloudflared` (PR #109) |
| 7 | Atualize as documentações e o README para a equipe ter onde recorrer em caso de dúvidas. | [`docs/servidor.md`](../servidor.md) e os links no [`README.md`](../../README.md), em [`docs/docker.md`](../docker.md) e em [`docs/banco-de-dados.md`](../banco-de-dados.md) |

A configuração da Cloudflare (domínio, túnel, rotas, Access e redirecionamento do `www`) foi feita no painel, com a IA guiando cada tela. Cada mudança de código foi testada num ambiente descartável do Docker antes do PR, e o servidor foi conferido de fora: a API, o site e o banco atrás do Access. A equipe escolheu servir o front pelo desktop, e não pela Vercel, para front e API ficarem sempre na mesma versão.

### 04/11/2026: reorganização da documentação

| # | Prompt | Resultado |
|---|---|---|
| 1 | Sinto que as documentações do projeto estão muito verbosas e confusas. Gostaria de algo mais direto, mas explicativo, para a equipe, com os comandos que devemos rodar para tudo funcionar e o que cada um faz. | [`README.md`](../../README.md) reescrito como guia de comandos e [`docs/api.md`](../api.md) com o login, as variáveis e as rotas que estavam no README |
| 2 | Veja se dá para melhorar as outras documentações também. | Resumo dos comandos em [`docs/banco-de-dados.md`](../banco-de-dados.md), tipos reais e a coluna `role` no [`docs/modelo-er.md`](../modelo-er.md), as portas de consulta em [`docs/models.md`](../models.md), o environment `prod` do Bruno em [`docs/servidor.md`](../servidor.md) e o índice em [`docs/README.md`](../README.md) |

A IA conferiu os comandos, os caminhos e as constraints citados contra o código e as migrations antes de escrever.

### 05/11/2026: assinatura individual pela API

| # | Prompt | Resultado |
|---|---|---|
| 1 | Tenho algumas mudanças não commitadas e gostaria de terminar essa issue. Acha necessário fazer um plano? Perceba que ainda não tenho um banco de dados povoado. | Levantamento do que faltava na issue #85 e plano de implementação. O seed já existente resolveu o banco local |
| 2 | Decisões da equipe sobre o plano: desativar o plano Família até a #86 e exigir a assinatura também na API. | Middleware [`require-subscription.ts`](../../api/adapters/http/middlewares/require-subscription.ts) nas rotas de playlists, busca e catálogo, e cliente [`subscriptions.ts`](../../frontend/src/lib/api/subscriptions.ts) no lugar do `localStorage` |

A equipe escolheu o escopo e as duas decisões acima antes da implementação.

### 05/11/2026: plano familiar (#86, HU-04 a HU-07)

Forma de trabalho: o Claude Opus fez o plano, preparou a tarefa de cada fase, leu o diff, rodou as verificações e conduziu os testes no navegador. A implementação ficou com subagentes Claude Sonnet, um por fase, em sequência na mesma branch, sem commitar. Cada subagente começou sem contexto e recebeu o plano, as seções do `CLAUDE.md` e os critérios de aceite da fase.

| # | Prompt (resumo) | Resultado |
|---|---|---|
| 1 | Planejar a #86 a partir da issue e do código da #85: decisões de desenho (token de 32 bytes com só o hash no banco, vagas contando convites pendentes, trava por plano contra convites simultâneos, cadastro pelo convite com `invitationToken`) e as quatro fases | Plano da issue, aprovado pelo Gabriel (responsável pela issue) antes da implementação |
| 2 | Fase 1, banco e domínio: migração de `plan_invitation` e do limite de 4 no Família, ajuste do seed (Elisa em plano próprio, Gabriela na Família Costa), casos de uso de convidar, cancelar, consultar, aceitar, remover e sair, com testes unitários | [`V261105_151000__Adiciona_convites_do_plano.sql`](../../db/migrations/V261105_151000__Adiciona_convites_do_plano.sql), casos de uso em [`api/domain/use-cases/`](../../api/domain/use-cases/) |
| 3 | Fase 2, HTTP e cadastro: rotas de plano e de convite, `invitationToken` no cadastro, recusa de menor sem convite, testes de integração, `openapi.ts` e requisições do Bruno | [`subscription-controller.ts`](../../api/adapters/http/subscription-controller.ts), [`create-auth.ts`](../../api/adapters/auth/create-auth.ts) e [`api/bruno/assinaturas/`](../../api/bruno/assinaturas/) |
| 4 | Fase 3, front: assinar o Família, "Meu plano" do gestor e do membro, tela `/convite/[token]`, cadastro e entrada com convite, mensagens de erro | [`subscriptions.ts`](../../frontend/src/lib/api/subscriptions.ts), [`frontend/src/components/plan/`](../../frontend/src/components/plan/) e [`frontend/src/app/convite/`](../../frontend/src/app/convite/) |
| 5 | Fase 4, documentação: rotas, tabela `plan_invitation`, demo do README, hooks do cliente da API e este registro | [`docs/api.md`](../api.md), [`docs/modelo-er.md`](../modelo-er.md), [`README.md`](../../README.md) e [`frontend/src/lib/api/README.md`](../../frontend/src/lib/api/README.md) |

A revisão do Opus e os testes no navegador pegaram quatro erros, que voltaram aos subagentes para correção:

- uma conta removida pela plataforma continuava ocupando vaga no plano;
- a tela mostrava "convite inválido" logo depois de aceitar, porque a consulta do link, já usado, era refeita e respondia 404;
- o token do convite se perdia no caminho Entrar, depois Criar conta;
- um teste de integração novo dependia de uma música do seed LOCAL e quebraria no banco do CI, o que apareceu ao rodar a suíte num banco temporário só com migrações e seed de produção.

No fim, a coleção do Bruno passou 29/29 contra a API real, e o fluxo no navegador passou 34/34 checagens.

A diagramação do `docs/assets/modelo-er.png` não foi refeita: a imagem atual vem do draw.io, e a saída do mermaid ficou menos legível.

### 05/11/2026: histórico de reprodução (#96, HU-24)

Forma de trabalho: a mesma da #86. O Claude Opus fez o plano, preparou a tarefa de cada fase, leu o diff, rodou as verificações, um banco novo como o do CI, a coleção do Bruno e um teste no navegador com Playwright. A implementação ficou com subagentes Claude Sonnet, um por fase (API, front e documentação), em sequência na mesma branch, sem commitar.

| # | Prompt (resumo) | Resultado |
|---|---|---|
| 1 | Planejar a #96 a partir da issue: lista com cada música uma vez e a última reprodução, música removida pelo admin mantida como indisponível, e o que fica fora (filtro de conteúdo explícito para menores, que depende da coluna da #88, e a aba "Já ouvidas" da #91) | Plano da issue, aprovado pelo Gabriel (responsável pela issue) antes da implementação |
| 2 | Fase 1, API: porta e caso de uso do histórico, consulta no Postgres, rota `GET /api/history`, testes unitários e de integração, `openapi.ts` e requisições do Bruno | [`list-my-history.ts`](../../api/domain/use-cases/list-my-history.ts), [`postgres-play-history.ts`](../../api/adapters/db/postgres-play-history.ts) e [`api/bruno/historico/`](../../api/bruno/historico/) |
| 3 | Fase 2, front: página `/historico`, item "Histórico" no menu do usuário, estado vazio, música indisponível sem botão de tocar e lista atualizada a cada reprodução registrada | [`frontend/src/app/historico/`](../../frontend/src/app/historico/), [`history.ts`](../../frontend/src/lib/api/history.ts) e [`header.tsx`](../../frontend/src/components/header.tsx) |
| 4 | Fase 3, documentação: tabela de rotas, demo do README, cliente da API no front e este registro | [`docs/api.md`](../api.md), [`README.md`](../../README.md) e [`frontend/src/lib/api/README.md`](../../frontend/src/lib/api/README.md) |

### 05/11/2026: planos na landing (#84, HU-01)

O Claude Opus leu a #84, viu que o único critério sem código era a seção de planos na landing e a escreveu direto, sem subagentes. Os critérios da HU-02 já tinham testes de integração em `auth-flow.test.ts`, e todos foram conferidos no navegador com Playwright (13/13).

| # | Prompt (resumo) | Resultado |
|---|---|---|
| 1 | Fechar a #84 "até onde dá": seção de planos na landing com preço e número de pessoas, e conferir os critérios de cadastro e entrada | [`plans.tsx`](../../frontend/src/components/plans.tsx), com os planos, o preço formatado e o número de pessoas em [`rules.ts`](../../frontend/src/lib/subscription/rules.ts), usados também por `/planos` e `/meu-plano` |

### 05/11/2026: cadastro de música com áudio pelo painel de admin (HU-28)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Ok, agora precisamos da rota de adição de músicas e que ela seja vinculada, primeiramente, ao portal admin. | Conversa de design: upload do áudio com os campos da HU-28, migração do áudio, do explícito e do ano do álbum nesta entrega, álbum opcional, só MP3 de até 20 MB e envio em multipart com o `multer`. Resultado: a [spec](../superpowers/specs/2026-11-05-cadastro-de-musica-com-audio-design.md) |
| 2 | Ok agora vamos aplicar a rota de cadastro de música e tudo mais. | O [plano de implementação](../superpowers/plans/2026-11-05-cadastro-de-musica-com-audio.md), em 9 tarefas com os testes antes do código |
| 3 | Vamos usar Native. Manda bala. | A implementação: a regra do MP3 ([`audio.ts`](../../api/domain/shared/audio.ts)), a migration, `Music` e `Album`, o armazenamento ([`local-file-storage.ts`](../../api/adapters/storage/local-file-storage.ts)), o caso de uso, as rotas com multipart, o cliente do front e a tela Conteúdo, com testes de unidade e de integração, o `openapi.ts`, o Bruno ([`api/bruno/admin/`](../../api/bruno/admin/)) e a documentação |
| 4 | Na tela de adição de músicas é preciso ter um campo para adicionar um artista novo; a duração deve ser identificada a partir do arquivo enviado; é preciso um campo de adição de gênero; a listagem de álbuns está muito feia. | A rota `POST /api/admin/genres`, o `musicCount` na `GET /api/albums`, a leitura da duração no navegador ([`audio-duration.ts`](../../frontend/src/lib/audio-duration.ts)), a criação de artista e gênero pelo formulário e os álbuns em cards ([`album-cover.ts`](../../frontend/src/lib/album-cover.ts)) |
| 5 | Precisamos mudar o campo de álbum: listar apenas os álbuns do artista selecionado e poder criar um novo, com nome e imagem de capa. Além disso, o campo de álbum deve ser mais bonito. | A capa obrigatória do álbum (migration, [`cover-image.ts`](../../api/domain/shared/cover-image.ts), o `LocalFileStorage` para áudios e capas, `PUT /api/admin/albums/:id/cover` e `GET /api/albums/:id/cover`) e a grade de capas no formulário de música ([`album-picker.tsx`](../../frontend/src/app/admin/conteudo/album-picker.tsx)) |

A equipe decidiu o escopo, o álbum opcional, o formato e o tamanho do arquivo e o uso do `multer`, aprovou a spec e o plano antes da implementação, e o time aprovou a dependência nova. A IA conferiu cada passo com os testes, rodou as requisições do Bruno contra a API e o cadastro pelo Docker, com o arquivo no volume `audio`. A tela do painel ainda precisa ser conferida no navegador.

### 06/11/2026: reprodução com áudio real e fila (#90, HU-13 e HU-14)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Leia a passagem da sessão anterior e vamos implementar a reprodução das músicas (HU-13 e HU-14, issue #90). | Conversa de design: a música explícita para menor recusada na rota de áudio, a indisponibilidade descoberta pelo erro do `<audio>`, a audição contada quando o som começa, a fila como cópia da playlist e os botões da fila. Resultado: a [spec](../superpowers/specs/2026-11-06-reproducao-design.md) |
| 2 | Perfeito, continue. | O [plano de implementação](../superpowers/plans/2026-11-06-reproducao.md), em 8 tarefas com os testes antes do código |
| 3 | Manda bala. | A rota `GET /api/musics/:id/audio` ([`get-music-audio.ts`](../../api/domain/use-cases/get-music-audio.ts)) com testes de integração, o `openapi.ts` e o Bruno; a fila em [`playback-store.ts`](../../frontend/src/lib/playback-store.ts); o motor [`playback-audio.tsx`](../../frontend/src/components/playback-audio.tsx) com [`audio-player.ts`](../../frontend/src/lib/audio-player.ts); a barra, o player e o botão [`add-to-queue-button.tsx`](../../frontend/src/components/add-to-queue-button.tsx) |

A equipe decidiu cada regra na conversa de design e aprovou a spec e o plano antes da implementação. A IA conferiu cada passo com os testes, rodou a coleção do Bruno contra a API no Docker e deixou a conferência do som no navegador para o Victor.

### 05/11/2026: diagrama ER gerado do banco

Forma de trabalho: o Claude Opus testou três geradores de diagrama a partir do banco (tbls, SchemaSpy e D2 com o layout ELK) e comparou as imagens. O usuário escolheu o D2. Um subagente Claude Sonnet implementou o script a partir do protótipo aprovado.

| # | Prompt (resumo) | Resultado |
|---|---|---|
| 1 | Gerar o diagrama ER a partir do banco, com tabelas agrupadas por área, PK, FK e pé de galinha, sem alterar a imagem feita à mão | Protótipo com tbls e D2, aprovado pelo usuário |
| 2 | Implementar o `db:erd`: ler o Postgres com o `pg`, escrever o `.d2` e desenhar o `.svg` com o D2 em Docker, de forma determinística | [`api/scripts/db-erd.ts`](../../api/scripts/db-erd.ts), [`modelo-er-gerado.d2`](../assets/modelo-er-gerado.d2) e [`modelo-er-gerado.svg`](../assets/modelo-er-gerado.svg) |

### 06/11/2026: tela inicial e páginas de gênero e álbum (HU-33)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Precisamos de uma landing page para o usuário depois do login: hoje é a tela de playlists, o que é ruim, já que um usuário novo não tem playlists nem nada do tipo. | Conversa de design: as seções (mais tocadas, ouvidas recentemente, playlists, novidades e gêneros), o endereço `/inicio`, o layout editorial e as páginas de gênero e de álbum, só no front. Resultado: a [spec](../superpowers/specs/2026-11-06-tela-inicial-design.md) |
| 2 | Pode seguir, mas a miniatura da música no player deve ser a capa do álbum da música, assim como nas cartas. | A capa do álbum na barra e no `/player` entrou na spec e no [plano de implementação](../superpowers/plans/2026-11-06-tela-inicial.md), em 7 tarefas com os testes antes do código |
| 3 | Manda bala. | As regras de seleção em [`home.ts`](../../frontend/src/lib/home.ts) e a capa da faixa em [`track-cover.ts`](../../frontend/src/lib/track-cover.ts), com testes; as páginas [`inicio/`](../../frontend/src/app/inicio/), [`genero/`](../../frontend/src/app/genero/) e [`album/`](../../frontend/src/app/album/); o redirecionamento depois do login e a capa na [barra](../../frontend/src/components/playback-bar.tsx) e no [player](../../frontend/src/app/player/page.tsx) |
| 4 | Precisamos de uma barra de opções para ser possível navegar entre as páginas importantes do site (com a busca mantida como está hoje). | A navegação principal no cabeçalho, em [`main-nav.tsx`](../../frontend/src/components/main-nav.tsx): Início, Playlists, Histórico e Tocando. Ela mostra ícones a partir de 1024 px, porque os nomes não cabem ao lado da busca centralizada, e fica no menu ☰ em telas menores. O destaque da página atual tem teste em [`main-nav.ts`](../../frontend/src/lib/main-nav.ts) |

A equipe escolheu as seções, o layout e o que fica com o Carlos (a página de artista e o número da faixa), e aprovou a spec e o plano antes da implementação. A IA conferiu cada tela por capturas do Chrome, com uma conta nova e com a do seed, e deixou a conferência no Opera para o Victor.

### 07/11/2026: logo e identidade visual no front

| # | Prompt | Resultado |
|---|---|---|
| 1 | Me mande a paleta de cores do site. | A lista das cores de [`globals.css`](../../frontend/src/app/globals.css), com o uso de cada uma |
| 2 | Criei esse logo, qual a sua sugestão para adaptar a paleta? Não, eu quero é adaptar o meu logo. Me mande como se fosse um prompt as sugestões que você tem. *(com a primeira versão do logo anexada)* | Um prompt para o gerador de imagem, com as cores do site: vermelho `#d33a2c`, preto `#171512`, papel `#efe7d8`, creme `#f8f3e7` e o verde-azulado `#1e7f82` nos olhos do gato. Com ele, o Felipe gerou as imagens de [`docs/images/`](../images/) |
| 3 | Me ajude a incorporar as novas imagens no front do site. *(e, na conversa: o gato sobre um dos discos da estante do login, sobre a prévia da playlist "MPB dos Anos Dourados" na landing e, depois do login, só no header)* | O componente [`zovic-cat.tsx`](../../frontend/src/components/zovic-cat.tsx), o gato no [`hero-preview.tsx`](../../frontend/src/components/hero-preview.tsx) e no [`auth-form.tsx`](../../frontend/src/components/auth-form.tsx), o favicon `frontend/src/app/icon.png` e o título "Zovic" da aba |
| 4 | Atualize o header do site com `docs/images/Zovic_header.png`. | O logo com o nome no [`header.tsx`](../../frontend/src/components/header.tsx), sem o fundo bege, em duas versões: letras pretas e, sobre as seções escuras da landing, letras claras (`frontend/public/zovic-header.png` e `zovic-header-dark.png`) |

O Felipe criou o logo e escolheu onde cada imagem aparece. A IA só tirou o fundo das imagens e as encaixou nas telas, e conferiu a landing e o login no navegador.

### 12/11/2026: página do artista (#88, HU-10)

| # | Prompt | Resultado |
|---|---|---|
| 1 | https://github.com/Warphn/Zovic/issues/88 Faça um plano local de implementação para essa task. | Plano em três PRs: o número da faixa, a página do artista e a ficha da música, com as dependências das curtidas (#94) e do filtro de menores (#87) |
| 2 | Pode começar. | A seleção em [`home.ts`](../../frontend/src/lib/home.ts) (`albumsOfArtist` e `singlesOfArtist`), com testes; a página [`artista/`](../../frontend/src/app/artista/); o card de álbum em [`album-card.tsx`](../../frontend/src/components/album-card.tsx), compartilhado com o `/inicio`; os links no cabeçalho do álbum e nas sugestões de artista da busca ([`routes.ts`](../../frontend/src/lib/search/routes.ts)); e o teste de integração do artista removido |

O Carlos aprovou o plano e cada PR antes de abrir. A IA conferiu a página no navegador do Claude Code, com a conta do seed.

### 13/11/2026: conteúdo explícito escondido de menores (#87, HU-09)

Forma de trabalho: o Claude Opus leu a issue e o código, fez o plano e levou as dúvidas ao usuário. Um subagente Claude Sonnet implementou a partir do plano, e o Opus revisou o diff e rodou as verificações.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Veja quais issues estão atribuídas a mim e quais eu já posso resolver; suponho que podemos fazer a #87 agora. Você é um orquestrador e deve verificar, analisar e planejar, mas use o Sonnet para implementar. | O levantamento: a #87 está pronta para começar e a #97 depende das curtidas (#94). O plano cobre catálogo, busca, playlists, histórico, áudio e play. Ficaram para o usuário quatro decisões: o 404 no lugar do 403, não criar a rota de ficha, `Closes #87` e o refactor da regra de idade |
| 2 | Escolho o 1. *(não criar `GET /musics/:id`)* | A implementação: [`canSeeExplicit` e `isMinor`](../../api/domain/shared/age.ts), o filtro nas consultas e nos casos de uso, o 404 no áudio e no play, os testes de integração em [`explicit-content-routes.test.ts`](../../api/adapters/http/explicit-content-routes.test.ts), o `openapi.ts` e o [`docs/api.md`](../api.md); e os comentários usando a mesma regra de idade |

O usuário tomou cada decisão de regra antes da implementação. A IA conferiu o resultado com os testes de unidade e de integração, o lint e o typecheck.

### 15/11/2026: músicas já ouvidas (#91, HU-15)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Vamos completar as issues que faltam. | Conversa de design da HU-15 e duas formas de contar os 30 segundos: o front conta e avisa a API, ou a API também confere o relógio desde o início da reprodução |
| 2 | Vamos de 1. | A [spec](../superpowers/specs/2026-11-15-musicas-ouvidas-design.md), com o evento `music_listened` em `user_event` e a regra no domínio, e o [plano de implementação](../superpowers/plans/2026-11-15-musicas-ouvidas.md), em 6 tarefas com os testes antes do código |
| 3 | Manda bala, implementa aqui mesmo. | O caso de uso [`mark-music-listened.ts`](../../api/domain/use-cases/mark-music-listened.ts) (`LISTENED_THRESHOLD_SECONDS = 30`) e a lista das ouvidas, com testes; as duas migrações e as rotas `POST /api/musics/:id/listens` e `GET /api/history/listened`, com testes de integração; a soma do tempo de som em [`listen-tracker.ts`](../../frontend/src/lib/listen-tracker.ts), com testes; o fone de "Já ouvida" em [`track-title.tsx`](../../frontend/src/components/track-title.tsx), nas listas de faixas; e a aba "Já ouvidas" no [histórico](../../frontend/src/app/historico/page.tsx) |

O Victor escolheu deixar a contagem com o front e aprovou a spec e o plano antes da implementação. A IA escolheu o evento em `user_event` (sem tabela nova), o ícone de fone e a recusa com 409 para 30 segundos ou menos.

### 15/11/2026: playlist colaborativa (#93, HU-19)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Manda bala no 93. | O levantamento do que a história toca: o colaborador já cabia em `playlist_user` como membro sem `is_admin`, então não há migração, e a mudança central é de permissão (músicas para todo membro, o resto só para o dono). Resultado: a proposta de rotas, casos de uso e diálogo |
| 2 | Aprovo. | A [spec](../superpowers/specs/2026-11-15-playlist-colaborativa-design.md) e o [plano](../superpowers/plans/2026-11-15-playlist-colaborativa.md); o `findMusicEditablePlaylist` e os casos de uso de [`playlist-collaborators.ts`](../../api/domain/use-cases/playlist-collaborators.ts), com testes; as rotas `…/collaborators`, com testes de integração; o `canEditMusics` na resposta; e o [diálogo de colaboradores](../../frontend/src/components/playlist-collaborators-dialog.tsx) na página da playlist |

O Victor aprovou o design antes da implementação. A IA escolheu exigir assinatura ativa de quem entra como colaborador, mostrar só o nome (sem email) na lista e separar a busca por email numa interface própria (`UserEmailLookup`).

### 15/11/2026: playlist Músicas Curtidas (#136, HU-34)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Vamos adicionar uma feature parecida com a do Spotify: todo usuário terá uma playlist padrão criada chamada "Músicas Curtidas" e toda vez que o usuário der like em uma música, ela será automaticamente adicionada a essa playlist. | O levantamento mostrou que a curtida ainda não existe na API (só no `localStorage`) e que a HU-20 já pede uma lista "Curtidas". Resultado: duas formas de construir (playlist de verdade ou "virtual" a partir dos votos) e as regras da playlist especial |
| 2 | Vamos só deixar nosso lado pronto. / Vamos com 1, as regras estão excelentes. / Manda bala. | A [spec](../superpowers/specs/2026-11-15-musicas-curtidas-design.md), a issue #136 e o [plano](../superpowers/plans/2026-11-15-musicas-curtidas.md); a coluna `playlists.liked_by_user_id`; as regras na entidade `Playlist` e os casos de uso de [`liked-songs.ts`](../../api/domain/use-cases/liked-songs.ts), com testes; as rotas `/me/liked-musics/:id`, com testes de integração; e o coração, o encarte com coração e as regras na página da playlist no front |

O Victor escolheu a playlist de verdade e aprovou as regras e a issue. A IA escolheu criar a playlist sob demanda (sem gancho no cadastro), a coluna única `liked_by_user_id` e a cor fixa.

### 16/11/2026: receber recomendações (#97, HU-25)

Forma de trabalho: o Claude Opus orquestrou a partir da história da issue. Ele definiu como contar ouvidas e curtidas, o desempate e o caso sem histórico, e o Gabriel decidiu deixar o dislike para depois, porque ele ainda não existe. Um subagente Claude Sonnet implementou o módulo a partir dessa especificação, e o Opus revisou o diff e rodou as verificações.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Implemente a HU-25 a partir da especificação: perfil por gênero e artista das músicas ouvidas e curtidas, candidatas ainda não ouvidas por pontuação, mais tocadas para quem não tem histórico, explícitas escondidas de menores e a seção "Recomendadas para você" na home. A rejeição (dislike) fica de fora, porque ainda não existe. | A porta [`recommendation-source.ts`](../../api/domain/ports/recommendation-source.ts) e o caso de uso [`recommend-musics.ts`](../../api/domain/use-cases/recommend-musics.ts) (`RECOMMENDATION_COUNT = 10`), com o fake e os testes de unidade; o adaptador [`postgres-recommendation-source.ts`](../../api/adapters/db/postgres-recommendation-source.ts), a rota `GET /api/recommendations` e os testes de integração em [`recommendation-routes.test.ts`](../../api/adapters/http/recommendation-routes.test.ts); a seção na [home](../../frontend/src/app/inicio/page.tsx) e a documentação |

A IA seguiu a especificação sem mudar as regras. O dislike da história e o seu critério de aceite ficam para quem fizer a rejeição de músicas.

### 17/11/2026: capa da playlist e foto do artista (#92 e #99, HU-35 e HU-36)

| # | Prompt | Resultado |
|---|---|---|
| 1 | O backend suporta imagens nas playlists, contas, músicas e outras partes? Analise uma a uma. | O levantamento por parte: só o álbum tinha imagem (`album.cover_file`, com upload, rota de entrega e `coverUrl`); música, playlist, artista e gênero não tinham, e `user.image` existia só porque o Better Auth cria a coluna |
| 2 | Atualmente, a música mostra a imagem do álbum? Além disso, abra uma branch nova e implemente imagens também para playlists e artistas. | As perguntas de regra (imagem opcional ou não, rotas de troca e remoção, escopo) e o texto das histórias HU-35 e HU-36, aprovado antes de editar as issues #92 e #99. Depois, a migração [`V261117_170000`](../../db/migrations/V261117_170000__Adiciona_imagem_da_playlist_e_do_artista.sql); a capa na entidade `Playlist` e os casos de uso de [`playlist-cover.ts`](../../api/domain/use-cases/playlist-cover.ts); a foto na entidade `Artist` e no `ManageCatalog`, com testes; as rotas `…/playlists/:id/cover` e `…/artists/:id/image`, com testes de integração para cada critério; e, no front, a capa no encarte, na lista de playlists, no início e na busca, a troca no editor da playlist, e a foto na página do artista, na busca e no painel de admin |

O Carlos escolheu imagem opcional nas duas, rotas de troca e remoção e API com front no mesmo PR. A IA escolheu guardar as imagens no mesmo `COVER_DIR` das capas dos álbuns, reaproveitar a validação da capa (`validateCover`) e trocar a capa da playlist só ao salvar o editor.

### 17/11/2026: artista sem nome repetido, rolagem dos modais e comentários pela API (#99, #95)

Forma de trabalho: o Claude Opus levantou o código, propôs e implementou as três mudanças numa worktree separada, rodou as verificações e testou as telas no navegador com o seed LOCAL.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Crie uma worktree. Implemente deduplicação de artistas (não devem haver artistas com nomes iguais), permita scroll no modal de incluir músicas (verifique também outros modais) e integre a API de comentários ao front. | A migration [`V261117_160000__Nome_de_artista_unico.sql`](../../db/migrations/V261117_160000__Nome_de_artista_unico.sql), que funde os artistas repetidos e cria o índice único em `lower(name)`; o 409 no [`postgres-artist-repository.ts`](../../api/adapters/db/postgres-artist-repository.ts), com testes de integração em [`admin-flow.test.ts`](../../api/adapters/http/admin-flow.test.ts); a altura máxima com rolagem no [`dialog.tsx`](../../frontend/src/components/ui/dialog.tsx), que vale para todos os modais; o service e os hooks de [`comments.ts`](../../frontend/src/lib/api/comments.ts) no lugar do `localStorage` do painel de comentários; e a documentação |

A IA escolheu não diferenciar maiúsculas no nome do artista ("Lô Borges" e "lô borges" são o mesmo) e, nos duplicados que já existiam, manter o de menor id.

### 17/11/2026: telas de álbum, gênero, artista e playlist unificadas (#88, #92)

Forma de trabalho: o Claude Opus levantou as telas parecidas, propôs os grupos e implementou a unificação, rodou as verificações e testou as telas no navegador com o seed LOCAL.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Há diversas telas bastante parecidas na aplicação. Verifique quais telas virtualmente idênticas estão sendo feitas com implementações e códigos diferentes. | Cinco grupos de telas repetidas: as páginas de álbum, gênero e artista (cópias quase idênticas), a linha de música em quatro versões, o card de playlist, a tela de "não encontrado" e o diálogo de confirmação |
| 2 | Unifique todas essas telas. Deixe de mostrar o número de minutos na tela de gênero. | O [`catalog-page.tsx`](../../frontend/src/components/catalog-page.tsx), com a moldura e os estados da página, o cabeçalho e a lista de faixas; as páginas de álbum, gênero e artista passam a usá-lo, e o gênero mostra só o número de músicas |
| 3 | Unifique a tela de playlist com as demais. Edição: apenas playlists. Mudança de ordem: só playlists (verifique se o back suporta hoje e o front está integrado). Busca dentro: playlists, álbuns e gênero. | A página da playlist no mesmo padrão, com a edição e os colaboradores no cabeçalho; a busca na lista ligada por `searchLabel` no álbum, no gênero e na playlist; e o arrastar ligado por `onReorder` só na playlist, sobre a rota `PUT /playlists/:id/musics/order`, que já existia com testes |

O Carlos escolheu quais recursos cada tela tem. A IA escolheu a largura e as linhas do álbum para a playlist, que perde as barrinhas animadas da faixa tocando e o link "← Playlists" do topo, e manter a lista de faixas da playlist com o botão de tirar a faixa.

### 17/11/2026: dislike na API e fora das recomendações (#97 e #94, HU-25 e HU-20)

Forma de trabalho: o Claude Opus levantou o estado do dislike, propôs o plano e o implementou depois da aprovação do Gabriel.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Consegue terminar a parte das recomendações, dado que o Caio já implementou o botão de dislike agora? | O levantamento mostrou que o dislike do #144 só existia no `localStorage`, então a API não tinha como tirá-lo das recomendações. Resultado: o plano de levar o dislike para o banco e para a API, com um voto por conta e música |
| 2 | Pode implementar o plano completo. | A migração [`V261117_200000`](../../db/migrations/V261117_200000__Adiciona_dislike_de_musica.sql) com a tabela `music_dislikes`; a porta [`music-dislikes.ts`](../../api/domain/ports/music-dislikes.ts) e os casos de uso de [`disliked-musics.ts`](../../api/domain/use-cases/disliked-musics.ts), com testes; o `LikeMusic` tirando o dislike; as rotas `/me/disliked-musics`, com testes de integração; a exclusão das músicas com dislike em [`postgres-recommendation-source.ts`](../../api/adapters/db/postgres-recommendation-source.ts), com testes de unidade e de integração; e o botão de dislike do front sobre a API, no lugar do `dislikes-store` |

O Gabriel decidiu levar o dislike para a API em vez de filtrar as recomendações no front. A IA escolheu tirar o dislike também da lista das mais tocadas, usar o mesmo 404 da curtida para a música explícita de menor e não levar para a API os dislikes que já estavam no `localStorage`.

### 17/11/2026: capas nas listas, login, atalhos e ícones animados

Forma de trabalho: o Claude Opus implementou cada pedido, rodou as verificações e conferiu as telas no navegador com o seed LOCAL. O Carlos escolheu o visual do login a cada rodada.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Joguei duas imagens na raiz do projeto e quero usar elas no login e outra na LP. Também centralize melhor o login. Mostre também a imagem dos álbuns dos quais as músicas fazem parte ao listá-las. | As ilustrações em `frontend/public/illustrations/`; o gato espiando na prévia da LP; o login em duas metades iguais; e a capa do álbum em toda linha de música, pelo [`track-album-cover.tsx`](../../frontend/src/components/track-album-cover.tsx) e o `albumOfTrack` em [`track-cover.ts`](../../frontend/src/lib/track-cover.ts), com teste |
| 2 | A imagem do gato no login parece ter pouco contraste. O estilo é meio cartoon. Alguma ideia nesse sentido? *(e, na conversa: quadro com balão e tremidinha, fundo no vermelho principal, "Demorou, hein?" dentro do card)* | O quadro de HQ do [`auth-form.tsx`](../../frontend/src/components/auth-form.tsx), com contorno, sombra dura, balão de fala por tela e a animação `wobble` no [`globals.css`](../../frontend/src/app/globals.css) |
| 3 | Remova o botão de play do header. A barra de espaço deve sempre pausar quando não está digitando; o Enter só na tela de reprodução. Clicar no nome da música ou do álbum na barra abre o álbum, e na imagem, a tela de reprodução. | O link "Tocando" fora do cabeçalho; os atalhos em [`playback-shortcuts.ts`](../../frontend/src/lib/playback-shortcuts.ts), com testes; e os links da [`playback-bar.tsx`](../../frontend/src/components/playback-bar.tsx) |
| 4 | Use text-muted-foreground nos ícones e padronize todos para serem animados, terem cursor e o círculo no fundo. Não quero animações locais: busque alternativas no lucide-animated. | O estilo único em [`track-action.ts`](../../frontend/src/components/track-action.ts) e os ícones `message-square`, `folder-plus`, `folder-minus`, `home`, `history`, `logout` e `shield-check` copiados do lucide-animated |

O Carlos escolheu o vermelho do quadro, as falas do gato, a página do álbum como destino do nome da música e as pastas no lugar das listas. A IA escolheu cortar e reduzir as imagens, manter animação local só no polegar (o lucide-animated não tem) e a lista do cabeçalho, como o Carlos pediu.

### 17/11/2026: títulos em imagem no login e polimento visual

Forma de trabalho: o Claude Opus aplicou a skill `unslop` em modo polimento, auditou as telas no navegador com o seed LOCAL e implementou os grupos que o Carlos escolheu.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Adicionei uma imagem na raiz. Use ela no lugar do título da tela de login. *(e, na conversa: a do cadastro, 30% menor, sem arrastar, o balão mais baixo e "Mais um pra ouvir?")* | A prop `titleImage` do [`auth-form.tsx`](../../frontend/src/components/auth-form.tsx), com a mesma altura nos dois títulos e o texto alternativo do `<h1>`, e as imagens em `frontend/public/illustrations/` |
| 2 | Quando tem auto fill no campo, ele fica estranho. | O rótulo flutuante sobe e o fundo azul some com `:autofill` no campo do login e do cadastro |
| 3 | /unslop Verifique a interface inteira. Tenha em vista o estilo "cartoon" do logo. *(e, na conversa: o admin é que deve se adaptar ao resto)* | A auditoria e a direção "cartoon de vinil"; títulos em peso 500, sem rótulos em maiúsculas espaçadas e sem a saudação; o admin no padrão do app; a paleta curta das capas em [`album-cover.ts`](../../frontend/src/lib/album-cover.ts); gêneros neutros com o ponto de cor; ícones no lugar de emoji; e menos movimento sem propósito |

O Carlos escolheu os grupos do polimento e que o admin se adaptasse ao resto. A IA escolheu as cores da paleta das capas (as do próprio app) e manter a animação da altura do painel de comentários, que exige reescrever o arrastar.

### 20/11/2026: dump do banco e faixas de demonstração (#104)

| # | Prompt | Resultado |
|---|---|---|
| 1 | Gerar com ffmpeg: eu crio umas 6 faixas curtas, de 30 a 60 segundos, a partir de acordes e ritmos sintéticos. Não têm problema de direito autoral e são leves | O gerador [`scripts/demo-audio.ts`](../../scripts/demo-audio.ts) e as 6 faixas em `db/dump/audio/`; o passo do seed [`demo-audio.ts`](../../api/prisma/seed/demo-audio.ts), que liga as faixas a 6 músicas do catálogo; o `bun db:audio` em [`scripts/db-audio.ts`](../../scripts/db-audio.ts), que o `bun start` roda depois do seed LOCAL; e a seção "Rodar a partir do dump" do [`README.md`](../../README.md) |
| 2 | Me ajude a criar mais músicas: retire as que aparecem como indisponíveis e aumente a quantidade de músicas disponíveis. | O gerador passa a ler o catálogo do seed e cria uma faixa de cerca de 30 segundos para cada uma das 63 músicas, no estilo do gênero do álbum, com o manifesto `db/dump/audio/faixas.json`; o seed liga todas as faixas e para se alguma música ficar sem áudio |

### 29/11/2026: proposta de valor da landing

Forma de trabalho: o Claude Opus aplicou a skill `unslop` em modo polimento, comparou a landing com as funcionalidades fechadas no board e conferiu a página no navegador, no desktop e no celular. O Carlos aprovou a direção antes da edição.

| # | Prompt | Resultado |
|---|---|---|
| 1 | /unslop A proposta de valor discutida na LP não é mais completa frente a tudo que o site oferece. Atualize. Melhore tb o visual. Quero gerar novas imagens para usar na LP, preferencialmente seguindo o tema de gato. Sugira prompts para isso, vou gerar com o ChatGPT. | O título "Música que entende o que você ouve"; a seção Recursos em três blocos (Ouvir, Guardar e descobrir, Juntos), com as prévias em código de [`landing-previews.tsx`](../../frontend/src/components/landing-previews.tsx); os passos de "Como funciona" com a escolha do plano; o fim das "notas de 1 a 5", que o site não tem; e os prompts das ilustrações do gato para o ChatGPT |
| 2 | *(no ChatGPT)* Os cinco prompts sugeridos pelo Claude: o gato sobre a pilha de discos, lendo a letra, apontando o trecho na barra de progresso, a família de gatos no sofá e o gato dormindo no caixote de discos. *(e, no Claude Code: renomeie e coloque no lugar)* | As ilustrações `cat-hero`, `cat-lyrics`, `cat-comment`, `cat-family` e `cat-queue` em `frontend/public/illustrations/`, recortadas e comprimidas, no hero, nos blocos Ouvir e Juntos, na seção Planos e no chamado final |

O Carlos aprovou a direção, gerou as ilustrações no ChatGPT e escolheu as versões. A IA escolheu onde cada uma entra, o recorte sem a borda escura do gato no caixote, deixar de fora da landing a letra sincronizada (HU-32) e os comentários na capa (HU-37 e HU-38), que ainda estão abertos.

### 29/11/2026: colagem na landing, chamados ao cadastro e animações

Forma de trabalho: o Claude Opus aplicou as skills `frontend-design`, `revenue-centric-design` e `emil-design-eng` na landing, uma de cada vez, e conferiu cada mudança no navegador, no desktop e no celular. O Carlos escolheu a direção em cada rodada e pediu os ajustes.

| # | Prompt | Resultado |
|---|---|---|
| 1 | /frontend-design melhore a landing *(e, na conversa: a direção Lo-Fi só na landing, os títulos em fita de rotuladora no lugar de Times com RGB split, a fonte e os botões do app, o fundo do app e o `cat-peeking` de volta no hero)* | A classe `.lofi` e os utilitários `sticker`, `tape`, `halftone` e `label-tape` no [`globals.css`](../../frontend/src/app/globals.css): títulos em faixa de rotuladora, prévias como fotocópias presas com fita, gatos recortados como adesivos e a borda em retícula da seção "Como funciona" |
| 2 | Os cards de planos estão ruins. Sugira formas de melhorar. *(e: 1, 2 e 4)* | O [`PlanCard`](../../frontend/src/components/plan/plan-card.tsx), usado pela landing e pelo `/planos`, com o preço por pessoa do plano Família (`pricePerPerson` em [`rules.ts`](../../frontend/src/lib/subscription/rules.ts)) |
| 3 | /revenue-centric-design avalie a LP *(e: Aplicar 1 a 3)* | Os chamados da landing levam ao cadastro (`/cadastro?next=/planos`) com o preço mínimo por pessoa e o "cancele quando quiser" embaixo, em [`signup-cta.tsx`](../../frontend/src/components/signup-cta.tsx); o Família vem primeiro, com o selo "Mais barato por pessoa"; saem o "Contato" e o link de Playlists do rodapé, que não levavam a nada para o visitante; e o chamado final vira um ingresso preso com fita |
| 4 | /emil-design-eng improve the lp *(e, na conversa: animações de entrada ao carregar e ao rolar, que depois foram retiradas)* | O botão do app encolhe ao ser pressionado, com a curva no token `--ease-out-strong` do `@theme`, e a rolagem suave respeita "reduzir movimento". As animações de entrada da landing foram feitas e retiradas a pedido do Carlos |
| 5 | Melhore a tela de login/cadastro, seguindo o estilo usado na LP *(e: sem animações de entrada, com os títulos em imagem de antes)* | No [`auth-form.tsx`](../../frontend/src/components/auth-form.tsx), o formulário num papel preso com fita e o gato do toca-discos como adesivo sobre retícula, com a fala numa faixa de rotuladora |

O Carlos escolheu a direção Lo-Fi, a fita de rotuladora, as opções dos cards e do chamado final e o que aplicar da avaliação. Ele também recusou as animações de entrada da landing e do login. A IA escolheu os valores (inclinações, curvas, durações e atrasos), o `PlanCard` compartilhado e o cálculo do preço por pessoa a partir das regras dos planos, em vez de um valor fixo no texto.

### 29/11/2026: curtida de comentário e adesivos na capa (#142, HU-37 e HU-38)

Forma de trabalho: o Claude Opus trouxe a branch da HU-37 para o `main`, resolveu os conflitos com a moderação e o dislike, implementou a HU-38 com testes e rodou as verificações. O Victor definiu as regras na issue e revisou o resultado.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Vamos implementar o HU-37 e 38 | O mapa da implementação: o rebase da HU-37 com a migração renumerada, a escolha dos comentários na API e o acompanhamento da reprodução no front, com um teste por critério |
| 2 | Manda bala | A migração renumerada para [`V261129_090000`](../../db/migrations/V261129_090000__Adiciona_curtida_de_comentario.sql), que colidia com a do dislike; a regra dos trechos em [`cover-comments.ts`](../../api/domain/shared/cover-comments.ts) e o caso de uso [`list-cover-comments.ts`](../../api/domain/use-cases/list-cover-comments.ts), com testes; a rota `GET /musics/:musicId/comments/cover`, com teste de integração; e, no front, [`lib/cover-comments.ts`](../../frontend/src/lib/cover-comments.ts), os adesivos em [`cover-comment-stickers.tsx`](../../frontend/src/components/cover-comment-stickers.tsx), as marcas na [`playback-bar.tsx`](../../frontend/src/components/playback-bar.tsx) e o botão de esconder no `/player` |
| 3 | Verifique se algo precisa mudar no C4. Faça os ajustes | O C4 não mudou, porque a task só acrescenta peças a componentes que já existem. No [`modelo-er.drawio`](../assets/modelo-er.drawio), as tabelas `comment_likes` e `music_dislikes` na página "Modelo relacional" e as relações "curte" (Usuário e Comentário) e "não curte" (Usuário e Música) no DER conceitual, com o [`der-conceitual.png`](../assets/der-conceitual.png) e o [`modelo-er.png`](../assets/modelo-er.png) exportados de novo; e a porta `CommentLikes` no [`models.md`](../models.md) |

O Victor escolheu os adesivos na capa e as regras da issue. A IA escolheu mandar da API o fim do trecho de cada adesivo (`leavesAt`), para o front não repetir a regra dos 26 segundos, e esconder também as marcas da barra quando os comentários na capa estão desligados. No diagrama, a IA posicionou as tabelas e as relações novas e subiu o losango "denuncia" do DER conceitual, para a linha do "curte" não passar por cima dele. A posição de cada elemento foi conferida na imagem exportada.

### 30/11/2026: README para a avaliação e dump atualizado (#83)

Forma de trabalho: o Claude Opus conferiu o repositório contra os requisitos da disciplina, escreveu as mudanças no README e gerou o dump de novo. O Victor pediu a verificação, aprovou os PRs pendentes e escolheu o que fazer.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Amanhã é o dia da entrega e preciso saber se temos diagrama C4, se o Readme do projeto está bom e detalhado para ajudar na avaliação da professora, se realmente estamos seguindo todos os requisitos *(com os requisitos da disciplina em imagem)* | A tabela de cada requisito com o que está pronto e o que falta: o C4 ainda em PR, o dump atrás de uma migração, a busca sem categoria, ano e avaliação, e o README sem a instalação das ferramentas e sem um roteiro de avaliação |
| 2 | Faz a e b | No [`README.md`](../../README.md), o resumo do projeto, a tabela de instalação das ferramentas, a seção "Roteiro de avaliação", que liga cada requisito a uma conta de teste e a uma tela, e os links do C4 e do uso de IA; e o [`zovic.sql`](../../db/dump/zovic.sql) gerado de novo, com a tabela `comment_likes`, e restaurado num banco temporário para conferir |

O Victor escolheu fazer o README e o dump e deixar a busca para o time decidir. A IA conferiu no banco cada afirmação do roteiro: o seed não tem música explícita, removida nem marcada como ouvida, então essas linhas pedem que o avaliador faça o passo antes de ver o resultado.

### 01/12/2026: busca por gênero e pelo ano do álbum (#89, HU-12)

Forma de trabalho: o Claude Opus estimou a mudança, escreveu os testes antes do código, implementou na API e no front, rodou as verificações e testou a rota com a API no ar. O Victor pediu a implementação para cobrir o requisito da disciplina de busca por categoria e por metadados.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Implementar a busca por gênero e ano seria complicado? | A estimativa e o mapa da mudança: o ano exato na consulta de álbuns, um grupo novo de gêneros na porta, no SQL, no caso de uso e na página de busca, os testes e a documentação |
| 2 | Implemente agora | Em [`postgres-search-query.ts`](../../api/adapters/db/postgres-search-query.ts), o álbum também casa pelo ano inteiro e a consulta `SEARCH_GENRES` devolve o grupo `genres`, com testes de integração; o `GenreHit` na [porta](../../api/domain/ports/search-query.ts); e, no front, o tipo de sugestão `genre` em [`suggestions.ts`](../../frontend/src/lib/search/suggestions.ts), o link para `/genero/<id>` e a seção "Gêneros" em `/busca` |

O Victor escolheu buscar por gênero e por ano e deixar a busca por avaliação de fora. A IA escolheu casar o ano só quando o termo é o ano inteiro, para "201" não trazer todos os álbuns da década, e mostrar o gênero também nas sugestões da barra do cabeçalho, porque elas usam o mesmo código da página de busca.

### 01/12/2026: o gato do Zovic como marcador da barra de reprodução

Forma de trabalho: o ChatGPT gerou a folha de sprites do gato a partir do [`cat-player.png`](../../frontend/public/illustrations/cat-player.png). O Claude Opus escreveu o prompt da imagem, recortou e alinhou os quadros, aplicou a borda de adesivo e implementou o marcador. O Victor pediu a ideia, gerou a imagem e escolheu a animação de poucos quadros.

| # | Prompt | Resultado |
|---|---|---|
| 1 | Se eu quiser criar uma animação do gatinho da marca para ficar andando em cima da barra de reprodução conforme o tempo da música passa (ser o marcador) seria difícil? Quais imagens preciso gerar para isso? *(e: pode ser uma animação de poucos quadros)* | O mapa da mudança e o prompt da imagem para o ChatGPT: 4 quadros de caminhada e 2 do gato sentado, piscando, todos na mesma linha de chão |
| 2 | *(ChatGPT)* Folha de sprites com fundo transparente, em duas fileiras, todos os quadros do mesmo tamanho e com espaçamento igual. O personagem é o mesmo gato branco peludo e emburrado da imagem anexa […] | A folha com os 6 quadros, cada gato sobre uma linha de chão |
| 3 | Pronto, a imagem está nos meus downloads, veja o que dá para fazer *(e: faça a implementação numa branch nova)* | O [`cat-scrubber.png`](../../frontend/public/illustrations/cat-scrubber.png), com os 6 quadros recortados, alinhados pela linha de chão e com a borda de adesivo; o componente [`scrubber-cat.tsx`](../../frontend/src/components/scrubber-cat.tsx) na [`playback-bar.tsx`](../../frontend/src/components/playback-bar.tsx); e as animações `scrubber-walk` e `scrubber-blink` no `globals.css` |

O Victor escolheu o gato como marcador e a animação de poucos quadros, no estilo do gato do login. A IA escolheu juntar os 6 quadros numa imagem só, para a troca entre andar e sentar não esperar outro arquivo, deslizar o gato entre as atualizações do tempo do áudio, passá-lo por trás dos botões de controle e deixá-lo parado para quem pede movimento reduzido.
