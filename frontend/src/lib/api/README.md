# Integração com a API

Toda chamada ao backend passa por três camadas. Uma integração nova é um arquivo `lib/api/<domínio>.ts`.

| Camada | Onde | O que faz |
| --- | --- | --- |
| Cliente HTTP | `client.ts` | O único lugar que chama `fetch`. Manda o cookie de sessão, converte falha em `ApiError` com mensagem pronta para a tela, e tem os helpers `queryString`, `json` e `apiErrorMessage`. |
| Service | `<domínio>.ts` | Os tipos que a API devolve (espelhando `api/domain/ports` e `use-cases`) e uma função por endpoint (`searchApi.search`, …). Sem React: dá para testar e usar fora de componente. |
| Hooks | mesmo `<domínio>.ts` | `useQuery`/`useMutation` do [TanStack Query](https://tanstack.com/query) sobre o service. Cache, deduplicação, cancelamento, loading e erro vêm dele. |

O `QueryProvider` (`query-provider.tsx`) fica no layout raiz: dados valem por 30 s, não há refetch ao voltar para a aba e respostas 4xx não são repetidas.

## Receita para um endpoint novo

```ts
// lib/api/playlists.ts
export interface Playlist { id: number; name: string /* … o que a API devolve */ }

export const playlistsApi = {
  list: (signal?: AbortSignal) => request<Playlist[]>("/playlists", { signal }),
  update: (id: number, input: Partial<Playlist>) => request<Playlist>(`/playlists/${id}`, json("PATCH", input)),
}

// Chaves hierárquicas: invalidar `playlistKeys.all` derruba lista e detalhes juntos
export const playlistKeys = {
  all: ["playlists"] as const,
  list: () => [...playlistKeys.all, "list"] as const,
}

export function useMyPlaylists() {
  return useQuery({ queryKey: playlistKeys.list(), queryFn: ({ signal }) => playlistsApi.list(signal) })
}

export function useUpdatePlaylist(id: number) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: Partial<Playlist>) => playlistsApi.update(id, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: playlistKeys.all }),
  })
}
```

Na tela: `const { data, isPending, error } = useMyPlaylists()` e `apiErrorMessage(error)` para a mensagem.

## Regras

- Componente não chama `fetch` nem `request`: usa um hook (ou, fora de React, o service).
- Passe o `signal` do `queryFn` adiante, para a consulta cancelar o request que ficou para trás.
- Mutação invalida as chaves que mudam. Se o nome de uma playlist muda, a busca também pode mudar (`searchKeys.all`).
- Formato de tela (ex.: `Track` do player) é convertido perto de quem usa, não no service. O service devolve o que a API devolve.
- O cache é do usuário logado: o `QueryProvider` limpa tudo quando a sessão troca de pessoa (logout, login de outra conta).
- Para enviar arquivo, passe um `FormData` como `body`, sem `json()`. O `request` só põe `Content-Type: application/json` quando o corpo é texto. Com `FormData`, o navegador define o cabeçalho multipart, com o separador das partes. Exemplo: `request("/admin/musics", { method: "POST", body: musicFormData(input) })`, em que `musicFormData` (em `admin.ts`) põe os campos em JSON na parte `data` e o MP3 na parte `audio`. O cadastro de álbum faz o mesmo com `albumFormData`, com a imagem na parte `cover`. A capa da playlist (`playlistsApi.changeCover`) também vai na parte `cover`, e a foto do artista (`adminApi.changeArtistImage`), na parte `image`. O limite de 2 MB e os formatos aceitos ficam em `lib/cover-image.ts` (`MAX_COVER_BYTES`, `COVER_ACCEPT` e `coverSizeError`).
- Um caminho que a API devolve, como o `coverUrl` de um álbum ou de uma playlist e o `imageUrl` de um artista, vira um endereço para o `<img src>` com `apiUrl(path)` (em `client.ts`), que põe o endereço da API na frente. O `CoverPhoto` (`components/cover-photo.tsx`) faz isso e cobre o elemento pai com a imagem.
- O áudio do player segue a mesma regra: `apiUrl(catalogApi.musicAudioPath(id))` é o `src` do `<audio>` em `components/playback-audio.tsx`. O navegador manda o cookie de sessão porque o front e a API são do mesmo site (`localhost` em dev, `zovic.com.br` e `api.zovic.com.br` em produção), então o `<audio>` não usa `crossOrigin`.

## O que já está integrado

| Arquivo | Rotas |
| --- | --- |
| `search.ts` | `GET /search`: músicas, artistas, álbuns, playlists e gêneros |
| `playlists.ts` | `GET/POST /playlists`, `GET/PATCH/DELETE /playlists/:id`, as músicas da playlist (`GET/POST /playlists/:id/musics`, `PUT …/musics/order` e `DELETE …/musics/:musicId`) e os colaboradores (HU-19: `GET/POST /playlists/:id/collaborators`, `DELETE …/collaborators/:userId`, com `usePlaylistCollaborators`, `useAddCollaborator`, `useRemoveCollaborator` (o dono tira alguém) e `useLeavePlaylist` (o colaborador sai: a página navega sem recarregar a playlist, que já responde 404 se for privada)). Cada playlist traz `isAdmin` (é o dono) e `canEditMusics` (é dono ou colaborador), que a `playlist-store` expõe como `canManage` e `canEditMusics`, e `isLikedSongs`, que marca a Músicas Curtidas (HU-34), e o `coverUrl` da capa (HU-35), que o dono põe ou tira com `useSetPlaylistCover` (`PUT` e `DELETE /playlists/:id/cover`). O `likedMusicsApi` (`PUT` e `DELETE /me/liked-musics/:id`) é chamado pelo coração (`TrackLikeButton`), que também guarda a curtida no `localStorage`, e pelo `LikedSongsSync`, que leva uma vez por sessão os corações que o navegador já tinha. |
| `catalog.ts` | `GET /musics` (`useCatalogMusics`), `GET /artists` (cada artista com o `imageUrl` da foto, HU-36), `GET /albums` (`useAlbums`), `GET /genres`, `POST /musics/:id/plays` (chamado pelo `PlaybackAudio` quando o som começa, uma vez por audição) e o caminho de `GET /musics/:id/audio` (`musicAudioPath`). O `useCatalogMusics` e o `useAlbums` aceitam `{ enabled }`, para a barra só pedir o catálogo quando há uma música dele tocando |
| `subscriptions.ts` | `GET /plans/me`, `POST /plans` (com o `kind`: `individual` ou `family`), `DELETE /plans/me`, o plano familiar (`GET /plans/me/members`, `POST /plans/me/invitations`, `DELETE /plans/me/invitations/:id`, `DELETE /plans/me/members/:userId`, `DELETE /plans/me/membership`) e os convites (`GET /invitations/:token`, `POST /invitations/:token/accept`). Veja os hooks abaixo. |
| `history.ts` | `GET /history`: o histórico de reprodução da conta, uma entrada por música (`useHistory`). `GET /history/listened`: as músicas já ouvidas (HU-15), para o ícone de fone nas listas (`useListenedMusicIds`, um `Set` dos ids, montado a partir do `useListenedMusics`). `POST /musics/:id/listens` (`historyApi.markListened`) é chamado pelo `PlaybackAudio` quando a audição passa de 30 segundos de som, contados pelo `lib/listen-tracker.ts`. O `PlaybackAudio` invalida `historyKeys.all` a cada audição registrada e a cada música marcada. |
| `recommendations.ts` | `GET /recommendations`: até 10 músicas que a conta ainda não ouviu, das mais parecidas com o gosto dela (HU-25), sem as que têm dislike. `useRecommendations` alimenta a seção "Recomendadas para você" da home. |
| `dislikes.ts` | O dislike (HU-20): `GET /me/disliked-musics` (`useDislikedMusicIds`, um `Set` dos ids) e `PUT` e `DELETE /me/disliked-musics/:id` (`useSetDislike`). Usado pelo `TrackDislikeButton`. A API tira o like junto com o dislike e o dislike junto com o like, então o `useSetDislike` e o coração invalidam as playlists, os dislikes e as recomendações. |
| `comments.ts` | Os comentários de uma música (`GET` e `POST /musics/:musicId/comments`, com `useMusicComments` e `useCreateComment`), apagar o próprio (`DELETE /comments/:id`, `useDeleteComment`), denunciar o de outra pessoa (`POST /comments/:id/reports`, `useReportComment`) e curtir ou descurtir o de outra pessoa (`PUT` e `DELETE /comments/:id/like`, `useToggleCommentLike`, HU-37). `GET /musics/:musicId/comments/cover` (`useCoverComments`) traz os comentários que viram adesivos na capa do `/player` (HU-38), já escolhidos pela API, com o `leavesAt` de cada um; o `lib/cover-comments.ts` decide quais aparecem no segundo atual e guarda a escolha de esconder. Usados pelo painel de comentários (`components/comments/track-comments.tsx`). Cada comentário traz `isMine`, que decide entre "Apagar" e "Denunciar" e esconde o coração, além de `likeCount` e `isLikedByMe`. A API devolve a lista vazia para menores e recusa que comentem ou denunciem; a tela só esconde o painel. |
| `admin.ts` | todas as de `/admin`: stats, usuários, o papel de admin (`useChangeUserRole`: `PATCH /admin/users/:id/role`, HU-27), reproduções por usuário, músicas (o cadastro em multipart, com o MP3, e o cadastro de várias de uma vez com `useCreateMusics`, que envia uma por vez, na ordem, e para na primeira falha; veja `lib/music-batch.ts`), álbuns (o cadastro em multipart, com a capa, e a troca de capa), gêneros (só a criação), artistas, com a foto (`useSetArtistImage`: `PUT` e `DELETE /admin/artists/:id/image`) e a prévia da remoção (`useArtistRemovalPreview`: `GET /admin/artists/:id/removal`, HU-29; os textos do aviso ficam em `lib/catalog-removal.ts`), e a moderação de comentários: os denunciados (`useCommentReports`, `GET /admin/comment-reports`) e a remoção (`useRemoveComment`, `DELETE /admin/comments/:id`), que também atualiza a aba de comentários da música |
| `lib/auth/client.ts` | `/auth/*` pelo cliente do Better Auth (cadastro, login, logout, sessão) |

### Hooks de `subscriptions.ts`

| Hook | O que faz |
| --- | --- |
| `useSubscription` | Junta a sessão e a assinatura: `account`, `subscription`, `isPending` e `isError` |
| `useSubscribe`, `useCancelSubscription` | Assinar e cancelar. Reiniciam todas as consultas, porque a assinatura decide o que a API responde no catálogo. |
| `usePlanMembers(enabled)` | Membros, convites pendentes, `limit` e `freeSlots`, só para o gestor. Passe `enabled: false` nos outros planos. |
| `useInviteToPlan`, `useCancelInvitation`, `useRemoveMember` | Ações do gestor. Só invalidam a lista de membros. `useInviteToPlan` devolve o `token`, que a API não mostra de novo. |
| `useAcceptInvitation`, `useLeavePlan` | Mudam o acesso de quem está logado, então reiniciam as consultas. Chame com `mutateAsync`: o reinício pode desmontar o componente, e o React Query não roda os callbacks de um componente desmontado. O aceite poupa as consultas de convite, porque o link já usado responderia 404. |
| `useInvitation(token)` | O convite de um link, público. `isInvalidInvitation(error)` é verdadeiro só para o 404 (inválido, expirado, usado ou cancelado). Uma falha de rede é outra coisa. |
