"use client"

import * as React from "react"
import { Popover } from "@base-ui/react/popover"
import { MoreIcon } from "@/components/icons"
import { TRACK_ACTION_CLASSES } from "@/components/track-action"
import { cn } from "@/lib/utils"

// A press or focus that went into a menu opened from inside this one, like "Adicionar à playlist"
function isInNestedMenu(event: Event): boolean {
  const element = event instanceof FocusEvent ? event.relatedTarget : event.target
  return element instanceof Element && element.closest('[role="menu"]') !== null
}

// The actions beside a track (queue, comments, like, playlist). From `sm` up they sit in the row;
// on a phone they would push the track's name out, so they open from a "⋮" button instead
export function TrackActions({ title, children }: { title: string; children: React.ReactNode }) {
  const [isOpen, setIsOpen] = React.useState(false)

  return (
    <>
      <div className="hidden items-center gap-1 sm:flex">{children}</div>
      <Popover.Root
        open={isOpen}
        onOpenChange={(open, details) => {
          // The playlist menu lives in its own layer: using it must not close the actions under it
          const isLeavingToNestedMenu = details.reason === "outside-press" || details.reason === "focus-out"
          if (!open && isLeavingToNestedMenu && isInNestedMenu(details.event)) return
          setIsOpen(open)
        }}
      >
        <Popover.Trigger
          aria-label={`Mais ações para ${title}`}
          title="Mais ações"
          className={cn(TRACK_ACTION_CLASSES, "sm:hidden data-[popup-open]:bg-muted/40 data-[popup-open]:text-foreground")}
        >
          <MoreIcon size={16} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Positioner sideOffset={4} align="end" className="z-[60]">
            <Popover.Popup
              // An action done closes the actions; one that opens a menu keeps them under it
              onClick={(event) => {
                const button = event.target instanceof Element ? event.target.closest("button") : null
                if (button && !button.hasAttribute("aria-haspopup")) setIsOpen(false)
              }}
              className="flex items-center gap-1 rounded-xl border border-border bg-surface p-1.5 text-foreground shadow-popover outline-none origin-[var(--transform-origin)] transition-[scale,opacity] duration-150 ease-out-strong data-[ending-style]:duration-100 data-[starting-style]:scale-95 data-[starting-style]:opacity-0 data-[ending-style]:scale-95 data-[ending-style]:opacity-0"
            >
              {children}
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  )
}
