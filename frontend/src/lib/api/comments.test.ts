import { afterEach, describe, expect, it, mock, spyOn } from "bun:test"
import { toggleCommentLike } from "./comments"

/** Spies on fetch, answering 204, and returns the method and URL of each call. */
function captureRequests(): { method: string | undefined; url: string }[] {
  const sent: { method: string | undefined; url: string }[] = []
  spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    sent.push({ method: init?.method, url: String(url) })
    return new Response(null, { status: 204 })
  })
  return sent
}

describe("toggleCommentLike (HU-37)", () => {
  afterEach(() => {
    mock.restore()
  })

  it("likes a comment the viewer has not liked yet", async () => {
    const sent = captureRequests()

    await toggleCommentLike({ id: 7, isLikedByMe: false })

    expect(sent).toHaveLength(1)
    expect(sent[0]?.method).toBe("PUT")
    expect(sent[0]?.url).toEndWith("/api/comments/7/like")
  })

  it("unlikes a comment the viewer already liked", async () => {
    const sent = captureRequests()

    await toggleCommentLike({ id: 7, isLikedByMe: true })

    expect(sent[0]?.method).toBe("DELETE")
    expect(sent[0]?.url).toEndWith("/api/comments/7/like")
  })
})
