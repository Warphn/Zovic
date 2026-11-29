# Modelo de arquitetura (C4)

O modelo C4 descreve o Zovic em três níveis de zoom, do mais amplo ao mais detalhado. O arquivo-fonte é o [`modelo-c4.drawio`](modelo-c4.drawio), com uma página por nível. Para mudar um diagrama, edite o `.drawio` no [draw.io](https://app.diagrams.net) e exporte a página de novo como PNG, com o mesmo nome.

| Nível | Visão | Imagem |
| --- | --- | --- |
| 1. Contexto | Conceitual | [`contexto.png`](contexto.png) |
| 2. Contêineres | Implementação | [`conteineres.png`](conteineres.png) |
| 3. Componentes da API | Implementação | [`componentes-api.png`](componentes-api.png) |

Nas cores: vermelho é o que o time construiu, verde-azulado é dado guardado (banco e arquivos) ou o domínio da API, cinza é o que vem de fora e preto são as pessoas.

## 1. Contexto

![Diagrama de contexto](contexto.png)

Quem usa o Zovic. Os papéis são os do glossário das histórias:

- **Visitante:** ainda não tem conta. Vê a apresentação e os planos e cria a conta.
- **Usuário:** tem conta, mas não tem assinatura. Só vê os planos.
- **Assinante:** tem o plano Individual ou o Família, como gestor do plano ou como membro dele. Ouve, busca, monta playlists, comenta e convida pessoas para o plano Família.
- **Admin:** cuida das contas, do catálogo e das denúncias e acompanha o dashboard.

O único sistema externo é a Cloudflare, e só em produção: ela publica o site em zovic.com.br e a API em api.zovic.com.br por um túnel, sem abrir portas no servidor. Pagamento real e envio de email estão fora do escopo da entrega, então o Zovic não depende de nenhum outro sistema.

## 2. Contêineres

![Diagrama de contêineres](conteineres.png)

Cada processo do Zovic e como eles conversam. No ambiente local, todos sobem pelo `docker-compose.yml` (veja [Ambiente com Docker](../docker.md)).

| Contêiner | Tecnologia | O que faz |
| --- | --- | --- |
| Front | Next.js, porta 3000 | As telas. Só exibe e coleta dados: as regras de negócio ficam na API. |
| API | Bun + Express, porta 3333 | As rotas REST, com o Swagger em `/docs`; as regras de negócio; o login (Better Auth); e a entrega do áudio, só para quem tem assinatura. |
| Banco de dados | PostgreSQL 16 | Contas, sessões, planos, catálogo, playlists, comentários e eventos de uso (veja [Modelo ER](../modelo-er.md)). |
| Arquivos | Volumes `audio` e `covers` | Os MP3 e as imagens. Não ficam públicos: só a API os lê e decide quem recebe. |
| Flyway | Flyway | Aplica as migrations de `db/migrations` ao subir o ambiente. |
| cloudflared | Túnel da Cloudflare | Só em produção: leva cada domínio ao seu contêiner. |

O navegador fala com os dois contêineres da aplicação: com o Front, para as telas, e direto com a API, para os dados, o áudio e as capas. O cookie de sessão é da API, e o Front não tem servidor próprio no caminho.

## 3. Componentes da API

![Diagrama de componentes da API](componentes-api.png)

A API segue portas e adaptadores. O domínio (em verde-azulado) não importa Express, `pg` nem Better Auth: ele declara as portas de que precisa, e os adaptadores as implementam.

| Componente | Pasta | Papel |
| --- | --- | --- |
| Middlewares | `api/adapters/http/middlewares` | Leem a sessão (`authenticate`), barram quem não tem assinatura (`requireSubscription`) ou não é admin (`requirePlatformAdmin`), validam a entrada com Joi e traduzem os erros. |
| Rotas e controllers | `api/adapters/http` | Validam a entrada, chamam o caso de uso e traduzem a resposta. O OpenAPI fica em `openapi.ts`. |
| Casos de uso | `api/domain/use-cases` | As regras das histórias: planos e convites, catálogo, playlists, comentários, recomendações e administração. |
| Entidades | `api/domain/entities` e `api/domain/shared` | Música, álbum, artista, playlist e comentário, com as regras de idade, áudio e capa (veja [Models](../models.md)). |
| Portas | `api/domain/ports` | As interfaces que o domínio pede: repositórios, consultas e armazenamento de arquivos. |
| Repositórios Postgres | `api/adapters/db` | Implementam as portas em SQL, com a biblioteca `pg`. |
| Autenticação | `api/adapters/auth` | Better Auth: cadastro, login por email e senha, sessão em cookie e as contas criadas pelo admin. |
| Armazenamento de arquivos | `api/adapters/storage` | `LocalFileStorage`, que grava e lê os MP3 e as imagens numa pasta. |
| Raiz de composição | `api/infra/composition-root.ts` | Cria os adaptadores e os casos de uso e liga cada porta ao seu adaptador. |

Uma requisição passa, nessa ordem, pelos middlewares, pela rota, pelo caso de uso (que usa as entidades) e, pelas portas, chega ao repositório ou ao armazenamento.
