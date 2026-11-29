import { CommentIcon, HeartIcon, QueueIcon } from "@/components/icons"
import { LevelBars } from "@/components/playback-marks"
import { DEFAULT_TRACKS } from "@/lib/playlist-store"
import { cn } from "@/lib/utils"

// Small, static drawings of three real screens for the landing's feature rows: the queue in the
// player, the "for you" list and a comment pinned to a moment of the track. Sample data only.

const previewFrame =
  "rounded-xl border border-ink/10 bg-surface p-5 shadow-[0_1px_2px_rgba(23,21,18,0.06),0_16px_32px_-20px_rgba(23,21,18,0.35)]"

export function QueuePreview({ className }: { className?: string }) {
  const [previous, playing, ...next] = DEFAULT_TRACKS
  return (
    <div className={cn(previewFrame, className)} aria-hidden="true">
      <div className="mb-3 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <QueueIcon size={16} />
        Fila
      </div>
      <p className="truncate px-3 text-sm text-muted-foreground/70 line-through decoration-ink/20">
        {previous.title} · {previous.artist}
      </p>
      <div className="mt-2 flex h-14 items-center gap-4 rounded-lg bg-background/60 px-3">
        <span className="text-primary">
          <LevelBars playing />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-primary">{playing.title}</span>
          <span className="block truncate text-xs text-muted-foreground">{playing.artist}</span>
        </span>
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{playing.duration}</span>
      </div>
      <ol className="mt-1">
        {next.slice(0, 2).map((track) => (
          <li key={track.id} className="flex h-12 items-center gap-4 px-3">
            <span className="w-3" />
            <span className="min-w-0 flex-1 truncate text-sm">{track.title}</span>
            <span className="font-mono text-xs text-muted-foreground tabular-nums">{track.duration}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}

const FOR_YOU = [
  { track: DEFAULT_TRACKS[5], genre: "MPB", isLiked: true },
  { track: DEFAULT_TRACKS[2], genre: "MPB", isLiked: false },
  { track: DEFAULT_TRACKS[4], genre: "Eletrônica", isLiked: true },
]

export function ForYouPreview({ className }: { className?: string }) {
  return (
    <div className={cn(previewFrame, className)} aria-hidden="true">
      <div className="mb-3 flex items-baseline justify-between">
        <p className="text-sm font-medium">Para você</p>
        <p className="font-mono text-xs text-muted-foreground">pelo que você ouviu e curtiu</p>
      </div>
      <ol className="border-t border-ink/10">
        {FOR_YOU.map(({ track, genre, isLiked }) => (
          <li key={track.id} className="flex h-14 items-center gap-4 border-b border-ink/10 last:border-b-0">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{track.title}</span>
              <span className="block truncate text-xs text-muted-foreground">{track.artist}</span>
            </span>
            <span className="font-mono text-xs text-muted-foreground">{genre}</span>
            <HeartIcon size={16} className={isLiked ? "fill-current text-primary" : "text-muted-foreground"} />
          </li>
        ))}
      </ol>
    </div>
  )
}

// The comment sits at 1:42 of a 3:32 track; the other dots are comments at other moments
const COMMENT_TRACK = DEFAULT_TRACKS[1]
const COMMENT_AT_SEC = 102
const OTHER_COMMENT_SECONDS = [24, 61, 158, 190]

function toPercent(seconds: number) {
  return `${(seconds / COMMENT_TRACK.durationSec) * 100}%`
}

export function CommentPreview({ className }: { className?: string }) {
  return (
    <div className={cn(previewFrame, className)} aria-hidden="true">
      <div className="mb-4 flex items-center gap-2 font-mono text-xs text-muted-foreground">
        <CommentIcon size={16} />
        {COMMENT_TRACK.title} · 5 comentários
      </div>

      <div className="relative h-1 rounded-full bg-ink/10">
        <div className="absolute inset-y-0 left-0 rounded-full bg-primary" style={{ width: toPercent(COMMENT_AT_SEC) }} />
        {OTHER_COMMENT_SECONDS.map((seconds) => (
          <span
            key={seconds}
            className="absolute top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-muted-foreground/60"
            style={{ left: toPercent(seconds) }}
          />
        ))}
        <span
          className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-primary"
          style={{ left: toPercent(COMMENT_AT_SEC) }}
        />
      </div>
      <div className="mt-2 flex justify-between font-mono text-xs text-muted-foreground tabular-nums">
        <span>1:42</span>
        <span>{COMMENT_TRACK.duration}</span>
      </div>

      <div className="mt-4 rounded-lg bg-background/60 p-4">
        <div className="flex items-baseline justify-between gap-4">
          <p className="text-sm font-medium">Marina Okada</p>
          <span className="rounded-sm bg-primary/10 px-1.5 py-0.5 font-mono text-xs text-primary tabular-nums">1:42</span>
        </div>
        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
          É aqui que a voz do Tom entra. Volto nesse trecho toda vez
        </p>
      </div>
    </div>
  )
}
