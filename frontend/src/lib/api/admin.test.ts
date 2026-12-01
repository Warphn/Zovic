import { afterEach, describe, expect, it, mock, spyOn } from "bun:test"
import {
  adminApi,
  albumChanges,
  albumFormData,
  albumsOfArtists,
  type MusicInput,
  musicChanges,
  musicFormData,
} from "./admin"
import type { Album, CatalogMusic } from "./catalog"

describe("musicFormData", () => {
  it("puts the fields as JSON in the data part and the file in the audio part", async () => {
    const audio = new File([new Uint8Array([0x49, 0x44, 0x33])], "faixa.mp3", { type: "audio/mpeg" })

    const form = musicFormData({ name: "Ressaca", duration: 214, artistIds: [1], genreIds: [2], albumId: 3, isExplicit: true, audio })

    const data = form.get("data")
    if (typeof data !== "string") throw new Error("data part should be text")
    expect(JSON.parse(data)).toEqual({
      name: "Ressaca",
      duration: 214,
      artistIds: [1],
      genreIds: [2],
      albumId: 3,
      isExplicit: true,
    })
    const sentFile = form.get("audio")
    if (!(sentFile instanceof File)) throw new Error("audio part should be a file")
    expect(sentFile.name).toBe("faixa.mp3")
  })
})

// Artist 9 was removed: the API still lists it in the credits, but the pickers only show active ones
const ACTIVE_ARTISTS = [1, 2]

const music: CatalogMusic = {
  id: 5,
  name: "Ressaca",
  duration: 214,
  artists: [
    { id: 1, name: "Maré Alta" },
    { id: 9, name: "Removido" },
  ],
  streams: 0,
  plays: 0,
  genres: [{ id: 2, name: "Rock", color: "#d33a2c" }],
  // Its album was removed, so the list shows none (the link stays in the database)
  album: null,
  isExplicit: false,
  hasAudio: true,
  createdAt: "2026-11-05T12:00:00.000Z",
  deletedAt: null,
}

const unchangedMusic: MusicInput = { name: "Ressaca", duration: 214, artistIds: [9, 1], genreIds: [2], albumId: null, isExplicit: false }

describe("musicChanges", () => {
  it("sends nothing when nothing changed, whatever the order of the ids", () => {
    expect(musicChanges(music, unchangedMusic, ACTIVE_ARTISTS)).toEqual({})
  })

  it("sends only the name when only the name changed, keeping the album link", () => {
    expect(musicChanges(music, { ...unchangedMusic, name: "Ressaca 2" }, ACTIVE_ARTISTS)).toEqual({ name: "Ressaca 2" })
  })

  it("sends albumId null only when the admin took the music out of its album", () => {
    const inAlbum = { ...music, album: { id: 3, name: "Ondas", year: 2018 } }
    expect(musicChanges(inAlbum, { ...unchangedMusic, albumId: 3 }, ACTIVE_ARTISTS)).toEqual({})
    expect(musicChanges(inAlbum, { ...unchangedMusic, albumId: null }, ACTIVE_ARTISTS)).toEqual({ albumId: null })
  })

  it("sends the new artists without the removed one, which the picker cannot show", () => {
    expect(musicChanges(music, { ...unchangedMusic, artistIds: [1, 9, 2] }, ACTIVE_ARTISTS)).toEqual({ artistIds: [1, 2] })
  })
})

describe("albumChanges", () => {
  const album: Album = {
    id: 3,
    name: "Ondas",
    year: 2018,
    artists: [
      { id: 1, name: "Maré Alta" },
      { id: 9, name: "Removido" },
    ],
    musicCount: 5,
    coverUrl: null,
  }

  it("sends only the year when only the year changed", () => {
    expect(albumChanges(album, { name: "Ondas", artistIds: [9, 1], year: 2019 }, ACTIVE_ARTISTS)).toEqual({ year: 2019 })
  })

  it("sends the new artists without the removed one", () => {
    expect(albumChanges(album, { name: "Ondas", artistIds: [1, 9, 2], year: 2018 }, ACTIVE_ARTISTS)).toEqual({ artistIds: [1, 2] })
  })
})

