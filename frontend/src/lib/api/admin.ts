import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { type Album, type CatalogMusic, catalogApi, catalogKeys, type Genre, type NamedItem } from "./catalog"
import { createMusicsInOrder } from "@/lib/music-batch"
import { json, queryString, request } from "./client"
import { commentKeys } from "./comments"
import { searchKeys } from "./search"

// /api/admin: the platform admins' panel. The API checks the role; for anyone else every call
// answers 403 (api/adapters/http/routes.ts).

export type Role = "admin" | "assinante"

export interface AdminUser {
  id: number
  name: string
  email: string | null
  role: Role
  birthdate: string | null
  createdAt: string
  deletedAt: string | null
  plays: number
  lastPlayAt: string | null
  /** The account's active plan (HU-26): "Individual" or "Família", and whether it manages the plan; null without one. */
  subscription: { type: string; isManager: boolean } | null
}

/** What GET /admin/artists/:id/removal counts: the albums and musics that go along with the artist (HU-29). */
export interface ArtistRemovalPreview {
  albums: number
  musics: number
}

export interface RecentPlay {
  musicId: number
  musicName: string
  artists: string[]
  event: "music_play" | "music_skip"
  at: string
  musicDeleted: boolean
}

export interface UsageStats {
  users: { active: number; admins: number; deleted: number; newLast30Days: number }
  catalog: { musics: number; deletedMusics: number; artists: number; playlists: number }
  plays: { total: number; last30Days: number }
  byContent: { musicId: number; name: string; artists: string[]; plays: number; streams: number; deleted: boolean }[]
  byGenre: { genreId: number; name: string; color: string; plays: number }[]
}

/** A comment with at least one report, for moderation (HU-39). */
export interface ReportedComment {
  id: number
  comment: string
  /** Seconds into the music the comment points at; null when it points at none. */
  timestamp: number | null
  /** ISO date. */
  createdAt: string
  author: { id: number; name: string }
  music: { id: number; name: string }
  reportCount: number
  /** Newest first. */
  reports: { reason: string; reporterName: string; createdAt: string }[]
}

export interface NewUser {
  name: string
  email: string
  password: string
  birthdate: string
  role: Role
}

export interface MusicInput {
  name: string
  duration: number
  artistIds: number[]
  genreIds: number[]
  /** Null leaves (or takes) the music out of any album. */
  albumId: number | null
  isExplicit: boolean
}

/** A new music also carries its MP3; editing doesn't change the audio. */
export type NewMusicInput = MusicInput & { audio: File }

export interface GenreInput {
  name: string
  /** Hex #RRGGBB; the API stores it uppercase. */
  color: string
}

export interface AlbumInput {
  name: string
  artistIds: number[]
  year: number
}

/** The API's limit (api/domain/shared/audio.ts), repeated here only to warn before uploading. */
export const MAX_AUDIO_BYTES = 20 * 1024 * 1024

/** POST /api/admin/musics is multipart: the fields as JSON in "data" and the MP3 in "audio". */
export function musicFormData({ audio, ...fields }: NewMusicInput): FormData {
  const form = new FormData()
  form.append("data", JSON.stringify(fields))
  form.append("audio", audio)
  return form
}

/** POST /api/admin/albums is multipart too: the fields as JSON in "data" and the image in "cover". */
export function albumFormData(input: AlbumInput, cover: File): FormData {
  const form = new FormData()
  form.append("data", JSON.stringify(input))
  form.append("cover", cover)
  return form
}

/** The albums a music can go in: those with at least one of the artists chosen for it. */
export function albumsOfArtists(albums: Album[], artistIds: number[]): Album[] {
  return albums.filter((album) => album.artists.some((artist) => artistIds.includes(artist.id)))
}

const sameIds = (left: number[], right: number[]) =>
  left.length === right.length && left.every((id) => right.includes(id))

/**
 * A removed artist still shows in the credits but not in the pickers, so the admin cannot take
 * it out by hand: when the selection changed, only the active artists go.
 */
function changedArtists(original: number[], selected: number[], activeArtistIds: number[]): number[] | undefined {
  return sameIds(original, selected) ? undefined : selected.filter((id) => activeArtistIds.includes(id))
}

/**
 * Only what the admin changed. Sending every field would rewrite the ones they did not touch:
 * the album of a track whose album was removed (the list shows none, the link stays) and the
 * removed artists, which the API refuses.
 */
export function musicChanges(music: CatalogMusic, input: MusicInput, activeArtistIds: number[]): Partial<MusicInput> {
  const changes: Partial<MusicInput> = {}
  if (input.name !== music.name) changes.name = input.name
  if (input.duration !== music.duration) changes.duration = input.duration
  if (input.isExplicit !== music.isExplicit) changes.isExplicit = input.isExplicit
  if (input.albumId !== (music.album?.id ?? null)) changes.albumId = input.albumId
  if (!sameIds(input.genreIds, music.genres.map((genre) => genre.id))) changes.genreIds = input.genreIds
  const artistIds = changedArtists(music.artists.map((artist) => artist.id), input.artistIds, activeArtistIds)
  if (artistIds) changes.artistIds = artistIds
  return changes
}

