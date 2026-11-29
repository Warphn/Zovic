"use client"

import * as React from "react"
import { Field, Loading, Notice, Section } from "@/components/admin/panel"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Switch } from "@/components/ui/switch"
import {
  albumsOfArtists,
  lyricsChange,
  MAX_LYRICS_LENGTH,
  musicChanges,
  useAdminMusics,
  useChangeMusicLyrics,
  useRemoveMusic,
  useUpdateMusic,
} from "@/lib/api/admin"
import {
  type Album,
  type CatalogMusic,
  type Genre,
  type NamedItem,
  useAlbums,
  useArtists,
  useGenres,
  useMusicLyrics,
} from "@/lib/api/catalog"
import { apiErrorMessage } from "@/lib/api/client"
import { formatDuration } from "@/lib/format-duration"
import { cn } from "@/lib/utils"
import { AlbumsSection } from "./albums-section"
import { ArtistsSection } from "./artists-section"
import { NewMusicForm } from "./new-music-form"
import { AlbumPicker } from "./album-picker"
import { ConfirmDialog } from "./confirm-dialog"
import { NewArtistField, NewGenreField } from "./new-catalog-item"
import { Picker } from "./picker"

// "Nova música" (null id) or the music being edited
type MusicDraft = { music: CatalogMusic | null }

