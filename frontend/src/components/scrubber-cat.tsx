import { cn } from "@/lib/utils"

// One frame of public/illustrations/cat-scrubber.png (91 x 80 px), shown at this size
const CAT_WIDTH_PX = 34
const CAT_HEIGHT_PX = 30
// Walking, sitting and blinking: the sheet's six frames side by side
const SHEET_FRAME_COUNT = 6
// The sitting frame with open eyes, the fifth one: (5 - 1) * 20%
const SITTING_POSITION = "80% 0"
// From the scrubber's bottom up to where the cat's feet touch the top of the track
const FEET_OFFSET_PX = 7
// The audio's time updates about four times a second: gliding over that gap hides the jumps
const GLIDE_MS = 250

interface ScrubberCatProps {
  /** Where the cat stands on the scrubber, from 0 to 100 */
  percent: number
  isWalking: boolean
  /** Dragged by the pointer: the cat follows it at once, without the glide */
  isDragging: boolean
}

// The brand cat standing on the scrubber as its marker: it walks while the track plays and
// sits, blinking now and then, when it stops. Decorative: the scrubber carries the label, and
// clicks go through the cat to the scrubber and the comment marks.
export function ScrubberCat({ percent, isWalking, isDragging }: ScrubberCatProps) {
  const halfWidth = CAT_WIDTH_PX / 2
  return (
    <span
      aria-hidden="true"
      className={cn(
        // Behind the controls: near the middle the cat passes under the play button
        "pointer-events-none absolute -z-10 -translate-x-1/2 bg-no-repeat",
        "transition-[left] ease-linear motion-reduce:transition-none",
        isWalking ? "motion-safe:animate-scrubber-walk" : "motion-safe:animate-scrubber-blink"
      )}
      style={{
        // Clamped so the cat never steps off the track onto the time labels
        left: `clamp(${halfWidth}px, ${percent}%, calc(100% - ${halfWidth}px))`,
        bottom: FEET_OFFSET_PX,
        width: CAT_WIDTH_PX,
        height: CAT_HEIGHT_PX,
        transitionDuration: isDragging ? "0ms" : `${GLIDE_MS}ms`,
        backgroundImage: "url(/illustrations/cat-scrubber.png)",
        backgroundSize: `${SHEET_FRAME_COUNT * 100}% 100%`,
        // The still pose, for reduced motion: the animations take over otherwise
        backgroundPosition: isWalking ? "0% 0" : SITTING_POSITION,
      }}
    />
  )
}
