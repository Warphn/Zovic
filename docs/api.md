# API

A referência completa das rotas (corpo, respostas e exemplos) fica no Swagger UI, em http://localhost:3333/docs, e na coleção do Bruno, em `api/bruno/`. Este documento explica o que o Swagger não mostra: como o login funciona, as variáveis do `.env` e as regras das rotas.

## Login

A autenticação usa o [Better Auth](https://www.better-auth.com), com email e senha. As rotas ficam em `/api/auth/*`: `sign-up/email`, `sign-in/email`, `sign-out` e `get-session`.

- **Sessão:** o login grava o cookie `zovic.session_token` (httpOnly, SameSite=Lax). Em produção, com HTTPS, ele se chama `__Secure-zovic.session_token`.
- **Token só no cookie:** a API tira o token do corpo das respostas de `/api/auth/*` (`api/adapters/http/hide-session-tokens.ts`), então o JavaScript da página nunca o vê.
- **Duração:** a sessão dura 30 dias e é renovada a cada 15 dias de uso.
- **Senha:** de 8 a 128 caracteres, guardada com hash scrypt.
- **Limites:** 5 tentativas de login a cada 15 minutos e 10 cadastros por hora, por IP.
- **Conta removida:** um usuário com soft delete (`deleted_at`) não entra e perde as sessões abertas.
- **Ainda não existem:** recuperação de senha, confirmação de email e login social.

Testando pelo terminal, com uma conta do seed LOCAL:

```bash
curl -i -c cookies.txt -X POST http://localhost:3333/api/auth/sign-in/email \
  -H "Content-Type: application/json" \
  -d '{"email":"ana.andrade@zovic.test","password":"zovic123"}'
curl -b cookies.txt http://localhost:3333/api/auth/get-session
curl -b cookies.txt -X POST http://localhost:3333/api/auth/sign-out \
  -H "Content-Type: application/json" -H "Origin: http://localhost:3000" -d '{}'
```

Todo POST com cookie precisa do header `Origin`, que o navegador já manda. Essa origem precisa estar no `CORS_ORIGIN`.

> **Diferença em relação à spec.** O Better Auth guarda o token de sessão em texto puro no banco, e a [spec de autenticação](superpowers/specs/2026-10-20-autenticacao-design.md) pedia só o hash. Quem ler o banco consegue usar as sessões abertas. A senha também usa scrypt, e não Argon2id, como a spec previa. A implementação própria, que segue a spec, está na branch local `auth-propria`.

### Papel e maioridade

- **Papel:** toda conta tem um papel em `user.role`, `assinante` (o padrão) ou `admin`. O visitante é quem não tem conta.
- **Só um admin muda o papel:** o cadastro ignora o campo e a rota `update-user` do Better Auth está desligada. Um admin dá ou tira o papel pelo `PATCH /api/admin/users/:id/role` (HU-27), que é o que os botões "Tornar admin" e "Remover admin" do painel chamam. O primeiro admin de um banco novo sai do `bun admin:promote <email>`. Os dois caminhos recusam conta removida e a retirada do último admin ativo, e a mudança vale na próxima requisição.
- **Maioridade:** a data de nascimento é obrigatória no cadastro e não pode ser trocada depois. O `get-session` devolve `user.isAdult`, que é `true` para quem já fez 18 anos no fuso de São Paulo (`api/domain/shared/age.ts`). Sem data de nascimento, o valor é `false`.

### Login no front

As telas `/entrar` e `/cadastro` usam o cliente do Better Auth (`frontend/src/lib/auth/client.ts`). O navegador chama a API direto, sem passar pelo servidor do Next. Para o cookie funcionar:

- a origem do front (como `http://localhost:3000`) precisa estar no `CORS_ORIGIN`;
- o front e a API precisam estar no mesmo site, porque o navegador não envia um cookie SameSite=Lax entre sites diferentes. `localhost:3000` com `localhost:3333` funciona, assim como `zovic.com.br` com `api.zovic.com.br`;
- o endereço da API vem do `NEXT_PUBLIC_API_URL` (o padrão é `http://localhost:3333`), lido no build do Next. Para mudá-lo, crie um `frontend/.env.local`.

O front manda para `/entrar` quem não tem sessão, mas isso é só a interface: quem protege os dados é a API, que confere o cookie em toda requisição.

## Variáveis do `.env`

O `.env.example` traz valores prontos para o desenvolvimento local.

| Variável | Para que serve |
| --- | --- |
| `DATABASE_URL` | Endereço do banco usado pela API, pelo Prisma, pelo seed e pelos scripts |
| `PORT` | Porta da API (padrão `3333`) |
| `BETTER_AUTH_SECRET` | **Obrigatória.** Segredo de 32 ou mais caracteres que assina o cookie. Em produção, gere um com `openssl rand -base64 32`. |
| `BETTER_AUTH_URL` | URL pública da API, sem o `/api/auth` |
| `CORS_ORIGIN` | Origens do front liberadas para chamar a API com cookie, separadas por vírgula. Vazia, nenhuma é liberada. |
| `COOKIE_SECURE` | `false` em desenvolvimento (HTTP). Se faltar, a API liga o `Secure`, e o navegador não guarda o cookie em `http://`. |
| `AUTH_RATE_LIMIT` | `false` em desenvolvimento, para não travar o login depois de muitas tentativas. Se faltar, a API liga o limite: 5 logins a cada 15 minutos e 10 cadastros por hora, por IP. |
| `TRUST_PROXY` | Número de proxies na frente da API, para o limite de login ver o IP real. Vazia em desenvolvimento e `1` em produção. |
| `NEXT_PUBLIC_API_URL` | Endereço da API para o front no Docker. Vazio vale `http://localhost:3333`. |
| `AUDIO_DIR` | Diretório dos MP3 das músicas. Vazio vale `api/storage/audio`. No Docker, o compose passa `/data/audio`, o volume `audio`. |
| `COVER_DIR` | Diretório das imagens: as capas dos álbuns e das playlists e as fotos dos artistas. Vazio vale `api/storage/covers`. No Docker, o compose passa `/data/covers`, o volume `covers`. |
| `CLOUDFLARE_TUNNEL_TOKEN` | Só no servidor de produção |

## Rotas

Fora `/api/auth/*`, toda rota exige sessão: sem um cookie válido, a resposta é 401.

As rotas de playlists, histórico, recomendações, busca e catálogo também exigem assinatura ativa: sem ela, a resposta é 403 com `SUBSCRIPTION_REQUIRED`. Admins da plataforma não precisam de assinatura.

### Planos

| Rota | O que faz |
| --- | --- |
| `POST /api/plans` | Assina um plano. O corpo é opcional: `{ "kind": "individual" }` (o padrão) ou `{ "kind": "family" }`. Quem assina o Família vira o gestor. Menor de idade recebe 403, e quem já tem assinatura ativa recebe 409. |
| `GET /api/plans/me` | Mostra a assinatura ativa da conta, inclusive como membro de um plano familiar, ou `null` |
| `DELETE /api/plans/me` | Cancela a assinatura na hora. Só o assinante do individual ou o gestor do familiar (o membro recebe 403). |
| `GET /api/plans/me/members` | Só o gestor. Devolve os membros, os convites pendentes, o `limit` (4) e as vagas livres (`freeSlots`). |
| `POST /api/plans/me/invitations` | Só o gestor. Corpo `{ "email" }`. Cria o convite e devolve o `token` do link. |
| `DELETE /api/plans/me/invitations/:id` | Só o gestor. Cancela um convite pendente: o link deixa de valer e a vaga volta. |
| `DELETE /api/plans/me/members/:userId` | Só o gestor. Remove um membro. O gestor não remove a si mesmo (409). |
| `DELETE /api/plans/me/membership` | O membro sai do plano. O gestor recebe 409: ele cancela o plano. |
| `GET /api/invitations/:token` | **Pública.** Mostra o email, o nome do gestor e a validade do convite, para a tela do link funcionar antes de a pessoa ter conta. |
| `POST /api/invitations/:token/accept` | A conta logada aceita o convite e vira membro. Devolve a assinatura. |

**Plano familiar.**

- O plano tem até 4 pessoas, contando o gestor. Um convite pendente ocupa uma vaga.
- Só o gestor convida, cancela convites e remove membros. O membro que tenta recebe 403, e quem não tem assinatura ativa recebe 404. Nenhuma dessas rotas passa pelo `requireSubscription`.
- O convite vale por 7 dias e é de uso único. Convidar um plano individual, um plano cheio, um email que já é membro ou que já tem convite pendente responde 409.
- O email do convite é comparado sem diferenciar maiúsculas.
- **O token aparece só na resposta de criação.** O banco guarda apenas o hash SHA-256, e nem `GET /api/plans/me/members` o devolve. Se o link se perder, o gestor cancela o convite e cria outro.
- Convite usado, expirado, cancelado, de plano cancelado ou com token inexistente ou malformado dá sempre o mesmo 404 (`Invitation not found`), em `GET /api/invitations/:token` e no aceite.
- No aceite, só a conta com o email do convite aceita (outra recebe 403), e quem já tem assinatura ativa recebe 409. Menor de idade também aceita.
- Contas removidas pela plataforma (soft delete) não aparecem na lista de membros nem ocupam vaga.
- Quem sai ou é removido perde o acesso na próxima requisição e mantém a conta, o histórico e as playlists.

**Cadastro pelo convite.** Quem não tem conta se cadastra em `POST /api/auth/sign-up/email` com o campo extra `invitationToken`, que precisa ser de um convite enviado para o mesmo email do cadastro. A conta já nasce como membro do plano. O campo não é guardado.

- **Menor de idade só se cadastra por convite.** Sem o `invitationToken`, o cadastro responde 403 com `MINOR_NEEDS_INVITATION` e a conta não é criada. A recusa vale só para o cadastro em `/sign-up/email`: as contas criadas pelo admin não passam por ela.
- Um `invitationToken` que não vale (inexistente, expirado, usado, cancelado, de plano cancelado ou de outro email) responde 400 com `INVALID_INVITATION`, também para maiores de idade.
- Se o convite for cancelado entre a criação da conta e a entrada no plano, a conta existe, mas sem plano.

Exemplo, com a conta de um gestor que tenha vaga livre (as duas famílias do seed estão cheias):

```bash
curl -b cookies.txt -X POST http://localhost:3333/api/plans/me/invitations \
  -H "Content-Type: application/json" -H "Origin: http://localhost:3000" \
  -d '{"email":"filho@exemplo.com"}'
# {"id":12,"email":"filho@exemplo.com","expiresAt":"...","token":"K3o1g8m2..."}
# o link é http://localhost:3000/convite/<token>
```

### Playlists e busca

| Rota | O que faz |
| --- | --- |
| `GET /api/playlists` | Lista as playlists de que o usuário é membro: a Músicas Curtidas primeiro (criada aqui se ainda não existe), depois as outras da mais nova para a mais antiga |
| `PUT /api/me/liked-musics/:id` | Curte a música: ela entra no topo da Músicas Curtidas, e o dislike dela sai. Curtir de novo não muda nada. Música inexistente ou removida dá 404, e a explícita também, para menor de idade. |
| `DELETE /api/me/liked-musics/:id` | Descurte a música: ela sai da Músicas Curtidas. Responde 204 mesmo se ela não estava lá. |
| `GET /api/me/disliked-musics` | Os ids das músicas com dislike da conta (HU-20), do mais recente para o mais antigo, como `[42, 7]`. |
| `PUT /api/me/disliked-musics/:id` | Dá dislike na música, e ela sai da Músicas Curtidas. Dar dislike de novo não muda nada. Música inexistente ou removida dá 404, e a explícita também, para menor de idade. |
| `DELETE /api/me/disliked-musics/:id` | Tira o dislike. Responde 204 mesmo se não havia dislike. |
| `POST /api/playlists` | Cria uma playlist. Quem cria vira o primeiro membro, como admin. |
| `GET /api/playlists/:id` | Mostra uma playlist pública para qualquer usuário e uma privada só para os membros. A privada de outra pessoa responde 404. |
| `PATCH /api/playlists/:id` | Edita nome, privacidade ou cor. Só para o dono (admin) da playlist; os outros, colaboradores inclusive, recebem 403. |
| `DELETE /api/playlists/:id` | Apaga com soft delete. Só para o dono da playlist. |
| `GET /api/playlists/:id/cover` | Entrega a imagem de capa (HU-35). Quem vê a playlist vê a capa: a de uma privada responde 404 para quem não é membro. Responde 404 também para playlist sem capa. |
| `PUT /api/playlists/:id/cover` | Põe ou troca a capa, em multipart com a parte `cover`. Só o dono; o colaborador recebe 403. A Músicas Curtidas não aceita capa (409). |
| `DELETE /api/playlists/:id/cover` | Tira a capa, e a playlist volta às iniciais sobre a cor. Só o dono. Tirar a capa de quem não tem não é erro. |
| `GET /api/playlists/:id/musics` | Músicas da playlist, na ordem dela. Quem vê a playlist vê as músicas, menos as explícitas para menor de idade, mesmo na playlist de outra pessoa. |
| `POST /api/playlists/:id/musics` | Põe uma música (`{ musicId }`) no fim. Para o dono e os colaboradores. A mesma música não entra duas vezes (409). Menor de idade recebe 404 para música explícita. |
| `PUT /api/playlists/:id/musics/order` | Reordena com `{ musicIds }`, a lista inteira na ordem nova. Para o dono e os colaboradores. Menor de idade envia só as músicas que vê. |
| `DELETE /api/playlists/:id/musics/:musicId` | Tira uma música da playlist. Para o dono e os colaboradores. Menor de idade recebe 404 para música explícita. |
| `GET /api/playlists/:id/collaborators` | O dono e os colaboradores (`{ userId, name, isOwner }`), com o dono primeiro e os outros pelo nome. Quem vê a playlist vê a lista, sem email. |
| `POST /api/playlists/:id/collaborators` | Adiciona um colaborador pelo email (`{ email }`). Só o dono. A conta precisa existir (senão 404) e ter assinatura ativa (senão 409); quem já está na playlist recebe 409. |
| `DELETE /api/playlists/:id/collaborators/:userId` | O dono remove um colaborador, ou o colaborador sai (o `userId` é o dele). O dono não sai da própria playlist (409). |
| `GET /api/history` | Histórico de reprodução da conta: cada música uma vez, com a data da última reprodução, da mais recente para a mais antiga. Música removida pelo admin continua, com `isAvailable: false`. Menor de idade não vê as explícitas. |
| `GET /api/history/listened` | As músicas já ouvidas pela conta (HU-15): cada uma uma vez, com a data da última marca (`lastListenedAt`), da mais recente para a mais antiga. Música removida pelo admin continua, com `isAvailable: false`. Menor de idade não vê as explícitas. |
| `POST /api/musics/:id/listens` | Marca a música como ouvida, com `{ playedSeconds }`. Só marca com mais de 30 segundos (30 ou menos responde 409). Responde 404 para música inexistente ou removida. |
| `GET /api/recommendations` | Até 10 músicas que a conta ainda não ouviu (HU-25), das mais parecidas com o gosto dela (gêneros e artistas das músicas ouvidas e curtidas) para as menos. Sem histórico, as mais tocadas da plataforma. Nunca entra música com dislike da conta, e menor de idade não recebe as explícitas. Cada item traz `id`, `name`, `duration` e `artists`. |
| `GET /api/search?q=&limit=` | Busca músicas, artistas, álbuns, playlists e gêneros (HU-12), até `limit` itens por grupo (de 1 a 50, padrão 5), com a foto do artista (`imageUrl`), as capas do álbum e da playlist (`coverUrl`) e a cor do gênero. Menor de idade não recebe músicas explícitas, nem nas contagens. |

**Músicas Curtidas (HU-34).** Toda conta tem uma playlist "Músicas Curtidas", privada e marcada por `playlists.liked_by_user_id`. Ela é criada sob demanda (ao listar as playlists ou ao curtir) e vai da curtida mais recente para a mais antiga. Só muda pela curtida: renomear, apagar, reordenar, pôr música pelo `POST …/musics` e adicionar colaborador respondem 409. Na tela, quem tira uma música dela é o coração: a página da Músicas Curtidas troca o botão de tirar pelo menu "Adicionar à playlist", que nunca lista a própria Músicas Curtidas. As respostas de playlist trazem `isLikedSongs`. O coração do front chama `PUT` e `DELETE /api/me/liked-musics/:id` (`LikeMusic` e `UnlikeMusic`).

**Like e dislike (HU-20).** Cada conta tem um voto por música. O like é a música estar na Músicas Curtidas, e o dislike fica na tabela `music_dislikes`. Dar dislike tira o like, e dar like tira o dislike. A recomendação (HU-25) nunca sugere uma música com dislike da conta.

**Dono e colaboradores (HU-19).** Quem cria a playlist é o dono (admin em `playlist_user`). O dono adiciona colaboradores pelo email, e eles entram direto, sem convite, como membros sem `is_admin`. O colaborador põe, tira e reordena as músicas, mas não renomeia, não apaga e não gerencia colaboradores. A playlist aparece em `GET /api/playlists` para todos os membros. As respostas de playlist trazem `isAdmin` (é o dono) e `canEditMusics` (é dono ou colaborador). Quem sai ou é removido de uma playlist privada deixa de vê-la.

**Ordem das músicas.** A ordem é da playlist, então todos os membros veem a mesma. Ela fica em `music_playlist.position`. Para reordenar, o cliente manda a lista inteira. Se faltar ou sobrar uma música (porque o dono ou um colaborador mexeu na playlist depois que a lista foi carregada), a API responde 409 e não muda nada. As rotas que mudam as músicas respondem com a lista atualizada.

**Busca.**

- Não diferencia acentos nem maiúsculas: `agua` acha `Águas`. Isso usa a extensão `unaccent` do Postgres.
- Em cada grupo, vêm primeiro os nomes que começam com o termo, depois os que têm uma palavra que começa com ele e por último os que só o contêm. Os empates ficam em ordem alfabética.
- Uma música também é encontrada pelo nome dos artistas.
- Um álbum também é encontrado pelo ano, quando o termo é o ano inteiro: `2018` acha os álbuns de 2018, e `201` não acha nenhum pelo ano.
- Os gêneros vêm num grupo próprio, `genres`, com a cor e o número de músicas ativas. No front, cada um abre a página do gênero.
- Aparecem as playlists públicas e as privadas de que o usuário é membro. Nada apagado aparece.
- `%` e `_` contam como texto, não como curinga.
- Ainda não há índice. O plano para quando o catálogo crescer está no comentário da migration `V261103_151718__Ativa_unaccent_para_busca.sql`.

### Comentários

| Rota | O que faz |
| --- | --- |
| `GET /api/musics/:musicId/comments` | Os comentários ativos da música, do mais recente para o mais antigo, com o nome do autor, o momento (`timestamp`, em segundos, ou `null`), `isMine`, o número de curtidas (`likeCount`) e se quem pede curtiu (`isLikedByMe`). Menor de idade recebe a lista vazia. |
| `GET /api/musics/:musicId/comments/cover` | Os comentários que viram adesivos na capa da tela Tocando (HU-38). A música é dividida em trechos de 26 segundos, e de cada trecho vêm os 3 mais curtidos com momento marcado (no empate, o mais recente), em ordem de momento, com `id`, `authorName`, `comment`, `timestamp`, `likeCount` e `leavesAt`, o segundo em que o trecho acaba e o adesivo sai da capa. Comentário sem momento não entra. Menor de idade recebe a lista vazia. |
| `POST /api/musics/:musicId/comments` | Comenta a música com `{ comment, timestamp }`. O texto tem de 1 a 280 caracteres, e o momento é opcional e não passa da duração. Menor de idade recebe 403. |
| `DELETE /api/comments/:commentId` | Apaga o próprio comentário (soft delete). Comentário de outra pessoa dá 403. |
| `POST /api/comments/:commentId/reports` | Denuncia o comentário com `{ reason }`, de 1 a 280 caracteres. Denunciar o próprio ou denunciar de novo dá 409. Menor de idade recebe 403. |
| `PUT /api/comments/:commentId/like` | Curte o comentário (HU-37). Curtir de novo responde 204 e não muda nada. Curtir o próprio dá 409, menor de idade recebe 403, e comentário inexistente ou removido dá 404. |
| `DELETE /api/comments/:commentId/like` | Desfaz a curtida. Responde 204 mesmo se a pessoa não tinha curtido. |

### Catálogo

| Rota | O que faz |
| --- | --- |
| `GET /api/musics?q=` | Lista as músicas, com o álbum ativo (`album`, com o ano e o número da faixa, `trackNumber`), `isExplicit` e `hasAudio`. As removidas só aparecem para admins, marcadas. Menor de idade não recebe as explícitas. |
| `GET /api/artists` | Lista os artistas ativos, com o endereço da foto (`imageUrl`, ou `null`) |
| `GET /api/artists/:id/image` | Entrega a foto do artista (HU-36). Responde 404 para artista removido ou sem foto. |
| `GET /api/albums` | Lista os álbuns ativos, com o ano, os artistas, quantas faixas ativas cada um tem (`musicCount`, sem as explícitas para menor de idade) e o endereço da capa (`coverUrl`, ou `null`) |
| `GET /api/albums/:id/cover` | Entrega a imagem de capa, com o `Content-Type` do formato. Responde 404 para álbum removido ou sem capa. |
| `GET /api/genres` | Lista os gêneros |
| `POST /api/musics/:id/plays` | Registra uma reprodução: um evento em `user_event` e `streams + 1`. É ela que alimenta o `GET /api/history`. Responde 404 para música explícita quando a conta não é maior de idade. |
| `GET /api/musics/:id/audio` | Entrega o MP3 da música (`audio/mpeg`). Aceita `Range` e responde 206 com o trecho, que é como o player pula para outro ponto. O cache é `private, no-cache`: o navegador confirma o arquivo guardado com a API (304), que confere a assinatura e a idade de novo. Responde 404 para música removida, sem arquivo ou explícita quando a conta não é maior de idade. |

O player do front toca o áudio pela `GET /api/musics/:id/audio` e chama a `POST /api/musics/:id/plays` quando o som começa, uma vez por audição. A página `/historico` atualiza a lista depois de cada reprodução registrada.

**Músicas ouvidas (HU-15).** O player soma o tempo de som de cada audição. Pausar não zera a soma, e pular pela barra não conta. Quando a soma passa de 30 segundos, ele chama a `POST /api/musics/:id/listens` uma vez naquela audição. A regra dos 30 segundos fica no domínio (`MarkMusicListened`), que grava um evento `music_listened` em `user_event`. A `GET /api/history/listened` alimenta o ícone de fone nas listas de faixas, inclusive no histórico.

### Admin

As rotas de `/api/admin/*` respondem 401 sem sessão e 403 para quem não é admin.

| Rota | O que faz |
| --- | --- |
| `GET /api/admin/stats` | Números do painel: usuários, reproduções, músicas mais tocadas e reproduções por gênero |
| `GET /api/admin/users` e `POST /api/admin/users` | Lista todas as contas, inclusive as removidas, com o papel, a assinatura ativa (`subscription`: o tipo do plano e se a conta o gerencia, ou `null`) e as reproduções. O `POST` cria uma conta com email, senha, data de nascimento e papel. |
| `DELETE /api/admin/users/:id` | Remove a conta com soft delete e derruba as sessões. Ninguém remove a própria conta nem o último admin ativo. |
| `PATCH /api/admin/users/:id/role` | Dá (`{ "role": "admin" }`) ou tira (`{ "role": "assinante" }`) o papel de admin. Responde 204, 404 para conta inexistente ou removida e 409 quando a conta é o último admin ativo, mesmo que seja o próprio. |
| `GET /api/admin/users/:id/plays` | As últimas 50 reproduções da conta |
| `POST /api/admin/musics` | Cadastra uma música com o arquivo de áudio, em multipart (veja abaixo) |
| `PATCH` e `DELETE` em `/api/admin/musics/:id` | Edita (nome, duração, artistas, gêneros, álbum e explícito) e remove músicas. O `PATCH` é em JSON e não troca o áudio. |
| `POST /api/admin/albums` | Cria um álbum com a imagem de capa, em multipart: a parte `data` com `{ name, artistIds, year }` e a parte `cover` com a imagem |
| `PUT /api/admin/albums/:id/cover` | Troca a capa, em multipart com a parte `cover`. A antiga só é apagada depois de salvar a nova. |
| `PATCH` e `DELETE` em `/api/admin/albums/:id` | Edita (nome, artistas e ano, em JSON) e remove álbuns. Remover um álbum também remove as faixas dele (HU-29), com soft delete. |
| `POST /api/admin/genres` | Cria um gênero, com nome e cor `#RRGGBB`. Um nome que já existe dá 409. |
| `POST`, `PATCH` e `DELETE` em `/api/admin/artists` | Cria, renomeia e remove artistas. O nome é único entre os artistas ativos, sem diferenciar maiúsculas: criar ou renomear para um nome que já existe dá 409. Remover libera o nome e também remove os álbuns e as músicas em que ele é o único artista ativo (HU-29); o que ele divide com outro artista ativo fica. |
| `GET /api/admin/artists/:id/removal` | Prévia da remoção (HU-29): `{ "albums": 2, "musics": 14 }`, quantos álbuns e músicas sairiam junto com o artista. Não remove nada. 404 para artista inexistente ou removido. |
| `PUT` e `DELETE` em `/api/admin/artists/:id/image` | Põe ou troca a foto do artista (multipart com a parte `image`) e tira a foto (HU-36) |
| `GET /api/admin/comment-reports` | Os comentários ativos com pelo menos uma denúncia (HU-39), dos mais denunciados para os menos. Cada um traz o texto, o autor, a música e as denúncias, com o motivo e quem denunciou. |
| `DELETE /api/admin/comments/:id` | Remove qualquer comentário (HU-23), com soft delete: ele some para todos, inclusive da lista de denúncias. O banco guarda a data e o admin que removeu (`comments.deleted_by`). |

Remover é sempre soft delete. Remover um álbum não remove as músicas dele.

**Cadastro de música com áudio.** O `POST /api/admin/musics` recebe `multipart/form-data` com duas partes:

| Parte | Conteúdo |
| --- | --- |
| `data` | Texto JSON: `{ name, duration, artistIds, genreIds?, albumId?, isExplicit? }` |
| `audio` | O arquivo MP3, de até 20 MB |

```bash
curl -b cookies.txt -H "Origin: http://localhost:3000" http://localhost:3333/api/admin/musics \
  -F 'data={"name":"Ressaca","duration":214,"artistIds":[1],"albumId":3}' \
  -F 'audio=@faixa.mp3;type=audio/mpeg'
```

- **Formato:** a API confere os primeiros bytes do arquivo (a tag ID3 ou o sincronismo de quadro MPEG), e não a extensão.
- **Nome:** o arquivo é guardado em `AUDIO_DIR` como `<uuid>.mp3`. A resposta traz `hasAudio`, e nunca o nome do arquivo.
- **Álbum:** zero ou um. Um álbum novo precisa de ano, de 1900 até o ano atual.
- **Erros:**

  | Situação | Resposta |
  | --- | --- |
  | Sem a parte `audio`, ou o arquivo não é MP3 | 400, com `"Music must have an audio file"` ou `"Audio file must be an MP3"` |
  | A parte `data` não é JSON | 400 `INVALID_JSON` |
  | O arquivo veio numa parte com outro nome, mais de um arquivo, ou o multipart está malformado (sem o separador das partes, ou cortado no meio do envio) | 400 `INVALID_UPLOAD` |
  | O arquivo passa de 20 MB | 413 `AUDIO_TOO_LARGE` |
  | Artista, gênero ou álbum inexistente | 404 |

O arquivo só é gravado depois dessas conferências. Se a música não chegar a ser salva, ele é apagado.

**Capa do álbum.** O cadastro e a troca de capa seguem o mesmo esquema, com a imagem na parte `cover`:

- **Formato:** JPEG, PNG ou WebP, de até 2 MB, conferido pelos primeiros bytes. Acima do limite, a resposta é 413 `COVER_TOO_LARGE`.
- **Obrigatória:** sem capa, o álbum não é criado (400). Os álbuns antigos, sem capa, têm `coverUrl: null`.
- **Cache:** o `coverUrl` termina com uma versão (`?v=`), que muda a cada troca. O navegador guarda a imagem, mas nunca mostra a capa antiga depois da troca.

**Capa da playlist e foto do artista.** Seguem as regras da capa do álbum (formato, limite de 2 MB e cache), com duas diferenças:

- **Opcionais:** a playlist e o artista nascem sem imagem, com `coverUrl` ou `imageUrl` igual a `null`. O `DELETE` tira a imagem e apaga o arquivo.
- **Parte e erro:** a capa da playlist vem na parte `cover`, como a do álbum. A foto do artista vem na parte `image`, e acima de 2 MB a resposta é 413 `IMAGE_TOO_LARGE`.

## Assinaturas

- Só quem tem assinatura ativa, própria ou como membro de um plano familiar, acessa o catálogo. A API verifica isso em cada rota, e o front leva a conta sem assinatura para `/planos`. Admins da plataforma não precisam de assinatura.
- Só maiores de 18 anos assinam. O pagamento é simulado, então a assinatura fica ativa na hora.
- A API cria os dois planos, Individual e Família (`POST /api/plans`). O Família tem até 4 pessoas e é gerenciado por convites (veja [Planos](#planos)).
- Cancelar é imediato, em `/meu-plano`. No plano familiar, todos perdem o acesso, mas as contas continuam.
- Menor de idade só se cadastra por convite do plano familiar.
- **Conteúdo explícito (HU-09):** para quem não é maior de idade, a música com `isExplicit` some do catálogo, da busca, das playlists (também as de outras pessoas) e do histórico, e não toca nem registra reprodução (404). A idade é calculada a cada requisição, pelo dia de São Paulo, então quem faz 18 anos já vê a música no aniversário. Conta sem data de nascimento conta como menor. Admins da plataforma veem tudo, porque gerenciam o catálogo. O filtro é feito na API.