export default function AdminContentPage() {
  const [search, setSearch] = React.useState("")
  const [query, setQuery] = React.useState("")
  const musics = useAdminMusics(query)
  const artists = useArtists()
  const albums = useAlbums()
  const genres = useGenres()
  const removeMusic = useRemoveMusic()
  const [editing, setEditing] = React.useState<MusicDraft | null>(null)
  const [removing, setRemoving] = React.useState<CatalogMusic | null>(null)

  React.useEffect(() => {
    const timer = setTimeout(() => setQuery(search), 250)
    return () => clearTimeout(timer)
  }, [search])

  return (
    <div className="space-y-6">
      <Section
        title="Músicas"
        description="As removidas continuam aqui, marcadas, e somem para os demais usuários. Elas não podem ser editadas nem tocadas."
        actions={
          <Button size="lg" onClick={() => setEditing({ music: null })}>
            Nova música
          </Button>
        }
      >
        <div className="space-y-4">
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por música ou artista"
            aria-label="Buscar músicas"
            className="max-w-sm"
          />
          {musics.isError && <Notice>{apiErrorMessage(musics.error)}</Notice>}
          {musics.isPending ? (
            <Loading />
          ) : musics.data && musics.data.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma música encontrada.</p>
          ) : (
            <div className="-mx-2 overflow-x-auto">
              <table className="w-full min-w-[46rem] text-sm">
                <thead>
                  <tr className="text-left text-xs text-muted-foreground">
                    <th className="px-2 py-2 font-medium">Música</th>
                    <th className="px-2 py-2 font-medium">Gêneros</th>
                    <th className="px-2 py-2 text-right font-medium">Duração</th>
                    <th className="px-2 py-2 text-right font-medium">Reproduções</th>
                    <th className="px-2 py-2">
                    <span className="sr-only">Ações</span>
                  </th>
                  </tr>
                </thead>
                <tbody>
                  {musics.data?.map((music) => (
                    <tr key={music.id} className={cn("border-t border-border/70", music.deletedAt && "bg-destructive/[0.04]")}>
                      <td className="px-2 py-2.5">
                        <div className="flex items-center gap-1.5">
                          <span className={music.deletedAt ? "font-medium text-muted-foreground line-through" : "font-medium"}>
                            {music.name}
                          </span>
                          {music.isExplicit && (
                            <Badge variant="outline" className="text-[10px]" aria-label="Conteúdo explícito" title="Conteúdo explícito">
                              E
                            </Badge>
                          )}
                          {music.deletedAt && (
                            <Badge variant="destructive" className="text-[10px]">
                              Removida
                            </Badge>
                          )}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {music.artists.map((artist) => artist.name).join(", ")}
                          {music.album && ` · ${music.album.name}`}
                          {!music.hasAudio && " · sem áudio"}
                        </div>
                      </td>
                      <td className="px-2 py-2.5">
                        <div className="flex flex-wrap gap-1">
                          {music.genres.map((genre) => (
                            // A neutral label with the genre's color as a dot, as on the genre page
                            <span
                              key={genre.id}
                              className="inline-flex items-center gap-1.5 rounded-full border border-border px-2 py-0.5 text-xs text-foreground"
                            >
                              <span aria-hidden="true" className="size-2 rounded-full" style={{ background: genre.color }} />
                              {genre.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{formatDuration(music.duration)}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">{music.plays.toLocaleString("pt-BR")}</td>
                      <td className="px-2 py-2.5">
                        {!music.deletedAt && (
                          <div className="flex justify-end gap-1.5">
                            <Button variant="outline" onClick={() => setEditing({ music })}>
                              Editar
                            </Button>
                            <Button variant="destructive" onClick={() => setRemoving(music)}>
                              Remover
                            </Button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </Section>

      <AlbumsSection
        albums={albums.data ?? null}
        artists={artists.data ?? []}
        error={albums.isError ? apiErrorMessage(albums.error) : null}
      />

      <ArtistsSection artists={artists.data ?? null} error={artists.isError ? apiErrorMessage(artists.error) : null} />

      <MusicDialog
        draft={editing}
        artists={artists.data ?? []}
        albums={albums.data ?? []}
        genres={genres.data ?? []}
        onClose={() => setEditing(null)}
      />
      <ConfirmDialog
        title={`Remover “${removing?.name}”?`}
        description="A música some do catálogo para os assinantes. Para os admins ela continua listada, marcada como removida, e as reproduções antigas seguem nas estatísticas."
        confirmLabel="Remover música"
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await removeMusic.mutateAsync(removing.id)
        }}
      />
    </div>
  )
}

function MusicDialog({
  draft,
  artists,
  albums,
  genres,
  onClose,
}: {
  draft: MusicDraft | null
  artists: NamedItem[]
  albums: Album[]
  genres: Genre[]
  onClose: () => void
}) {
  const catalog = { artists, albums, genres, onClose }
  return (
    <Dialog open={draft !== null} onOpenChange={(open) => !open && onClose()}>
      {/* DialogContent unmounts while closed, so the form starts from the music on every open */}
      {draft?.music ? (
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Editar música</DialogTitle>
            <DialogDescription>Os artistas e gêneros escolhidos substituem os anteriores.</DialogDescription>
          </DialogHeader>
          <MusicForm music={draft.music} {...catalog} />
        </DialogContent>
      ) : (
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Nova música</DialogTitle>
            <DialogDescription>Escolha um MP3, ou vários para cadastrar as faixas de um álbum.</DialogDescription>
          </DialogHeader>
          <NewMusicForm {...catalog} />
        </DialogContent>
      )}
    </Dialog>
  )
}

// Edição de uma música já cadastrada: o áudio, e com ele a duração, não muda
function MusicForm({
  music,
  artists,
  albums,
  genres,
  onClose,
}: {
  music: CatalogMusic
  artists: NamedItem[]
  albums: Album[]
  genres: Genre[]
  onClose: () => void
}) {
  const [name, setName] = React.useState(music.name)
  const [artistIds, setArtistIds] = React.useState<number[]>(music.artists.map((a) => a.id))
  const [genreIds, setGenreIds] = React.useState<number[]>(music.genres.map((g) => g.id))
  const [albumId, setAlbumId] = React.useState<number | null>(music.album?.id ?? null)
  const [isExplicit, setIsExplicit] = React.useState(music.isExplicit)
  const [error, setError] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const updateMusic = useUpdateMusic()
  const changeLyrics = useChangeMusicLyrics()
  const { data: lyrics, isPending: isLoadingLyrics, isError: hasLyricsError } = useMusicLyrics(music.id)
  // null until the admin types, so the field shows the lyrics once they arrive
  const [lyricsText, setLyricsText] = React.useState<string | null>(null)

  // The album must have one of the music's artists: unchecking its artist takes the album out too
  const changeArtists = (nextArtistIds: number[]) => {
    setArtistIds(nextArtistIds)
    if (albumId !== null && !albumsOfArtists(albums, nextArtistIds).some((album) => album.id === albumId)) setAlbumId(null)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return setError("Dê um nome para a música.")
    if (artistIds.length === 0) return setError("Escolha pelo menos um artista.")
    setSaving(true)
    try {
      const input = { name: name.trim(), duration: music.duration, artistIds, genreIds, albumId, isExplicit }
      const changes = musicChanges(music, input, artists.map((artist) => artist.id))
      if (Object.keys(changes).length > 0) await updateMusic.mutateAsync({ id: music.id, input: changes })
      const lyricsUpdate = lyricsText === null ? null : lyricsChange(lyrics?.text ?? null, lyricsText)
      if (lyricsUpdate) await changeLyrics.mutateAsync({ id: music.id, change: lyricsUpdate })
      onClose()
    } catch (err) {
      setError(apiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <Field label="Nome" id="music-name">
        <Input id="music-name" required maxLength={255} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Picker label="Artistas" items={artists} selected={artistIds} onChange={changeArtists} />
      <NewArtistField onCreated={(artistId) => setArtistIds((selected) => [...selected, artistId])} />
      <Picker label="Gêneros" items={genres} selected={genreIds} onChange={setGenreIds} />
      <NewGenreField onCreated={(genreId) => setGenreIds((selected) => [...selected, genreId])} />
      <AlbumPicker albums={albums} artistIds={artistIds} selected={albumId} onChange={setAlbumId} />
      <div className="flex items-center justify-between gap-4">
        <span id="music-explicit-label" className="text-sm font-medium">
          Conteúdo explícito
        </span>
        <Switch checked={isExplicit} onCheckedChange={setIsExplicit} aria-labelledby="music-explicit-label" />
      </div>
      <Field label="Letra" id="music-lyrics">
        <textarea
          id="music-lyrics"
          rows={6}
          maxLength={MAX_LYRICS_LENGTH}
          // Without the current lyrics, saving could take away lyrics the admin never saw
          disabled={isLoadingLyrics || hasLyricsError}
          placeholder={isLoadingLyrics ? "Carregando a letra…" : "Sem letra. Deixe vazio para a música ficar sem letra."}
          value={lyricsText ?? lyrics?.text ?? ""}
          onChange={(e) => setLyricsText(e.target.value)}
          className="w-full rounded-md border border-input bg-surface/90 px-3 py-2 text-sm text-foreground shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-foreground/40 focus-visible:ring-2 focus-visible:ring-foreground/10 disabled:cursor-not-allowed disabled:opacity-50"
        />
      </Field>
      {hasLyricsError && <Notice>Não foi possível carregar a letra; ela fica como está.</Notice>}
      {error && <Notice>{error}</Notice>}
      <DialogFooter>
        <Button type="button" variant="ghost" size="lg" onClick={onClose}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" disabled={saving}>
          {saving ? "Salvando…" : "Salvar"}
        </Button>
      </DialogFooter>
    </form>
  )
}
