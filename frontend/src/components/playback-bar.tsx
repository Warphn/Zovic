"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { AddToPlaylistMenu } from "@/components/add-to-playlist-menu"
import { getContrastTextColor, getPlaylistAccentStyle } from "@/components/color-picker"
import { TrackCommentsButton } from "@/components/comments/track-comments-button"
import { PauseIcon, PlayIcon, QueueIcon, SkipBackIcon, SkipForwardIcon, VolumeIcon } from "@/components/icons"
import { ScrubberCat } from "@/components/scrubber-cat"
import { TrackDislikeButton } from "@/components/track-dislike-button"
import { TrackLikeButton } from "@/components/track-like-button"
import type { CoverComment } from "@/lib/api/comments"
import { apiUrl } from "@/lib/api/client"
import { playPlaylist, selectTrackAt, togglePlayback, usePlayback } from "@/lib/playback-store"
import { seekTo, setVolume, toggleMute, useAudioPlayer } from "@/lib/audio-player"
import { markPercent, useTrackCoverComments } from "@/lib/cover-comments"
import { formatDuration } from "@/lib/format-duration"
import { getPlaylistInitials, type Track, usePlaylistData } from "@/lib/playlist-store"
import { useTrackAlbum } from "@/lib/track-cover"
import { cn } from "@/lib/utils"

// Tracks played on their own use the default accent (--color-red in globals.css)
const DEFAULT_COLOR = "#d33a2c"

// Pages without the bar: the landing and the sign-in/sign-up pages
const HIDDEN_ON = new Set(["/", "/entrar", "/cadastro"])

// The arrow keys on the progress bar move this many seconds
const SEEK_STEP_SECONDS = 5

// How long "Adicionar à playlist"'s outcome takes the artist's place under the title
const ACTION_RESULT_VISIBLE_MS = 3000

// Catalog tracks have the music's numeric id; only they can be liked, commented or saved
const CATALOG_TRACK_ID = /^\d+$/

// Where the queue button returns to when it closes the player: the page it was opened from.
// Module state, so it survives the client-side navigation; after a reload the fallback is used.
let playerReturnPath: string | null = null

interface PlaybackBarProps {
  track: Track | undefined
  /** Text on the mini cover (initials), shown when the track's album has no cover */
  coverLabel: string
  /** The track's album: its cover, its name under the title and the page the title opens */
  album: { id: number; name: string; coverUrl: string | null } | null
  /** Color of the mini cover, the scrubber and the volume slider */
  color: string
  isPlaying: boolean
  onTogglePlay: () => void
  onPrevious: () => void
  onNext: () => void
  /** True on the player: the queue button then closes it */
  queueOpen: boolean
  /** Comments on the cover (HU-38): each one marks its moment on the scrubber */
  commentMarks?: CoverComment[]
  /** Runs before the queue button opens the player (e.g. to start what this page shows) */
  onOpenQueue?: () => void
  /** Where closing the player goes when the page it came from is unknown */
  closeQueueHref: string
}

