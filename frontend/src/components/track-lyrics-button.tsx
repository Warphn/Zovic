"use client"

import * as React from "react"
import { LyricsIcon } from "@/components/icons"
import { TRACK_ACTION_CLASSES } from "@/components/track-action"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { useMusicLyrics } from "@/lib/api/catalog"
import type { Track } from "@/lib/playlist-store"
import { cn } from "@/lib/utils"

/** Opens the lyrics of the track (HU-31). Catalog tracks only: the landing's samples have none. */
export function TrackLyricsButton({ track }: { track: Track }) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-label={`Letra de ${track.title}`}
        aria-pressed={isOpen}
        title="Letra desta faixa"
        className={cn(TRACK_ACTION_CLASSES, isOpen && "bg-muted/40 text-primary hover:text-primary")}
      >
        <LyricsIcon size={16} />
      </button>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{track.title}</DialogTitle>
            <DialogDescription>{track.artist}</DialogDescription>
          </DialogHeader>
          <LyricsText musicId={Number(track.id)} />
        </DialogContent>
      </Dialog>
    </>
  )
}

// Mounted only while the dialog is open, so the lyrics are fetched when someone asks for them
function LyricsText({ musicId }: { musicId: number }) {
  const { data: lyrics, isPending, isError } = useMusicLyrics(musicId)

  if (isPending) return <p className="text-sm text-muted-foreground">Carregando a letra…</p>
  if (isError) return <p className="text-sm text-destructive">Não foi possível carregar a letra. Tente de novo.</p>
  if (lyrics === null) return <p className="text-sm text-muted-foreground">Letra indisponível</p>
  // The line breaks are part of the lyrics
  return <p className="whitespace-pre-line text-sm leading-relaxed">{lyrics.text}</p>
}
