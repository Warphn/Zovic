// Avisos do que sai junto na remoção em cascata (HU-29). As contagens vêm da API; aqui só vira texto.

function countLabel(count: number, singular: string, plural: string): string {
  return count === 1 ? `1 ${singular}` : `${count} ${plural}`
}

/** O aviso ao remover um álbum com `trackCount` faixas ativas; null quando ele não tem faixas. */
export function albumRemovalWarning(trackCount: number): string | null {
  if (trackCount === 0) return null
  if (trackCount === 1) return "A faixa deste álbum também será removida do catálogo, da busca e das playlists."
  return `As ${trackCount} faixas deste álbum também serão removidas do catálogo, da busca e das playlists.`
}

/** O aviso ao remover um artista, a partir da prévia de GET /admin/artists/:id/removal. */
export function artistRemovalWarning(preview: { albums: number; musics: number }): string {
  const parts = [
    preview.albums > 0 ? countLabel(preview.albums, "álbum", "álbuns") : null,
    preview.musics > 0 ? countLabel(preview.musics, "música", "músicas") : null,
  ].filter((part) => part !== null)
  if (parts.length === 0) return "Nenhum álbum ou música sai junto com o artista."
  const verb = preview.albums + preview.musics === 1 ? "Também sai" : "Também saem"
  return `${verb} ${parts.join(" e ")}: o que é só dele e as faixas dos álbuns dele. O que ele divide com outros artistas continua no catálogo.`
}
