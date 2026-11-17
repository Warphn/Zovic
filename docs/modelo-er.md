# Modelo Entidade-Relacionamento

O modelo de dados do Zovic. A fonte da verdade são as migrations em `db/migrations/`, e este documento acompanha a última delas (`V261117_200000__Adiciona_curtida_de_comentario.sql`).

### Diagrama gerado do banco

![Diagrama ER gerado do banco](assets/modelo-er-gerado.svg)

Esta imagem sai do banco com `bun run db:erd` (veja [Banco de dados](banco-de-dados.md)), é atualizada automaticamente pelo CI a cada push e está sempre fiel a ele: tabelas, colunas, chaves e cardinalidades vêm do próprio Postgres. As tabelas do Better Auth e o histórico do Flyway ficam de fora.

### DER conceitual

![DER conceitual do Zovic](assets/der-conceitual.png)

O modelo conceitual, na notação de Chen (como no brModelo). As entidades ficam nos retângulos e os relacionamentos nos losangos. Cada linha liga uma entidade a um relacionamento, com a cardinalidade (mín, máx) junto da entidade. Não há chaves estrangeiras nem tabelas associativas: um relacionamento N:M, como `contém` entre Playlist e Música, guarda os próprios atributos (`posição` e `adicionada_em`). Ficam de fora:

- as tabelas do Better Auth (`session`, `account` e `verification`), que são da biblioteca de login;
- a `system_data`, que só guarda contadores que um `COUNT` já calcula;
- as estatísticas `musics.streams` e `musics.rating`, que repetem o que está em `user_event` e em `rating`.

### Modelo relacional

![Modelo relacional do Zovic](assets/modelo-er.png)

O modelo lógico: cada entidade e cada relacionamento N:M viram uma tabela, e os relacionamentos 1:N viram uma chave estrangeira. A seta sai da FK e aponta para a PK que ela referencia.

Os dois diagramas ficam no [`modelo-er.drawio`](assets/modelo-er.drawio), uma página cada. Para mudar, edite no draw.io e exporte de novo a página como PNG: a página "DER conceitual" vira o `der-conceitual.png`, e a "Modelo relacional" vira o `modelo-er.png`.

O [`modelo-er-pe-de-galinha.drawio`](assets/modelo-er-pe-de-galinha.drawio) (imagem em [`modelo-er-pe-de-galinha.png`](assets/modelo-er-pe-de-galinha.png)) é a versão anterior, em notação pé de galinha, que misturava os dois modelos: cada relação aparecia na linha com cardinalidade e também na chave estrangeira ou na tabela associativa. Ele fica só como referência e não é atualizado.

## Diagrama

Os tipos são os do Postgres. `PK` marca a chave primária, `FK` a chave estrangeira e `UK` uma coluna única.

