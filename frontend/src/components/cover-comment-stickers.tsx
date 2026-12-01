import type { CoverComment } from "@/lib/api/comments"
import { cn } from "@/lib/utils"

// Light stickers stuck a little crooked on the big cover of the Now Playing screen (HU-38).
// One slot per sticker, in the order they show up; a stretch never brings more than three.
const STICKER_SLOTS = [
  { rotate: "-4deg", place: "top-5 left-5" },
  { rotate: "3deg", place: "top-24 right-5" },
  { rotate: "-2deg", place: "top-44 left-9" },
] as const

// Each sticker that came after this one fades it a little, so the newest reads first
const FADE_PER_NEWER_STICKER = 0.2

interface CoverCommentStickersProps {
  /** The stickers on the cover now, in the order of their moment (lib/cover-comments). */
  comments: CoverComment[]
}

export function CoverCommentStickers({ comments }: CoverCommentStickersProps) {
  if (comments.length === 0) return null

  return (
    // Over the cover art, under the card's button: a click on a sticker still plays or pauses
    <ul aria-label="Comentários deste trecho" className="pointer-events-none absolute inset-0 z-[5]">
      {comments.slice(0, STICKER_SLOTS.length).map((comment, index) => {
        const slot = STICKER_SLOTS[index]
        const newerCount = comments.length - 1 - index
        return (
          <li
            key={comment.id}
            // The `rotate` property, not `transform`, so the entrance animation does not undo the tilt
            style={{ rotate: slot.rotate, opacity: 1 - newerCount * FADE_PER_NEWER_STICKER }}
            className={cn(
              "absolute max-w-[70%] rounded-md bg-white/95 px-3 py-2 text-left text-neutral-900 shadow-lg",
              // Reduced motion: the sticker just appears, and fades without a transition
              "motion-safe:transition-opacity motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-90 motion-safe:duration-300",
              slot.place,
            )}
          >
            <p className="font-mono text-[10px] text-neutral-500">{comment.authorName}</p>
            <p className="line-clamp-2 text-sm leading-snug">{comment.comment}</p>
          </li>
        )
      })}
    </ul>
  )
}
