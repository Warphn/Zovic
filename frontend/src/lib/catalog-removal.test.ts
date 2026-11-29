import { describe, expect, it } from "bun:test"
import { albumRemovalWarning, artistRemovalWarning } from "./catalog-removal"

describe("albumRemovalWarning (HU-29)", () => {
  it("does not warn when the album has no tracks", () => {
    expect(albumRemovalWarning(0)).toBeNull()
  })

  it("names the single track and counts several", () => {
    expect(albumRemovalWarning(1)).toBe("A faixa deste álbum também será removida do catálogo, da busca e das playlists.")
    expect(albumRemovalWarning(12)).toBe("As 12 faixas deste álbum também serão removidas do catálogo, da busca e das playlists.")
  })
})

describe("artistRemovalWarning (HU-29)", () => {
  it("counts albums and musics, in singular and plural", () => {
    expect(artistRemovalWarning({ albums: 1, musics: 14 })).toStartWith("Também saem 1 álbum e 14 músicas:")
    expect(artistRemovalWarning({ albums: 2, musics: 1 })).toStartWith("Também saem 2 álbuns e 1 música:")
  })

  it("leaves out what is zero, and agrees the verb with a single item", () => {
    expect(artistRemovalWarning({ albums: 0, musics: 3 })).toStartWith("Também saem 3 músicas:")
    expect(artistRemovalWarning({ albums: 0, musics: 1 })).toStartWith("Também sai 1 música:")
  })

  it("says nothing goes along when both are zero", () => {
    expect(artistRemovalWarning({ albums: 0, musics: 0 })).toBe("Nenhum álbum ou música sai junto com o artista.")
  })
})