```mermaid
erDiagram
    plan_type ||--|{ plan : "classifica"
    plan ||--|{ plan_user : "possui"
    user ||--o{ plan_user : "assina"
    plan ||--o{ plan_invitation : "convida"

    user ||--o{ session : "abre"
    user ||--o{ account : "autentica por"
    user ||--o{ user_event : "gera"
    musics |o--o{ user_event : "tocada em"
    user ||--o{ playlist_user : "participa"
    user |o--o| playlists : "curte em"
    playlists ||--|{ playlist_user : "tem membros"
    user ||--o{ music_user : "salva"
    musics ||--o{ music_user : "salva por"

    user ||--o{ rating : "avalia"
    user ||--o{ music_dislikes : "dá dislike"
    musics ||--o{ music_dislikes : "recebe dislike"
    musics ||--o{ rating : "recebe"
    user ||--o{ comments : "escreve"
    musics ||--o{ comments : "recebe"
    comments ||--o{ comment_reports : "recebe denúncias"
    user ||--o{ comment_reports : "denuncia"
    user |o--o{ comments : "remove"
    comments ||--o{ comment_likes : "recebe curtidas"
    user ||--o{ comment_likes : "curte"

    playlists ||--o{ music_playlist : "contém"
    musics ||--o{ music_playlist : "salva em"

    musics ||--o{ genre_music : "tem"
    genre ||--o{ genre_music : "classifica"
    genre ||--o{ album_genre : "classifica"
    album ||--o{ album_genre : "tem"

    musics ||--o{ album_music : "está em"
    album ||--o{ album_music : "lança"
    album ||--|{ album_artist : "de"
    artist ||--o{ album_artist : "lança"
    musics ||--|{ artist_music : "de"
    artist ||--o{ artist_music : "cria"

    plan_type {
        serial id PK
        varchar name
        numeric price
        int user_amount
        timestamptz deleted_at
        timestamptz created_at
    }
    plan {
        serial id PK
        varchar name
        int type_id FK
        timestamptz deleted_at
        timestamptz created_at
    }
    plan_user {
        int plan_id PK, FK
        int user_id PK, FK
        boolean is_admin
    }
    plan_invitation {
        serial id PK
        int plan_id FK
        varchar email "minúsculo"
        varchar token_hash UK "SHA-256 em hex"
        timestamptz expires_at
        timestamptz accepted_at
        timestamptz canceled_at
        timestamptz created_at
    }
    user {
        serial id PK
        varchar name
        date birthdate
        varchar email UK
        boolean email_verified
        text image
        varchar role "admin ou assinante"
        timestamptz deleted_at
        timestamptz created_at
        timestamptz updated_at
    }
    session {
        serial id PK
        int user_id FK
        text token UK
        timestamptz expires_at
        text ip_address
        text user_agent
        timestamptz created_at
        timestamptz updated_at
    }
    account {
        serial id PK
        int user_id FK
        text account_id
        text provider_id
        text password "hash"
        text access_token
        text refresh_token
        text id_token
        timestamptz access_token_expires_at
        timestamptz refresh_token_expires_at
        text scope
        timestamptz created_at
        timestamptz updated_at
    }
    verification {
        serial id PK
        text identifier
        text value
        timestamptz expires_at
        timestamptz created_at
        timestamptz updated_at
    }
    user_event {
        serial id PK
        int user_id FK
        user_event_type event_type
        int music_id FK
        timestamptz created_at
    }
    playlist_user {
        int playlist_id PK, FK
        int user_id PK, FK
        boolean is_admin
    }
    music_user {
        int music_id PK, FK
        int user_id PK, FK
        timestamptz created_at
        timestamptz deleted_at
    }
    system_data {
        boolean singleton PK "sempre true"
        int users
        int songs
        int playlists
        timestamptz created_at
    }
    rating {
        serial id PK
        int music_id FK
        int user_id FK
        smallint rating "1 a 5"
        timestamptz deleted_at
        timestamptz created_at
    }
    music_dislikes {
        int user_id PK, FK
        int music_id PK, FK
        timestamptz created_at
    }
    comments {
        serial id PK
        int music_id FK
        int user_id FK
        text comment
        int timestamp "segundos"
        timestamptz deleted_at
        int deleted_by FK "quem removeu"
        timestamptz created_at
    }
    comment_reports {
        serial id PK
        int comment_id FK
        int user_id FK
        varchar reason
        timestamptz created_at
    }
    comment_likes {
        int comment_id PK,FK
        int user_id PK,FK
        timestamptz created_at
    }
    playlists {
        serial id PK
        varchar name
        boolean is_private
        char color "#RRGGBB"
        timestamptz deleted_at
        timestamptz created_at
        int liked_by_user_id FK, UK "só na Músicas Curtidas"
        varchar cover_file "nome da imagem, como <uuid>.png"
    }
    music_playlist {
        int music_id PK, FK
        int playlist_id PK, FK
        int position
        timestamptz added_at
    }
    musics {
        serial id PK
        varchar name
        int duration "segundos"
        int lyrics_id
        int streams
        float rating
        varchar audio_file "nome do arquivo, como <uuid>.mp3"
        boolean is_explicit
        timestamptz created_at
        timestamptz deleted_at
    }
    genre_music {
        int genre_id PK, FK
        int music_id PK, FK
    }
    genre {
        serial id PK
        varchar name
        char color "#RRGGBB"
        timestamptz created_at
        timestamptz deleted_at
    }
    album_genre {
        int genre_id PK, FK
        int album_id PK, FK
    }
    album {
        serial id PK
        varchar name
        smallint year "de 1900 até o ano atual"
        varchar cover_file "nome da imagem, como <uuid>.png"
        timestamptz created_at
        timestamptz deleted_at
    }
    album_music {
        int album_id PK, FK
        int music_id PK, FK
        smallint track_number "1, 2, 3… dentro do álbum"
    }
    album_artist {
        int album_id PK, FK
        int artist_id PK, FK
    }
    artist {
        serial id PK
        varchar name
        varchar image_file "nome da foto, como <uuid>.png"
        timestamptz created_at
        timestamptz deleted_at
    }
    artist_music {
        int artist_id PK, FK
        int music_id PK, FK
    }
```