describe("albumFormData", () => {
  it("puts the fields as JSON in the data part and the image in the cover part", () => {
    const cover = new File([new Uint8Array([0x89, 0x50])], "capa.png", { type: "image/png" })

    const form = albumFormData({ name: "Ondas", artistIds: [1], year: 2018 }, cover)

    const data = form.get("data")
    if (typeof data !== "string") throw new Error("data part should be text")
    expect(JSON.parse(data)).toEqual({ name: "Ondas", artistIds: [1], year: 2018 })
    const sentCover = form.get("cover")
    if (!(sentCover instanceof File)) throw new Error("cover part should be a file")
    expect(sentCover.name).toBe("capa.png")
  })
})

describe("albumsOfArtists", () => {
  const album = (id: number, artistIds: number[]) => ({
    id,
    name: `Álbum ${id}`,
    year: 2000,
    artists: artistIds.map((artistId) => ({ id: artistId, name: `Artista ${artistId}` })),
    musicCount: 0,
    coverUrl: null,
  })
  const albums = [album(1, [1]), album(2, [2]), album(3, [1, 3])]

  it("keeps the albums that have at least one of the chosen artists", () => {
    expect(albumsOfArtists(albums, [1]).map((item) => item.id)).toEqual([1, 3])
    expect(albumsOfArtists(albums, [2, 3]).map((item) => item.id)).toEqual([2, 3])
  })

  it("lists nothing before an artist is chosen", () => {
    expect(albumsOfArtists(albums, [])).toEqual([])
  })
})

describe("comment moderation (HU-23 and HU-39)", () => {
  afterEach(() => {
    mock.restore()
  })

  /** Spies on fetch, answering with `body`, and returns the method and URL of each call. */
  function captureRequests(body: string | null): { method: string | undefined; url: string }[] {
    const sent: { method: string | undefined; url: string }[] = []
    spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      sent.push({ method: init?.method, url: String(url) })
      return new Response(body, { status: body === null ? 204 : 200 })
    })
    return sent
  }

  it("lists the reported comments", async () => {
    const sent = captureRequests("[]")

    expect(await adminApi.commentReports()).toEqual([])
    expect(sent[0]?.method ?? "GET").toBe("GET")
    expect(sent[0]?.url).toEndWith("/api/admin/comment-reports")
  })

  it("removes a comment through the admin route", async () => {
    const sent = captureRequests(null)

    await adminApi.removeComment(42)

    expect(sent[0]?.method).toBe("DELETE")
    expect(sent[0]?.url).toEndWith("/api/admin/comments/42")
  })
})

describe("admin role (HU-27)", () => {
  afterEach(() => {
    mock.restore()
  })

  it("sends the new role to the user's role route", async () => {
    const sent: { method: string | undefined; url: string; body: unknown }[] = []
    spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      sent.push({ method: init?.method, url: String(url), body: JSON.parse(String(init?.body)) })
      return new Response(null, { status: 204 })
    })

    await adminApi.changeUserRole({ id: 7, role: "admin" })

    expect(sent[0]).toEqual({ method: "PATCH", url: expect.stringMatching(/\/api\/admin\/users\/7\/role$/), body: { role: "admin" } })
  })
})

describe("artist removal preview (HU-29)", () => {
  afterEach(() => {
    mock.restore()
  })

  it("asks the artist's removal route and returns the counts", async () => {
    const urls: string[] = []
    spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      urls.push(String(url))
      return new Response(JSON.stringify({ albums: 1, musics: 3 }), { status: 200 })
    })

    expect(await adminApi.artistRemovalPreview(5)).toEqual({ albums: 1, musics: 3 })
    expect(urls[0]).toEndWith("/api/admin/artists/5/removal")
  })
})
