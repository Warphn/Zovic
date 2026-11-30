import { describe, expect, it } from "bun:test"
import type { CoverComment } from "./api/comments"
import { markPercent, readCoverCommentsChoice, saveCoverCommentsChoice, visibleCoverComments } from "./cover-comments"

function cover(id: number, timestamp: number, leavesAt: number): CoverComment {
  return { id, authorName: "Ana", comment: `Comentário ${id}`, timestamp, leavesAt, likeCount: 0 }
}

// The stretch from 0:26 to 0:52, as the API sends it (HU-38)
const STRETCH = [cover(1, 30, 52), cover(2, 40, 52), cover(3, 51, 52)]

function ids(comments: CoverComment[]): number[] {
  return comments.map((comment) => comment.id)
}

/** A Storage-like map, since the tests run without a browser. */
function memoryStorage() {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
    removeItem: (key: string) => void values.delete(key),
  }
}

describe("visibleCoverComments (HU-38)", () => {
  it("criterion 2: the sticker marked at 0:40 shows up once playback passes 0:40", () => {
    expect(ids(visibleCoverComments(STRETCH, 39, 0))).toEqual([1])
    expect(ids(visibleCoverComments(STRETCH, 40, 0))).toEqual([1, 2])
  })

  it("criterion 3: the stretch's stickers leave the cover once playback passes 0:52", () => {
    expect(ids(visibleCoverComments(STRETCH, 51.9, 0))).toEqual([1, 2, 3])
    expect(visibleCoverComments(STRETCH, 52, 0)).toEqual([])
  })

  it("after a seek, shows only the moments from the seek target on", () => {
    expect(ids(visibleCoverComments(STRETCH, 45, 35))).toEqual([2])
  })

  it("seeking back shows a moment again when playback reaches it", () => {
    expect(ids(visibleCoverComments(STRETCH, 31, 28))).toEqual([1])
  })
})

describe("markPercent", () => {
  it("places the mark at its share of the track, inside the bar", () => {
    expect(markPercent(125, 250)).toBe(50)
    expect(markPercent(300, 250)).toBe(100)
    expect(markPercent(10, 0)).toBe(0)
  })
})

describe("cover comments choice", () => {
  it("starts on", () => {
    expect(readCoverCommentsChoice(memoryStorage())).toBe(true)
  })

  it("criterion 6: once turned off, it stays off for the next track", () => {
    const storage = memoryStorage()

    saveCoverCommentsChoice(storage, false)

    expect(readCoverCommentsChoice(storage)).toBe(false)
    saveCoverCommentsChoice(storage, true)
    expect(readCoverCommentsChoice(storage)).toBe(true)
  })
})
