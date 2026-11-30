"use client"

import * as React from "react"
import { Tooltip as TooltipPrimitive } from "@base-ui/react/tooltip"

/** How long the pointer rests on the trigger before the tooltip shows, in milliseconds. */
const TOOLTIP_DELAY_MS = 300

/**
 * A short text that shows on hover and on keyboard focus. `children` is the trigger, a single
 * element (like a Button) that receives the props it needs to open the tooltip.
 */
export function Tooltip({ label, children }: { label: string; children: React.ReactElement }) {
  return (
    <TooltipPrimitive.Provider delay={TOOLTIP_DELAY_MS}>
      <TooltipPrimitive.Root>
        <TooltipPrimitive.Trigger render={children} />
        <TooltipPrimitive.Portal>
          <TooltipPrimitive.Positioner sideOffset={6} className="z-50">
            <TooltipPrimitive.Popup className="max-w-64 rounded-md border border-border bg-surface px-2 py-1 text-xs text-foreground shadow-popover transition-opacity duration-150 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0">
              {label}
            </TooltipPrimitive.Popup>
          </TooltipPrimitive.Positioner>
        </TooltipPrimitive.Portal>
      </TooltipPrimitive.Root>
    </TooltipPrimitive.Provider>
  )
}