/** Only what the admin changed in the album, for the same reasons as `musicChanges`. */
export function albumChanges(album: Album, input: AlbumInput, activeArtistIds: number[]): Partial<AlbumInput> {
  const changes: Partial<AlbumInput> = {}
  if (input.name !== album.name) changes.name = input.name
  if (input.year !== album.year) changes.year = input.year
  const artistIds = changedArtists(album.artists.map((artist) => artist.id), input.artistIds, activeArtistIds)
  if (artistIds) changes.artistIds = artistIds
  return changes
}

const q = (search?: string) => queryString({ q: search?.trim() || undefined })

export const adminApi = {
  stats: (signal?: AbortSignal) => request<UsageStats>("/admin/stats", { signal }),

  listUsers: (search?: string, signal?: AbortSignal) => request<AdminUser[]>(`/admin/users${q(search)}`, { signal }),
  createUser: (input: NewUser) => request<AdminUser>("/admin/users", json("POST", input)),
  removeUser: (id: number) => request<void>(`/admin/users/${id}`, { method: "DELETE" }),
  changeUserRole: ({ id, role }: { id: number; role: AdminUser["role"] }) =>
    request<void>(`/admin/users/${id}/role`, json("PATCH", { role })),
  recentPlays: (id: number, signal?: AbortSignal) => request<RecentPlay[]>(`/admin/users/${id}/plays`, { signal }),

  createMusic: (input: NewMusicInput) => request<unknown>("/admin/musics", { method: "POST", body: musicFormData(input) }),
  updateMusic: (id: number, input: Partial<MusicInput>) => request<unknown>(`/admin/musics/${id}`, json("PATCH", input)),
  removeMusic: (id: number) => request<void>(`/admin/musics/${id}`, { method: "DELETE" }),
  createAlbum: (input: AlbumInput, cover: File) =>
    request<{ id: number }>("/admin/albums", { method: "POST", body: albumFormData(input, cover) }),
  changeAlbumCover: (id: number, cover: File) => {
    const form = new FormData()
    form.append("cover", cover)
    return request<unknown>(`/admin/albums/${id}/cover`, { method: "PUT", body: form })
  },
  updateAlbum: (id: number, input: Partial<AlbumInput>) => request<unknown>(`/admin/albums/${id}`, json("PATCH", input)),
  removeAlbum: (id: number) => request<void>(`/admin/albums/${id}`, { method: "DELETE" }),
  createGenre: (input: GenreInput) => request<Genre>("/admin/genres", json("POST", input)),
  createArtist: (name: string) => request<NamedItem>("/admin/artists", json("POST", { name })),
  renameArtist: (id: number, name: string) => request<NamedItem>(`/admin/artists/${id}`, json("PATCH", { name })),
  removeArtist: (id: number) => request<void>(`/admin/artists/${id}`, { method: "DELETE" }),
  artistRemovalPreview: (id: number, signal?: AbortSignal) =>
    request<ArtistRemovalPreview>(`/admin/artists/${id}/removal`, { signal }),
  /** Puts or replaces the artist's photo (HU-36), multipart with the image in "image". */
  changeArtistImage: (id: number, image: File) => {
    const form = new FormData()
    form.append("image", image)
    return request<unknown>(`/admin/artists/${id}/image`, { method: "PUT", body: form })
  },
  removeArtistImage: (id: number) => request<unknown>(`/admin/artists/${id}/image`, { method: "DELETE" }),

  /** Active comments with at least one report, the most reported first (HU-39). */
  commentReports: (signal?: AbortSignal) => request<ReportedComment[]>("/admin/comment-reports", { signal }),
  /** Removes any comment (HU-23); the API records the admin who removed it. */
  removeComment: (id: number) => request<void>(`/admin/comments/${id}`, { method: "DELETE" }),
}

export const adminKeys = {
  all: ["admin"] as const,
  stats: () => [...adminKeys.all, "stats"] as const,
  users: (search = "") => [...adminKeys.all, "users", search.trim()] as const,
  recentPlays: (userId: number) => [...adminKeys.all, "plays", userId] as const,
  // The panel's music list keeps its own key: unlike the catalog cache it refreshes after plays
  musics: (search = "") => [...adminKeys.all, "musics", search.trim()] as const,
  commentReports: () => [...adminKeys.all, "comment-reports"] as const,
  artistRemoval: (artistId: number) => [...adminKeys.all, "artist-removal", artistId] as const,
}

export function useAdminStats() {
  return useQuery({ queryKey: adminKeys.stats(), queryFn: ({ signal }) => adminApi.stats(signal) })
}

export function useAdminUsers(search: string) {
  return useQuery({
    queryKey: adminKeys.users(search),
    queryFn: ({ signal }) => adminApi.listUsers(search, signal),
    placeholderData: keepPreviousData,
  })
}

/** The user's last plays; idle while `userId` is null. */
export function useRecentPlays(userId: number | null) {
  return useQuery({
    queryKey: adminKeys.recentPlays(userId ?? 0),
    queryFn: ({ signal }) => adminApi.recentPlays(userId ?? 0, signal),
    enabled: userId !== null,
  })
}