## Tabelas

As colunas estão no diagrama. As tabelas abaixo dizem o que cada uma guarda e as regras do modelo. As regras de formato e de valor (CHECK e UNIQUE) são garantidas pelo banco. As de cardinalidade ("ao menos um") são garantidas pelas entidades do domínio, descritas em [Models](models.md).

### Planos e usuários

| Tabela | O que guarda | Regras |
| --- | --- | --- |
| `plan_type` | Os tipos de plano, com preço e limite de pessoas | `price >= 0` e `user_amount > 0`. O Individual tem limite 1 e o Família, 4. |
| `plan` | Um plano assinado | Todo plano é de um tipo. A assinatura ativa é um plano sem `deleted_at`. |
| `plan_user` | Quem está em cada plano e quem é o titular (`is_admin`): o assinante do individual ou o gestor do familiar | Todo plano tem ao menos uma pessoa. O limite do tipo é conferido pela API, que conta os membros e os convites pendentes. Uma conta nova não tem plano até assinar. Sair ou ser removido apaga a linha. |
| `plan_invitation` | Os convites do plano familiar: o email convidado, o hash do token e a validade | `email` sempre minúsculo e `token_hash` único. O banco guarda só o hash SHA-256 do token, então não guarda um link utilizável. Um convite está pendente enquanto `accepted_at` e `canceled_at` são nulos e `expires_at` está no futuro, e só vale com o plano ativo (`plan.deleted_at` nulo). Pendente, ele ocupa uma vaga. Apagar o plano apaga os convites. |
| `user` | Os usuários. É também a tabela de usuário do Better Auth. | `email` é único e sempre minúsculo. `role` é `admin` ou `assinante` (o padrão). O email de uma conta removida continua reservado. |
| `user_event` | Cadastros, logins, logouts, reproduções e músicas ouvidas (`sign_up`, `login`, `logout`, `music_play`, `music_skip` e `music_listened`) | `music_id` só pode ser preenchido em `music_play`, `music_skip` e `music_listened`. Um `music_listened` é gravado quando uma reprodução passa de 30 segundos de som (HU-15). É a base das estatísticas do painel de admin, do histórico e das músicas já ouvidas. |
| `system_data` | Os totais do sistema: usuários, músicas e playlists | Tem uma linha só: a chave `singleton` só aceita `true`, então um segundo `INSERT` falha. A migration já cria essa linha. |

### Interações com músicas

| Tabela | O que guarda | Regras |
| --- | --- | --- |
| `music_user` | As músicas salvas por cada usuário | |
| `rating` | As avaliações | Nota de 1 a 5. Cada usuário tem uma avaliação ativa por música. |
| `music_dislikes` | Os dislikes de cada conta (HU-20) | Um dislike por conta e música (chave primária nas duas colunas). O like é a música estar na Músicas Curtidas. A API garante um voto por conta: dar dislike tira o like, e dar like tira o dislike. A recomendação (HU-25) não sugere música com dislike da conta. Apagar a conta ou a música apaga os dislikes. |
| `comments` | Os comentários | `timestamp` é o segundo da música a que o comentário se refere, opcional e `>= 0`. A remoção é lógica: `deleted_at` guarda a data, e `deleted_by` guarda quem removeu, o autor ou o admin que moderou (HU-23). `deleted_by` só é preenchido em comentário removido, e apagar a conta de quem removeu o deixa nulo. |
| `comment_reports` | As denúncias de comentários, com o motivo | Cada usuário denuncia um comentário uma vez só (`UNIQUE (comment_id, user_id)`). `reason` tem até 280 caracteres. |
| `comment_likes` | As curtidas de comentários (HU-37) | Cada usuário curte um comentário uma vez só (chave primária `(comment_id, user_id)`). Apagar o comentário ou a conta apaga as curtidas. |

