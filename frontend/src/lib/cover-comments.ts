"use client"

import * as React from "react"
import { type CoverComment, useCoverComments } from "@/lib/api/comments"

// The comments on the cover of the Now Playing screen (HU-38). The API picks which comments
// become stickers and when each stretch ends; this file only follows the playback.

/**
 * The stickers on the cover right now: those of the stretch being played whose moment has
 * passed. After a seek, only the moments from the seek target on show up (`playedFrom`).
 */
export function visibleCoverComments(
  comments: readonly CoverComment[],
  currentTime: number,
  playedFrom: number,
): CoverComment[] {
  return comments.filter(
    (comment) => comment.timestamp >= playedFrom && comment.timestamp <= currentTime && currentTime < comment.leavesAt,
  )
}

/** Where the mark of a moment sits on the progress bar, from 0 to 100. */
export function markPercent(timestamp: number, totalSeconds: number): number {
  if (totalSeconds <= 0) return 0
  return Math.min(100, (timestamp / totalSeconds) * 100)
}

// Turning the cover comments off holds on this device, for the next tracks too
const ENABLED_STORAGE_KEY = "zovic_cover_comments_v1"
const ENABLED_EVENT = "zovic_cover_comments_updated"
const OFF = "off"

type ChoiceStorage = Pick<Storage, "getItem" | "setItem" | "removeItem">

/** Anything but a saved "off" (nothing saved, an old value) leaves the comments on. */
export function readCoverCommentsChoice(storage: ChoiceStorage): boolean {
  return storage.getItem(ENABLED_STORAGE_KEY) !== OFF
}

export function saveCoverCommentsChoice(storage: ChoiceStorage, isEnabled: boolean) {
  if (isEnabled) storage.removeItem(ENABLED_STORAGE_KEY)
  else storage.setItem(ENABLED_STORAGE_KEY, OFF)
}

// With storage blocked (private window, site data off), the choice lasts while the page is open
let enabledWithoutStorage = true

function readEnabled(): boolean {
  try {
    return readCoverCommentsChoice(window.localStorage)
  } catch {
    return enabledWithoutStorage
  }
}

function subscribe(callback: () => void) {
  window.addEventListener(ENABLED_EVENT, callback)
  window.addEventListener("storage", callback)
  return () => {
    window.removeEventListener(ENABLED_EVENT, callback)
    window.removeEventListener("storage", callback)
  }
}

export function setCoverCommentsEnabled(isEnabled: boolean) {
  enabledWithoutStorage = isEnabled
  try {
    saveCoverCommentsChoice(window.localStorage, isEnabled)
  } catch {
    // Kept only in memory, see enabledWithoutStorage
  }
  window.dispatchEvent(new Event(ENABLED_EVENT))
}

/** On by default, which is also what the server renders. */
export function useCoverCommentsEnabled(): boolean {
  return React.useSyncExternalStore(subscribe, readEnabled, () => true)
}

// Sample tracks (outside the catalog) have no comments
const CATALOG_TRACK_ID = /^\d+$/
const NO_COMMENTS: CoverComment[] = []

/** The cover comments of a track: none for a sample track, or while they are turned off. */
export function useTrackCoverComments(trackId: string | undefined): CoverComment[] {
  const isEnabled = useCoverCommentsEnabled()
  const musicId = isEnabled && trackId && CATALOG_TRACK_ID.test(trackId) ? Number(trackId) : null
  const { data } = useCoverComments(musicId)
  return musicId === null ? NO_COMMENTS : (data ?? NO_COMMENTS)
}