// The app's bottom bar, on every page but the landing and the sign-in/sign-up pages. It shows what is playing (see
// playback-store). With nothing playing, a playlist page offers its own playlist: play or the
// queue button start it; elsewhere the bar shows "Nada tocando" with the controls off.
export function AppPlaybackBar() {
  const pathname = usePathname()
  const playback = usePlayback()
  // The playlist the queue came from, or (with nothing playing) the one on this page; both come
  // from the same cache the playlist page fills
  const pagePlaylistId = /^\/playlist\/([^/]+)$/.exec(pathname)?.[1]
  const sourceId = playback ? (playback.origin?.playlistId ?? null) : pagePlaylistId
  const { data: sourcePlaylist } = usePlaylistData(sourceId)
  const pagePlaylist = playback ? null : sourcePlaylist
  const playlist = sourcePlaylist ?? null
  const tracks = playback ? playback.queue : (pagePlaylist?.tracks ?? [])
  const currentIndex = playback?.currentIndex ?? 0
  const track = tracks[currentIndex]
  // Where the bar is hidden (landing, sign-in) the visitor may not read the catalog
  const album = useTrackAlbum(HIDDEN_ON.has(pathname) ? null : track?.id)
  const coverComments = useTrackCoverComments(HIDDEN_ON.has(pathname) ? undefined : track?.id)
  if (HIDDEN_ON.has(pathname)) return null

  // Moves within the queue (wrapping); with nothing playing yet, starts the page's playlist there
  const goTo = (index: number) => {
    const wrapped = (index + tracks.length) % tracks.length
    if (!tracks[wrapped]) return
    if (playback) selectTrackAt(wrapped)
    else if (pagePlaylist) playPlaylist(pagePlaylist, wrapped)
  }

  return (
    <PlaybackBar
      track={track}
      coverLabel={getPlaylistInitials(playlist?.name ?? (track?.album || track?.title || ""))}
      album={album}
      color={playlist?.color ?? DEFAULT_COLOR}
      isPlaying={Boolean(playback?.isPlaying)}
      onTogglePlay={() => (playback ? togglePlayback() : goTo(currentIndex))}
      onPrevious={() => goTo(currentIndex - 1)}
      onNext={() => goTo(currentIndex + 1)}
      queueOpen={pathname === "/player"}
      commentMarks={coverComments}
      onOpenQueue={() => {
        if (!playback) goTo(currentIndex)
      }}
      closeQueueHref={playlist ? `/playlist/${playlist.id}` : "/playlist"}
    />
  )
}

// Where the pointer is along the scrubber, from 0 to 100, even when dragged past its ends
function pointerPercent(event: React.PointerEvent<HTMLElement>): number {
  const rect = event.currentTarget.getBoundingClientRect()
  const ratio = (event.clientX - rect.left) / rect.width
  return Math.min(Math.max(ratio, 0), 1) * 100
}

