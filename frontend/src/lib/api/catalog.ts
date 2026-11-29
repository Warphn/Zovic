import { useQuery } from "@tanstack/react-query"
import { ApiError, queryString, request } from "./client"
import type { SearchMusic } from "./search"

// The catalog every signed-in user reads: /api/musics, /api/artists, /api/genres, plus recording
// a play (api/adapters/http/admin-controller.ts, makeCatalogController).

export interface NamedItem {
  id: number
  name: string
}

export interface Artist extends NamedItem {
  /** API path of the photo (load it through `apiUrl`); null when the artist has none (HU-36). */
  imageUrl: string | null
}

export interface Genre extends NamedItem {
  color: string
}

export interface Album extends NamedItem {
  /** Null only for albums older than the column. */
  year: number | null
  artists: NamedItem[]
  /** Active tracks of the album. */
  musicCount: number
  /** API path of the cover image (load it through `apiUrl`); null for older albums without one. */
  coverUrl: string | null
}

export interface CatalogMusic extends SearchMusic {
  streams: number
  plays: number
  genres: Genre[]
  /** The music's active album, if any. `trackNumber` starts at 1 and may have gaps. */
  album: { id: number; name: string; year: number | null; trackNumber: number } | null
  isExplicit: boolean
  /** Musics older than the upload have no audio file. */
  hasAudio: boolean
  /** ISO date-time. */
  createdAt: string
  /** Set only for an admin, who also gets the removed musics. */
  deletedAt: string | null
}

export interface Lyrics {
  text: string
}

/** The music's lyrics (HU-31), or null when it has none: the API answers 404, and the screen says so. */
async function musicLyrics(musicId: number, signal?: AbortSignal): Promise<Lyrics | null> {
  try {
    return await request<Lyrics>(`/musics/${musicId}/lyrics`, { signal })
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null
    throw error
  }
}

export const catalogApi = {
  /** Active musics; for an admin, the removed ones too. `q` filters by music or artist name. */
  musics: (q?: string, signal?: AbortSignal) =>
    request<CatalogMusic[]>(`/musics${queryString({ q: q?.trim() || undefined })}`, { signal }),
  artists: (signal?: AbortSignal) => request<Artist[]>("/artists", { signal }),
  genres: (signal?: AbortSignal) => request<Genre[]>("/genres", { signal }),
  albums: (signal?: AbortSignal) => request<Album[]>("/albums", { signal }),
  /** Counts one play of the music for the viewer (event + stream count). */
  recordPlay: (musicId: number) => request<void>(`/musics/${musicId}/plays`, { method: "POST" }),
  /** API path of the music's MP3, for the player's <audio> (load it through `apiUrl`). Subscribers only. */
  musicAudioPath: (musicId: number) => `/api/musics/${musicId}/audio`,
  musicLyrics,
}

export const catalogKeys = {
  all: ["catalog"] as const,
  musics: (q = "") => [...catalogKeys.all, "musics", q.trim()] as const,
  artists: () => [...catalogKeys.all, "artists"] as const,
  genres: () => [...catalogKeys.all, "genres"] as const,
  albums: () => [...catalogKeys.all, "albums"] as const,
  lyrics: (musicId: number) => [...catalogKeys.all, "lyrics", musicId] as const,
}

/** Lets a caller hold a query back, e.g. until it knows the viewer may read the catalog. */
interface CatalogQueryOptions {
  enabled?: boolean
}

/** The whole catalog; it changes rarely (admin edits invalidate it), so it stays fresh until then. */
export function useCatalogMusics({ enabled }: CatalogQueryOptions = {}) {
  return useQuery({
    queryKey: catalogKeys.musics(),
    queryFn: ({ signal }) => catalogApi.musics(undefined, signal),
    staleTime: Infinity,
    enabled,
  })
}

export function useArtists() {
  return useQuery({ queryKey: catalogKeys.artists(), queryFn: ({ signal }) => catalogApi.artists(signal) })
}

export function useAlbums({ enabled }: CatalogQueryOptions = {}) {
  return useQuery({ queryKey: catalogKeys.albums(), queryFn: ({ signal }) => catalogApi.albums(signal), enabled })
}

export function useGenres() {
  return useQuery({ queryKey: catalogKeys.genres(), queryFn: ({ signal }) => catalogApi.genres(signal) })
}

/** Lyrics of one music; `data` is null when it has none. Read only while someone looks at them. */
export function useMusicLyrics(musicId: number, { enabled }: CatalogQueryOptions = {}) {
  return useQuery({
    queryKey: catalogKeys.lyrics(musicId),
    queryFn: ({ signal }) => catalogApi.musicLyrics(musicId, signal),
    enabled,
  })
}