### Playlists

| Tabela | O que guarda | Regras |
| --- | --- | --- |
| `playlists` | As playlists | `color` no formato `#RRGGBB`, opcional. `liked_by_user_id` só é preenchida na Músicas Curtidas (HU-34) e guarda a conta dona dela; é única, então cada conta tem uma só. Apagar a conta apaga a playlist. `cover_file` é o nome da imagem de capa no armazenamento (`COVER_DIR`), opcional (HU-35). |
| `playlist_user` | Os membros de cada playlist e quem é admin | Toda playlist tem ao menos um membro |
| `music_playlist` | As músicas de cada playlist, com a posição e a data em que entraram | `position` é única em cada playlist e pode ter buracos. A unicidade só é conferida no `COMMIT`, para a reordenação trocar as posições num `UPDATE` só. |

### Catálogo

| Tabela | O que guarda | Regras |
| --- | --- | --- |
| `musics` | As músicas | `duration > 0`. `streams` e `rating` (a média das avaliações ativas) são estatísticas da própria música. `audio_file` é o nome do MP3 no armazenamento (`AUDIO_DIR`) e fica nulo nas músicas antigas, sem áudio. `is_explicit` marca o conteúdo explícito (padrão `false`). |
| `genre` | Os gêneros | Nome único entre os gêneros ativos. `color` obrigatória, no formato `#RRGGBB`. |
| `album` | Os álbuns | `year >= 1900`. O limite "até o ano atual" fica no domínio. `cover_file` é o nome da imagem de capa no armazenamento (`COVER_DIR`). O ano e a capa são opcionais só nos álbuns antigos: todo álbum novo tem os dois. |
| `artist` | Os artistas | Nome único entre os artistas ativos, sem diferenciar maiúsculas de minúsculas (índice em `lower(name)`). `image_file` é o nome da foto no armazenamento (`COVER_DIR`), opcional (HU-36). |
| `artist_music` | Os artistas de cada música | Toda música tem ao menos um artista |
| `album_artist` | Os artistas de cada álbum | Todo álbum tem ao menos um artista |
| `album_music` | As faixas de cada álbum | `track_number > 0`, único dentro do álbum. A música entra como a última faixa, e editá-la não muda o número. Pode ter buracos: tirar uma música do álbum não renumera as outras. |
| `genre_music` e `album_genre` | Os gêneros de cada música e de cada álbum | |

### Autenticação (Better Auth)

As tabelas vêm da migration `V261020_162546__Adota_Better_Auth.sql`. O Flyway é dono do schema, e o Better Auth só lê e grava. O mapeamento das colunas fica em `api/adapters/auth/create-auth.ts`.

| Tabela | O que guarda | Regras |
| --- | --- | --- |
| `session` | As sessões abertas | `token` é único e é o valor do cookie de sessão |
| `account` | Uma linha por forma de login. Com email e senha, `provider_id` é `credential` e o hash fica em `password`. | O par (`provider_id`, `account_id`) é único. Um login social seria outra linha, sem mudar o schema. |
| `verification` | Tokens de confirmação de email e de recuperação de senha | Ainda não é usada |

## Convenções

- **Soft delete:** as tabelas com `deleted_at` nunca apagam linhas. Uma linha removida tem `deleted_at` preenchido.
- **Datas:** as tabelas registram `created_at` e, quando aplicável, `deleted_at`. Só as tabelas do Better Auth têm `updated_at`, porque a biblioteca atualiza esses registros.
- **Tabelas associativas** (N:N) não têm `id`: a chave primária é o par de chaves estrangeiras.
- **Exclusão em cascata:** apagar de verdade um usuário, uma música, uma playlist, um álbum, um artista ou um gênero apaga os vínculos deles. Na prática, isso quase não acontece, porque a aplicação usa soft delete. Um tipo de plano em uso não pode ser apagado.
- **CHECKs ficam só no SQL.** O Prisma não os representa, então o `schema.prisma` não mostra essas regras.

## Pontos em aberto

- **Letras:** a coluna `musics.lyrics_id` existe, mas ainda não há tabela de letras.