/** Every music, removed ones included (the viewer is an admin). */
export function useAdminMusics(search: string) {
  return useQuery({
    queryKey: adminKeys.musics(search),
    queryFn: ({ signal }) => catalogApi.musics(search, signal),
    placeholderData: keepPreviousData,
  })
}

// What each kind of change makes stale. Accounts only touch the panel; the catalog also shows
// up in the search, in the player's suggestions and in the stats.
function useInvalidate(scope: "users" | "catalog") {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: adminKeys.all }),
      ...(scope === "catalog"
        ? [
            queryClient.invalidateQueries({ queryKey: catalogKeys.all }),
            queryClient.invalidateQueries({ queryKey: searchKeys.all }),
          ]
        : []),
    ])
}

export function useCreateUser() {
  const invalidate = useInvalidate("users")
  return useMutation({ mutationFn: adminApi.createUser, onSuccess: invalidate })
}

export function useRemoveUser() {
  const invalidate = useInvalidate("users")
  return useMutation({ mutationFn: adminApi.removeUser, onSuccess: invalidate })
}

/** Gives or takes the admin role (HU-27). */
export function useChangeUserRole() {
  const invalidate = useInvalidate("users")
  return useMutation({ mutationFn: adminApi.changeUserRole, onSuccess: invalidate })
}

/**
 * Creates several musics in order, like an album's tracks (HU-41), and refreshes the catalog once at
 * the end, even when one fails: the ones created before the failure are already in the catalog.
 */
export function useCreateMusics() {
  const invalidate = useInvalidate("catalog")
  return async (inputs: NewMusicInput[], onCreated?: (input: NewMusicInput) => void) => {
    const result = await createMusicsInOrder(inputs, adminApi.createMusic, onCreated)
    if (result.createdCount > 0) await invalidate()
    return result
  }
}

/** Updates a music, which keeps its audio; new musics go through useCreateMusics. */
export function useUpdateMusic() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<MusicInput> }) => adminApi.updateMusic(id, input),
    onSuccess: invalidate,
  })
}

export function useRemoveMusic() {
  const invalidate = useInvalidate("catalog")
  return useMutation({ mutationFn: adminApi.removeMusic, onSuccess: invalidate })
}

export function useCreateAlbum() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ input, cover }: { input: AlbumInput; cover: File }) => adminApi.createAlbum(input, cover),
    onSuccess: invalidate,
  })
}

export function useChangeAlbumCover() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ id, cover }: { id: number; cover: File }) => adminApi.changeAlbumCover(id, cover),
    onSuccess: invalidate,
  })
}

export function useUpdateAlbum() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ id, input }: { id: number; input: Partial<AlbumInput> }) => adminApi.updateAlbum(id, input),
    onSuccess: invalidate,
  })
}

export function useRemoveAlbum() {
  const invalidate = useInvalidate("catalog")
  return useMutation({ mutationFn: adminApi.removeAlbum, onSuccess: invalidate })
}

export function useCreateGenre() {
  const invalidate = useInvalidate("catalog")
  return useMutation({ mutationFn: adminApi.createGenre, onSuccess: invalidate })
}

export function useCreateArtist() {
  const invalidate = useInvalidate("catalog")
  return useMutation({ mutationFn: adminApi.createArtist, onSuccess: invalidate })
}

export function useRenameArtist() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ id, name }: { id: number; name: string }) => adminApi.renameArtist(id, name),
    onSuccess: invalidate,
  })
}

export function useRemoveArtist() {
  const invalidate = useInvalidate("catalog")
  return useMutation({ mutationFn: adminApi.removeArtist, onSuccess: invalidate })
}

/** How many albums and musics would go along with the artist (HU-29); idle while `artistId` is null. */
export function useArtistRemovalPreview(artistId: number | null) {
  return useQuery({
    queryKey: adminKeys.artistRemoval(artistId ?? 0),
    queryFn: ({ signal }) => adminApi.artistRemovalPreview(artistId ?? 0, signal),
    enabled: artistId !== null,
    // Always counts again when the dialog opens: the catalog may have changed since
    staleTime: 0,
  })
}

/** Puts the artist's photo (a file) or takes it out (null). */
export function useSetArtistImage() {
  const invalidate = useInvalidate("catalog")
  return useMutation({
    mutationFn: ({ id, image }: { id: number; image: File | null }) =>
      image ? adminApi.changeArtistImage(id, image) : adminApi.removeArtistImage(id),
    onSuccess: invalidate,
  })
}

export function useCommentReports() {
  return useQuery({ queryKey: adminKeys.commentReports(), queryFn: ({ signal }) => adminApi.commentReports(signal) })
}

/** A removed comment leaves the reports list and the comments panel of its music. */
export function useRemoveComment() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: adminApi.removeComment,
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: adminKeys.commentReports() }),
        queryClient.invalidateQueries({ queryKey: commentKeys.all }),
      ]),
  })
}
