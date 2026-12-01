"use client"

import * as React from "react"
import { Loading, Notice, Section } from "@/components/admin/panel"
import { ArtistPhoto } from "@/components/artist-photo"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { useArtistRemovalPreview, useCreateArtist, useRemoveArtist, useRenameArtist, useSetArtistImage } from "@/lib/api/admin"
import type { Artist } from "@/lib/api/catalog"
import { apiErrorMessage } from "@/lib/api/client"
import { artistRemovalWarning } from "@/lib/catalog-removal"
import { COVER_ACCEPT, coverSizeError } from "@/lib/cover-image"
import { ConfirmDialog } from "./confirm-dialog"

// Every change here refreshes the artist list and the musics (their credits) on its own
export function ArtistsSection({ artists, error }: { artists: Artist[] | null; error: string | null }) {
  const createArtist = useCreateArtist()
  const renameArtist = useRenameArtist()
  const removeArtist = useRemoveArtist()
  const setArtistImage = useSetArtistImage()
  // One hidden file input for every row: "Foto" says whose photo the chosen file is (HU-36)
  const photoInputRef = React.useRef<HTMLInputElement>(null)
  const [photoArtistId, setPhotoArtistId] = React.useState<number | null>(null)
  const [newName, setNewName] = React.useState("")
  const [editing, setEditing] = React.useState<{ id: number; name: string } | null>(null)
  const [removing, setRemoving] = React.useState<Artist | null>(null)
  const removalPreview = useArtistRemovalPreview(removing?.id ?? null)
  const [actionError, setActionError] = React.useState<string | null>(null)
  const [filter, setFilter] = React.useState("")

  const run = async (action: () => Promise<unknown>) => {
    setActionError(null)
    try {
      await action()
      return true
    } catch (err) {
      setActionError(apiErrorMessage(err))
      return false
    }
  }

  const choosePhoto = (artistId: number) => {
    setPhotoArtistId(artistId)
    photoInputRef.current?.click()
  }

  const uploadPhoto = async (file: File | undefined) => {
    if (!file || photoArtistId === null) return
    const sizeError = coverSizeError(file)
    if (sizeError) return setActionError(sizeError)
    await run(() => setArtistImage.mutateAsync({ id: photoArtistId, image: file }))
  }

  const visible = (artists ?? []).filter((a) => a.name.toLowerCase().includes(filter.trim().toLowerCase()))

  return (
    <Section
      title="Artistas"
      description="Renomear um artista muda o nome em todas as músicas dele. A foto (JPEG, PNG ou WebP, até 2 MB) aparece na página do artista e na busca. Remover um artista também remove os álbuns e as músicas que são só dele."
    >
      <input
        ref={photoInputRef}
        type="file"
        accept={COVER_ACCEPT}
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0]
          // Cleared, so choosing the same file again (after an error) still fires onChange
          event.target.value = ""
          void uploadPhoto(file)
        }}
      />
      <div className="space-y-4">
        <form
          className="flex flex-wrap gap-2"
          onSubmit={async (e) => {
            e.preventDefault()
            if (newName.trim() && (await run(() => createArtist.mutateAsync(newName.trim())))) setNewName("")
          }}
        >
          <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nome do novo artista" aria-label="Nome do novo artista" maxLength={255} className="max-w-xs" />
          <Button type="submit" size="lg" disabled={!newName.trim()}>
            Adicionar artista
          </Button>
          <Input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filtrar artistas" aria-label="Filtrar artistas" className="ml-auto max-w-[14rem]" />
        </form>
        {(error || actionError) && <Notice>{actionError ?? error}</Notice>}
        {!artists ? (
          <Loading />
        ) : (
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((artist) => (
              <li key={artist.id} className="flex items-center gap-2 rounded-lg px-2 py-1.5 hover:bg-muted/20">
                {editing?.id === artist.id ? (
                  <form
                    className="flex flex-1 gap-1.5"
                    onSubmit={async (e) => {
                      e.preventDefault()
                      if (editing.name.trim() && (await run(() => renameArtist.mutateAsync({ id: artist.id, name: editing.name.trim() })))) setEditing(null)
                    }}
                  >
                    <Input value={editing.name} onChange={(e) => setEditing({ id: artist.id, name: e.target.value })} aria-label={`Novo nome de ${artist.name}`} maxLength={255} />
                    <Button type="submit">Salvar</Button>
                    <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                      Cancelar
                    </Button>
                  </form>
                ) : (
                  <>
                    <ArtistPhoto artist={artist} className="size-8 text-[11px]" />
                    <span className="flex-1 truncate text-sm">{artist.name}</span>
                    <Button variant="ghost" onClick={() => choosePhoto(artist.id)} aria-label={`Escolher a foto de ${artist.name}`}>
                      Foto
                    </Button>
                    {artist.imageUrl && (
                      <Button
                        variant="ghost"
                        onClick={() => run(() => setArtistImage.mutateAsync({ id: artist.id, image: null }))}
                        aria-label={`Tirar a foto de ${artist.name}`}
                      >
                        Tirar foto
                      </Button>
                    )}
                    <Button variant="ghost" onClick={() => setEditing({ id: artist.id, name: artist.name })}>
                      Renomear
                    </Button>
                    <Button variant="ghost" className="text-destructive" onClick={() => setRemoving(artist)}>
                      Remover
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      <ConfirmDialog
        title={`Remover ${removing?.name}?`}
        description="O artista some das listas, da busca e da página dele. Os registros ficam guardados, e o histórico mostra as músicas removidas como indisponíveis."
        warning={
          removalPreview.isError
            ? `Não deu para contar o que sai junto: ${apiErrorMessage(removalPreview.error)}`
            : removalPreview.data
              ? artistRemovalWarning(removalPreview.data)
              : "Contando os álbuns e as músicas que saem junto…"
        }
        // Only confirms once the admin has seen what goes along
        isConfirmDisabled={!removalPreview.data}
        confirmLabel="Remover artista"
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={async () => {
          if (removing) await removeArtist.mutateAsync(removing.id)
        }}
      />
    </Section>
  )
}