// Bottom audio controller: current track, play controls with a scrubber, the queue button
// (opens or closes the player) and volume. Sticky at the end of the page, so it stays on screen
// without covering the end of the content.
export function PlaybackBar({
  track,
  coverLabel,
  album,
  color,
  isPlaying,
  onTogglePlay,
  onPrevious,
  onNext,
  queueOpen,
  commentMarks = [],
  onOpenQueue,
  closeQueueHref,
}: PlaybackBarProps) {
  const router = useRouter()
  const pathname = usePathname()
  const { currentTime, duration, volume, isMuted, unavailableTrackIds } = useAudioPlayer()
  const isUnavailable = track ? unavailableTrackIds.has(track.id) : false
  // Until the file's metadata loads, the catalog's duration stands in
  const totalSec = duration ?? track?.durationSec ?? 0
  // While the scrubber is dragged, the bar, the cat and the time follow the pointer; the audio
  // only jumps there on release, so it does not stutter through every point on the way
  const [dragPercent, setDragPercent] = React.useState<number | null>(null)
  const isDragging = dragPercent !== null
  const progressPercent = dragPercent ?? (totalSec > 0 ? Math.min(100, (currentTime / totalSec) * 100) : 0)
  const shownTime = isDragging ? (dragPercent / 100) * totalSec : currentTime
  const volumePercent = Math.round(volume * 100)
  const hasTrackActions = Boolean(track) && !isUnavailable && CATALOG_TRACK_ID.test(track?.id ?? "")

  // The outcome of the last "Adicionar à playlist", shown for a moment where the artist is
  const [actionResult, setActionResult] = React.useState<{ message: string; ok: boolean } | null>(null)
  React.useEffect(() => {
    const timer = actionResult ? setTimeout(() => setActionResult(null), ACTION_RESULT_VISIBLE_MS) : undefined
    return () => clearTimeout(timer)
  }, [actionResult])

  const openPlayer = () => {
    onOpenQueue?.()
    // With the query string, so closing returns to the same search or filter
    playerReturnPath = pathname + window.location.search
    router.push("/player")
  }

  const toggleQueue = () => {
    if (queueOpen) router.push(playerReturnPath ?? closeQueueHref)
    else openPlayer()
  }

  const coverUrl = album?.coverUrl ?? null
  const albumHref = album ? `/album/${album.id}` : null

  return (
    <div
      className="sticky bottom-0 z-30 h-20 w-full shrink-0 bg-surface/95 backdrop-blur-md border-t border-border px-4 sm:px-6 flex items-center justify-between shadow-lg"
      // The bar sits outside the pages, so it carries the accent of what it plays itself
      style={getPlaylistAccentStyle(color)}
    >
      {/* Left: Track Name & Mini Cover */}
      {/* Phones show only the cover, so the column reserves its width from sm up */}
      <div className="flex items-center gap-3 shrink-0 sm:w-1/4 sm:min-w-[140px]">
        {/* The cover opens the player; on the player itself it is just the picture */}
        <button
          type="button"
          onClick={openPlayer}
          disabled={queueOpen || !track}
          aria-label="Abrir a tela de reprodução"
          className="shrink-0 cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-default"
        >
          {coverUrl ? (
            // Decorative: the track's title is printed right beside it
            // oxlint-disable-next-line nextjs/no-img-element
            <img
              src={apiUrl(coverUrl)}
              alt=""
              decoding="async"
              className="size-10 rounded-lg object-cover shrink-0 border border-black/10 shadow-2xs"
            />
          ) : (
            <div
              className="size-10 rounded-lg flex items-center justify-center font-medium text-xs shrink-0 border border-black/10 shadow-2xs"
              style={{ backgroundColor: color }}
            >
              <span className={cn(getContrastTextColor(color))}>{coverLabel}</span>
            </div>
          )}
        </button>
        <div className="min-w-0 hidden sm:block">
          {/* The title and the album name open the album page */}
          {albumHref && track ? (
            <Link href={albumHref} className="block truncate rounded-sm text-xs font-medium text-foreground hover:underline focus-visible:outline-2">
              {track.title}
            </Link>
          ) : (
            <div className="font-medium text-xs text-foreground truncate">{track?.title ?? "Nada tocando"}</div>
          )}
          {actionResult ? (
            <div className={cn("text-[11px] truncate", actionResult.ok ? "text-muted-foreground" : "text-destructive")}>
              {actionResult.message}
            </div>
          ) : (
            <div className="text-[11px] text-muted-foreground truncate">
              {isUnavailable ? (
                "Indisponível"
              ) : (
                <>
                  {track?.artist}
                  {album && albumHref && (
                    <>
                      {track?.artist && " · "}
                      <Link href={albumHref} className="rounded-sm hover:text-foreground hover:underline focus-visible:outline-2">
                        {album.name}
                      </Link>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
        {/* Always rendered, so screen readers hear the outcome even on phones, where the title is hidden */}
        <output className="sr-only">{actionResult?.message}</output>
        {/* The current track's actions, as in the track lists. From 1024 px only: below that, the
            quarter-width column would leave the title no room */}
        {hasTrackActions && track && (
          <div className="hidden lg:flex items-center shrink-0">
            <TrackLikeButton trackId={track.id} />
            <TrackDislikeButton trackId={track.id} />
            <TrackCommentsButton track={track} />
            <AddToPlaylistMenu
              musicId={Number(track.id)}
              title={track.title}
              onResult={(message, ok) => setActionResult({ message, ok })}
            />
          </div>
        )}
      </div>

      {/* Center: Playback Controls & Progress Scrubber */}
      <div className="flex flex-col items-center gap-1.5 flex-1 max-w-md px-2">
        <div className="flex items-center gap-4 text-sm">
          <button
            type="button"
            onClick={onPrevious}
            aria-label="Faixa anterior"
            disabled={!track}
            className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-40"
          >
            <SkipBackIcon size={18} />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={isPlaying ? "Pausar reprodução" : "Iniciar reprodução"}
            disabled={!track || isUnavailable}
            className="size-8 rounded-full bg-foreground text-background flex items-center justify-center cursor-pointer hover:scale-105 transition-transform disabled:pointer-events-none disabled:opacity-40"
          >
            {isPlaying ? <PauseIcon size={16} /> : <PlayIcon size={16} />}
          </button>
          <button
            type="button"
            onClick={onNext}
            aria-label="Próxima faixa"
            disabled={!track}
            className="text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:pointer-events-none disabled:opacity-40"
          >
            <SkipForwardIcon size={18} />
          </button>
        </div>

        {/* Scrubber in the accent color */}
        <div className="w-full flex items-center gap-2 text-[10px] font-mono text-muted-foreground">
          <span>{formatDuration(Math.floor(shownTime))}</span>
          {/* The marks sit over the scrubber as their own buttons: a button cannot hold another */}
          <div className="relative flex-1 h-3 flex items-center">
            {track && (
              <ScrubberCat percent={progressPercent} isWalking={isPlaying && !isUnavailable} isDragging={isDragging} />
            )}
            <button
              type="button"
              // A click is a drag that did not move: it seeks on release, like any other drag
              onPointerDown={(e) => {
                if (e.button !== 0) return
                e.currentTarget.setPointerCapture(e.pointerId)
                setDragPercent(pointerPercent(e))
              }}
              onPointerMove={(e) => {
                if (isDragging) setDragPercent(pointerPercent(e))
              }}
              onPointerUp={(e) => {
                if (!isDragging) return
                seekTo((pointerPercent(e) / 100) * totalSec)
                setDragPercent(null)
              }}
              onPointerCancel={() => setDragPercent(null)}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  seekTo(currentTime + SEEK_STEP_SECONDS)
                } else if (e.key === "ArrowLeft") {
                  seekTo(currentTime - SEEK_STEP_SECONDS)
                }
              }}
              aria-label="Avançar ou retroceder na reprodução"
              disabled={!track || isUnavailable}
              // touch-none: on a phone, the finger drags the scrubber instead of scrolling the page
              className="relative w-full h-3 flex items-center cursor-pointer touch-none group focus:outline-none"
            >
              <span className="w-full h-1.5 bg-border rounded-full overflow-hidden block">
                <span
                  className="h-full rounded-full block"
                  style={{ width: `${progressPercent}%`, backgroundColor: color }}
                />
              </span>
            </button>
            {commentMarks.map((comment) => (
              <button
                key={comment.id}
                type="button"
                onClick={() => seekTo(comment.timestamp)}
                disabled={!track || isUnavailable}
                aria-label={`Ir para o comentário de ${comment.authorName} em ${formatDuration(comment.timestamp)}`}
                title={`${formatDuration(comment.timestamp)} · ${comment.authorName}`}
                style={{ left: `${markPercent(comment.timestamp, totalSec)}%` }}
                // A wider target than the line itself, so the mark is easy to hit
                className="absolute top-0 h-3 w-3 -translate-x-1/2 flex items-center justify-center cursor-pointer rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
              >
                <span className="h-3 w-0.5 rounded-full bg-foreground" />
              </button>
            ))}
          </div>
          <span>{formatDuration(Math.round(totalSec))}</span>
        </div>
      </div>

      {/* Right: Queue (player view) & Volume */}
      <div className="flex items-center justify-end gap-2 shrink-0 sm:w-1/4 sm:min-w-[120px] text-xs text-muted-foreground">
        <button
          type="button"
          onClick={toggleQueue}
          aria-label={queueOpen ? "Fechar fila" : "Abrir fila"}
          aria-pressed={queueOpen}
          className={cn(
            "relative mr-2 flex size-8 items-center justify-center rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50",
            queueOpen ? "text-primary" : "hover:text-foreground"
          )}
        >
          {/* Mirrored so the stack trails to the right, as the queue does in the player */}
          <QueueIcon size={18} className="-scale-x-100" />
          {/* Dot under the icon while the player is open */}
          {queueOpen && <span className="absolute bottom-0 size-1 rounded-full bg-primary" />}
        </button>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={isMuted || volume === 0 ? "Ativar som" : "Silenciar"}
          className="hover:text-foreground transition-colors cursor-pointer"
        >
          <VolumeIcon level={isMuted || volume === 0 ? "muted" : volumePercent < 50 ? "low" : "high"} size={18} />
        </button>
        <input
          type="range"
          min={0}
          max={100}
          value={isMuted ? 0 : volumePercent}
          onChange={(e) => setVolume(Number(e.target.value) / 100)}
          aria-label="Volume"
          // Phones set the volume with their own buttons; the mute toggle stays
          className="hidden sm:block w-28 h-1.5 cursor-pointer"
          style={{ accentColor: color }}
        />
      </div>
    </div>
  )
}
